import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ArrowLeft } from "lucide-react";
import { useApi } from "../lib/useApi";
import { DIM_LABEL, fmtDate, STATUS_LABEL } from "../lib/labels";
import { DimensionRadar, IndexGauge, ScoreList } from "../components/charts";
import { Badge, Card, Container, Empty, ErrorBox, InfoNote, LinkButton, PageHeader, Spinner } from "../components/ui";

export default function IndexPage() {
  const { data, error, loading } = useApi<any>("/api/index");
  if (loading) return <Spinner />;
  if (error || !data) return <Container className="py-10"><ErrorBox message={error ?? ""} /></Container>;
  const done = data.assessments.filter((a: any) => a.status === "completed");
  const pre = done.find((a: any) => a.kind === "pre");
  const post = done.find((a: any) => a.kind === "post");
  const latest = post ?? pre;
  const withWeights = (scores: any[]) => scores.map((s) => ({ ...s, weight: data.dimensions.find((d: any) => d.id === s.dimension)?.weight }));

  return (
    <Container className="py-10">
      <PageHeader eyebrow="لوحة القياس" title="مؤشر مُبين للكفاية اللغوية" lead="ستة أبعاد موزونة بأوزان أولية تحتاج إلى التحكيم العلمي. لا يُحتسب البعد غير المقاس صفرًا، ويظهر المؤشر الكلي عند اكتمال الأبعاد كلها." actions={<LinkButton to="/diagnostic" variant="outline">بصمتي اللغوية</LinkButton>} />
      {!latest ? (
        <Empty title="لم تُكمل قياسًا بعد"><p>أكمل «بصمتي اللغوية» ليظهر مؤشرك هنا.</p><LinkButton to="/diagnostic" className="mt-4">ابدأ بصمتي <ArrowLeft className="size-4" /></LinkButton></Empty>
      ) : (
        <>
          <div className="grid gap-6 lg:grid-cols-[1.3fr_1fr]">
            <Card>
              <div className="mb-2 flex items-center justify-between"><h2 className="text-lg">{post ? "القياس القبلي والبعدي" : "القياس القبلي"}</h2>{post && <Badge tone="gold">مقارنة</Badge>}</div>
              <DimensionRadar series={[...(pre ? [{ name: "قبلي", color: "#a8874d", scores: pre.scores }] : []), ...(post ? [{ name: "بعدي", color: "#044d47", scores: post.scores }] : [])]} />
            </Card>
            <Card className="flex flex-col justify-center gap-4">
              <IndexGauge index={latest.index} />
              {latest.index.pending.length > 0 && <p className="text-center text-sm text-muted">بانتظار المحكّم: {latest.index.pending.map((d: string) => DIM_LABEL[d]).join("، ")}</p>}
              {latest.index.unmeasured.length > 0 && <p className="text-center text-sm text-muted">غير مقيس: {latest.index.unmeasured.map((d: string) => DIM_LABEL[d]).join("، ")}</p>}
              <p className="text-center text-xs text-muted">آخر قياس: {fmtDate(latest.completed_at)}</p>
            </Card>
          </div>

          <div className="mt-6 grid gap-6 lg:grid-cols-2">
            <Card>
              <h2 className="text-lg">الأبعاد والأوزان {post ? "(البعدي)" : ""}</h2>
              <ScoreList scores={withWeights(latest.scores)} />
            </Card>
            {pre && post ? (
              <Card>
                <h2 className="text-lg">المقارنة بين القياسين</h2>
                <table className="mt-3 w-full text-sm">
                  <thead><tr className="text-muted"><th className="py-2 text-start font-semibold">البعد</th><th className="font-semibold">قبلي</th><th className="font-semibold">بعدي</th><th className="font-semibold">الفرق</th></tr></thead>
                  <tbody className="divide-y divide-line">
                    {data.dimensions.map((d: any) => {
                      const a = pre.scores.find((s: any) => s.dimension === d.id);
                      const b = post.scores.find((s: any) => s.dimension === d.id);
                      const both = a?.status === "measured" && b?.status === "measured";
                      const diff = both ? Math.round(b.score - a.score) : null;
                      const cell = (s: any) => (s?.status === "measured" ? Math.round(s.score) : <span className="text-xs text-muted">{STATUS_LABEL[s?.status ?? "unmeasured"]}</span>);
                      return (
                        <tr key={d.id}><td className="py-2.5">{d.label}</td><td className="text-center">{cell(a)}</td><td className="text-center">{cell(b)}</td>
                          <td className={`text-center font-display font-bold ${diff === null ? "text-muted" : diff > 0 ? "text-success" : diff < 0 ? "text-danger" : ""}`}>{diff === null ? "—" : diff > 0 ? `+${diff}` : diff}</td></tr>
                      );
                    })}
                  </tbody>
                </table>
                <p className="mt-3 text-xs text-muted">فروق وصفية بين نموذجين متوازيين غير محكّمين؛ لا تدل وحدها على أثر سببي.</p>
              </Card>
            ) : (
              <Card>
                <h2 className="text-lg">القياس البعدي</h2>
                <p className="mt-2 text-sm text-muted">بعد فترة من التعلم والممارسة (يُقترح بعد 12 أسبوعًا من التدخل)، أجرِ القياس البعدي بالنموذج الموازي لمقارنة تطورك.</p>
                <LinkButton to="/diagnostic" variant="outline" className="mt-4">إلى بصمتي</LinkButton>
              </Card>
            )}
          </div>
        </>
      )}

      <Card className="mt-6">
        <h2 className="text-lg">تطوّر أدائك في تمارين الوحدات</h2>
        {data.timeline.length < 2 ? (
          <p className="mt-2 text-sm text-muted">يظهر الرسم الزمني بعد محاولات في أسبوعين مختلفين على الأقل.</p>
        ) : (
          <div className="mt-4 h-64" dir="ltr">
            <ResponsiveContainer>
              <LineChart data={data.timeline.map((t: any) => ({ ...t, week: fmtDate(t.week, { day: "numeric", month: "short" }) }))}>
                <CartesianGrid stroke="#eee" vertical={false} />
                <XAxis dataKey="week" tick={{ fontSize: 11, fontFamily: "Noto Sans Arabic" }} reversed />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} orientation="right" />
                <Tooltip formatter={(v) => [`${v}%`, "متوسط النتيجة"]} contentStyle={{ fontFamily: "Noto Sans Arabic", borderRadius: 12 }} />
                <Line type="monotone" dataKey="avg" stroke="#044d47" strokeWidth={2.5} dot={{ r: 4, fill: "#a8874d" }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
        <p className="mt-2 text-xs text-muted">يصف أداء التمارين الموضوعية عبر المحاولات فقط، ولا يُعدّ قياسًا للكفاية.</p>
      </Card>
      <div className="mt-6"><InfoNote>الأوزان الحالية: {data.dimensions.map((d: any) => `${d.label} ${d.weight}%`).join(" · ")}. يعدّلها مدير المنصة بعد التحكيم العلمي.</InfoNote></div>
    </Container>
  );
}
