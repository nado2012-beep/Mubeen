import { Link, useParams } from "react-router-dom";
import { CheckCircle2, Clock, Repeat } from "lucide-react";
import { useApi } from "../lib/useApi";
import { useAuth } from "../lib/auth";
import { Badge, Card, Container, ErrorBox, PageHeader, PilotBadge, Spinner, LinkButton, InfoNote } from "../components/ui";
import { TRACK_ICON } from "./Tracks";

export default function TrackDetail() {
  const { id } = useParams();
  const { me } = useAuth();
  const { data, error, loading } = useApi<{ tracks: any[] }>("/api/tracks");
  if (loading) return <Spinner />;
  const t = data?.tracks.find((x) => x.id === id);
  if (error || !t) return <Container className="py-10"><ErrorBox message={error ?? "المسار غير موجود."} /></Container>;
  const Icon = TRACK_ICON[t.id];
  return (
    <Container className="py-10">
      <PageHeader eyebrow={`مسار ${t.subtitle}`} title={t.name} lead={t.description} actions={<div className="grid size-16 place-items-center rounded-2xl bg-brand text-white"><Icon className="size-8" /></div>} />
      {t.status !== "active" ? (
        <InfoNote>هذا المسار ضمن المرحلة التوسعية، وتُضاف وحداته بعد المراجعة العلمية عبر نظام إدارة المحتوى.</InfoNote>
      ) : (
        <ol className="space-y-4">
          {t.units.map((u: any, i: number) => {
            const due = u.next_review_at && new Date(u.next_review_at) <= new Date();
            return (
              <li key={u.id}>
                <Card className="flex flex-col gap-4 sm:flex-row sm:items-center">
                  <span className={`grid size-12 shrink-0 place-items-center rounded-2xl font-display text-lg font-bold ${u.progress === "mastered" ? "bg-brand text-white" : "bg-brand-50 text-brand"}`}>
                    {u.progress === "mastered" ? <CheckCircle2 className="size-6" /> : i + 1}
                  </span>
                  <div className="flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-lg">{u.title}</h2>
                      <PilotBadge status={u.status} />
                      {due && <Badge tone="gold"><Repeat className="size-3" /> حان وقت المراجعة</Badge>}
                    </div>
                    <p className="mt-1 text-sm text-muted">{u.objective}</p>
                    <p className="mt-2 flex items-center gap-3 text-xs text-muted"><span className="flex items-center gap-1"><Clock className="size-3.5" /> {u.minutes} دقائق</span>{u.best_score !== null && <span>أفضل نتيجة: {u.best_score}%</span>}</p>
                  </div>
                  {me?.user ? (
                    <LinkButton to={`/units/${u.id}${due ? "?mode=review" : ""}`} variant={u.progress === "mastered" ? "outline" : "primary"}>
                      {due ? "راجع" : u.progress === "mastered" ? "أعد الوحدة" : u.progress ? "تابع" : "ابدأ"}
                    </LinkButton>
                  ) : (
                    <LinkButton to={`/register?next=/units/${u.id}`} variant="outline">سجّل لتبدأ</LinkButton>
                  )}
                </Card>
              </li>
            );
          })}
        </ol>
      )}
      <p className="mt-8 text-center text-sm text-muted"><Link to="/tracks" className="underline">كل المسارات</Link></p>
    </Container>
  );
}
