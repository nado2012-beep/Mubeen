import type { Hono } from "hono";
import { z } from "zod";
import { one } from "../db";
import { HttpError, requireRole, requireUser, type AppEnv } from "../auth";
import { body, logActivity, ALLOWED_EVIDENCE_MIME, MAX_FILE_BYTES } from "../util";
import { POINTS } from "../scoring";

const resourceSchema = z.object({
  name: z.string().trim().min(2).max(200),
  owner: z.string().trim().min(2).max(200),
  url: z.string().trim().url("الرابط غير صحيح.").max(500).nullable().or(z.literal("").transform(() => null)),
  license: z.string().trim().max(200).default("غير محدد — بانتظار التحقق"),
  level: z.string().trim().max(60).default("جميع المستويات"),
  skills: z.array(z.string().max(40)).max(8).default([]),
  category: z.string().trim().min(2).max(80),
  audience: z.string().trim().max(80).default("عام"),
  purpose: z.string().trim().max(300).default(""),
  content_type: z.string().trim().min(2).max(80),
  description: z.string().trim().max(1000).default(""),
  review_status: z.enum(["verified", "needs_verification", "rejected"]).default("needs_verification"),
  review_note: z.string().trim().max(500).nullable().optional(),
});

export function registerCommunity(app: Hono<AppEnv>) {
  // ——— روافد ———
  app.get("/api/resources", async (c) => {
    const u = c.get("user");
    const q = c.req.query();
    const staff = u && ["admin", "reviewer"].includes(u.role);
    const where: string[] = [staff ? "true" : "review_status <> 'rejected'"];
    const params: unknown[] = [];
    const add = (sql: string, v: unknown) => { params.push(v); where.push(sql.replace("?", `$${params.length}`)); };
    if (q.q) add(`(name ilike ? or description ilike $${params.length + 1} or owner ilike $${params.length + 1} or purpose ilike $${params.length + 1})`, `%${q.q}%`);
    if (q.category) add(`category = ?`, q.category);
    if (q.skill) add(`? = any(skills)`, q.skill);
    if (q.level) add(`level ilike ?`, `%${q.level}%`);
    if (q.type) add(`content_type = ?`, q.type);
    if (q.audience) add(`audience ilike ?`, `%${q.audience}%`);
    if (q.status) add(`review_status = ?`, q.status);
    const db = c.get("db");
    const rows = await db.query(`select * from resources where ${where.join(" and ")} order by review_status = 'verified' desc, name limit 300`, params);
    const facets = await db.query<{ category: string; content_type: string; skills: string[]; level: string; audience: string }>(`select category, content_type, skills, level, audience from resources where review_status <> 'rejected'`);
    const uniq = (xs: string[]) => [...new Set(xs)].sort();
    const [{ n }] = await db.query<{ n: number }>(`select count(*)::int as n from resources where review_status <> 'rejected'`);
    return c.json({
      resources: rows, total: n,
      facets: {
        categories: uniq(facets.map((f) => f.category)), types: uniq(facets.map((f) => f.content_type)),
        skills: uniq(facets.flatMap((f) => f.skills)), levels: uniq(facets.map((f) => f.level)), audiences: uniq(facets.map((f) => f.audience)),
      },
    });
  });

  app.post("/api/resources", async (c) => {
    const u = requireRole(c, "reviewer");
    const b = await body(c, resourceSchema);
    const [r] = await c.get("db").query(
      `insert into resources(name,owner,url,license,level,skills,category,audience,purpose,content_type,description,review_status,review_note,created_by)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14) returning *`,
      [b.name, b.owner, b.url, b.license, b.level, b.skills, b.category, b.audience, b.purpose, b.content_type, b.description, b.review_status, b.review_note ?? null, u.id]);
    return c.json({ resource: r });
  });

  app.put("/api/resources/:id", async (c) => {
    requireRole(c, "reviewer");
    const b = await body(c, resourceSchema);
    const [r] = await c.get("db").query(
      `update resources set name=$2,owner=$3,url=$4,license=$5,level=$6,skills=$7,category=$8,audience=$9,purpose=$10,content_type=$11,description=$12,review_status=$13,review_note=$14,updated_at=now()
       where id=$1 returning *`,
      [c.req.param("id"), b.name, b.owner, b.url, b.license, b.level, b.skills, b.category, b.audience, b.purpose, b.content_type, b.description, b.review_status, b.review_note ?? null]);
    if (!r) throw new HttpError(404, "المورد غير موجود.");
    return c.json({ resource: r });
  });

  app.delete("/api/resources/:id", async (c) => {
    requireRole(c);
    await c.get("db").query(`delete from resources where id=$1`, [c.req.param("id")]);
    return c.json({ ok: true });
  });

  // ——— مُبين المجتمعي ———
  app.get("/api/community", async (c) => {
    const u = c.get("user");
    const db = c.get("db");
    const programs = await db.query(`select * from programs order by sort`);
    const events = await db.query(
      `select e.*, p.name as program_name, g.name as group_name,
        (select count(*)::int from event_registrations r where r.event_id=e.id and r.status <> 'cancelled') as registered,
        (select status from event_registrations r where r.event_id=e.id and r.user_id=$1) as my_status
       from events e join programs p on p.id=e.program_id left join groups g on g.id=e.group_id
       where e.starts_at > now() - interval '1 day' order by e.starts_at limit 50`, [u?.id ?? null]);
    const tasks = await db.query(`select t.*, p.name as program_name from field_tasks t join programs p on p.id=t.program_id order by week`);
    if (!u) return c.json({ programs, events, tasks, mine: null });
    const groups = await db.query(
      `select g.id, g.name, p.name as program, f.name as facilitator, g.facilitator_id from group_members m join groups g on g.id=m.group_id join programs p on p.id=g.program_id left join users f on f.id=g.facilitator_id where m.user_id=$1`, [u.id]);
    const evidence = await db.query(`select id, task_id, body, file_name, status, rating, feedback, share_consent, created_at, reviewed_at from evidence where user_id=$1 order by created_at desc`, [u.id]);
    const hours = await db.query(`select v.id, v.hours, v.description, v.verified_by is not null as verified, v.created_at, p.name as program from volunteer_hours v left join programs p on p.id=v.program_id where v.user_id=$1 order by v.created_at desc`, [u.id]);
    const ratings = await db.query(`select facilitator_id, rating from facilitator_ratings where user_id=$1`, [u.id]);
    const survey = await one(db, `select score, created_at from surveys where user_id=$1 order by created_at desc limit 1`, [u.id]);
    return c.json({ programs, events, tasks, mine: { groups, evidence, hours, ratings, survey } });
  });

  app.post("/api/events/:id/register", async (c) => {
    const u = requireUser(c);
    const db = c.get("db");
    const e = await one<{ id: string; capacity: number; starts_at: string; n: number }>(db,
      `select e.id, e.capacity, e.starts_at, (select count(*)::int from event_registrations r where r.event_id=e.id and r.status <> 'cancelled') as n from events e where e.id=$1`, [c.req.param("id")]);
    if (!e) throw new HttpError(404, "النشاط غير موجود.");
    if (new Date(e.starts_at) < new Date()) throw new HttpError(400, "انتهى موعد هذا النشاط.");
    const existing = await one<{ status: string }>(db, `select status from event_registrations where event_id=$1 and user_id=$2`, [e.id, u.id]);
    if (existing?.status === "registered") return c.json({ ok: true });
    if (e.n >= e.capacity) throw new HttpError(409, "اكتمل العدد في هذا النشاط.");
    await db.query(`insert into event_registrations(event_id, user_id, status) values ($1,$2,'registered') on conflict (event_id,user_id) do update set status='registered'`, [e.id, u.id]);
    if (!existing) await logActivity(db, u.id, "event_registered", { ref: e.id, points: POINTS.event_registered });
    return c.json({ ok: true });
  });

  app.post("/api/events/:id/cancel", async (c) => {
    const u = requireUser(c);
    await c.get("db").query(`update event_registrations set status='cancelled' where event_id=$1 and user_id=$2`, [c.req.param("id"), u.id]);
    return c.json({ ok: true });
  });

  app.post("/api/evidence", async (c) => {
    const u = requireUser(c);
    const db = c.get("db");
    const form = await c.req.formData();
    const taskId = String(form.get("task_id") ?? "") || null;
    const text = String(form.get("body") ?? "").trim();
    const share = form.get("share_consent") === "true";
    if (text.length < 20) throw new HttpError(400, "صف ما أنجزته في سطرين على الأقل.");
    if (text.length > 4000) throw new HttpError(400, "النص أطول من المسموح.");
    if (taskId && !(await one(db, `select 1 from field_tasks where id=$1`, [taskId]))) throw new HttpError(404, "المهمة غير موجودة.");
    let fileName: string | null = null, fileMime: string | null = null, fileData: Uint8Array | null = null;
    const file = form.get("file");
    if (file instanceof File && file.size > 0) {
      if (file.size > MAX_FILE_BYTES) throw new HttpError(413, "الملف أكبر من 4 ميغابايت.");
      if (!ALLOWED_EVIDENCE_MIME.includes(file.type)) throw new HttpError(400, "نوع الملف غير مدعوم (صور، PDF، صوت).");
      fileName = file.name.slice(0, 120);
      fileMime = file.type;
      fileData = new Uint8Array(await file.arrayBuffer());
    }
    const [e] = await db.query<{ id: string }>(
      `insert into evidence(user_id, task_id, body, file_name, file_mime, file_data, share_consent) values ($1,$2,$3,$4,$5,$6,$7) returning id`,
      [u.id, taskId, text, fileName, fileMime, fileData, share]);
    await logActivity(db, u.id, "evidence_submitted", { ref: e.id, minutes: 5, points: POINTS.evidence_submitted });
    return c.json({ ok: true, id: e.id });
  });

  app.get("/api/evidence/:id/file", async (c) => {
    const u = requireUser(c);
    const e = await one<{ user_id: string; file_mime: string | null; file_data: Uint8Array | null; file_name: string | null }>(c.get("db"), `select user_id, file_mime, file_data, file_name from evidence where id=$1`, [c.req.param("id")]);
    if (!e?.file_data) throw new HttpError(404, "لا يوجد ملف.");
    if (e.user_id !== u.id && !["admin", "facilitator", "reviewer"].includes(u.role)) throw new HttpError(403, "الملف خاص بصاحبه.");
    return new Response(Buffer.from(e.file_data), { headers: { "content-type": e.file_mime ?? "application/octet-stream", "cache-control": "private, no-store", "content-disposition": `inline; filename*=UTF-8''${encodeURIComponent(e.file_name ?? "file")}` } });
  });

  app.post("/api/facilitators/:id/rate", async (c) => {
    const u = requireUser(c);
    const b = await body(c, z.object({ rating: z.number().int().min(1).max(5), comment: z.string().trim().max(500).optional() }));
    const db = c.get("db");
    const inGroup = await one(db, `select 1 from group_members m join groups g on g.id=m.group_id where m.user_id=$1 and g.facilitator_id=$2`, [u.id, c.req.param("id")]);
    if (!inGroup) throw new HttpError(403, "يمكنك تقييم ميسّر مجموعتك فقط.");
    await db.query(`insert into facilitator_ratings(user_id, facilitator_id, rating, comment) values ($1,$2,$3,$4) on conflict (user_id, facilitator_id) do update set rating=excluded.rating, comment=excluded.comment, created_at=now()`,
      [u.id, c.req.param("id"), b.rating, b.comment ?? null]);
    return c.json({ ok: true });
  });

  app.post("/api/surveys", async (c) => {
    const u = requireUser(c);
    const b = await body(c, z.object({ score: z.number().int().min(1).max(5), comment: z.string().trim().max(1000).optional() }));
    await c.get("db").query(`insert into surveys(user_id, score, comment) values ($1,$2,$3)`, [u.id, b.score, b.comment ?? null]);
    return c.json({ ok: true });
  });

  app.post("/api/volunteer", async (c) => {
    const u = requireUser(c);
    const b = await body(c, z.object({ hours: z.number().positive().max(24), program_id: z.string().max(40).nullable(), description: z.string().trim().min(5).max(500) }));
    await c.get("db").query(`insert into volunteer_hours(user_id, program_id, hours, description) values ($1,$2,$3,$4)`, [u.id, b.program_id, b.hours, b.description]);
    return c.json({ ok: true });
  });
}
