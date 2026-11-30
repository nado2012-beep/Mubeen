import { randomBytes, scrypt as _scrypt, timingSafeEqual, createHash } from "node:crypto";
import { promisify } from "node:util";
import type { Context, MiddlewareHandler } from "hono";
import { getCookie, setCookie, deleteCookie } from "hono/cookie";
import type { Db } from "./db";
import { one } from "./db";

const scrypt = promisify(_scrypt) as (pw: string, salt: Buffer, len: number) => Promise<Buffer>;

export type Role = "learner" | "admin" | "reviewer" | "facilitator" | "impact" | "partner";
export const ROLES: Role[] = ["learner", "admin", "reviewer", "facilitator", "impact", "partner"];
export interface SessionUser { id: string; email: string; name: string; role: Role }

export type AppEnv = { Variables: { db: Db; user: SessionUser | null } };

const COOKIE = "mubeen_session";
const SESSION_DAYS = 30;

export async function hashPassword(pw: string) {
  const salt = randomBytes(16);
  const key = await scrypt(pw, salt, 64);
  return `scrypt$${salt.toString("base64")}$${key.toString("base64")}`;
}

export async function verifyPassword(pw: string, stored: string) {
  const [alg, saltB64, keyB64] = stored.split("$");
  if (alg !== "scrypt" || !saltB64 || !keyB64) return false;
  const key = Buffer.from(keyB64, "base64");
  const test = await scrypt(pw, Buffer.from(saltB64, "base64"), key.length);
  return timingSafeEqual(key, test);
}

const sha = (s: string) => createHash("sha256").update(s).digest("hex");

export async function createSession(c: Context<AppEnv>, userId: string) {
  const token = randomBytes(32).toString("base64url");
  const db = c.get("db");
  await db.query(`insert into sessions(token_hash, user_id, expires_at) values ($1,$2, now() + interval '${SESSION_DAYS} days')`, [sha(token), userId]);
  setCookie(c, COOKIE, token, {
    httpOnly: true,
    sameSite: "Lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_DAYS * 86400,
  });
}

export async function destroySession(c: Context<AppEnv>) {
  const token = getCookie(c, COOKIE);
  if (token) await c.get("db").query(`delete from sessions where token_hash = $1`, [sha(token)]);
  deleteCookie(c, COOKIE, { path: "/" });
}

export const sessionMiddleware: MiddlewareHandler<AppEnv> = async (c, next) => {
  c.set("user", null);
  const token = getCookie(c, COOKIE);
  if (token) {
    const u = await one<SessionUser>(
      c.get("db"),
      `select u.id, u.email, u.name, u.role from sessions s join users u on u.id = s.user_id
       where s.token_hash = $1 and s.expires_at > now()`,
      [sha(token)],
    );
    // وضع العرض والتجربة: عند تفعيل MUBEEN_OPEN_ACCESS يحصل كل مستخدم مسجّل على كل الصلاحيات
    // (دون تغيير الأدوار المخزنة؛ إزالة المتغير تعيد الصلاحيات كما كانت)
    if (u) c.set("user", process.env.MUBEEN_OPEN_ACCESS === "1" ? { ...u, role: "admin" } : u);
  }
  await next();
};

/** حماية CSRF: الطلبات المغيّرة يجب أن تأتي من واجهة مُبين نفسها */
export const csrfGuard: MiddlewareHandler<AppEnv> = async (c, next) => {
  if (!["GET", "HEAD", "OPTIONS"].includes(c.req.method) && c.req.header("x-mubeen") !== "1") {
    return c.json({ error: "طلب غير صالح." }, 403);
  }
  await next();
};

export function requireUser(c: Context<AppEnv>): SessionUser {
  const u = c.get("user");
  if (!u) throw new HttpError(401, "يلزم تسجيل الدخول.");
  return u;
}

export function requireRole(c: Context<AppEnv>, ...roles: Role[]): SessionUser {
  const u = requireUser(c);
  if (u.role !== "admin" && !roles.includes(u.role)) throw new HttpError(403, "لا تملك صلاحية الوصول إلى هذا القسم.");
  return u;
}

export class HttpError extends Error {
  constructor(public status: 400 | 401 | 403 | 404 | 409 | 413 | 429 | 500, message: string) {
    super(message);
  }
}

/** حدّ بسيط لمحاولات الدخول لكل عنوان */
const attempts = new Map<string, { n: number; at: number }>();
export function rateLimit(key: string, max = 10, windowMs = 10 * 60 * 1000) {
  const now = Date.now();
  const a = attempts.get(key);
  if (!a || now - a.at > windowMs) {
    attempts.set(key, { n: 1, at: now });
    return;
  }
  a.n++;
  if (a.n > max) throw new HttpError(429, "محاولات كثيرة. حاول بعد دقائق.");
}
