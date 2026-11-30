import type { Hono } from "hono";
import { z } from "zod";
import type { Db } from "../db";
import { one } from "../db";
import { HttpError, requireUser, verifyPassword, type AppEnv } from "../auth";
import { body, getSetting, logActivity, seededShuffle, MAX_AUDIO_BYTES } from "../util";
import type { Exercise, UnitContent } from "../content/types";
import { WORDS, MINUTE_TOPICS } from "../content/catalog";
import { DIMENSIONS } from "../content/diagnostic";
import { computeIndex, computeLevel, computeStreak, DEFAULT_WEIGHTS, nextInterval, POINTS, riyadhDay } from "../scoring";
import { loadScores } from "./learner";
import { evaluateWriting } from "./learner";
import { aiAvailable } from "../ai";

const PUBLISHED = `('pilot','approved')`;

interface UnitRow { id: string; track_id: string; sort: number; title: string; objective: string; minutes: number; mastery_threshold: number; content: UnitContent; status: string }

function publicExercise(e: Exercise, seed: string) {
  if (e.type === "mcq") return { type: e.type, id: e.id, prompt: e.prompt, options: e.options };
  if (e.type === "order") return { type: e.type, id: e.id, prompt: e.prompt, tokens: seededShuffle(e.tokens, seed + e.id) };
  return { type: e.type, id: e.id, prompt: e.prompt, rubric: e.rubric };
}

export function gradeExercises(exercises: Exercise[], answers: Record<string, unknown>) {
  const results = exercises.filter((e) => e.type !== "open").map((e) => {
    const given = answers[e.id];
    let correct = false;
    let expected: unknown;
    if (e.type === "mcq") {
      correct = given === e.answer;
      expected = e.answer;
    } else if (e.type === "order") {
      correct = Array.isArray(given) && given.length === e.tokens.length && given.every((t, i) => t === e.tokens[i]);
      expected = e.tokens;
    }
    return { id: e.id, correct, expected, explain: (e as { explain: string }).explain };
  });
  const score = results.length ? Math.round((results.filter((r) => r.correct).length / results.length) * 100) : 0;
  return { results, score };
}

export async function badgesFor(db: Db, userId: string) {
  const [stats] = await db.query<Record<string, number>>(
    `select
      (select count(*)::int from unit_progress where user_id=$1 and status='mastered') as mastered,
      (select count(*)::int from sim_attempts where user_id=$1 and passed) as sims,
      (select count(*)::int from evidence where user_id=$1 and status='approved') as evidence,
      (select count(*)::int from activity_log where user_id=$1 and kind='minute_challenge') as minutes,
      (select count(*)::int from activity_log where user_id=$1 and kind='word_challenge') as words,
      (select count(*)::int from assessments where user_id=$1 and status='completed') as assessments`,
    [userId]);
  const perTrack = await db.query<{ track_id: string; total: number; mastered: number }>(
    `select u.track_id, count(*)::int as total, count(p.unit_id) filter (where p.status='mastered')::int as mastered
     from units u left join unit_progress p on p.unit_id=u.id and p.user_id=$1
     where u.status in ${PUBLISHED} group by u.track_id`, [userId]);
  const days = await activityDays(db, userId);
  const streak = computeStreak(days, riyadhDay());
  const longest = longestStreak(days);
  const names: Record<string, string> = { muhawir: "مُحاور", faseeh: "فصيح", baligh: "بليغ" };
  const list = [
    { id: "fingerprint", name: "بصمتي الأولى", desc: "أكملت القياس التشخيصي.", earned: stats.assessments >= 1 },
    { id: "first-mastery", name: "أول إتقان", desc: "أتقنت أول وحدة تعليمية.", earned: stats.mastered >= 1 },
    ...perTrack.filter((t) => names[t.track_id]).map((t) => ({ id: `track-${t.track_id}`, name: `إتمام ${names[t.track_id]}`, desc: `أتقنت جميع وحدات ${names[t.track_id]} المنشورة.`, earned: t.total > 0 && t.mastered === t.total })),
    { id: "sim-pass", name: "محاور واثق", desc: "اجتزت أول موقف محاكاة.", earned: stats.sims >= 1 },
    { id: "streak-7", name: "سبعة أيام", desc: "مارست سبعة أيام متتالية.", earned: longest >= 7 },
    { id: "minute-5", name: "دقيقة بالفصحى ×5", desc: "أنجزت خمسة تحديات «دقيقة بالفصحى».", earned: stats.minutes >= 5 },
    { id: "words-10", name: "جامع المفردات", desc: "استعملت عشر كلمات يومية في جمل.", earned: stats.words >= 10 },
    { id: "community", name: "أثر في المجتمع", desc: "اعتمد الميسّر أول شاهد مجتمعي لك.", earned: stats.evidence >= 1 },
  ];
  return { list, streak, longest, perTrack };
}

