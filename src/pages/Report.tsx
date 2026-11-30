import { useParams } from "react-router-dom";
import { ArrowLeft, Sparkles, Target } from "lucide-react";
import { useApi } from "../lib/useApi";
import { DIM_LABEL } from "../lib/labels";
import { DimensionRadar, IndexGauge, ScoreList } from "../components/charts";
import { Card, Container, ErrorBox, InfoNote, LinkButton, PageHeader, Spinner, Badge } from "../components/ui";
import { Diamond } from "../components/brand";

const TRACK_NAME: Record<string, string> = { muhawir: "مُحاور — المحادثة والتواصل", faseeh: "فصيح — النطق والطلاقة", baligh: "بليغ — الكتابة والأسلوب" };
const TIPS: Record<string, string> = {
  reading: "اقرأ مقالًا قصيرًا يوميًا ولخّصه في ثلاث جمل.",
  listening: "استمع إلى مقطع إخباري قصير بالفصحى ودوّن أفكاره الرئيسة.",
  speaking: "جرّب تحدي «دقيقة بالفصحى» يوميًا، ومسار «فصيح».",
  writing: "ابدأ بوحدة «الجملة الواضحة» في مسار «بليغ».",
  accuracy: "راجع وحدة «إملاء يكثر فيه الخطأ» واطلب من «مُبين» تصحيح نصوصك.",
  interaction: "تدرّب على مواقف المحاكاة ومسار «مُحاور».",
};

export default function Report() {
  const { id } = useParams();
  const { data, error, loading } = useApi<any>(`/api/diagnostic/${id}/report`);
  if (loading) return <Spinner />;
  if (error || !data) return <Container className="py-10"><ErrorBox message={error ?? "تعذّر تحميل التقرير."} /></Container>;
  const needsDims: string[] = data.scores.filter((s: any) => s.status === "measured" && s.score < 60).map((s: any) => s.dimension);
  return (
    <Container className="py-10">
      <PageHeader eyebrow={data.assessment.kind === "pre" ? "تقرير القياس القبلي" : "تقرير القياس البعدي"} title="بصمتك اللغوية" lead="مواطن قوتك واحتياجك كما أظهرتها بنود القياس، مع مسار مقترح يناسبك." />
      <div className="grid gap-6 lg:grid-cols-[1.3fr_1fr]">
        <Card>
          <DimensionRadar series={[{ name: "بصمتي", color: "#044d47", scores: data.scores }]} />
        </Card>
        <Card className="flex flex-col justify-center gap-6">
          <IndexGauge index={data.index} />
          {data.index.pending.length > 0 && <p className="text-center text-sm text-muted">بانتظار المحكّم: {data.index.pending.map((d: string) => DIM_LABEL[d]).join("، ")}</p>}
        </Card>
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card>
          <h2 className="text-xl">نتائج الأبعاد</h2>
          <div className="mt-2"><ScoreList scores={data.scores} /></div>
        </Card>
        <div className="space-y-6">
          <Card>
            <h2 className="flex items-center gap-2 text-xl"><Sparkles className="size-5 text-gold" /> مواطن القوة</h2>
            {data.strengths.length ? <ul className="mt-3 space-y-2">{data.strengths.map((s: string) => <li key={s} className="flex items-center gap-2"><Diamond className="size-2.5 text-gold" />{s}</li>)}</ul> : <p className="mt-3 text-sm text-muted">لم تظهر بعد مواطن قوة واضحة في الأبعاد المقيسة (70 فأكثر). استمر، فالبداية خطوة!</p>}
          </Card>
          <Card>
            <h2 className="flex items-center gap-2 text-xl"><Target className="size-5 text-brand" /> الاحتياج والتوصيات</h2>
            {needsDims.length ? (
              <ul className="mt-3 space-y-3">{needsDims.map((d) => <li key={d}><p className="font-semibold">{DIM_LABEL[d]}</p><p className="text-sm text-muted">{TIPS[d]}</p></li>)}</ul>
            ) : <p className="mt-3 text-sm text-muted">لا توجد أبعاد مقيسة أقل من 60. ننصحك بمواصلة الممارسة في مسارك المقترح.</p>}
          </Card>
        </div>
      </div>
      <Card className="mt-6 border-brand/20 bg-brand-50/60">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm text-muted">المسار المقترح {data.recommended.basis === "diagnostic" ? `(بناءً على أدائك في «${DIM_LABEL[data.recommended.dimension]}»)` : "(بناءً على أهدافك)"}</p>
            <p className="mt-1 font-display text-2xl font-bold text-brand">{TRACK_NAME[data.recommended.track]}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <LinkButton to={`/tracks/${data.recommended.track}`}>ابدأ المسار <ArrowLeft className="size-4" /></LinkButton>
            <LinkButton to="/dashboard" variant="outline">لوحتي</LinkButton>
          </div>
        </div>
      </Card>
      <div className="mt-6"><InfoNote>{data.disclaimer} {data.index.complete ? "" : <Badge tone="gold">المؤشر الكلي يظهر عند اكتمال الأبعاد الستة</Badge>}</InfoNote></div>
    </Container>
  );
}
