import { Link } from "react-router-dom";
import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from "react";
import { FlaskConical, Info, Loader2, ShieldCheck } from "lucide-react";
import { Eyebrow, GoldRule } from "./brand";

type Variant = "primary" | "gold" | "outline" | "ghost" | "light" | "danger";
const variants: Record<Variant, string> = {
  primary: "bg-brand text-white hover:bg-brand-700 shadow-soft",
  gold: "bg-gold text-white hover:bg-gold-ink shadow-soft",
  outline: "border border-brand/25 text-brand bg-white hover:border-brand hover:bg-brand-50",
  ghost: "text-brand hover:bg-brand-50",
  light: "bg-white text-brand hover:bg-gold-50",
  danger: "bg-danger text-white hover:opacity-90",
};
const base = "inline-flex items-center justify-center gap-2 rounded-full px-5 py-2.5 text-[0.95rem] font-semibold transition duration-200 active:scale-[0.98] disabled:opacity-50 disabled:active:scale-100";

export function Button({ variant = "primary", loading, className = "", children, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; loading?: boolean }) {
  return (
    <button className={`${base} ${variants[variant]} ${className}`} disabled={loading || p.disabled} {...p}>
      {loading && <Loader2 className="size-4 animate-spin" />}
      {children}
    </button>
  );
}

export function LinkButton({ to, variant = "primary", className = "", children }: { to: string; variant?: Variant; className?: string; children: ReactNode }) {
  return (
    <Link to={to} className={`${base} ${variants[variant]} ${className}`}>
      {children}
    </Link>
  );
}

export function Card({ className = "", children, as: As = "div" }: { className?: string; children: ReactNode; as?: "div" | "section" | "article" }) {
  return <As className={`rounded-[var(--radius-card)] border border-line bg-white p-5 shadow-soft sm:p-6 ${className}`}>{children}</As>;
}

