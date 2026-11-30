import { useEffect, useState, type ReactNode } from "react";
import { Link, NavLink, Navigate, Outlet, useLocation, useNavigate } from "react-router-dom";
import { BookOpen, Bot, ChevronDown, Fingerprint, LayoutDashboard, LibraryBig, LogOut, Menu, MessagesSquare, Settings2, ShieldCheck, Trophy, Users, X, Gauge } from "lucide-react";
import { useAuth, isStaff } from "../lib/auth";
import { ROLE_LABEL } from "../lib/labels";
import { BookCurve, Diamond, Logo, Wordmark } from "./brand";
import { Container, Spinner } from "./ui";

const publicNav = [
  { to: "/tracks", label: "المسارات" },
  { to: "/lab", label: "مختبر المحاكاة" },
  { to: "/rawafid", label: "روافد" },
  { to: "/community", label: "المجتمع" },
];
const learnerNav = [
  { to: "/dashboard", label: "لوحتي", icon: LayoutDashboard },
  { to: "/tracks", label: "المسارات", icon: BookOpen },
  { to: "/assistant", label: "مُبين", icon: Bot },
  { to: "/lab", label: "المحاكاة", icon: MessagesSquare },
  { to: "/rawafid", label: "روافد", icon: LibraryBig },
  { to: "/community", label: "المجتمع", icon: Users },
];

