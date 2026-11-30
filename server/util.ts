import type { Context } from "hono";
import { z } from "zod";
import type { Db } from "./db";
import { HttpError, type AppEnv } from "./auth";

export async function body<T extends z.ZodType>(c: Context<AppEnv>, schema: T): Promise<z.infer<T>> {
  let raw: unknown;
  try {
    raw = await c.req.json();
  } catch {
    throw new HttpError(400, "صيغة الطلب غير صحيحة.");
  }
  const r = schema.safeParse(raw);
  if (!r.success) {
    const first = r.error.issues[0];
    throw new HttpError(400, first?.message && /[؀-ۿ]/.test(first.message) ? first.message : "بيانات غير مكتملة أو غير صحيحة.");
  }
  return r.data;
}

export async function logActivity(db: Db, userId: string, kind: string, opts: { ref?: string; minutes?: number; points?: number; meta?: unknown } = {}) {
  await db.query(
    `insert into activity_log(user_id, kind, ref, minutes, points, meta) values ($1,$2,$3,$4,$5,$6)`,
    [userId, kind, opts.ref ?? null, opts.minutes ?? 0, opts.points ?? 0, JSON.stringify(opts.meta ?? {})],
  );
}

export async function getSetting<T>(db: Db, key: string, fallback: T): Promise<T> {
  const rows = await db.query<{ value: T }>(`select value from settings where key = $1`, [key]);
  return rows[0]?.value ?? fallback;
}

export function wordCount(s: string) {
  return s.trim().split(/\s+/).filter(Boolean).length;
}

/** خلط حتمي حسب بذرة (لترتيب بطاقات التمارين دون كشف الترتيب الصحيح) */
export function seededShuffle<T>(arr: T[], seedStr: string): T[] {
  let h = 2166136261;
  for (const ch of seedStr) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    const j = Math.abs(h) % (i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  if (a.length > 1 && a.every((x, i) => x === arr[i])) [a[0], a[1]] = [a[1], a[0]];
  return a;
}

export const MAX_AUDIO_BYTES = 3 * 1024 * 1024;
export const MAX_FILE_BYTES = 4 * 1024 * 1024;
export const ALLOWED_EVIDENCE_MIME = ["image/jpeg", "image/png", "image/webp", "application/pdf", "audio/webm", "audio/ogg", "audio/mp4", "audio/mpeg"];
