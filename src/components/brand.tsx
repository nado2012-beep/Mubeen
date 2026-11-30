import type { SVGProps } from "react";

/**
 * الشعار الأصلي كما ورد في دليل الهوية (صورة نقطية دون إعادة رسم).
 * يوضع داخل حقل أبيض مع مساحة حماية لا تقل عن 10% من ارتفاعه، وبعرض لا يقل عن 200 بكسل.
 */
export function Logo({ width = 220, className = "", eager = false }: { width?: number; className?: string; eager?: boolean }) {
  const w = Math.max(200, width);
  return (
    <div className={`inline-block bg-white ${className}`} style={{ padding: Math.round(w * 0.1) }}>
      <img
        src={w > 300 ? "/brand/mubeen-logo.webp" : "/brand/mubeen-logo-600.webp"}
        width={w}
        height={Math.round((w * 993) / 1042)}
        alt="شعار مُبين — بلسان عربي مبين"
        loading={eager ? "eager" : "lazy"}
        decoding="async"
        className="block h-auto max-w-full"
        style={{ width: w }}
      />
    </div>
  );
}

/** الاسم المختصر بخط العناوين للمواضع الضيقة (الترويسة) — ليس بديلًا عن الشعار */
export function Wordmark({ light = false }: { light?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2">
      <Diamond className={`size-3 ${light ? "text-gold-100" : "text-gold"}`} />
      <span className={`font-display text-[1.35rem] font-bold leading-none ${light ? "text-white" : "text-brand"}`}>مُبين</span>
    </span>
  );
}

/** المعين الهندسي المستوحى من نقاط الحروف */
export function Diamond(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 10 10" aria-hidden="true" {...props}>
      <path d="M5 0.6 9.4 5 5 9.4 0.6 5z" fill="currentColor" />
    </svg>
  );
}

export function DiamondRow({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-1.5 ${className}`} aria-hidden="true">
      <Diamond className="size-2.5 text-gold" />
      <Diamond className="size-2.5 text-gold" />
      <Diamond className="size-2.5 text-gold" />
    </span>
  );
}

/** انحناءة الصفحات المستوحاة من الكتاب المفتوح */
export function BookCurve({ className = "", strokeWidth = 7 }: { className?: string; strokeWidth?: number }) {
  return (
    <svg viewBox="0 0 220 70" className={className} aria-hidden="true" fill="none">
      <path d="M8 42 C 45 6, 92 6, 110 34 C 128 6, 175 6, 212 42" stroke="var(--color-gold)" strokeWidth={strokeWidth} strokeLinecap="butt" />
      <path d="M8 62 C 45 26, 92 26, 110 56 C 128 26, 175 26, 212 62" stroke="var(--color-brand)" strokeWidth={strokeWidth} strokeLinecap="butt" />
    </svg>
  );
}

/** القوس الزخرفي المبسط */
export function Arch({ className = "", strokeWidth = 2.5 }: { className?: string; strokeWidth?: number }) {
  return (
    <svg viewBox="0 0 120 110" className={className} aria-hidden="true" fill="none">
      <path
        d="M10 108 V66 C10 50 18 44 30 42 C31 28 42 20 52 17 C56 15 58 11 60 4 C62 11 64 15 68 17 C78 20 89 28 90 42 C102 44 110 50 110 66 V108"
        stroke="currentColor"
        strokeWidth={strokeWidth}
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** فاصل العنوان: خط ذهبي قصير كما في دليل الهوية */
export function GoldRule({ className = "" }: { className?: string }) {
  return <span className={`block h-[3px] w-14 bg-gold ${className}`} aria-hidden="true" />;
}

export function Eyebrow({ children, light = false }: { children: React.ReactNode; light?: boolean }) {
  return (
    <p className={`mb-2 flex items-center gap-2 text-sm font-semibold ${light ? "text-gold-100" : "text-gold-ink"}`}>
      <Diamond className="size-2.5" />
      {children}
    </p>
  );
}
