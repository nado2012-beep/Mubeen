/** استرجاع معجمي بسيط من القاعدة المعرفية مع تطبيع عربي (RAG خفيف قابل للاستبدال بالتضمينات لاحقًا). */
export function normalizeArabic(s: string) {
  return s
    .replace(/[ً-ْٰـ]/g, "")
    .replace(/[إأآٱ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/ؤ/g, "و")
    .replace(/ئ/g, "ي")
    .replace(/[^؀-ۿa-zA-Z0-9\s]/g, " ")
    .toLowerCase();
}

const STOP = new Set(["في", "من", "علي", "الي", "عن", "ما", "هل", "هو", "هي", "ان", "او", "ثم", "كيف", "لماذا", "متي", "اين", "هذا", "هذه", "ذلك", "التي", "الذي", "مع", "كل", "لا", "نعم", "انا", "انت", "اريد", "ارجو", "لو", "يا", "و"]);

export function tokens(s: string) {
  return normalizeArabic(s)
    .split(/\s+/)
    .map((t) => t.replace(/^(وال|بال|كال|فال|لل|ال)/, "").replace(/^[وفب](?=\S{3,})/, ""))
    .filter((t) => t.length > 1 && !STOP.has(t));
}

export interface KbEntry { id: string; title: string; topic: string; body: string; example: string | null; status: string; source: string }

export function retrieve(query: string, entries: KbEntry[], k = 4) {
  const q = tokens(query);
  if (!q.length) return [];
  const scored = entries.map((e) => {
    const title = tokens(e.title);
    const body = tokens(`${e.body} ${e.example ?? ""} ${e.topic}`);
    let score = 0;
    for (const t of q) {
      if (title.some((w) => w.includes(t) || t.includes(w))) score += 3;
      score += body.filter((w) => w === t || (t.length > 3 && (w.startsWith(t) || t.startsWith(w)))).length;
    }
    return { e, score };
  });
  const ranked = scored.filter((s) => s.score > 0).sort((a, b) => b.score - a.score);
  const top = ranked[0]?.score ?? 0;
  // نُبقي المداخل القوية الصلة فقط (نصف درجة أفضل مدخل على الأقل) لتقليل الإحالات الضعيفة
  return ranked.filter((s) => s.score >= top / 2).slice(0, k).map((s) => s.e);
}
