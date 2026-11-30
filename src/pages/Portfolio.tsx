import { useState } from "react";
import { Award, CheckCircle2, Printer, Trophy } from "lucide-react";
import { useApi } from "../lib/useApi";
import { fmtDate, STATUS_LABEL } from "../lib/labels";
import { Badge, Button, Card, Container, Empty, ErrorBox, PageHeader, Spinner } from "../components/ui";
import { BookCurve, DiamondRow, Logo } from "../components/brand";

const TRACK: Record<string, string> = { muhawir: "مُحاور — المحادثة والتواصل", faseeh: "فصيح — النطق والطلاقة", baligh: "بليغ — الكتابة والأسلوب" };
const SIM: Record<string, string> = { "pitch-panel": "تقديم فكرة مبادرة", "job-interview": "مقابلة وظيفية", "official-meeting": "اجتماع رسمي", "academic-presentation": "عرض أكاديمي", "cultural-dialogue": "حوار ثقافي", "public-speech": "خطاب أمام جمهور", "formal-letter": "رسالة رسمية", "media-interview": "مقابلة إعلامية", "museum-tour": "جولة في متحف", "community-issue": "قضية مجتمعية" };

function Certificate({ name, track, units, onClose }: { name: string; track: string; units: number; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-ink/50 p-4 print:static print:bg-white print:p-0" role="dialog" aria-label="شهادة إتمام">
      <div className="w-full max-w-3xl rounded-2xl bg-white p-3 shadow-lift print:shadow-none">
        <div className="relative overflow-hidden rounded-xl border-[6px] border-double border-gold p-8 text-center sm:p-12">
          <Logo width={200} />
          <p className="mt-4 text-sm text-gold-ink">شهادة إتمام داخلية</p>
          <h2 className="mt-2 text-3xl">{name}</h2>
          <p className="mt-4 leading-8">أتمّ بنجاح جميع الوحدات المنشورة ({units} وحدات) في مسار</p>
          <p className="mt-1 font-display text-2xl font-bold text-brand">{TRACK[track] ?? track}</p>
          <p className="mt-2 text-sm text-muted">ببلوغ محك الإتقان في كل وحدة — {fmtDate(new Date())}</p>
          <DiamondRow className="mt-6 justify-center" />
          <BookCurve className="mx-auto mt-4 h-8 w-40" />
          <p className="mt-4 text-[11px] text-muted">شهادة داخلية من منصة مُبين (نسخة تجريبية) لتوثيق الإنجاز، ولا تمثل اعتمادًا أكاديميًا أو مستوى لغويًا معتمدًا.</p>
        </div>
        <div className="mt-3 flex justify-end gap-2 no-print">
          <Button variant="outline" onClick={() => window.print()}><Printer className="size-4" /> طباعة / حفظ PDF</Button>
          <Button variant="ghost" onClick={onClose}>إغلاق</Button>
        </div>
      </div>
    </div>
  );
}

