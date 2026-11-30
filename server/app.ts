import { Hono } from "hono";
import { secureHeaders } from "hono/secure-headers";
import { bodyLimit } from "hono/body-limit";
import type { Db } from "./db";
import { csrfGuard, HttpError, sessionMiddleware, type AppEnv } from "./auth";
import { registerLearner } from "./routes/learner";
import { registerLearning } from "./routes/learning";
import { registerAi } from "./routes/ai-features";
import { registerCommunity } from "./routes/community";
import { registerAdmin } from "./routes/admin";
import { aiAvailable } from "./ai";

export function createApp(db: Db) {
  const app = new Hono<AppEnv>();
  app.use("*", secureHeaders({ crossOriginEmbedderPolicy: false, contentSecurityPolicy: undefined }));
  app.use("/api/*", bodyLimit({ maxSize: 6 * 1024 * 1024, onError: (c) => c.json({ error: "حجم الطلب أكبر من المسموح." }, 413) }));
  app.use("/api/*", async (c, next) => {
    c.set("db", db);
    await next();
  });
  app.use("/api/*", sessionMiddleware);
  app.use("/api/*", csrfGuard);

  app.get("/api/health", (c) => c.json({ ok: true, db: db.kind, ai: aiAvailable() }));
  registerLearner(app);
  registerLearning(app);
  registerAi(app);
  registerCommunity(app);
  registerAdmin(app);

  app.notFound((c) => (c.req.path.startsWith("/api/") ? c.json({ error: "المسار غير موجود." }, 404) : c.text("Not found", 404)));
  app.onError((err, c) => {
    if (err instanceof HttpError) return c.json({ error: err.message }, err.status);
    console.error(err);
    return c.json({ error: "حدث خطأ غير متوقع. حاول مرة أخرى." }, 500);
  });
  return app;
}
