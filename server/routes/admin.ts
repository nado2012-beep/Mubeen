import type { Hono } from "hono";
import { z } from "zod";
import { one } from "../db";
import { HttpError, requireRole, ROLES, type AppEnv } from "../auth";
import { body, logActivity } from "../util";
import { DEFAULT_WEIGHTS, DIMENSION_IDS, normalizeWeights, computeIndex, POINTS } from "../scoring";
import { loadScores } from "./learner";
import { getSetting } from "../util";

const exerciseSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("mcq"), id: z.string().min(1), prompt: z.string().min(2), options: z.array(z.string().min(1)).min(2).max(6), answer: z.number().int().min(0), explain: z.string() }),
  z.object({ type: z.literal("order"), id: z.string().min(1), prompt: z.string().min(2), tokens: z.array(z.string().min(1)).min(2).max(12), explain: z.string() }),
  z.object({ type: z.literal("open"), id: z.string().min(1), prompt: z.string().min(2), rubric: z.array(z.string()).min(1) }),
]);
const unitContentSchema = z.object({
  model: z.object({ title: z.string(), kind: z.enum(["dialogue", "text", "pairs"]), lines: z.array(z.object({ speaker: z.string(), text: z.string() })).optional(), text: z.string().optional(), pairs: z.array(z.object({ a: z.string(), b: z.string(), note: z.string() })).optional() }),
  explain: z.array(z.object({ title: z.string(), body: z.string(), example: z.string().optional() })).min(1),
  exercises: z.array(exerciseSchema).min(1),
  simulation: z.object({ scenarioId: z.string(), note: z.string() }),
  task: z.object({ title: z.string(), steps: z.array(z.string()).min(1) }),
});

/** حجب الخلايا الصغيرة في تقارير الشركاء لحماية الأفراد */
const K_ANON = 5;
const suppress = (n: number) => (n > 0 && n < K_ANON ? null : n);

export async function impactKpis(db: AppEnv["Variables"]["db"], programIds?: string[]) {
  const scoped = programIds && programIds.length > 0;
  // نطاق المستفيدين: الكل، أو أعضاء مجموعات برامج الشريك ومسجلو أنشطتها
  const scopeSql = scoped
    ? `(select m.user_id from group_members m join groups g on g.id=m.group_id where g.program_id = any($1)
        union select r.user_id from event_registrations r join events e on e.id=r.event_id where e.program_id = any($1))`
    : `(select id as user_id from users where role='learner')`;
  const p = scoped ? [programIds] : [];
  const q = async <T>(sql: string) => (await db.query<T>(sql, p))[0];
  const learners = await q<{ n: number }>(`select count(*)::int as n from ${scopeSql} s`);
  const active30 = await q<{ n: number }>(`select count(distinct a.user_id)::int as n from activity_log a where a.user_id in ${scopeSql} and a.created_at > now() - interval '30 days'`);
  const [units] = await db.query<{ total: number }>(`select count(*)::int as total from units where status in ('pilot','approved') and track_id in (select id from tracks where status='active')`);
  const completion = await q<{ completers: number; started: number }>(
    `select count(*) filter (where m >= greatest(1, round($T * 0.75)))::int as completers, count(*) filter (where m > 0 or s > 0)::int as started from (
       select s.user_id, (select count(*) from unit_progress p where p.user_id=s.user_id and p.status='mastered') as m,
         (select count(*) from unit_progress p where p.user_id=s.user_id) as s
       from ${scopeSql} s) t`.replace("$T", String(units.total)));
  const mastered = await q<{ n: number }>(`select count(*)::int as n from unit_progress where status='mastered' and user_id in ${scopeSql}`);
  const pre = await q<{ n: number }>(`select count(distinct user_id)::int as n from assessments where kind='pre' and status='completed' and user_id in ${scopeSql}`);
  const post = await q<{ n: number }>(`select count(distinct user_id)::int as n from assessments where kind='post' and status='completed' and user_id in ${scopeSql}`);
  const community = await q<{ participants: number; approved: number; eight: number; registrations: number }>(
    `select count(distinct user_id)::int as participants,
            count(*) filter (where status='approved')::int as approved,
            (select count(*)::int from (select user_id from evidence where status='approved' and user_id in ${scopeSql} group by user_id having count(*) >= 8) x) as eight,
            (select count(*)::int from event_registrations where status <> 'cancelled' and user_id in ${scopeSql}) as registrations
     from evidence where user_id in ${scopeSql}`);
  const hours = await q<{ verified: string | null; total: string | null }>(`select sum(hours) filter (where verified_by is not null) as verified, sum(hours) as total from volunteer_hours where user_id in ${scopeSql}`);
  const satisfaction = await q<{ avg: string | null; n: number; satisfied: number }>(
    `select avg(score) as avg, count(*)::int as n, count(*) filter (where score >= 4)::int as satisfied from (select distinct on (user_id) user_id, score from surveys where user_id in ${scopeSql} order by user_id, created_at desc) s`);
  const [resources] = await db.query<{ verified: number; total: number }>(`select count(*) filter (where review_status='verified')::int as verified, count(*)::int as total from resources`);
  // الاستمرارية: من أتقن 75% ثم مارس بعد 60 يومًا من آخر إتقان
  const retention = await q<{ eligible: number; retained: number }>(
    `select count(*)::int as eligible, count(*) filter (where exists (select 1 from activity_log a where a.user_id=t.user_id and a.created_at > t.last_m + interval '60 days'))::int as retained
     from (select user_id, max(mastered_at) as last_m from unit_progress where status='mastered' and user_id in ${scopeSql} group by user_id having max(mastered_at) < now() - interval '60 days') t`);
  return {
    learners: learners.n, active30: active30.n,
    completion: { completers: completion.completers, started: completion.started, totalUnits: units.total },
    masteredUnits: mastered.n, preAssessed: pre.n, postAssessed: post.n,
    community: { participants: community.participants, approvedEvidence: community.approved, eightTasks: community.eight, registrations: community.registrations },
    volunteerHours: { verified: Number(hours.verified ?? 0), logged: Number(hours.total ?? 0) },
    satisfaction: { avg: satisfaction.avg === null ? null : Math.round(Number(satisfaction.avg) * 10) / 10, responses: satisfaction.n, satisfied: satisfaction.satisfied },
    resources,
    retention,
  };
}

