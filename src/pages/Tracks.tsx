import { Link } from "react-router-dom";
import { ArrowLeft, Briefcase, BookOpen, Ear, Feather, Mic, MessagesSquare, PenLine, Scale, Sparkles } from "lucide-react";
import { useApi } from "../lib/useApi";
import { Badge, Card, Container, ErrorBox, PageHeader, Progress, Spinner } from "../components/ui";

export const TRACK_ICON: Record<string, typeof Mic> = { muhawir: MessagesSquare, faseeh: Mic, baligh: PenLine, bayan: Scale, iqra: BookOpen, istami: Ear, khitab: Sparkles, asala: Feather, mihna: Briefcase };

export default function Tracks() {
  const { data, error, loading } = useApi<{ tracks: any[] }>("/api/tracks");
  if (loading) return <Spinner />;
  if (error || !data) return <Container className="py-10"><ErrorBox message={error ?? ""} /></Container>;
  const active = data.tracks.filter((t) => t.status === "active");
  const later = data.tracks.filter((t) => t.status !== "active");
  return (
    <Container className="py-10">
      <PageHeader eyebrow="المحفظة التعليمية" title="المسارات التعليمية" lead="تسعة مسارات قابلة للتطوير. تبدأ النسخة الأولى بمُحاور وفصيح وبليغ، ومحتواها تجريبي أصلي بانتظار التحكيم العلمي." />
      <div className="grid gap-6 lg:grid-cols-3">
        {active.map((t) => {
          const Icon = TRACK_ICON[t.id];
          const mastered = t.units.filter((u: any) => u.progress === "mastered").length;
          return (
            <Link key={t.id} to={`/tracks/${t.id}`} className="group">
              <Card className="h-full transition group-hover:-translate-y-1 group-hover:shadow-lift">
                <div className="flex items-start justify-between">
                  <div className="grid size-14 place-items-center rounded-2xl bg-brand text-white"><Icon className="size-7" /></div>
                  <Badge tone="brand">{t.units.length} وحدات</Badge>
                </div>
                <h2 className="mt-5 text-2xl">{t.name}</h2>
                <p className="font-semibold text-gold-ink">{t.subtitle}</p>
                <p className="mt-3 text-sm leading-7 text-muted">{t.description}</p>
                <Progress value={t.units.length ? (mastered / t.units.length) * 100 : 0} className="mt-5" />
                <div className="mt-2 flex items-center justify-between text-xs text-muted">
                  <span>{mastered} من {t.units.length} متقنة</span>
                  <span className="flex items-center gap-1 font-semibold text-brand">ادخل المسار <ArrowLeft className="size-3.5" /></span>
                </div>
              </Card>
            </Link>
          );
        })}
      </div>
      <h2 className="mb-4 mt-14 text-xl">مسارات المرحلة التوسعية</h2>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {later.map((t) => {
          const Icon = TRACK_ICON[t.id];
          return (
            <div key={t.id} className="rounded-[var(--radius-card)] border border-dashed border-line bg-ivory/50 p-5">
              <div className="flex items-center gap-3"><Icon className="size-6 text-muted" /><p className="font-display text-lg font-bold text-brand/80">{t.name}</p><Badge tone="muted" className="ms-auto">قريبًا</Badge></div>
              <p className="mt-1 text-sm font-semibold text-muted">{t.subtitle}</p>
              <p className="mt-2 text-sm text-muted">{t.description}</p>
            </div>
          );
        })}
      </div>
    </Container>
  );
}