async function activityDays(db: Db, userId: string) {
  const rows = await db.query<{ d: string }>(
    `select distinct to_char((created_at at time zone 'Asia/Riyadh')::date, 'YYYY-MM-DD') as d from activity_log where user_id=$1`, [userId]);
  return rows.map((r) => r.d);
}

function longestStreak(days: string[]) {
  const sorted = [...new Set(days)].sort();
  let best = 0, run = 0, prev: string | null = null;
  for (const d of sorted) {
    if (prev) {
      const p = new Date(prev + "T12:00:00Z");
      p.setUTCDate(p.getUTCDate() + 1);
      run = p.toISOString().slice(0, 10) === d ? run + 1 : 1;
    } else run = 1;
    best = Math.max(best, run);
    prev = d;
  }
  return best;
}

export async function levelFor(db: Db, userId: string) {
  const [s] = await db.query<{ pre: boolean; post: boolean; mastered: number; tracks: number; sims: number; ev: number; creator: number }>(
    `select
      exists(select 1 from assessments where user_id=$1 and kind='pre' and status='completed') as pre,
      exists(select 1 from assessments where user_id=$1 and kind='post' and status='completed') as post,
      (select count(*)::int from unit_progress where user_id=$1 and status='mastered') as mastered,
      (select count(distinct u.track_id)::int from unit_progress p join units u on u.id=p.unit_id where p.user_id=$1 and p.status='mastered') as tracks,
      (select count(distinct scenario_id)::int from sim_attempts where user_id=$1 and passed) as sims,
      (select count(*)::int from evidence where user_id=$1 and status='approved') as ev,
      (select count(*)::int from evidence e join field_tasks t on t.id=e.task_id where e.user_id=$1 and e.status='approved' and t.program_id='sunna') as creator`,
    [userId]);
  return computeLevel({ preDone: s.pre, postDone: s.post, mastered: s.mastered, masteredTracks: s.tracks, simsPassed: s.sims, evidenceApproved: s.ev, creatorEvidence: s.creator });
}

