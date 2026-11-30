import type { Dimension } from "./content/types";

export const DIMENSION_IDS: Dimension[] = ["reading", "listening", "speaking", "writing", "accuracy", "interaction"];
export const DEFAULT_WEIGHTS: Record<Dimension, number> = {
  reading: 20, listening: 15, speaking: 25, writing: 20, accuracy: 10, interaction: 10,
};

export interface DimScore { dimension: Dimension; score: number | null; status: "measured" | "pending_review" | "unmeasured" }

/**
 * مؤشر مُبين للكفاية اللغوية.
 * - لا يُحتسب البعد غير المقاس صفرًا.
 * - المؤشر الكلي لا يُعرض إلا عند اكتمال الأبعاد الستة.
 * - يُعرض «مؤشر جزئي» موزون على الأبعاد المقيسة فقط مع نسبة الاكتمال (حسب الأوزان).
 */
export function computeIndex(scores: DimScore[], weights: Record<Dimension, number> = DEFAULT_WEIGHTS) {
  const totalWeight = DIMENSION_IDS.reduce((s, d) => s + (weights[d] ?? 0), 0) || 1;
  const measured = scores.filter((s) => s.status === "measured" && s.score !== null);
  const measuredWeight = measured.reduce((s, m) => s + (weights[m.dimension] ?? 0), 0);
  const weighted = measured.reduce((s, m) => s + (m.score as number) * (weights[m.dimension] ?? 0), 0);
  const complete = DIMENSION_IDS.every((d) => measured.some((m) => m.dimension === d));
  const partial = measuredWeight > 0 ? Math.round((weighted / measuredWeight) * 10) / 10 : null;
  return {
    complete,
    index: complete ? Math.round((weighted / totalWeight) * 10) / 10 : null,
    partialIndex: partial,
    coverage: Math.round((measuredWeight / totalWeight) * 100),
    measuredCount: measured.length,
    pending: scores.filter((s) => s.status === "pending_review").map((s) => s.dimension),
    unmeasured: DIMENSION_IDS.filter((d) => !scores.some((s) => s.dimension === d && s.status !== "unmeasured")),
  };
}

export function normalizeWeights(input: Partial<Record<Dimension, number>>): Record<Dimension, number> {
  const out = { ...DEFAULT_WEIGHTS };
  for (const d of DIMENSION_IDS) {
    const v = Number(input[d]);
    if (Number.isFinite(v) && v >= 0 && v <= 100) out[d] = Math.round(v);
  }
  return out;
}

/** أيام الممارسة المتتالية حتى اليوم (أو أمس إن لم يمارس اليوم بعد). المنطقة الزمنية: الرياض. */
export function computeStreak(dayKeys: string[], today: string) {
  const set = new Set(dayKeys);
  const prev = (k: string) => {
    const d = new Date(k + "T12:00:00Z");
    d.setUTCDate(d.getUTCDate() - 1);
    return d.toISOString().slice(0, 10);
  };
  let cursor = set.has(today) ? today : prev(today);
  let n = 0;
  while (set.has(cursor)) {
    n++;
    cursor = prev(cursor);
  }
  return n;
}

export function riyadhDay(date: Date = new Date()) {
  return new Date(date.getTime() + 3 * 3600 * 1000).toISOString().slice(0, 10);
}

export const LEVELS = [
  { id: "tasis", name: "تأسيس", requirement: "نقطة البداية لكل متعلم." },
  { id: "tawasul", name: "تواصل", requirement: "إكمال بصمتي القبلية + إتقان 3 وحدات + اجتياز محاكاة واحدة." },
  { id: "tamakkun", name: "تمكّن", requirement: "إتقان 8 وحدات في مسارين على الأقل + اجتياز 3 محاكاة + شاهد مجتمعي معتمد." },
  { id: "bayan", name: "بيان", requirement: "إتقان 15 وحدة + اجتياز 5 محاكاة + 3 شواهد مجتمعية معتمدة + إكمال القياس البعدي." },
  { id: "ibda", name: "إبداع", requirement: "إتقان 25 وحدة + 5 شواهد معتمدة منها شاهد من «صُنّاع البيان»." },
] as const;

export interface LevelStats {
  preDone: boolean; postDone: boolean; mastered: number; masteredTracks: number;
  simsPassed: number; evidenceApproved: number; creatorEvidence: number;
}

/** الانتقال بين المستويات مرتبط بأداء مهام لغوية حقيقية، لا بالنقاط. */
export function computeLevel(s: LevelStats) {
  const checks = [
    true,
    s.preDone && s.mastered >= 3 && s.simsPassed >= 1,
    s.mastered >= 8 && s.masteredTracks >= 2 && s.simsPassed >= 3 && s.evidenceApproved >= 1,
    s.mastered >= 15 && s.simsPassed >= 5 && s.evidenceApproved >= 3 && s.postDone,
    s.mastered >= 25 && s.evidenceApproved >= 5 && s.creatorEvidence >= 1,
  ];
  let idx = 0;
  for (let i = 1; i < checks.length; i++) {
    if (checks[i]) idx = i;
    else break;
  }
  const next = LEVELS[idx + 1];
  const progress = next ? nextLevelProgress(idx + 1, s) : [];
  return { index: idx, current: LEVELS[idx], next: next ?? null, progress };
}

function nextLevelProgress(target: number, s: LevelStats) {
  const r = (label: string, have: number, need: number) => ({ label, have: Math.min(have, need), need, done: have >= need });
  switch (target) {
    case 1: return [r("بصمتي القبلية", s.preDone ? 1 : 0, 1), r("وحدات متقنة", s.mastered, 3), r("محاكاة مجتازة", s.simsPassed, 1)];
    case 2: return [r("وحدات متقنة", s.mastered, 8), r("مسارات فيها إتقان", s.masteredTracks, 2), r("محاكاة مجتازة", s.simsPassed, 3), r("شواهد معتمدة", s.evidenceApproved, 1)];
    case 3: return [r("وحدات متقنة", s.mastered, 15), r("محاكاة مجتازة", s.simsPassed, 5), r("شواهد معتمدة", s.evidenceApproved, 3), r("القياس البعدي", s.postDone ? 1 : 0, 1)];
    case 4: return [r("وحدات متقنة", s.mastered, 25), r("شواهد معتمدة", s.evidenceApproved, 5), r("شاهد «صُنّاع البيان»", s.creatorEvidence, 1)];
    default: return [];
  }
}

/** فواصل المراجعة المتباعدة بالأيام */
export const REVIEW_STEPS = [1, 3, 7, 16, 35];
export function nextInterval(current: number, passed: boolean) {
  if (!passed) return 1;
  const i = REVIEW_STEPS.findIndex((d) => d > current);
  return i === -1 ? REVIEW_STEPS[REVIEW_STEPS.length - 1] * 2 : REVIEW_STEPS[i];
}

/** نقاط البيان: تكافئ الجهد والممارسة، ولا تحدد المستوى */
export const POINTS = {
  unit_attempt: 5, unit_mastered: 30, review_done: 10, sim_attempt: 10, sim_passed: 20,
  diagnostic: 25, word_challenge: 5, minute_challenge: 10, evidence_submitted: 15, evidence_approved: 25,
  event_registered: 5, assistant_practice: 2,
} as const;
