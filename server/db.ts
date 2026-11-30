import { readFileSync, readdirSync, mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

/**
 * Minimal database interface shared by the two adapters:
 *  - PostgreSQL (production, e.g. Supabase) via DATABASE_URL
 *  - PGlite (real PostgreSQL compiled to WASM) for local development and tests
 * Both speak the same SQL, so migrations and queries are identical.
 */
export interface Db {
  query<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<T[]>;
  exec(sql: string): Promise<void>;
  close(): Promise<void>;
  kind: "postgres" | "pglite";
}

const here = path.dirname(fileURLToPath(import.meta.url));

export async function openDb(opts: { url?: string; dataDir?: string; memory?: boolean } = {}): Promise<Db> {
  const url = opts.url ?? process.env.DATABASE_URL;
  if (url && !opts.memory) {
    const pg = await import("pg");
    const pool = new pg.default.Pool({
      connectionString: url,
      ssl: /localhost|127\.0\.0\.1/.test(url) ? undefined : { rejectUnauthorized: false },
      max: 10,
    });
    return {
      kind: "postgres",
      async query(sql, params = []) {
        const r = await pool.query(sql, params as unknown[]);
        return r.rows;
      },
      async exec(sql) {
        await pool.query(sql);
      },
      async close() {
        await pool.end();
      },
    };
  }
  const { PGlite } = await import("@electric-sql/pglite");
  let pglite;
  if (opts.memory) {
    pglite = new PGlite();
  } else {
    const dir = opts.dataDir ?? process.env.MUBEEN_DATA_DIR ?? "./data/pglite";
    mkdirSync(dir, { recursive: true });
    pglite = new PGlite(dir);
  }
  await pglite.waitReady;
  return {
    kind: "pglite",
    async query(sql, params = []) {
      const r = await pglite.query(sql, params as unknown[]);
      return r.rows as never[];
    },
    async exec(sql) {
      await pglite.exec(sql);
    },
    async close() {
      await pglite.close();
    },
  };
}

export async function migrate(db: Db) {
  await db.exec(`create table if not exists schema_migrations (name text primary key, applied_at timestamptz not null default now())`);
  const dir = path.join(here, "migrations");
  const files = readdirSync(dir).filter((f) => f.endsWith(".sql")).sort();
  const done = new Set((await db.query<{ name: string }>(`select name from schema_migrations`)).map((r) => r.name));
  for (const f of files) {
    if (done.has(f)) continue;
    await db.exec(readFileSync(path.join(dir, f), "utf8"));
    await db.query(`insert into schema_migrations(name) values ($1)`, [f]);
  }
}

export async function one<T>(db: Db, sql: string, params: unknown[] = []): Promise<T | undefined> {
  const rows = await db.query<T>(sql, params);
  return rows[0];
}
