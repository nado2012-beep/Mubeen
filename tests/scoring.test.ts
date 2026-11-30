import { describe, expect, it } from "vitest";
import { computeIndex, computeLevel, computeStreak, nextInterval, normalizeWeights } from "../server/scoring";
import { retrieve, normalizeArabic } from "../server/rag";
import { KB } from "../server/content/kb";
import { SEED_UNITS } from "../server/seed";
import { FORMS } from "../server/content/diagnostic";
import { SCENARIOS } from "../server/content/scenarios";

describe("مؤشر مُبين", () => {
  it("لا يحتسب المؤشر الكلي إلا عند اكتمال الأبعاد الستة", () => {
    const r = computeIndex([{ dimension: "reading", score: 80, status: "measured" }, { dimension: "speaking", score: null, status: "pending_review" }]);
    expect(r.complete).toBe(false);
    expect(r.index).toBeNull();
    expect(r.partialIndex).toBe(80);
    expect(r.coverage).toBe(20);
  });
  it("يحسب المؤشر الموزون عند الاكتمال", () => {
    const all = (["reading", "listening", "speaking", "writing", "accuracy", "interaction"] as const).map((d) => ({ dimension: d, score: 50, status: "measured" as const }));
    all[2].score = 100; // التعبير الشفهي وزنه 25
    expect(computeIndex(all).index).toBe(62.5);
  });
  it("يطبّع الأوزان ويرفض القيم الشاذة", () => {
    expect(normalizeWeights({ reading: 500 as number }).reading).toBe(20);
  });
});

describe("السلسلة والمستويات والمراجعة", () => {
  it("يحسب أيام الممارسة المتتالية", () => {
    expect(computeStreak(["2026-11-27", "2026-11-28", "2026-11-29"], "2026-11-29")).toBe(3);
    expect(computeStreak(["2026-11-27", "2026-11-28"], "2026-11-29")).toBe(2);
    expect(computeStreak(["2026-11-25"], "2026-11-29")).toBe(0);
  });
  it("الانتقال بين المستويات بالمهام لا بالنقاط", () => {
    const base = { preDone: true, postDone: false, mastered: 3, masteredTracks: 1, simsPassed: 0, evidenceApproved: 0, creatorEvidence: 0 };
    expect(computeLevel(base).current.name).toBe("تأسيس");
    expect(computeLevel({ ...base, simsPassed: 1 }).current.name).toBe("تواصل");
  });
  it("يزيد فاصل المراجعة عند النجاح ويعيده عند الإخفاق", () => {
    expect(nextInterval(0, true)).toBe(1);
    expect(nextInterval(1, true)).toBe(3);
    expect(nextInterval(7, false)).toBe(1);
  });
});

describe("سلامة المحتوى", () => {
  it("كل وحدة تتضمن عناصر الدورة التعليمية التسعة وإجابات صالحة", () => {
    expect(SEED_UNITS.length).toBe(15);
    const ids = new Set<string>();
    for (const u of SEED_UNITS) {
      expect(u.objective.length).toBeGreaterThan(20);
      expect(u.content.explain.length).toBeGreaterThan(0);
      expect(u.content.exercises.length).toBeGreaterThanOrEqual(4);
      expect(SCENARIOS.some((s) => s.id === u.content.simulation.scenarioId)).toBe(true);
      expect(u.content.task.steps.length).toBeGreaterThan(0);
      expect(u.minutes).toBeGreaterThanOrEqual(5);
      expect(u.minutes).toBeLessThanOrEqual(15);
      for (const e of u.content.exercises) {
        expect(ids.has(e.id)).toBe(false);
        ids.add(e.id);
        if (e.type === "mcq") expect(e.answer).toBeLessThan(e.options.length);
      }
    }
  });
  it("النموذجان القبلي والبعدي متوازيان في البنية", () => {
    for (const k of ["accuracy", "interaction"] as const) expect(FORMS.A[k].length).toBe(FORMS.B[k].length);
    expect(FORMS.A.reading.items.length).toBe(FORMS.B.reading.items.length);
  });
  it("عشرة مواقف محاكاة بمحكات واضحة", () => {
    expect(SCENARIOS.length).toBe(10);
    for (const s of SCENARIOS) expect(s.criteria.length).toBeGreaterThanOrEqual(3);
  });
});

describe("الاسترجاع من القاعدة المعرفية", () => {
  it("يطبّع النص العربي", () => {
    expect(normalizeArabic("إِسْتِخْدَامُ")).toBe("استخدام");
  });
  it("يسترجع المدخل المناسب", () => {
    const kb = KB.map((k) => ({ ...k, status: "pilot", source: "x" }));
    expect(retrieve("كيف أكتب التاء المربوطة", kb)[0].id).toBe("kb-ta-marbuta");
    expect(retrieve("ما الفرق بين هام ومهم", kb)[0].id).toBe("kb-ham-muhim");
  });
});