export function Badge({ tone = "brand", children, className = "" }: { tone?: "brand" | "gold" | "muted" | "success" | "danger"; children: ReactNode; className?: string }) {
  const t = {
    brand: "bg-brand-50 text-brand border-brand-100",
    gold: "bg-gold-50 text-gold-ink border-gold-100",
    muted: "bg-ivory text-muted border-line",
    success: "bg-[#eaf5ee] text-success border-[#cfe7d8]",
    danger: "bg-[#fbeceb] text-danger border-[#f2d3cf]",
  }[tone];
  return <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${t} ${className}`}>{children}</span>;
}

export function Progress({ value, className = "", tone = "brand", label }: { value: number; className?: string; tone?: "brand" | "gold"; label?: string }) {
  const v = Math.max(0, Math.min(100, value));
  return (
    <div className={`h-2.5 w-full overflow-hidden rounded-full bg-brand-50 ${className}`} role="progressbar" aria-valuenow={Math.round(v)} aria-valuemin={0} aria-valuemax={100} aria-label={label}>
      <div className={`h-full rounded-full transition-[width] duration-700 ${tone === "gold" ? "bg-gold" : "bg-brand"}`} style={{ width: `${v}%` }} />
    </div>
  );
}

export function SectionTitle({ eyebrow, title, lead, center = false, light = false }: { eyebrow?: string; title: ReactNode; lead?: ReactNode; center?: boolean; light?: boolean }) {
  return (
    <div className={`mb-8 max-w-2xl ${center ? "mx-auto text-center [&_p]:justify-center" : ""}`}>
      {eyebrow && <Eyebrow light={light}>{eyebrow}</Eyebrow>}
      <h2 className={`text-2xl sm:text-[2rem] ${light ? "text-white" : ""}`}>{title}</h2>
      <GoldRule className={`mt-3 ${center ? "mx-auto" : ""}`} />
      {lead && <p className={`mt-4 text-[1.05rem] ${light ? "text-white/85" : "text-muted"}`}>{lead}</p>}
    </div>
  );
}

export function PageHeader({ eyebrow, title, lead, actions }: { eyebrow?: string; title: string; lead?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        {eyebrow && <Eyebrow>{eyebrow}</Eyebrow>}
        <h1 className="text-2xl sm:text-3xl">{title}</h1>
        <GoldRule className="mt-3" />
        {lead && <p className="mt-3 max-w-2xl text-muted">{lead}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

/** تنبيه الوضع التجريبي — يُعرض حيثما غاب التكامل الخارجي */
export function DemoNotice({ children }: { children: ReactNode }) {
  return (
    <div className="flex items-start gap-3 rounded-2xl border border-gold-100 bg-gold-50 p-4 text-sm text-ink" role="note">
      <FlaskConical className="mt-0.5 size-5 shrink-0 text-gold-ink" />
      <div>{children}</div>
    </div>
  );
}

export function InfoNote({ children, icon = "info" }: { children: ReactNode; icon?: "info" | "shield" }) {
  const I = icon === "shield" ? ShieldCheck : Info;
  return (
    <div className="flex items-start gap-3 rounded-2xl border border-brand-100 bg-brand-50 p-4 text-sm text-ink" role="note">
      <I className="mt-0.5 size-5 shrink-0 text-brand" />
      <div>{children}</div>
    </div>
  );
}

export function PilotBadge({ status }: { status: string }) {
  if (status === "approved") return <Badge tone="success">معتمد</Badge>;
  return <Badge tone="gold">محتوى تجريبي — بانتظار التحكيم</Badge>;
}

export function Field({ label, hint, error, children }: { label: string; hint?: string; error?: string | null; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-semibold text-ink">{label}</span>
      {children}
      {hint && !error && <span className="mt-1 block text-xs text-muted">{hint}</span>}
      {error && <span className="mt-1 block text-xs font-semibold text-danger">{error}</span>}
    </label>
  );
}

const inputCls = "w-full rounded-xl border border-line bg-white px-4 py-2.5 text-ink placeholder:text-muted/70 transition focus:border-brand focus:outline-none focus:ring-4 focus:ring-brand/10";
export const Input = (p: InputHTMLAttributes<HTMLInputElement>) => <input {...p} className={`${inputCls} ${p.className ?? ""}`} />;
export const Textarea = (p: TextareaHTMLAttributes<HTMLTextAreaElement>) => <textarea rows={5} {...p} className={`${inputCls} leading-8 ${p.className ?? ""}`} />;
export const Select = (p: SelectHTMLAttributes<HTMLSelectElement>) => <select {...p} className={`${inputCls} ${p.className ?? ""}`} />;

export function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`rounded-full border px-4 py-2 text-sm font-semibold transition ${active ? "border-brand bg-brand text-white shadow-soft" : "border-line bg-white text-ink hover:border-brand/40 hover:bg-brand-50"}`}
    >
      {children}
    </button>
  );
}

export function Spinner({ label = "جارٍ التحميل…" }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-3 py-16 text-muted" role="status">
      <Loader2 className="size-5 animate-spin text-brand" />
      {label}
    </div>
  );
}

export function ErrorBox({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="rounded-2xl border border-[#f2d3cf] bg-[#fbeceb] p-4 text-sm text-danger" role="alert">
      {message}
      {onRetry && (
        <button className="ms-3 font-semibold underline" onClick={onRetry}>
          إعادة المحاولة
        </button>
      )}
    </div>
  );
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="rounded-2xl border border-dashed border-line bg-ivory/60 p-6 text-center">
      <p className="font-display font-bold text-brand">{title}</p>
      {children && <div className="mt-2 text-sm text-muted">{children}</div>}
    </div>
  );
}

export function Stat({ label, value, hint, icon }: { label: string; value: ReactNode; hint?: ReactNode; icon?: ReactNode }) {
  return (
    <div className="rounded-2xl border border-line bg-white p-4">
      <div className="flex items-center gap-2 text-sm text-muted">
        {icon}
        {label}
      </div>
      <div className="mt-1 font-display text-2xl font-bold text-brand">{value}</div>
      {hint && <div className="mt-0.5 text-xs text-muted">{hint}</div>}
    </div>
  );
}

export function Container({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`mx-auto w-full max-w-6xl px-4 sm:px-6 ${className}`}>{children}</div>;
}
