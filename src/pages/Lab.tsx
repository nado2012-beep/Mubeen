import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Briefcase, CheckCircle2, Globe, Landmark, Lightbulb, Mail, MessageCircle, Mic, Presentation, Radio, Users } from "lucide-react";
import { api } from "../lib/api";
import { useApi } from "../lib/useApi";
import { useAuth } from "../lib/auth";
import { Badge, Button, Card, Container, DemoNotice, ErrorBox, PageHeader, Spinner } from "../components/ui";

const ICONS: Record<string, typeof Mic> = { lightbulb: Lightbulb, briefcase: Briefcase, users: Users, presentation: Presentation, globe: Globe, mic: Mic, mail: Mail, radio: Radio, landmark: Landmark, "message-circle": MessageCircle };
const TRACK: Record<string, string> = { muhawir: "مُحاور", faseeh: "فصيح", baligh: "بليغ" };

export default function Lab() {
  const { me } = useAuth();
  const nav = useNavigate();
  const [sp] = useSearchParams();
  const { data, error, loading } = useApi<any>("/api/sims");
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const start = async (id: string) => {
    if (!me?.user) return nav(`/register?next=/lab?start=${id}`);
    setBusy(id); setErr(null);
    try {
      const r = await api.post(`/api/sims/${id}/start`);
      nav(`/lab/attempt/${r.id}`);
    } catch (e) { setErr((e as Error).message); setBusy(null); }
  };
  useEffect(() => {
    const s = sp.get("start");
    if (s && me?.user) start(s);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [me?.user]);

  if (loading) return <Spinner />;
  if (error || !data) return <Container className="py-10"><ErrorBox message={error ?? ""} /></Container>;
  return (
    <Container className="py-10">
      <PageHeader eyebrow="مختبر المحاكاة اللغوية" title="تدرّب على المواقف الحقيقية" lead="لكل موقف شخصية افتراضية وسياق وهدف لغوي ومحكات تقييم. تحاور، ثم تتلقى تغذية راجعة، وتعيد المحاولة متى شئت." />
      {!data.ai && <div className="mb-6"><DemoNotice><b>وضع تجريبي:</b> يؤدي المحاور أدوارًا مكتوبة مسبقًا، ويكون التقويم ذاتيًا وفق محكات الموقف — ليس تحليلًا آليًا. يُفعَّل الحوار التكيفي والتقييم المساند عند ربط خدمة الذكاء الاصطناعي.</DemoNotice></div>}
      {err && <div className="mb-6"><ErrorBox message={err} /></div>}
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {data.scenarios.map((s: any) => {
          const Icon = ICONS[s.icon] ?? MessageCircle;
          return (
            <Card key={s.id} className="flex flex-col">
              <div className="flex items-start justify-between">
                <div className="grid size-12 place-items-center rounded-xl bg-brand-50"><Icon className="size-6 text-brand" /></div>
                <div className="flex flex-col items-end gap-1">
                  <Badge tone="muted">{TRACK[s.track]}</Badge>
                  {s.stats?.passed && <Badge tone="success"><CheckCircle2 className="size-3" /> اجتزته</Badge>}
                </div>
              </div>
              <h2 className="mt-4 text-lg">{s.title}</h2>
              <p className="mt-1 text-sm text-gold-ink">{s.persona.name} — {s.persona.role}</p>
              <p className="mt-2 flex-1 text-sm leading-7 text-muted">{s.context}</p>
              <p className="mt-3 text-sm"><b className="text-brand">الهدف:</b> {s.goal}</p>
              <div className="mt-3 flex flex-wrap gap-1">{s.criteria.map((c: any) => <span key={c.id} className="rounded-full bg-ivory px-2 py-0.5 text-xs text-muted">{c.label}</span>)}</div>
              <div className="mt-5 flex items-center justify-between">
                <span className="text-xs text-muted">{s.stats ? `${s.stats.n} محاولة` : "لم تجرّبه بعد"}</span>
                <Button onClick={() => start(s.id)} loading={busy === s.id}>{s.stats ? "أعد المحاولة" : "ابدأ"}</Button>
              </div>
            </Card>
          );
        })}
      </div>
    </Container>
  );
}