export function registerLearning(app: Hono<AppEnv>) {
  app.get("/api/tracks", async (c) => {
    const u = c.get("user");
    const db = c.get("db");
    const tracks = await db.query(`select * from tracks order by sort`);
    const units = await db.query<{ id: string; track_id: string; sort: number; title: string; objective: string; minutes: number; status: string; progress: string | null; best_score: number | null; next_review_at: string | null }>(
      `select u.id, u.track_id, u.sort, u.title, u.objective, u.minutes, u.status, p.status as progress, p.best_score, p.next_review_at
       from units u left join unit_progress p on p.unit_id = u.id and p.user_id = $1
       where u.status in ${PUBLISHED} order by u.track_id, u.sort`, [u?.id ?? null]);
    return c.json({ tracks: tracks.map((t: Record<string, unknown>) => ({ ...t, units: units.filter((x) => x.track_id === t.id) })) });
  });

  app.get("/api/units/:id", async (c) => {
    const u = requireUser(c);
    const db = c.get("db");
    const unit = await one<UnitRow>(db, `select * from units where id=$1 and status in ${PUBLISHED}`, [c.req.param("id")]);
    if (!unit) throw new HttpError(404, "الوحدة غير متاحة.");
    const progress = await one(db, `select status, best_score, attempts, next_review_at, task_response from unit_progress where user_id=$1 and unit_id=$2`, [u.id, unit.id]);
    const track = await one(db, `select id, name, subtitle from tracks where id=$1`, [unit.track_id]);
    const siblings = await db.query<{ id: string; title: string; sort: number }>(`select id, title, sort from units where track_id=$1 and status in ${PUBLISHED} order by sort`, [unit.track_id]);
    const seed = `${u.id}:${unit.id}:${(progress as { attempts?: number } | undefined)?.attempts ?? 0}`;
    const { exercises, ...rest } = unit.content;
    return c.json({
      unit: { ...unit, content: { ...rest, exercises: exercises.map((e) => publicExercise(e, seed)) } },
      track, siblings, progress: progress ?? null,
    });
  });

  app.post("/api/units/:id/submit", async (c) => {
    const u = requireUser(c);
    const db = c.get("db");
    const unit = await one<UnitRow>(db, `select * from units where id=$1 and status in ${PUBLISHED}`, [c.req.param("id")]);
    if (!unit) throw new HttpError(404, "الوحدة غير متاحة.");
    const b = await body(c, z.object({ answers: z.record(z.string(), z.unknown()), mode: z.enum(["learn", "review"]).default("learn"), seconds: z.number().min(0).max(7200).default(0) }));
    const threshold = unit.mastery_threshold ?? (await getSetting(db, "mastery_threshold", 80));
    const { results, score } = gradeExercises(unit.content.exercises, b.answers);
    const passed = score >= threshold;
    await db.query(`insert into unit_attempts(user_id, unit_id, mode, score, passed, answers) values ($1,$2,$3,$4,$5,$6)`, [u.id, unit.id, b.mode, score, passed, JSON.stringify(b.answers)]);
    const prev = await one<{ status: string; best_score: number; review_interval_days: number }>(db, `select status, best_score, review_interval_days from unit_progress where user_id=$1 and unit_id=$2`, [u.id, unit.id]);
    const wasMastered = prev?.status === "mastered";
    const interval = passed ? nextInterval(prev?.review_interval_days ?? 0, true) : wasMastered ? 1 : 0;
    await db.query(
      `insert into unit_progress(user_id, unit_id, status, best_score, attempts, mastered_at, review_interval_days, next_review_at, updated_at)
       values ($1,$2,$3,$4,1,$5,$6, case when $6::int > 0 then now() + ($6::int * interval '1 day') else null end, now())
       on conflict (user_id, unit_id) do update set
         status = case when unit_progress.status='mastered' or excluded.status='mastered' then 'mastered' else 'in_progress' end,
         best_score = greatest(unit_progress.best_score, excluded.best_score),
         attempts = unit_progress.attempts + 1,
         mastered_at = coalesce(unit_progress.mastered_at, excluded.mastered_at),
         review_interval_days = excluded.review_interval_days,
         next_review_at = excluded.next_review_at,
         updated_at = now()`,
      [u.id, unit.id, passed ? "mastered" : "in_progress", score, passed ? new Date().toISOString() : null, interval],
    );
    const minutes = Math.min(Math.max(b.seconds / 60, 1), unit.minutes * 2);
    let points: number = b.mode === "review" ? POINTS.review_done : POINTS.unit_attempt;
    if (passed && !wasMastered) points += POINTS.unit_mastered;
    await logActivity(db, u.id, b.mode === "review" ? "review" : "unit_attempt", { ref: unit.id, minutes, points, meta: { score, passed } });
    return c.json({ score, passed, threshold, results, newlyMastered: passed && !wasMastered, nextReviewDays: interval || null, points });
  });

  app.post("/api/units/:id/open-feedback", async (c) => {
    const u = requireUser(c);
    const db = c.get("db");
    const unit = await one<UnitRow>(db, `select * from units where id=$1 and status in ${PUBLISHED}`, [c.req.param("id")]);
    if (!unit) throw new HttpError(404, "الوحدة غير متاحة.");
    const b = await body(c, z.object({ exerciseId: z.string(), text: z.string().trim().min(5, "اكتب إجابة أطول قليلًا.").max(2500) }));
    const ex = unit.content.exercises.find((e) => e.id === b.exerciseId && e.type === "open") as Extract<Exercise, { type: "open" }> | undefined;
    if (!ex) throw new HttpError(404, "التمرين غير موجود.");
    await logActivity(db, u.id, "open_exercise", { ref: `${unit.id}:${ex.id}`, minutes: 3, points: 3 });
    if (!aiAvailable()) {
      return c.json({ mode: "demo", rubric: ex.rubric, message: "الوضع التجريبي: لا يتوفر تقييم آلي حاليًا. راجع إجابتك ذاتيًا بقائمة المحكات، ويمكنك عرضها على الميسّر في مجلس مُبين." });
    }
    const ev = await evaluateWriting(ex.prompt, b.text, ex.rubric);
    return c.json({ mode: "ai", evaluation: ev });
  });

  app.post("/api/units/:id/task", async (c) => {
    const u = requireUser(c);
    const b = await body(c, z.object({ response: z.string().trim().min(10, "صف ما أنجزته بجملة أو أكثر.").max(3000) }));
    const db = c.get("db");
    const unit = await one<{ id: string }>(db, `select id from units where id=$1`, [c.req.param("id")]);
    if (!unit) throw new HttpError(404, "الوحدة غير موجودة.");
    await db.query(
      `insert into unit_progress(user_id, unit_id, status, task_response) values ($1,$2,'in_progress',$3)
       on conflict (user_id, unit_id) do update set task_response = excluded.task_response, updated_at = now()`, [u.id, unit.id, b.response]);
    await logActivity(db, u.id, "real_task", { ref: unit.id, minutes: 5, points: 10 });
    return c.json({ ok: true });
  });

  // ——— لوحة المتعلم ———
  app.get("/api/dashboard", async (c) => {
    const u = requireUser(c);
    const db = c.get("db");
    const profile = await one<{ daily_minutes: number | null; recommended_track: string | null; onboarded_at: string | null }>(db, `select daily_minutes, recommended_track, onboarded_at from profiles where user_id=$1`, [u.id]);
    const [today] = await db.query<{ minutes: string; points: number }>(
      `select coalesce(sum(minutes),0) as minutes, coalesce(sum(points),0)::int as points from activity_log
       where user_id=$1 and (created_at at time zone 'Asia/Riyadh')::date = (now() at time zone 'Asia/Riyadh')::date`, [u.id]);
    const [totals] = await db.query<{ points: number }>(`select coalesce(sum(points),0)::int as points from activity_log where user_id=$1`, [u.id]);
    const trackId = profile?.recommended_track ?? "muhawir";
    const track = await one<{ id: string; name: string; subtitle: string }>(db, `select id, name, subtitle from tracks where id=$1`, [trackId]);
    const trackUnits = await db.query<{ id: string; title: string; minutes: number; status: string | null; best_score: number | null }>(
      `select u.id, u.title, u.minutes, p.status, p.best_score from units u left join unit_progress p on p.unit_id=u.id and p.user_id=$1
       where u.track_id=$2 and u.status in ${PUBLISHED} order by u.sort`, [u.id, trackId]);
    const [overall] = await db.query<{ total: number; mastered: number }>(
      `select count(*)::int as total, count(p.unit_id) filter (where p.status='mastered')::int as mastered
       from units u left join unit_progress p on p.unit_id=u.id and p.user_id=$1 where u.status in ${PUBLISHED} and u.track_id in (select id from tracks where status='active')`, [u.id]);
    const dueReviews = await db.query<{ id: string; title: string; track_id: string }>(
      `select u.id, u.title, u.track_id from unit_progress p join units u on u.id=p.unit_id
       where p.user_id=$1 and p.status='mastered' and p.next_review_at <= now() order by p.next_review_at limit 3`, [u.id]);
    const nextUnits = trackUnits.filter((x) => x.status !== "mastered").slice(0, 2);
    const weekly = await db.query<{ d: string; minutes: string; points: number; n: number }>(
      `select to_char((created_at at time zone 'Asia/Riyadh')::date,'YYYY-MM-DD') as d, sum(minutes) as minutes, sum(points)::int as points, count(*)::int as n
       from activity_log where user_id=$1 and created_at > now() - interval '7 days' group by 1 order by 1`, [u.id]);
    const [weekCounts] = await db.query<{ units: number; mastered: number; sims: number; challenges: number }>(
      `select
        (select count(*)::int from unit_attempts where user_id=$1 and created_at > now() - interval '7 days') as units,
        (select count(*)::int from unit_progress where user_id=$1 and mastered_at > now() - interval '7 days') as mastered,
        (select count(*)::int from sim_attempts where user_id=$1 and created_at > now() - interval '7 days') as sims,
        (select count(*)::int from activity_log where user_id=$1 and kind in ('word_challenge','minute_challenge') and created_at > now() - interval '7 days') as challenges`, [u.id]);
    const upcoming = await db.query(
      `select e.id, e.title, e.starts_at, e.location, p.name as program from event_registrations r join events e on e.id=r.event_id join programs p on p.id=e.program_id
       where r.user_id=$1 and r.status='registered' and e.starts_at > now() order by e.starts_at limit 3`, [u.id]);
    const openTasks = await db.query(
      `select t.id, t.week, t.title from field_tasks t where not exists (select 1 from evidence e where e.task_id=t.id and e.user_id=$1 and e.status <> 'needs_revision') order by t.week limit 2`, [u.id]);
    const badges = await badgesFor(db, u.id);
    const level = await levelFor(db, u.id);
    const latest = await one<{ id: string; kind: string }>(db, `select id, kind from assessments where user_id=$1 and status='completed' order by completed_at desc limit 1`, [u.id]);
    const inProgress = await one<{ id: string; kind: string }>(db, `select id, kind from assessments where user_id=$1 and status='in_progress' order by started_at desc limit 1`, [u.id]);
    let index = null;
    if (latest) index = computeIndex(await loadScores(db, latest.id), await getSetting(db, "index_weights", DEFAULT_WEIGHTS));
    const challenge = await todayChallenge(db, u.id);
    return c.json({
      user: u,
      onboarded: Boolean(profile?.onboarded_at),
      goal: { minutes: profile?.daily_minutes ?? 10, done: Math.round(Number(today.minutes) * 10) / 10, pointsToday: today.points },
      points: totals.points,
      track, trackUnits, overall,
      recommended: [...dueReviews.map((r) => ({ ...r, kind: "review" })), ...nextUnits.map((n) => ({ ...n, kind: "learn" }))].slice(0, 4),
      weekly: { days: weekly.map((w) => ({ ...w, minutes: Number(w.minutes) })), counts: weekCounts },
      upcoming, openTasks, badges, level, index, latestAssessment: latest ?? null, inProgressAssessment: inProgress ?? null, challenge,
    });
  });

  // ——— التحديات اليومية ———
  async function todayChallenge(db: Db, userId: string) {
    const day = riyadhDay();
    const n = Math.floor(new Date(day + "T00:00:00Z").getTime() / 86400000);
    const word = WORDS[n % WORDS.length];
    const topic = MINUTE_TOPICS[n % MINUTE_TOPICS.length];
    const done = await db.query<{ kind: string }>(
      `select distinct kind from activity_log where user_id=$1 and kind in ('word_challenge','minute_challenge') and ref=$2`, [userId, day]);
    return { day, word, topic, wordDone: done.some((d) => d.kind === "word_challenge"), minuteDone: done.some((d) => d.kind === "minute_challenge") };
  }

  app.get("/api/challenges/today", async (c) => {
    const u = requireUser(c);
    return c.json(await todayChallenge(c.get("db"), u.id));
  });

  app.post("/api/challenges/word", async (c) => {
    const u = requireUser(c);
    const db = c.get("db");
    const ch = await todayChallenge(db, u.id);
    const b = await body(c, z.object({ sentence: z.string().trim().min(6, "اكتب جملة تامة.").max(400) }));
    const plain = (s: string) => s.replace(/[ً-ْ]/g, "");
    const usesWord = plain(b.sentence).includes(plain(ch.word.word).slice(0, 3));
    if (ch.wordDone) return c.json({ ok: true, already: true, usesWord });
    await logActivity(db, u.id, "word_challenge", { ref: ch.day, minutes: 2, points: POINTS.word_challenge, meta: { sentence: b.sentence, word: ch.word.word } });
    return c.json({ ok: true, usesWord, points: POINTS.word_challenge });
  });

  app.post("/api/challenges/minute", async (c) => {
    const u = requireUser(c);
    const db = c.get("db");
    const ch = await todayChallenge(db, u.id);
    const ct = c.req.header("content-type") ?? "";
    let meta: Record<string, unknown> = { topic: ch.topic };
    if (ct.includes("multipart/form-data")) {
      const consent = await one<{ granted: boolean }>(db, `select granted from consents where user_id=$1 and kind='voice_recording' order by created_at desc limit 1`, [u.id]);
      if (!consent?.granted) throw new HttpError(403, "يلزم منح الموافقة على التسجيل الصوتي أولًا.");
      const form = await c.req.formData();
      const file = form.get("audio");
      if (!(file instanceof File) || file.size > MAX_AUDIO_BYTES || !/^audio\//.test(file.type)) throw new HttpError(400, "تسجيل غير صالح.");
      const [rec] = await db.query<{ id: string }>(`insert into recordings(user_id, context, ref_id, mime, data, duration_sec) values ($1,'minute_challenge',$2,$3,$4,$5) returning id`,
        [u.id, ch.day, file.type, new Uint8Array(await file.arrayBuffer()), Number(form.get("duration") ?? 0) || null]);
      meta = { ...meta, recordingId: rec.id };
    } else {
      const b = await body(c, z.object({ text: z.string().trim().min(40, "اكتب ما لا يقل عن سطرين.").max(2000) }));
      meta = { ...meta, text: b.text };
    }
    if (!ch.minuteDone) await logActivity(db, u.id, "minute_challenge", { ref: ch.day, minutes: 3, points: POINTS.minute_challenge, meta });
    return c.json({ ok: true, points: ch.minuteDone ? 0 : POINTS.minute_challenge });
  });

  // ——— مؤشر مُبين ———
  app.get("/api/index", async (c) => {
    const u = requireUser(c);
    const db = c.get("db");
    const weights = await getSetting(db, "index_weights", DEFAULT_WEIGHTS);
    const assessments = await db.query<{ id: string; kind: string; status: string; completed_at: string | null; started_at: string }>(
      `select id, kind, status, completed_at, started_at from assessments where user_id=$1 order by started_at`, [u.id]);
    const out = [];
    for (const a of assessments) {
      const scores = await loadScores(db, a.id);
      out.push({ ...a, scores: scores.map(({ detail, ...s }) => ({ ...s, note: (detail as { note?: string; reason?: string })?.note ?? (detail as { reason?: string })?.reason ?? null })), index: computeIndex(scores, weights) });
    }
    const timeline = await db.query<{ week: string; avg: number; n: number }>(
      `select to_char(date_trunc('week', created_at),'YYYY-MM-DD') as week, round(avg(score))::int as avg, count(*)::int as n
       from unit_attempts where user_id=$1 group by 1 order by 1`, [u.id]);
    return c.json({ dimensions: DIMENSIONS.map((d) => ({ ...d, weight: weights[d.id] })), assessments: out, timeline });
  });

  // ——— ملف الإنجاز ———
  app.get("/api/portfolio", async (c) => {
    const u = requireUser(c);
    const db = c.get("db");
    const mastered = await db.query(
      `select u.id, u.title, t.name as track, p.best_score, p.mastered_at, p.task_response from unit_progress p join units u on u.id=p.unit_id join tracks t on t.id=u.track_id
       where p.user_id=$1 and (p.status='mastered' or p.task_response is not null) order by p.mastered_at nulls last`, [u.id]);
    const sims = await db.query(`select id, scenario_id, passed, evaluated_at, evaluation->>'summary' as summary from sim_attempts where user_id=$1 and status='evaluated' order by evaluated_at desc`, [u.id]);
    const evidence = await db.query(
      `select e.id, e.body, e.status, e.rating, e.feedback, e.created_at, t.title as task from evidence e left join field_tasks t on t.id=e.task_id where e.user_id=$1 order by e.created_at desc`, [u.id]);
    const badges = await badgesFor(db, u.id);
    const level = await levelFor(db, u.id);
    const certificates = badges.perTrack
      .filter((t) => t.total > 0 && t.mastered === t.total)
      .map((t) => ({ track: t.track_id, units: t.total }));
    const [hours] = await db.query<{ verified: string | null }>(`select sum(hours) filter (where verified_by is not null) as verified from volunteer_hours where user_id=$1`, [u.id]);
    return c.json({ mastered, sims, evidence, badges: badges.list, level, certificates, volunteerHours: Number(hours?.verified ?? 0), name: u.name });
  });

  // ——— الخصوصية ———
  app.get("/api/recordings", async (c) => {
    const u = requireUser(c);
    return c.json({ recordings: await c.get("db").query(`select id, context, mime, duration_sec, review_status, review_score, review_note, created_at from recordings where user_id=$1 order by created_at desc`, [u.id]) });
  });

  app.get("/api/recordings/:id/audio", async (c) => {
    const u = requireUser(c);
    const rec = await one<{ user_id: string; mime: string; data: Uint8Array }>(c.get("db"), `select user_id, mime, data from recordings where id=$1`, [c.req.param("id")]);
    if (!rec) throw new HttpError(404, "التسجيل غير موجود.");
    if (rec.user_id !== u.id && !["admin", "reviewer", "facilitator"].includes(u.role)) throw new HttpError(403, "لا تملك صلاحية الاستماع إلى هذا التسجيل.");
    return new Response(Buffer.from(rec.data), { headers: { "content-type": rec.mime, "cache-control": "private, no-store" } });
  });

  app.delete("/api/recordings/:id", async (c) => {
    const u = requireUser(c);
    const db = c.get("db");
    const rec = await one<{ id: string; context: string; ref_id: string | null }>(db, `delete from recordings where id=$1 and user_id=$2 returning id, context, ref_id`, [c.req.param("id"), u.id]);
    if (!rec) throw new HttpError(404, "التسجيل غير موجود.");
    if (rec.context === "diagnostic" && rec.ref_id) {
      await db.query(`update assessment_scores set score=null, status='unmeasured', method=null, detail='{"reason":"حذف المتعلم التسجيل."}' where assessment_id=$1 and dimension='speaking' and status='pending_review'`, [rec.ref_id]);
    }
    return c.json({ ok: true });
  });

  app.get("/api/privacy/export", async (c) => {
    const u = requireUser(c);
    const db = c.get("db");
    const q = (sql: string) => db.query(sql, [u.id]);
    const data = {
      exported_at: new Date().toISOString(),
      account: await q(`select id, email, name, role, created_at from users where id=$1`),
      profile: await q(`select * from profiles where user_id=$1`),
      consents: await q(`select kind, granted, created_at from consents where user_id=$1`),
      assessments: await q(`select a.*, (select json_agg(s) from assessment_scores s where s.assessment_id=a.id) as scores from assessments a where user_id=$1`),
      unit_progress: await q(`select * from unit_progress where user_id=$1`),
      unit_attempts: await q(`select unit_id, mode, score, passed, created_at from unit_attempts where user_id=$1`),
      activity: await q(`select kind, ref, minutes, points, created_at from activity_log where user_id=$1`),
      simulations: await q(`select scenario_id, mode, transcript, evaluation, created_at from sim_attempts where user_id=$1`),
      assistant: await q(`select role, content, created_at from assistant_messages where user_id=$1`),
      evidence: await q(`select task_id, body, status, feedback, created_at from evidence where user_id=$1`),
      recordings: await q(`select id, context, created_at from recordings where user_id=$1`),
    };
    c.header("content-disposition", `attachment; filename="mubeen-data-${riyadhDay()}.json"`);
    return c.json(data);
  });

  app.delete("/api/account", async (c) => {
    const u = requireUser(c);
    const b = await body(c, z.object({ password: z.string() }));
    const db = c.get("db");
    const row = await one<{ password_hash: string }>(db, `select password_hash from users where id=$1`, [u.id]);
    if (!row || !(await verifyPassword(b.password, row.password_hash))) throw new HttpError(401, "كلمة المرور غير صحيحة.");
    await db.query(`delete from users where id=$1`, [u.id]);
    return c.json({ ok: true });
  });
}
