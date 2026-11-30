import { useEffect, useRef, useState, type FormEvent } from "react";
import { BookMarked, Flag, Mic, MicOff, Send, Trash2, Lightbulb, SpellCheck, MessageCircle, Dumbbell, AlertTriangle, Volume2 } from "lucide-react";
import { api } from "../lib/api";
import { useApi } from "../lib/useApi";
import { useDictation, useArabicVoice } from "../lib/speech";
import { Badge, Button, Card, Container, DemoNotice, ErrorBox, Input, PageHeader, Spinner, Textarea } from "../components/ui";
import { Diamond } from "../components/brand";

type Msg = { id: number; role: "user" | "assistant"; content: string; meta?: any };
const MODES = [
  { k: "chat", label: "حوار", icon: MessageCircle, ph: "حدّثني عن يومك بالفصحى، أو اسألني أي سؤال لغوي…" },
  { k: "correct", label: "صحّح نصّي", icon: SpellCheck, ph: "ألصق نصًّا قصيرًا وسأصححه مع بيان السبب…" },
  { k: "explain", label: "اشرح قاعدة", icon: Lightbulb, ph: "مثال: متى تُكتب همزة الوصل؟" },
] as const;

function Practice({ ai }: { ai: boolean }) {
  const [topic, setTopic] = useState("");
  const [res, setRes] = useState<any>(null);
  const [picks, setPicks] = useState<Record<number, number>>({});
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  return (
    <Card>
      <p className="flex items-center gap-2 font-display font-bold text-brand"><Dumbbell className="size-5" /> ولّد لي تدريبًا</p>
      <div className="mt-3 flex gap-2">
        <Input value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="موضوع: العدد والمعدود، الرسالة الرسمية…" aria-label="موضوع التدريب" />
        <Button loading={busy} disabled={topic.trim().length < 2} onClick={async () => { setBusy(true); setErr(null); setPicks({}); try { setRes(await api.post("/api/assistant/practice", { topic })); } catch (e) { setErr((e as Error).message); } finally { setBusy(false); } }}>ولّد</Button>
      </div>
      {!ai && <p className="mt-2 text-xs text-muted">يتطلب تفعيل تكامل الذكاء الاصطناعي.</p>}
      {err && <div className="mt-3"><ErrorBox message={err} /></div>}
      {res?.mode === "demo" && <div className="mt-3"><DemoNotice>{res.message}</DemoNotice></div>}
      {res?.items?.length > 0 && (
        <div className="mt-4 space-y-4">
          <Badge tone="gold">{res.notice}</Badge>
          {res.items.map((it: any, i: number) => (
            <div key={i} className="rounded-xl border border-line p-3 text-sm">
              <p className="font-semibold">{it.prompt}</p>
              <div className="mt-2 grid gap-1.5">
                {it.options.map((o: string, j: number) => {
                  const chosen = picks[i] === j;
                  const show = picks[i] !== undefined;
                  return <button key={j} disabled={show} onClick={() => setPicks({ ...picks, [i]: j })} className={`rounded-lg border px-3 py-2 text-start ${show && j === it.answer ? "border-success bg-[#eaf5ee]" : chosen ? "border-danger bg-[#fbeceb]" : "border-line"}`}>{o}</button>;
                })}
              </div>
              {picks[i] !== undefined && <p className="mt-2 text-muted">{it.explain}</p>}
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}

export default function Assistant() {
  const hist = useApi<{ messages: Msg[]; ai: boolean }>("/api/assistant/history");
  const patterns = useApi<{ patterns: { reason: string; n: number; example: string }[] }>("/api/assistant/patterns");
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [text, setText] = useState("");
  const [mode, setMode] = useState<(typeof MODES)[number]["k"]>("chat");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [flagged, setFlagged] = useState<Record<number, boolean>>({});
  const endRef = useRef<HTMLDivElement>(null);
  const dict = useDictation((t) => setText((x) => (x ? x + " " : "") + t));
  const voice = useArabicVoice();

  useEffect(() => { if (hist.data) setMsgs(hist.data.messages); }, [hist.data]);
  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" }); }, [msgs, busy]);

  const send = async (e?: FormEvent) => {
    e?.preventDefault();
    if (!text.trim() || busy) return;
    const content = text.trim();
    setText("");
    setErr(null);
    setMsgs((m) => [...m, { id: Date.now(), role: "user", content }]);
    setBusy(true);
    try {
      const r = await api.post("/api/assistant/chat", { message: content, mode });
      setMsgs((m) => [...m, { id: r.id, role: "assistant", content: r.reply, meta: r }]);
      patterns.reload();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  if (hist.loading && !hist.data) return <Spinner />;
  const ai = hist.data?.ai ?? false;
  const cur = MODES.find((m) => m.k === mode)!;

  return (
    <Container className="py-8">
      <PageHeader eyebrow="الرفيق اللغوي الذكي" title="تحدث مع مُبين" lead="حاور، واطلب التصحيح المفسّر، واسأل عن القواعد. يُظهر مُبين المصادر الداعمة من القاعدة المعرفية، ويحيل غير المؤكد إلى محكّم بشري." actions={msgs.length > 0 && <Button variant="ghost" onClick={async () => { await api.del("/api/assistant/history"); setMsgs([]); }}><Trash2 className="size-4" /> مسح المحادثة</Button>} />
      {!ai && <div className="mb-6"><DemoNotice><b>وضع تجريبي:</b> لم يُفعَّل تكامل الذكاء الاصطناعي في هذه البيئة. يعرض مُبين الآن مداخل مطابقة من القاعدة المعرفية فقط، دون توليد أو تصحيح ذكي. لا تُعدّ هذه الردود تحليلًا لغويًا لنصك.</DemoNotice></div>}
      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <Card className="flex min-h-[60vh] flex-col p-0 sm:p-0">
          <div className="flex gap-2 overflow-x-auto border-b border-line p-3">
            {MODES.map((m) => (
              <button key={m.k} onClick={() => setMode(m.k)} className={`flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold ${mode === m.k ? "bg-brand text-white" : "bg-brand-50 text-brand"}`}><m.icon className="size-4" /> {m.label}</button>
            ))}
          </div>
          <div className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-5" aria-live="polite">
            {msgs.length === 0 && (
              <div className="py-10 text-center text-muted">
                <Diamond className="mx-auto size-4 text-gold" />
                <p className="mt-3 font-display text-lg text-brand">أهلًا بك! بمَ تحب أن نبدأ؟</p>
                <div className="mt-4 flex flex-wrap justify-center gap-2 text-sm">
                  {["ما الفرق بين التاء المربوطة والهاء؟", "صحّح: إن الطلابُ مجتهدون", "كيف أعتذر عن التأخر في اجتماع رسمي؟"].map((s) => (
                    <button key={s} onClick={() => setText(s)} className="rounded-full border border-line px-3 py-1.5 hover:border-brand/40">{s}</button>
                  ))}
                </div>
              </div>
            )}
            {msgs.map((m) => (
              <div key={m.id} className={`flex ${m.role === "user" ? "justify-start" : "justify-end"}`}>
                <div className={`max-w-[90%] rounded-2xl px-4 py-3 ${m.role === "user" ? "rounded-tr-sm bg-brand text-white" : "rounded-tl-sm border border-line bg-white"}`}>
                  <p className="whitespace-pre-line leading-8">{m.content}</p>
                  {m.role === "assistant" && m.meta && (
                    <div className="mt-3 space-y-3 text-sm">
                      {m.meta.corrections?.length > 0 && (
                        <ul className="space-y-2">
                          {m.meta.corrections.map((c: any, i: number) => (
                            <li key={i} className="rounded-xl bg-ivory p-2.5">
                              <span className="line-through decoration-danger">{c.original}</span> ← <b className="text-success">{c.corrected}</b>{" "}
                              <Badge tone={c.kind === "style" ? "muted" : "danger"}>{c.kind === "style" ? "اختلاف أسلوبي مقبول" : "خطأ لغوي"}</Badge>
                              <p className="mt-1 text-muted">{c.reason}</p>
                            </li>
                          ))}
                        </ul>
                      )}
                      {m.meta.alternatives?.length > 0 && <div><p className="font-semibold text-brand">بدائل تعبيرية:</p><ul className="list-disc ps-5 text-muted">{m.meta.alternatives.map((a: string) => <li key={a}>{a}</li>)}</ul></div>}
                      {m.meta.practice_prompt && <p className="rounded-xl border border-dashed border-gold p-2.5"><b className="text-gold-ink">جرّب بنفسك:</b> {m.meta.practice_prompt}</p>}
                      {m.meta.sources?.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {m.meta.sources.map((s: any) => (
                            <span key={s.id} className="inline-flex items-center gap-1 rounded-full bg-gold-50 px-2.5 py-0.5 text-xs text-gold-ink" title={s.source}><BookMarked className="size-3" /> {s.title}{s.status !== "reviewed" && " (مدخل تجريبي)"}</span>
                          ))}
                        </div>
                      )}
                      {m.meta.needs_human_review && <p className="flex items-center gap-1.5 text-xs text-gold-ink"><AlertTriangle className="size-3.5" /> أُحيلت هذه الإجابة إلى محكّم بشري لأن الحكم غير مؤكد.</p>}
                      <div className="flex items-center gap-3 border-t border-line pt-2 text-xs">
                        {m.meta.mode === "ai" ? <span className="text-muted">مولّد بالذكاء الاصطناعي — قد يخطئ</span> : <span className="text-muted">وضع تجريبي — استرجاع من القاعدة المعرفية</span>}
                        {voice.voice && <button onClick={() => voice.speak(m.content)} className="text-brand" aria-label="استمع إلى الرد"><Volume2 className="size-3.5" /></button>}
                        <button disabled={flagged[m.id]} onClick={async () => { const reason = prompt("ما الذي تراه غير دقيق؟"); if (reason && reason.trim().length >= 3) { await api.post("/api/assistant/flag", { messageId: m.id, reason }); setFlagged({ ...flagged, [m.id]: true }); } }} className="ms-auto flex items-center gap-1 text-muted hover:text-danger">
                          <Flag className="size-3.5" /> {flagged[m.id] ? "أُرسل للمراجعة" : "أبلغ عن خطأ"}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ))}
            {busy && <div className="flex justify-end"><div className="rounded-2xl border border-line bg-white px-4 py-3 text-sm text-muted">مُبين يكتب…</div></div>}
            <div ref={endRef} />
          </div>
          {err && <div className="px-4"><ErrorBox message={err} /></div>}
          <form onSubmit={send} className="flex items-end gap-2 border-t border-line p-3">
            <Textarea rows={2} value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }} placeholder={cur.ph} aria-label="رسالتك إلى مُبين" className="min-h-12 flex-1 resize-none" />
            {dict.supported && <Button type="button" variant={dict.listening ? "danger" : "outline"} onClick={dict.toggle} aria-label={dict.listening ? "إيقاف الإدخال الصوتي" : "إدخال صوتي"} className="px-3">{dict.listening ? <MicOff className="size-5" /> : <Mic className="size-5" />}</Button>}
            <Button type="submit" loading={busy} disabled={!text.trim()} className="px-4" aria-label="إرسال"><Send className="size-5" /></Button>
          </form>
        </Card>
        <div className="space-y-6">
          <Card>
            <p className="font-display font-bold text-brand">أخطاؤك المتكررة</p>
            {patterns.data?.patterns.length ? (
              <ul className="mt-3 space-y-2 text-sm">{patterns.data.patterns.map((p) => <li key={p.reason} className="rounded-xl bg-ivory p-2.5"><div className="flex items-center justify-between gap-2"><span className="font-semibold">{p.reason}</span><Badge tone="danger">{p.n}×</Badge></div><p className="mt-1 text-xs text-muted">{p.example}</p></li>)}</ul>
            ) : <p className="mt-2 text-sm text-muted">تظهر هنا الأخطاء التي يرصدها مُبين في نصوصك بعد التصحيح{!ai && " (عند تفعيل الذكاء الاصطناعي)"}.</p>}
          </Card>
          <Practice ai={ai} />
          <Card className="text-sm leading-7 text-muted">
            <p className="font-display font-bold text-brand">مبادئ مُبين</p>
            <ul className="mt-2 space-y-1.5">
              {["يشرح ويرشد ولا يكتب عنك المهام التقويمية.", "يميّز الخطأ من الاختلاف الأسلوبي المقبول.", "يحترم اللهجات بوصفها تنوعًا ثقافيًا.", "لا يختلق شواهد أو نصوصًا أو أحاديث.", "يُظهر مصادره ويحيل غير المؤكد إلى محكّم."].map((t) => <li key={t} className="flex gap-2"><Diamond className="mt-2.5 size-2 shrink-0 text-gold" />{t}</li>)}
            </ul>
          </Card>
        </div>
      </div>
    </Container>
  );
}