async function progressStats(db: AppEnv["Variables"]["db"], userIds?: string[]) {
  const weights = await getSetting(db, "index_weights", DEFAULT_WEIGHTS);
  const pairs = await db.query<{ user_id: string; pre: string; post: string }>(
    `select a.user_id, a.id as pre, b.id as post from assessments a join assessments b on b.user_id=a.user_id and b.kind='post' and b.status='completed'
     where a.kind='pre' and a.status='completed' ${userIds ? "and a.user_id = any($1)" : ""}`, userIds ? [userIds] : []);
  const deltas: Record<string, number[]> = Object.fromEntries(DIMENSION_IDS.map((d) => [d, []]));
  const indexDeltas: number[] = [];
  for (const p of pairs) {
    const a = await loadScores(db, p.pre);
    const b = await loadScores(db, p.post);
    for (const d of DIMENSION_IDS) {
      const x = a.find((s) => s.dimension === d), y = b.find((s) => s.dimension === d);
      if (x?.status === "measured" && y?.status === "measured" && x.score !== null && y.score !== null) deltas[d].push(y.score - x.score);
    }
    const ia = computeIndex(a, weights), ib = computeIndex(b, weights);
    if (ia.complete && ib.complete) indexDeltas.push((ib.index as number) - (ia.index as number));
  }
  const avg = (xs: number[]) => (xs.length ? Math.round((xs.reduce((s, x) => s + x, 0) / xs.length) * 10) / 10 : null);
  return {
    pairs: pairs.length,
    byDimension: DIMENSION_IDS.map((d) => ({ dimension: d, n: deltas[d].length, avgDelta: avg(deltas[d]) })),
    index: { n: indexDeltas.length, avgDelta: avg(indexDeltas) },
    note: "فروق وصفية بين قياس قبلي وبعدي بنموذجين متوازيين غير محكّمين؛ لا تدل على أثر سببي.",
  };
}

