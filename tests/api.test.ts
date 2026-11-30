import { beforeAll, afterAll, describe, expect, it } from "vitest";
import { openDb, migrate, type Db } from "../server/db";
import { seed } from "../server/seed";
import { createApp } from "../server/app";
import { FORMS } from "../server/content/diagnostic";

let db: Db;
let app: ReturnType<typeof createApp>;

class Client {
  cookie = "";
  async req(method: string, path: string, body?: unknown, raw?: FormData) {
    const headers: Record<string, string> = { "x-mubeen": "1" };
    if (this.cookie) headers.cookie = this.cookie;
    if (body !== undefined) headers["content-type"] = "application/json";
    const res = await app.request(path, { method, headers, body: raw ?? (body !== undefined ? JSON.stringify(body) : undefined) });
    const set = res.headers.get("set-cookie");
    if (set) this.cookie = set.split(";")[0];
    const ct = res.headers.get("content-type") ?? "";
    const data = ct.includes("json") ? await res.json() : await res.text();
    return { status: res.status, data: data as any };
  }
  get = (p: string) => this.req("GET", p);
  post = (p: string, b?: unknown) => this.req("POST", p, b ?? {});
  put = (p: string, b: unknown) => this.req("PUT", p, b);
  del = (p: string, b?: unknown) => this.req("DELETE", p, b);
}

async function register(name: string, email: string) {
  const c = new Client();
  const r = await c.post("/api/auth/register", { name, email, password: "kalimat-sir-123", consent: true });
  expect(r.status).toBe(200);
  return c;
}

beforeAll(async () => {
  process.env.MUBEEN_ADMIN_EMAILS = "admin@mubeen.test";
  delete process.env.ANTHROPIC_API_KEY;
  db = await openDb({ memory: true });
  await migrate(db);
  await seed(db);
  await seed(db); // idempotent
  app = createApp(db);
});
afterAll(async () => db?.close());

describe("الحساب والأمان", () => {
  it("يرفض الطلبات المغيّرة دون ترويسة الواجهة (CSRF)", async () => {
    const res = await app.request("/api/auth/login", { method: "POST", body: "{}", headers: { "content-type": "application/json" } });
    expect(res.status).toBe(403);
  });
  it("يسجل ويحفظ الجلسة ويمنع التكرار", async () => {
    const c = await register("ليلى", "laila@mubeen.test");
    const me = await c.get("/api/me");
    expect(me.data.user.role).toBe("learner");
    expect(me.data.ai).toBe(false);
    const dup = await new Client().post("/api/auth/register", { name: "ليلى", email: "laila@mubeen.test", password: "kalimat-sir-123", consent: true });
    expect(dup.status).toBe(409);
    const bad = await new Client().post("/api/auth/login", { email: "laila@mubeen.test", password: "wrong-password" });
    expect(bad.status).toBe(401);
  });
  it("يمنع المتعلم من لوحات الإدارة", async () => {
    const c = await register("خالد", "khalid@mubeen.test");
    expect((await c.get("/api/admin/users")).status).toBe(403);
    expect((await c.get("/api/admin/impact")).status).toBe(403);
  });
});

