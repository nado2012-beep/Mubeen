import { serve } from "@hono/node-server";
import { serveStatic } from "@hono/node-server/serve-static";
import { existsSync, readFileSync } from "node:fs";
import { openDb, migrate } from "./db";
import { seed } from "./seed";
import { createApp } from "./app";
import { aiAvailable } from "./ai";

// تحميل .env محليًا دون اعتماديات إضافية
if (existsSync(".env")) {
  for (const line of readFileSync(".env", "utf8").split("\n")) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && process.env[m[1]] === undefined && m[2] !== "") process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
}

const db = await openDb();
await migrate(db);
await seed(db);
const app = createApp(db);

if (process.env.NODE_ENV === "production" && existsSync("dist")) {
  app.use("/*", serveStatic({ root: "./dist" }));
  const indexHtml = readFileSync("dist/index.html", "utf8");
  app.get("*", (c) => (c.req.path.startsWith("/api/") ? c.notFound() : c.html(indexHtml)));
}

const port = Number(process.env.PORT ?? 8787);
serve({ fetch: app.fetch, port }, () => {
  console.log(`مُبين يعمل على http://localhost:${port} — قاعدة البيانات: ${db.kind} — الذكاء الاصطناعي: ${aiAvailable() ? "مفعّل" : "وضع تجريبي"}`);
});