function UserMenu() {
  const { me, logout } = useAuth();
  const nav = useNavigate();
  const [open, setOpen] = useState(false);
  const loc = useLocation();
  useEffect(() => { setOpen(false); }, [loc.pathname]);
  if (!me?.user) return null;
  const items = [
    { to: "/index", label: "مؤشري اللغوي", icon: Gauge },
    { to: "/portfolio", label: "ملف الإنجاز", icon: Trophy },
    { to: "/diagnostic", label: "بصمتي اللغوية", icon: Fingerprint },
    { to: "/privacy", label: "الخصوصية وبياناتي", icon: ShieldCheck },
    ...(isStaff(me.user.role) ? [{ to: "/admin", label: "لوحة الإدارة", icon: Settings2 }] : []),
  ];
  return (
    <div className="relative">
      <button onClick={() => setOpen((o) => !o)} className="flex items-center gap-2 rounded-full border border-line bg-white py-1.5 pe-3 ps-1.5 text-sm font-semibold text-brand hover:border-brand/40" aria-expanded={open} aria-haspopup="menu">
        <span className="grid size-8 place-items-center rounded-full bg-brand font-display text-sm text-white">{me.user.name.trim()[0]}</span>
        <span className="hidden max-w-28 truncate sm:inline">{me.user.name}</span>
        <ChevronDown className="size-4" />
      </button>
      {open && (
        <div role="menu" className="absolute end-0 top-12 z-50 w-60 animate-rise rounded-2xl border border-line bg-white p-2 shadow-lift">
          <div className="border-b border-line px-3 pb-2 pt-1 text-xs text-muted">{ROLE_LABEL[me.user.role]}</div>
          {items.map((i) => (
            <Link key={i.to} to={i.to} role="menuitem" className="flex items-center gap-3 rounded-xl px-3 py-2 text-sm hover:bg-brand-50">
              <i.icon className="size-4 text-brand" />
              {i.label}
            </Link>
          ))}
          {!me.openAccess && <button
            role="menuitem"
            onClick={async () => {
              await logout();
              nav("/");
            }}
            className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm text-danger hover:bg-[#fbeceb]"
          >
            <LogOut className="size-4" />
            تسجيل الخروج
          </button>}
        </div>
      )}
    </div>
  );
}

export function Header({ transparent = false }: { transparent?: boolean }) {
  const { me } = useAuth();
  const [open, setOpen] = useState(false);
  const loc = useLocation();
  useEffect(() => { setOpen(false); }, [loc.pathname]);
  const nav = me?.user ? learnerNav : publicNav;
  return (
    <header className={`sticky top-0 z-40 ${transparent ? "bg-white/85" : "bg-white/95"} border-b border-line backdrop-blur-md no-print`}>
      <Container className="flex h-16 items-center justify-between gap-4">
        <Link to={me?.user ? "/dashboard" : "/"} aria-label="مُبين — الصفحة الرئيسية">
          <Wordmark />
        </Link>
        <nav className="hidden items-center gap-1 lg:flex" aria-label="التنقل الرئيسي">
          {nav.map((n) => (
            <NavLink key={n.to} to={n.to} className={({ isActive }) => `rounded-full px-3.5 py-2 text-sm font-semibold transition ${isActive ? "bg-brand-50 text-brand" : "text-ink/80 hover:text-brand"}`}>
              {n.label}
            </NavLink>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          {me?.user ? (
            <UserMenu />
          ) : me ? (
            <>
              <Link to="/login" className="hidden rounded-full px-4 py-2 text-sm font-semibold text-brand hover:bg-brand-50 sm:inline-flex">
                دخول
              </Link>
              <Link to="/register" className="rounded-full bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700">
                ابدأ رحلتك
              </Link>
            </>
          ) : null}
          <button className="rounded-full p-2 text-brand hover:bg-brand-50 lg:hidden" onClick={() => setOpen((o) => !o)} aria-label={open ? "إغلاق القائمة" : "فتح القائمة"} aria-expanded={open}>
            {open ? <X className="size-6" /> : <Menu className="size-6" />}
          </button>
        </div>
      </Container>
      {open && (
        <nav className="animate-fade border-t border-line bg-white lg:hidden" aria-label="القائمة">
          <Container className="grid gap-1 py-3">
            {nav.map((n) => (
              <NavLink key={n.to} to={n.to} className={({ isActive }) => `flex items-center gap-3 rounded-xl px-3 py-3 font-semibold ${isActive ? "bg-brand-50 text-brand" : "text-ink"}`}>
                <Diamond className="size-2.5 text-gold" />
                {n.label}
              </NavLink>
            ))}
            {!me?.user && (
              <Link to="/login" className="rounded-xl px-3 py-3 font-semibold text-brand">
                تسجيل الدخول
              </Link>
            )}
          </Container>
        </nav>
      )}
    </header>
  );
}

function MobileTabs() {
  const { me } = useAuth();
  if (!me?.user) return null;
  const tabs = learnerNav.slice(0, 4).concat([{ to: "/portfolio", label: "إنجازي", icon: Trophy }]);
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-line bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden no-print" aria-label="تنقل سريع">
      {tabs.map((t) => (
        <NavLink key={t.to} to={t.to} className={({ isActive }) => `flex flex-col items-center gap-0.5 py-2 text-[11px] font-semibold ${isActive ? "text-brand" : "text-muted"}`}>
          <t.icon className="size-5" />
          {t.label}
        </NavLink>
      ))}
    </nav>
  );
}

export function Footer() {
  return (
    <footer className="relative mt-24 overflow-hidden bg-brand text-white no-print">
      <div className="bg-lozenge-light absolute inset-0" />
      <Container className="relative grid gap-10 py-14 md:grid-cols-[auto_1fr_1fr_1fr]">
        <div>
          <Logo width={200} className="rounded-2xl" />
        </div>
        <div>
          <h3 className="mb-3 text-lg text-white">مُبين</h3>
          <p className="text-sm leading-7 text-white/80">من التعلّم إلى التمكّن… ومن اللسان إلى الأثر. منصة تعليمية تنموية لتمكين الناطقين بالعربية من الفصحى في الحياة اليومية والتعليمية والمهنية.</p>
        </div>
        <div>
          <h3 className="mb-3 text-lg text-white">استكشف</h3>
          <ul className="space-y-2 text-sm text-white/85">
            <li><Link to="/tracks" className="hover:text-gold-100">المسارات التعليمية</Link></li>
            <li><Link to="/lab" className="hover:text-gold-100">مختبر المحاكاة</Link></li>
            <li><Link to="/rawafid" className="hover:text-gold-100">روافد — المستودع المعرفي</Link></li>
            <li><Link to="/community" className="hover:text-gold-100">مُبين المجتمعي</Link></li>
          </ul>
        </div>
        <div>
          <h3 className="mb-3 text-lg text-white">الثقة والخصوصية</h3>
          <ul className="space-y-2 text-sm text-white/85">
            <li><Link to="/privacy" className="hover:text-gold-100">سياسة الخصوصية وبياناتي</Link></li>
            <li><Link to="/methodology" className="hover:text-gold-100">المنهجية وحدود القياس</Link></li>
          </ul>
          <p className="mt-4 text-xs leading-6 text-white/60">نسخة تأسيسية تجريبية (MVP). المحتوى والتقييمات بانتظار التحكيم العلمي.</p>
        </div>
      </Container>
      <div className="relative border-t border-white/10">
        <Container className="flex flex-col items-center justify-between gap-2 py-5 text-xs text-white/60 sm:flex-row">
          <span>مُبين | بلسان عربي مبين — أصالة اللغة… وذكاء المستقبل.</span>
          <BookCurve className="h-5 w-16 opacity-80" strokeWidth={9} />
        </Container>
      </div>
    </footer>
  );
}

export function AppLayout() {
  const loc = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [loc.pathname]);
  return (
    <div className="flex min-h-dvh flex-col">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:start-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-brand focus:px-4 focus:py-2 focus:text-white">تخطَّ إلى المحتوى</a>
      <Header />
      <main id="main" className="flex-1 pb-20 lg:pb-0">
        <Outlet />
      </main>
      <Footer />
      <MobileTabs />
    </div>
  );
}

export function RequireAuth({ children, allowUnboarded = false }: { children: ReactNode; allowUnboarded?: boolean }) {
  const { me } = useAuth();
  const loc = useLocation();
  if (!me) return <Spinner />;
  if (!me.user) return <Navigate to={`/login?next=${encodeURIComponent(loc.pathname)}`} replace />;
  // في وضع العرض يكون الجميع مديرين، فنُبقي رحلة الانضمام لكل من لم يُكملها (لوحة الإدارة مستثناة بـ allowUnboarded)
  if (!allowUnboarded && (me.user.role === "learner" || me.openAccess) && !me.profile?.onboarded_at) return <Navigate to="/onboarding" replace />;
  return <>{children}</>;
}