describe("رحلة المتعلم الكاملة", () => {
  const c = new Client();
  let aid = "";

  it("التسجيل والانضمام", async () => {
    await c.post("/api/auth/register", { name: "سارة", email: "sara@mubeen.test", password: "kalimat-sir-123", consent: true });
    const r = await c.put("/api/profile", { age_group: "18-21", education: "undergrad", goals: ["writing"], confidence: 3, skills: ["writing"], daily_minutes: 10, interests: ["الأدب"] });
    expect(r.status).toBe(200);
    expect(r.data.recommended.track).toBe("baligh");
  });

  it("بصمتي: لا تُرسل مفاتيح الإجابة، والتصحيح في الخادم، ولا تُحتسب الأبعاد غير المقاسة صفرًا", async () => {
    const s = await c.post("/api/diagnostic/start", { kind: "pre" });
    expect(s.status).toBe(200);
    aid = s.data.id;
    expect(JSON.stringify(s.data.form)).not.toContain('"answer"');
    const A = FORMS.A;
    const all = (items: { id: string; answer: number }[]) => Object.fromEntries(items.map((i) => [i.id, i.answer]));
    const r1 = await c.post(`/api/diagnostic/${aid}/section`, { dimension: "reading", answers: all(A.reading.items) });
    expect(r1.data.score).toBe(100);
    const wrong = Object.fromEntries(A.accuracy.map((i) => [i.id, (i.answer + 1) % 4]));
    expect((await c.post(`/api/diagnostic/${aid}/section`, { dimension: "accuracy", answers: wrong })).data.score).toBe(0);
    await c.post(`/api/diagnostic/${aid}/section`, { dimension: "interaction", answers: all(A.interaction) });
    await c.post(`/api/diagnostic/${aid}/unmeasured`, { dimension: "listening", reason: "لا يتوفر صوت عربي" });
    const w = await c.post(`/api/diagnostic/${aid}/writing`, { text: "أقترح أن نؤسس ناديًا للحوار بالفصحى في الجامعة، يلتقي أعضاؤه مرة كل أسبوع لمناقشة كتاب أو قضية؛ لأن الممارسة المنتظمة تبني الثقة، ولأن النقاش يوسّع المعجم." });
    expect(w.data.status).toBe("pending_review");
    // التحدث يتطلب موافقة صريحة
    const fd = new FormData();
    fd.append("audio", new Blob([new Uint8Array([1, 2, 3])], { type: "audio/webm" }), "a.webm");
    expect((await c.req("POST", `/api/diagnostic/${aid}/speaking`, undefined, fd)).status).toBe(403);
    await c.post("/api/consents", { kind: "voice_recording", granted: true });
    const fd2 = new FormData();
    fd2.append("audio", new Blob([new Uint8Array([1, 2, 3])], { type: "audio/webm" }), "a.webm");
    expect((await c.req("POST", `/api/diagnostic/${aid}/speaking`, undefined, fd2)).status).toBe(200);
    expect((await c.post(`/api/diagnostic/${aid}/complete`)).status).toBe(200);
    const rep = await c.get(`/api/diagnostic/${aid}/report`);
    expect(rep.data.index.complete).toBe(false);
    expect(rep.data.index.index).toBeNull();
    expect(rep.data.index.unmeasured).toContain("listening");
    expect(rep.data.index.pending).toEqual(expect.arrayContaining(["writing", "speaking"]));
    // المؤشر الجزئي على الأبعاد المقيسة فقط: قراءة 100 (20) + سلامة 0 (10) + تفاعل 100 (10) = 75
    expect(rep.data.index.partialIndex).toBe(75);
    expect(rep.data.recommended.track).toBe("baligh");
  });

  it("الوحدة: تصحيح خادمي، إعادة المحاولة حتى الإتقان، وجدولة المراجعة", async () => {
    const u = await c.get("/api/units/baligh-01");
    expect(u.status).toBe(200);
    expect(JSON.stringify(u.data.unit.content.exercises)).not.toContain('"answer"');
    const fail = await c.post("/api/units/baligh-01/submit", { answers: {}, seconds: 120 });
    expect(fail.data.passed).toBe(false);
    const { BALIGH_UNITS } = await import("../server/content/units-baligh");
    const answers: Record<string, unknown> = {};
    for (const e of BALIGH_UNITS[0].content.exercises) {
      if (e.type === "mcq") answers[e.id] = e.answer;
      if (e.type === "order") answers[e.id] = e.tokens;
    }
    const pass = await c.post("/api/units/baligh-01/submit", { answers, seconds: 300 });
    expect(pass.data.passed).toBe(true);
    expect(pass.data.newlyMastered).toBe(true);
    expect(pass.data.nextReviewDays).toBe(1);
  });

  it("المساعد في الوضع التجريبي يسترجع من القاعدة المعرفية ويُظهر المصادر دون ادعاء ذكاء", async () => {
    const r = await c.post("/api/assistant/chat", { message: "متى تكون همزة الوصل؟" });
    expect(r.status).toBe(200);
    expect(r.data.mode).toBe("demo");
    expect(r.data.reply).toContain("الوضع التجريبي");
    expect(r.data.sources.map((s: { id: string }) => s.id)).toContain("kb-hamza-wasl");
  });

  it("المحاكاة التجريبية تعتمد التقويم الذاتي المعلَن", async () => {
    const s = await c.post("/api/sims/job-interview/start");
    expect(s.data.mode).toBe("demo");
    const t = await c.post(`/api/sims/attempt/${s.data.id}/turn`, { text: "أنا سارة، أدرس الإعلام، وأهتم بالاتصال المؤسسي." });
    expect(t.data.transcript.length).toBe(3);
    const ev = await c.post(`/api/sims/attempt/${s.data.id}/evaluate`, { selfChecks: { clarity: true, register: true, accuracy: true, interaction: false } });
    expect(ev.data.evaluation.method).toBe("self");
    expect(ev.data.passed).toBe(true);
  });

  it("لوحة المتعلم تعكس البيانات الفعلية", async () => {
    const d = await c.get("/api/dashboard");
    expect(d.status).toBe(200);
    expect(d.data.overall.mastered).toBe(1);
    expect(d.data.overall.total).toBe(15);
    expect(d.data.points).toBeGreaterThan(0);
    expect(d.data.badges.streak).toBe(1);
    expect(d.data.level.current.name).toBe("تأسيس");
    expect(d.data.track.id).toBe("baligh");
  });

  it("التقدم محفوظ بعد الخروج والدخول", async () => {
    await c.post("/api/auth/logout");
    expect((await c.get("/api/dashboard")).status).toBe(401);
    await c.post("/api/auth/login", { email: "sara@mubeen.test", password: "kalimat-sir-123" });
    const d = await c.get("/api/dashboard");
    expect(d.data.overall.mastered).toBe(1);
  });

  it("الشاهد المجتمعي ومراجعة الميسّر وربطها برحلة المتعلم", async () => {
    const fd = new FormData();
    fd.append("task_id", "t01");
    fd.append("body", "عرّفت بنفسي في أول لقاء للمجموعة بالفصحى، وتحدثت عن اهتمامي بالأدب وسببه.");
    fd.append("share_consent", "false");
    const e = await c.req("POST", "/api/evidence", undefined, fd);
    expect(e.status).toBe(200);

    const admin = await register("المدير", "admin@mubeen.test");
    const fac = await register("الميسّر", "fac@mubeen.test");
    const users = await admin.get("/api/admin/users");
    const facId = users.data.users.find((x: { email: string }) => x.email === "fac@mubeen.test").id;
    await admin.put(`/api/admin/users/${facId}/role`, { role: "facilitator" });
    await fac.post("/api/admin/groups", { program_id: "majalis", name: "مجلس الأدب" });
    const f1 = await fac.get("/api/admin/facilitation");
    expect(f1.data.evidence.length).toBe(0); // لا يرى شواهد غير أعضاء مجموعته
    const gid = f1.data.groups[0].id;
    expect((await fac.post(`/api/admin/groups/${gid}/members`, { email: "sara@mubeen.test" })).status).toBe(200);
    const f2 = await fac.get("/api/admin/facilitation");
    expect(f2.data.evidence.length).toBe(1);
    const rv = await fac.post(`/api/admin/evidence/${e.data.id}/review`, { status: "approved", rating: 5, feedback: "تعريف واضح ومنظم، أحسنتِ الربط بالسبب." });
    expect(rv.status).toBe(200);
    const port = await c.get("/api/portfolio");
    expect(port.data.evidence[0].status).toBe("approved");
    expect(port.data.badges.find((b: { id: string }) => b.id === "community").earned).toBe(true);
    expect((await c.post(`/api/facilitators/${facId}/rate`, { rating: 5 })).status).toBe(200);
  });

  it("أوزان المؤشر قابلة للتعديل ويجب أن يكون مجموعها 100", async () => {
    const admin = new Client();
    await admin.post("/api/auth/login", { email: "admin@mubeen.test", password: "kalimat-sir-123" });
    expect((await admin.put("/api/admin/settings/weights", { weights: { reading: 50, listening: 15, speaking: 25, writing: 20, accuracy: 10, interaction: 10 } })).status).toBe(400);
    expect((await admin.put("/api/admin/settings/weights", { weights: { reading: 25, listening: 10, speaking: 25, writing: 20, accuracy: 10, interaction: 10 } })).status).toBe(200);
  });

  it("المحكّم يقيّم التعبير الكتابي والشفهي فيكتمل البعد", async () => {
    const admin = new Client();
    await admin.post("/api/auth/login", { email: "admin@mubeen.test", password: "kalimat-sir-123" });
    const q = await admin.get("/api/admin/review");
    expect(q.data.pending.length).toBeGreaterThanOrEqual(2);
    expect((await admin.post("/api/admin/review/score", { assessmentId: aid, dimension: "writing", score: 72, note: "فكرة واضحة وتحتاج إلى ربط أدق." })).status).toBe(200);
    const rep = await c.get(`/api/diagnostic/${aid}/report`);
    expect(rep.data.scores.find((s: { dimension: string }) => s.dimension === "writing").method).toBe("human");
  });

  it("مؤشرات الأثر من البيانات الفعلية، وتقارير الشركاء مجمعة ومحجوبة للخلايا الصغيرة", async () => {
    const admin = new Client();
    await admin.post("/api/auth/login", { email: "admin@mubeen.test", password: "kalimat-sir-123" });
    const imp = await admin.get("/api/admin/impact");
    expect(imp.data.kpis.community.approvedEvidence).toBe(1);
    expect(imp.data.targets.note).toContain("ليست إنجازات");
    const partner = await register("شريك", "partner@mubeen.test");
    const users = await admin.get("/api/admin/users");
    const pid = users.data.users.find((x: { email: string }) => x.email === "partner@mubeen.test").id;
    await admin.put(`/api/admin/users/${pid}/role`, { role: "partner", programs: ["majalis"] });
    const rep = await partner.get("/api/admin/partner");
    expect(rep.data.report.learners).toBeNull(); // 1 < 5 → محجوب
    expect((await partner.get("/api/admin/users")).status).toBe(403);
  });

  it("الخصوصية: تصدير البيانات وحذف التسجيل والحساب", async () => {
    const exp = await c.get("/api/privacy/export");
    expect(exp.data.account[0].email).toBe("sara@mubeen.test");
    const recs = await c.get("/api/recordings");
    expect(recs.data.recordings.length).toBe(1);
    expect((await c.del(`/api/recordings/${recs.data.recordings[0].id}`)).status).toBe(200);
    expect((await c.del("/api/account", { password: "wrong" })).status).toBe(401);
    expect((await c.del("/api/account", { password: "kalimat-sir-123" })).status).toBe(200);
    const [{ n }] = await db.query<{ n: number }>(`select count(*)::int as n from evidence`);
    expect(n).toBe(0);
  });
});