export default function Portfolio() {
  const { data, error, loading } = useApi<any>("/api/portfolio");
  const [cert, setCert] = useState<any>(null);
  if (loading) return <Spinner />;
  if (error || !data) return <Container className="py-10"><ErrorBox message={error ?? ""} /></Container>;
  return (
    <Container className="py-10">
      <PageHeader eyebrow="ملف الإنجاز الرقمي" title={`إنجازات ${data.name}`} lead="شواهد تعلمك الحقيقية: وحدات أتقنتها، ومهام نفذتها، ومحاكاة اجتزتها، وشواهد مجتمعية اعتمدها الميسّرون." />
      <div className="grid gap-4 sm:grid-cols-4">
        <Card className="text-center"><p className="text-sm text-muted">المستوى</p><p className="font-display text-2xl font-bold text-brand">{data.level.current.name}</p></Card>
        <Card className="text-center"><p className="text-sm text-muted">وحدات متقنة</p><p className="font-display text-2xl font-bold text-brand">{data.mastered.filter((m: any) => m.mastered_at).length}</p></Card>
        <Card className="text-center"><p className="text-sm text-muted">شواهد معتمدة</p><p className="font-display text-2xl font-bold text-brand">{data.evidence.filter((e: any) => e.status === "approved").length}</p></Card>
        <Card className="text-center"><p className="text-sm text-muted">ساعات تطوع موثقة</p><p className="font-display text-2xl font-bold text-brand">{data.volunteerHours}</p></Card>
      </div>

      {data.certificates.length > 0 && (
        <Card className="mt-6 border-gold-100 bg-gold-50/60">
          <p className="flex items-center gap-2 font-display font-bold text-brand"><Award className="size-5 text-gold" /> شهادات الإتمام الداخلية</p>
          <div className="mt-3 flex flex-wrap gap-2">{data.certificates.map((c: any) => <Button key={c.track} variant="outline" onClick={() => setCert(c)}>{TRACK[c.track] ?? c.track}</Button>)}</div>
        </Card>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card>
          <h2 className="text-lg">الوحدات والمهام الواقعية</h2>
          {data.mastered.length === 0 ? <div className="mt-3"><Empty title="لا توجد وحدات بعد">ابدأ وحدتك الأولى من المسارات.</Empty></div> : (
            <ul className="mt-3 space-y-3">{data.mastered.map((m: any) => (
              <li key={m.id} className="rounded-xl border border-line p-3 text-sm">
                <div className="flex items-center justify-between gap-2"><b>{m.title}</b>{m.mastered_at ? <Badge tone="success"><CheckCircle2 className="size-3" /> متقنة {m.best_score}%</Badge> : <Badge tone="muted">قيد التعلم</Badge>}</div>
                <p className="text-xs text-muted">{m.track}{m.mastered_at && ` · ${fmtDate(m.mastered_at)}`}</p>
                {m.task_response && <p className="mt-2 rounded-lg bg-ivory p-2"><b className="text-brand">المهمة الواقعية:</b> {m.task_response}</p>}
              </li>
            ))}</ul>
          )}
        </Card>
        <div className="space-y-6">
          <Card>
            <h2 className="text-lg">مواقف المحاكاة</h2>
            {data.sims.length === 0 ? <p className="mt-2 text-sm text-muted">لم تُكمل موقف محاكاة بعد.</p> : (
              <ul className="mt-3 space-y-2 text-sm">{data.sims.map((s: any) => <li key={s.id} className="flex items-center justify-between rounded-xl border border-line p-3"><span>{SIM[s.scenario_id] ?? s.scenario_id}<span className="block text-xs text-muted">{fmtDate(s.evaluated_at)}</span></span><Badge tone={s.passed ? "success" : "muted"}>{s.passed ? "اجتاز" : "محاولة"}</Badge></li>)}</ul>
            )}
          </Card>
          <Card>
            <h2 className="text-lg">الشواهد المجتمعية</h2>
            {data.evidence.length === 0 ? <p className="mt-2 text-sm text-muted">ارفع شاهدًا من صفحة المجتمع.</p> : (
              <ul className="mt-3 space-y-2 text-sm">{data.evidence.map((e: any) => <li key={e.id} className="rounded-xl border border-line p-3"><div className="flex justify-between gap-2"><b>{e.task ?? "شاهد"}</b><Badge tone={e.status === "approved" ? "success" : "gold"}>{STATUS_LABEL[e.status]}</Badge></div>{e.feedback && <p className="mt-1 text-muted">«{e.feedback}»</p>}</li>)}</ul>
            )}
          </Card>
          <Card>
            <h2 className="flex items-center gap-2 text-lg"><Trophy className="size-5 text-gold" /> الشارات</h2>
            <div className="mt-3 flex flex-wrap gap-2">{data.badges.map((b: any) => <Badge key={b.id} tone={b.earned ? "gold" : "muted"} className={b.earned ? "" : "opacity-60"}>{b.name}</Badge>)}</div>
          </Card>
        </div>
      </div>
      {cert && <Certificate name={data.name} track={cert.track} units={cert.units} onClose={() => setCert(null)} />}
    </Container>
  );
}