export function registerAdmin(app: Hono<AppEnv>) {
  // ——— مدير المنصة ———
  app.get("/api/admin/users", async (c) => {
    requireRole(c);
    const users = await c.get("db").query(
      `select u.id, u.name, u.email, u.role, u.created_at, u.last_seen_at,
        (select array_agg(program_id) from partner_programs pp where pp.user_id=u.id) as programs
       from users u order by u.created_at desc limit 500`);
    return c.json({ users, roles: ROLES });
  });

  app.put("/api/admin/users/:id/role", async (c) => {
    const me = requireRole(c);
    const b = await body(c, z.object({ role: z.enum(ROLES as [string, ...string[]]), programs: z.array(z.string()).optional() }));
    if (c.req.param("id") === me.id && b.role !== "admin") throw new HttpError(400, "لا يمكنك إزالة صلاحية المدير عن حسابك.");
    const db = c.get("db");
    await db.query(`update users set role=$2 where id=$1`, [c.req.param("id"), b.role]);
    if (b.programs) {
      await db.query(`delete from partner_programs where user_id=$1`, [c.req.param("id")]);
      for (const p of b.programs) await db.query(`insert into partner_programs(user_id, program_id) values ($1,$2) on conflict do nothing`, [c.req.param("id"), p]);
    }
    return c.json({ ok: true });
  });

  app.get("/api/admin/content", async (c) => {
    requireRole(c, "reviewer");
    const db = c.get("db");
    const tracks = await db.query(`select * from tracks order by sort`);
    const units = await db.query(`select u.*, r.name as reviewer from units u left join users r on r.id=u.reviewed_by order by track_id, sort`);
    const kb = await db.query(`select * from kb_entries order by topic, title`);
    return c.json({ tracks, units, kb });
  });

  app.put("/api/admin/tracks/:id", async (c) => {
    requireRole(c);
    const b = await body(c, z.object({ status: z.enum(["active", "expansion"]) }));
    await c.get("db").query(`update tracks set status=$2 where id=$1`, [c.req.param("id"), b.status]);
    return c.json({ ok: true });
  });

  app.post("/api/admin/units", async (c) => {
    requireRole(c);
    const b = await body(c, z.object({
      id: z.string().regex(/^[a-z0-9-]{3,40}$/, "المعرّف بحروف لاتينية صغيرة وأرقام وشرطات."), track_id: z.string(), sort: z.number().int().min(0),
      title: z.string().trim().min(3), objective: z.string().trim().min(10), minutes: z.number().int().min(5).max(15), content: unitContentSchema,
    }));
    const db = c.get("db");
    if (await one(db, `select 1 from units where id=$1`, [b.id])) throw new HttpError(409, "المعرّف مستخدم.");
    await db.query(`insert into units(id,track_id,sort,title,objective,minutes,content,status) values ($1,$2,$3,$4,$5,$6,$7,'draft')`,
      [b.id, b.track_id, b.sort, b.title, b.objective, b.minutes, JSON.stringify(b.content)]);
    return c.json({ ok: true });
  });

  app.put("/api/admin/units/:id", async (c) => {
    const u = requireRole(c, "reviewer");
    const b = await body(c, z.object({
      title: z.string().trim().min(3).optional(), objective: z.string().trim().min(10).optional(), minutes: z.number().int().min(5).max(15).optional(),
      mastery_threshold: z.number().int().min(50).max(100).optional(), content: unitContentSchema.optional(),
      status: z.enum(["draft", "pilot", "approved", "archived"]).optional(), review_note: z.string().max(1000).optional(),
    }));
    if (b.content) for (const e of b.content.exercises) if (e.type === "mcq" && e.answer >= e.options.length) throw new HttpError(400, `رقم الإجابة غير صحيح في التمرين ${e.id}.`);
    const db = c.get("db");
    const cur = await one<Record<string, unknown>>(db, `select * from units where id=$1`, [c.req.param("id")]);
    if (!cur) throw new HttpError(404, "الوحدة غير موجودة.");
    if (u.role === "reviewer" && b.status === "archived") throw new HttpError(403, "الأرشفة من صلاحيات المدير.");
    await db.query(
      `update units set title=$2, objective=$3, minutes=$4, mastery_threshold=$5, content=$6, status=$7, review_note=$8,
         reviewed_by = case when $7 <> status then $9::uuid else reviewed_by end, updated_at=now() where id=$1`,
      [cur.id, b.title ?? cur.title, b.objective ?? cur.objective, b.minutes ?? cur.minutes, b.mastery_threshold ?? cur.mastery_threshold,
        JSON.stringify(b.content ?? cur.content), b.status ?? cur.status, b.review_note ?? cur.review_note, u.id]);
    return c.json({ ok: true });
  });

  app.put("/api/admin/kb/:id", async (c) => {
    requireRole(c, "reviewer");
    const b = await body(c, z.object({ status: z.enum(["pilot", "reviewed", "archived"]), body: z.string().min(10).optional(), example: z.string().optional() }));
    await c.get("db").query(`update kb_entries set status=$2, body=coalesce($3, body), example=coalesce($4, example), updated_at=now() where id=$1`, [c.req.param("id"), b.status, b.body ?? null, b.example ?? null]);
    return c.json({ ok: true });
  });

  app.get("/api/admin/settings/weights", async (c) => {
    requireRole(c, "impact");
    return c.json({ weights: await getSetting(c.get("db"), "index_weights", DEFAULT_WEIGHTS), defaults: DEFAULT_WEIGHTS });
  });

  app.put("/api/admin/settings/weights", async (c) => {
    const u = requireRole(c);
    const b = await body(c, z.object({ weights: z.record(z.string(), z.number()) }));
    const w = normalizeWeights(b.weights);
    const sum = Object.values(w).reduce((s, x) => s + x, 0);
    if (sum !== 100) throw new HttpError(400, `مجموع الأوزان يجب أن يساوي 100 (المجموع الحالي ${sum}).`);
    await c.get("db").query(`update settings set value=$2, updated_by=$3, updated_at=now() where key=$1`, ["index_weights", JSON.stringify(w), u.id]);
    return c.json({ ok: true, weights: w });
  });

  // ——— المحكّم اللغوي ———
  app.get("/api/admin/review", async (c) => {
    requireRole(c, "reviewer", "facilitator");
    const db = c.get("db");
    const pending = await db.query(
      `select s.assessment_id, s.dimension, s.status, s.method, s.score, s.detail, a.kind, a.form, u.name as learner,
        (select response from assessment_responses r where r.assessment_id=s.assessment_id and r.dimension='writing' limit 1) as writing
       from assessment_scores s join assessments a on a.id=s.assessment_id join users u on u.id=a.user_id
       where (s.status='pending_review') or (s.method='ai_assisted' and s.reviewed_by is null)
       order by s.updated_at limit 100`);
    const flags = await db.query(`select f.*, u.name as learner from review_flags f left join users u on u.id=f.user_id where f.status='open' order by f.created_at limit 100`);
    const units = await db.query(`select id, track_id, title, status, updated_at from units where status in ('draft','pilot') order by track_id, sort`);
    const resources = await db.query(`select id, name, owner, url, review_status from resources where review_status='needs_verification' order by name`);
    return c.json({ pending, flags, units, resources });
  });

  app.post("/api/admin/review/score", async (c) => {
    const u = requireRole(c, "reviewer", "facilitator");
    const b = await body(c, z.object({ assessmentId: z.string().uuid(), dimension: z.enum(["speaking", "writing"]), score: z.number().min(0).max(100), note: z.string().trim().max(1000).default("") }));
    const db = c.get("db");
    const cur = await one<{ detail: Record<string, unknown> }>(db, `select detail from assessment_scores where assessment_id=$1 and dimension=$2`, [b.assessmentId, b.dimension]);
    if (!cur) throw new HttpError(404, "لا يوجد أداء لهذا البعد.");
    await db.query(`update assessment_scores set score=$3, status='measured', method='human', reviewed_by=$4, detail=$5, updated_at=now() where assessment_id=$1 and dimension=$2`,
      [b.assessmentId, b.dimension, Math.round(b.score), u.id, JSON.stringify({ ...cur.detail, reviewerNote: b.note, note: "تقدير محكّم بشري." })]);
    if (b.dimension === "speaking" && cur.detail.recordingId) {
      await db.query(`update recordings set review_status='reviewed', review_score=$2, review_note=$3, reviewed_by=$4 where id=$1`, [cur.detail.recordingId, b.score, b.note, u.id]);
    }
    return c.json({ ok: true });
  });

  app.post("/api/admin/flags/:id/resolve", async (c) => {
    const u = requireRole(c, "reviewer");
    const b = await body(c, z.object({ resolution: z.string().trim().min(3).max(1000) }));
    await c.get("db").query(`update review_flags set status='resolved', resolution=$2, resolved_by=$3 where id=$1`, [c.req.param("id"), b.resolution, u.id]);
    return c.json({ ok: true });
  });

  // ——— الميسّر المجتمعي ———
  app.get("/api/admin/facilitation", async (c) => {
    const u = requireRole(c, "facilitator");
    const db = c.get("db");
    const mineOnly = u.role === "facilitator";
    const groups = await db.query(
      `select g.*, p.name as program, f.name as facilitator, (select count(*)::int from group_members m where m.group_id=g.id) as members,
        (select round(avg(rating),1) from facilitator_ratings r where r.facilitator_id=g.facilitator_id) as rating
       from groups g join programs p on p.id=g.program_id left join users f on f.id=g.facilitator_id
       ${mineOnly ? "where g.facilitator_id=$1" : ""} order by g.created_at desc`, mineOnly ? [u.id] : []);
    const members = await db.query(
      `select m.group_id, us.id, us.name, us.email from group_members m join users us on us.id=m.user_id join groups g on g.id=m.group_id ${mineOnly ? "where g.facilitator_id=$1" : ""}`, mineOnly ? [u.id] : []);
    const events = await db.query(
      `select e.*, p.name as program, (select count(*)::int from event_registrations r where r.event_id=e.id and r.status<>'cancelled') as registered
       from events e join programs p on p.id=e.program_id order by e.starts_at desc limit 50`);
    const evidence = await db.query(
      `select e.id, e.body, e.file_name, e.status, e.rating, e.feedback, e.created_at, e.share_consent, us.name as learner, t.title as task
       from evidence e join users us on us.id=e.user_id left join field_tasks t on t.id=e.task_id
       ${mineOnly ? "where e.user_id in (select m.user_id from group_members m join groups g on g.id=m.group_id where g.facilitator_id=$1)" : ""}
       order by (e.status='submitted') desc, e.created_at desc limit 100`, mineOnly ? [u.id] : []);
    const hours = await db.query(
      `select v.id, v.hours, v.description, v.created_at, v.verified_by is not null as verified, us.name as learner from volunteer_hours v join users us on us.id=v.user_id
       ${mineOnly ? "where v.user_id in (select m.user_id from group_members m join groups g on g.id=m.group_id where g.facilitator_id=$1)" : ""}
       order by verified, v.created_at desc limit 100`, mineOnly ? [u.id] : []);
    const programs = await db.query(`select id, name from programs order by sort`);
    const facilitators = await db.query(`select id, name from users where role in ('facilitator','admin') order by name`);
    return c.json({ groups, members, events, evidence, hours, programs, facilitators });
  });

  app.post("/api/admin/groups", async (c) => {
    const u = requireRole(c, "facilitator");
    const b = await body(c, z.object({ program_id: z.string(), name: z.string().trim().min(2).max(80), capacity: z.number().int().min(2).max(40).default(10), facilitator_id: z.string().uuid().optional() }));
    await c.get("db").query(`insert into groups(program_id, name, capacity, facilitator_id) values ($1,$2,$3,$4)`, [b.program_id, b.name, b.capacity, u.role === "admin" ? b.facilitator_id ?? u.id : u.id]);
    return c.json({ ok: true });
  });

  app.post("/api/admin/groups/:id/members", async (c) => {
    const u = requireRole(c, "facilitator");
    const b = await body(c, z.object({ email: z.string().trim().toLowerCase().email() }));
    const db = c.get("db");
    const g = await one<{ id: string; capacity: number; facilitator_id: string; n: number }>(db, `select g.id, g.capacity, g.facilitator_id, (select count(*)::int from group_members m where m.group_id=g.id) as n from groups g where g.id=$1`, [c.req.param("id")]);
    if (!g) throw new HttpError(404, "المجموعة غير موجودة.");
    if (u.role === "facilitator" && g.facilitator_id !== u.id) throw new HttpError(403, "هذه المجموعة لميسّر آخر.");
    if (g.n >= g.capacity) throw new HttpError(409, "اكتمل عدد المجموعة.");
    const learner = await one<{ id: string }>(db, `select id from users where email=$1`, [b.email]);
    if (!learner) throw new HttpError(404, "لا يوجد حساب بهذا البريد.");
    await db.query(`insert into group_members(group_id, user_id) values ($1,$2) on conflict do nothing`, [g.id, learner.id]);
    return c.json({ ok: true });
  });

  app.post("/api/admin/events", async (c) => {
    const u = requireRole(c, "facilitator");
    const b = await body(c, z.object({
      program_id: z.string(), group_id: z.string().uuid().nullable().optional(), title: z.string().trim().min(3).max(120), description: z.string().trim().max(1000).default(""),
      starts_at: z.string().refine((s) => !Number.isNaN(Date.parse(s)), "الموعد غير صحيح."), location: z.string().trim().min(2).max(160), capacity: z.number().int().min(1).max(500).default(20),
    }));
    await c.get("db").query(`insert into events(program_id, group_id, title, description, starts_at, location, capacity, created_by) values ($1,$2,$3,$4,$5,$6,$7,$8)`,
      [b.program_id, b.group_id ?? null, b.title, b.description, new Date(b.starts_at).toISOString(), b.location, b.capacity, u.id]);
    return c.json({ ok: true });
  });

  app.get("/api/admin/events/:id/registrations", async (c) => {
    requireRole(c, "facilitator");
    return c.json({ registrations: await c.get("db").query(`select r.user_id, r.status, us.name from event_registrations r join users us on us.id=r.user_id where r.event_id=$1 order by us.name`, [c.req.param("id")]) });
  });

  app.post("/api/admin/events/:id/attendance", async (c) => {
    requireRole(c, "facilitator");
    const b = await body(c, z.object({ userId: z.string().uuid(), attended: z.boolean() }));
    await c.get("db").query(`update event_registrations set status=$3 where event_id=$1 and user_id=$2`, [c.req.param("id"), b.userId, b.attended ? "attended" : "registered"]);
    return c.json({ ok: true });
  });

  app.post("/api/admin/evidence/:id/review", async (c) => {
    const u = requireRole(c, "facilitator");
    const b = await body(c, z.object({ status: z.enum(["approved", "needs_revision"]), rating: z.number().int().min(1).max(5), feedback: z.string().trim().min(5, "اكتب تغذية راجعة مفيدة.").max(2000) }));
    const db = c.get("db");
    const e = await one<{ user_id: string; status: string }>(db, `select user_id, status from evidence where id=$1`, [c.req.param("id")]);
    if (!e) throw new HttpError(404, "الشاهد غير موجود.");
    if (u.role === "facilitator" && !(await one(db, `select 1 from group_members m join groups g on g.id=m.group_id where m.user_id=$1 and g.facilitator_id=$2`, [e.user_id, u.id]))) {
      throw new HttpError(403, "يمكنك تقييم شواهد أعضاء مجموعاتك فقط.");
    }
    await db.query(`update evidence set status=$2, rating=$3, feedback=$4, reviewed_by=$5, reviewed_at=now() where id=$1`, [c.req.param("id"), b.status, b.rating, b.feedback, u.id]);
    if (b.status === "approved" && e.status !== "approved") await logActivity(db, e.user_id, "evidence_approved", { ref: c.req.param("id"), points: POINTS.evidence_approved });
    return c.json({ ok: true });
  });

  app.post("/api/admin/volunteer/:id/verify", async (c) => {
    const u = requireRole(c, "facilitator");
    await c.get("db").query(`update volunteer_hours set verified_by=$2 where id=$1`, [c.req.param("id"), u.id]);
    return c.json({ ok: true });
  });

  // ——— مسؤول قياس الأثر ———
  app.get("/api/admin/impact", async (c) => {
    requireRole(c, "impact");
    const db = c.get("db");
    const kpis = await impactKpis(db);
    const progress = await progressStats(db);
    const weekly = await db.query(
      `select to_char(date_trunc('week', created_at),'YYYY-MM-DD') as week, count(distinct user_id)::int as active, coalesce(sum(minutes),0)::int as minutes
       from activity_log where created_at > now() - interval '12 weeks' group by 1 order by 1`);
    return c.json({
      kpis, progress, weekly,
      targets: {
        note: "مستهدفات تخطيطية من وثيقة المشروع (تصور تأسيسي غير معتمد) — ليست إنجازات.",
        learners: 100, completionRate: 75, avgImprovement: 15, eightTasksRate: 70, satisfactionRate: 85, retentionRate: 60, resources: 200, units: 60, tasks: 12, facilitators: 10, weeks: 12,
      },
    });
  });

  app.get("/api/admin/impact.csv", async (c) => {
    requireRole(c, "impact");
    const k = await impactKpis(c.get("db"));
    const rows: [string, string | number | null][] = [
      ["المستفيدون المسجلون", k.learners], ["النشطون آخر 30 يومًا", k.active30], ["بدؤوا التعلم", k.completion.started], ["أكملوا 75% من الوحدات", k.completion.completers],
      ["الوحدات المتقنة (إجمالي)", k.masteredUnits], ["أكملوا القياس القبلي", k.preAssessed], ["أكملوا القياس البعدي", k.postAssessed],
      ["مشاركون مجتمعيًا", k.community.participants], ["شواهد معتمدة", k.community.approvedEvidence], ["أنجزوا 8 مهام معتمدة", k.community.eightTasks],
      ["ساعات تطوعية موثقة", k.volunteerHours.verified], ["متوسط الرضا (من 5)", k.satisfaction.avg], ["استجابات الرضا", k.satisfaction.responses],
      ["موارد مراجعة", k.resources.verified], ["مؤهلون لقياس الاستمرارية", k.retention.eligible], ["مستمرون بعد 60 يومًا", k.retention.retained],
    ];
    const csv = "﻿المؤشر,القيمة\n" + rows.map(([a, b]) => `"${a}",${b ?? ""}`).join("\n");
    return new Response(csv, { headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="mubeen-impact.csv"` } });
  });

  // ——— الجهات الشريكة: تقارير مجمعة فقط ———
  app.get("/api/admin/partner", async (c) => {
    const u = requireRole(c, "partner");
    const db = c.get("db");
    const programs = u.role === "admin"
      ? await db.query<{ id: string; name: string }>(`select id, name from programs order by sort`)
      : await db.query<{ id: string; name: string }>(`select p.id, p.name from partner_programs pp join programs p on p.id=pp.program_id where pp.user_id=$1`, [u.id]);
    if (!programs.length) return c.json({ programs: [], report: null, note: "لم تُربط بحسابك برامج بعد. يربطها مدير المنصة." });
    const k = await impactKpis(db, programs.map((p) => p.id));
    const report = {
      learners: suppress(k.learners), active30: suppress(k.active30), completers: suppress(k.completion.completers),
      participants: suppress(k.community.participants), approvedEvidence: suppress(k.community.approvedEvidence),
      registrations: suppress(k.community.registrations), volunteerHours: k.learners >= K_ANON ? k.volunteerHours.verified : null,
      satisfaction: k.satisfaction.responses >= K_ANON ? k.satisfaction.avg : null,
    };
    return c.json({ programs, report, note: `تقرير مجمّع فقط؛ تُحجب القيم الأقل من ${K_ANON} حمايةً لخصوصية الأفراد، ولا تُعرض بيانات فردية.` });
  });

  app.get("/api/admin/overview", async (c) => {
    const u = requireRole(c, "reviewer", "facilitator", "impact", "partner");
    const db = c.get("db");
    const [counts] = await db.query<Record<string, number>>(
      `select (select count(*)::int from users) as users,
              (select count(*)::int from review_flags where status='open') as flags,
              (select count(*)::int from assessment_scores where status='pending_review') as pending,
              (select count(*)::int from evidence where status='submitted') as evidence,
              (select count(*)::int from units where status='pilot') as pilot_units`);
    return c.json({ role: u.role, counts: u.role === "partner" ? null : counts });
  });
}
