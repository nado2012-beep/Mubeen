import { useState, type FormEvent } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { api } from "../lib/api";
import { useAuth } from "../lib/auth";
import { Logo } from "../components/brand";
import { Button, Container, ErrorBox, Field, Input } from "../components/ui";

export default function Auth({ mode }: { mode: "login" | "register" }) {
  const { me, refresh } = useAuth();
  const nav = useNavigate();
  const [sp] = useSearchParams();
  const next = sp.get("next") && sp.get("next")!.startsWith("/") ? sp.get("next")! : null;
  const [form, setForm] = useState({ name: "", email: "", password: "", consent: false });
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm((f) => ({ ...f, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value }));

  // وضع العرض: لا حسابات، فصفحتا الدخول والتسجيل تحيلان مباشرة إلى المنصة
  if (me?.openAccess) return <Navigate to={next ?? "/dashboard"} replace />;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      if (mode === "register") await api.post("/api/auth/register", form);
      else await api.post("/api/auth/login", { email: form.email, password: form.password });
      await refresh();
      const me = await api.get("/api/me");
      if (me.user.role !== "learner") nav(next ?? "/admin");
      else if (!me.profile?.onboarded_at) nav(`/onboarding${next ? `?next=${encodeURIComponent(next)}` : ""}`);
      else nav(next ?? "/dashboard");
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Container className="grid min-h-[75vh] items-center gap-10 py-12 lg:grid-cols-2">
      <div className="hidden justify-center lg:flex">
        <div className="text-center">
          <Logo width={300} eager className="rounded-[2rem] border border-line shadow-soft" />
          <p className="mt-6 font-display text-lg text-brand">من التعلّم إلى التمكّن… ومن اللسان إلى الأثر</p>
        </div>
      </div>
      <div className="mx-auto w-full max-w-md">
        <h1 className="text-2xl sm:text-3xl">{mode === "register" ? "ابدأ رحلتك مع مُبين" : "مرحبًا بعودتك"}</h1>
        <p className="mt-2 text-muted">{mode === "register" ? "أنشئ حسابك ليُحفظ تقدّمك وتصلك توصيات تناسبك." : "سجّل دخولك لمتابعة رحلتك من حيث توقفت."}</p>
        <form onSubmit={submit} className="mt-8 space-y-4" noValidate>
          {mode === "register" && (
            <Field label="الاسم (أو اسم مستعار)">
              <Input value={form.name} onChange={set("name")} autoComplete="nickname" required minLength={2} />
            </Field>
          )}
          <Field label="البريد الإلكتروني">
            <Input type="email" dir="ltr" className="text-left" value={form.email} onChange={set("email")} autoComplete="email" required />
          </Field>
          <Field label="كلمة المرور" hint={mode === "register" ? "8 أحرف على الأقل." : undefined}>
            <Input type="password" dir="ltr" className="text-left" value={form.password} onChange={set("password")} autoComplete={mode === "register" ? "new-password" : "current-password"} required minLength={8} />
          </Field>
          {mode === "register" && (
            <label className="flex items-start gap-3 rounded-xl bg-ivory p-3 text-sm">
              <input type="checkbox" checked={form.consent} onChange={set("consent")} className="mt-1 size-4 accent-[var(--color-brand)]" />
              <span>
                أوافق على <Link to="/privacy" className="font-semibold text-brand underline" target="_blank">سياسة الخصوصية</Link>، وأعلم أن بياناتي التعليمية تُستعمل لتخصيص تعلمي فقط، ويمكنني تصديرها أو حذف حسابي في أي وقت.
              </span>
            </label>
          )}
          {error && <ErrorBox message={error} />}
          <Button type="submit" loading={loading} className="w-full py-3">
            {mode === "register" ? "إنشاء الحساب" : "تسجيل الدخول"}
          </Button>
        </form>
        <p className="mt-6 text-center text-sm text-muted">
          {mode === "register" ? (
            <>لديك حساب؟ <Link to={`/login${next ? `?next=${next}` : ""}`} className="font-semibold text-brand">سجّل الدخول</Link></>
          ) : (
            <>جديد في مُبين؟ <Link to={`/register${next ? `?next=${next}` : ""}`} className="font-semibold text-brand">أنشئ حسابًا</Link></>
          )}
        </p>
      </div>
    </Container>
  );
}
