import { useState } from "react";
import { Download, Trash2 } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { api } from "../lib/api";
import { useApi } from "../lib/useApi";
import { useAuth } from "../lib/auth";
import { fmtDateTime, STATUS_LABEL } from "../lib/labels";
import { Badge, Button, Card, Container, ErrorBox, Input, PageHeader } from "../components/ui";
import { Diamond } from "../components/brand";

function Controls() {
  const { me, refresh } = useAuth();
  const nav = useNavigate();
  const recs = useApi<{ recordings: any[] }>("/api/recordings");
  const [pw, setPw] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const toggle = async (kind: string, granted: boolean) => { await api.post("/api/consents", { kind, granted }); refresh(); };
  return (
    <div className="space-y-6">
      <Card>
        <h2 className="text-lg">موافقاتي</h2>
        {[["voice_recording", "التسجيل الصوتي لأغراض التقييم والتدريب"], ["research", "استعمال بياناتي مجهّلة في تقارير الأثر والبحث العلمي"]].map(([k, l]) => (
          <label key={k} className="mt-3 flex items-center justify-between gap-3 rounded-xl bg-ivory p-3 text-sm">
            <span>{l}</span>
            <input type="checkbox" checked={me?.consents?.[k] === true} onChange={(e) => toggle(k, e.target.checked)} className="size-5 accent-[var(--color-brand)]" />
          </label>
        ))}
      </Card>
      <Card>
        <h2 className="text-lg">تسجيلاتي الصوتية</h2>
        {!recs.data?.recordings.length ? <p className="mt-2 text-sm text-muted">لا توجد تسجيلات.</p> : (
          <ul className="mt-3 space-y-3">{recs.data.recordings.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-line p-3 text-sm">
              <span className="flex-1">{r.context === "diagnostic" ? "بصمتي — التعبير الشفهي" : "تحدي دقيقة بالفصحى"}<span className="block text-xs text-muted">{fmtDateTime(r.created_at)}</span></span>
              <audio controls preload="none" src={`/api/recordings/${r.id}/audio`} className="h-9 max-w-full" />
              <Badge tone={r.review_status === "reviewed" ? "success" : "muted"}>{r.review_status === "reviewed" ? "قُيّم" : "بانتظار التقييم"}</Badge>
              <Button variant="ghost" className="text-danger" onClick={async () => { if (confirm("حذف التسجيل نهائيًا؟")) { await api.del(`/api/recordings/${r.id}`); recs.reload(); } }}><Trash2 className="size-4" /> حذف</Button>
            </li>
          ))}</ul>
        )}
      </Card>
      <Card>
        <h2 className="text-lg">بياناتي</h2>
        <p className="mt-2 text-sm text-muted">نزّل نسخة كاملة من بياناتك بصيغة JSON، أو احذف حسابك وجميع بياناته نهائيًا (التقدم، والقياسات، والتسجيلات، والشواهد، والمحادثات).</p>
        <a href="/api/privacy/export" className="mt-4 inline-flex items-center gap-2 rounded-full border border-brand/25 px-5 py-2.5 font-semibold text-brand hover:bg-brand-50"><Download className="size-4" /> تصدير بياناتي</a>
        <div className="mt-6 rounded-2xl border border-[#f2d3cf] bg-[#fbeceb]/50 p-4">
          <p className="font-semibold text-danger">حذف الحساب نهائيًا</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Input type="password" dir="ltr" value={pw} onChange={(e) => setPw(e.target.value)} placeholder="كلمة المرور للتأكيد" className="max-w-xs" aria-label="كلمة المرور" />
            <Button variant="danger" disabled={!pw} onClick={async () => {
              if (!confirm("سيُحذف حسابك وجميع بياناته نهائيًا. هل أنت متأكد؟")) return;
              setErr(null);
              try { await api.del("/api/account", { password: pw }); await refresh(); nav("/"); } catch (e) { setErr((e as Error).message); }
            }}>احذف حسابي</Button>
          </div>
          {err && <div className="mt-3"><ErrorBox message={err} /></div>}
        </div>
      </Card>
    </div>
  );
}

export default function Privacy() {
  const { me } = useAuth();
  const sections = [
    ["ما الذي نجمعه؟", "بيانات الحساب (الاسم أو الاسم المستعار والبريد)، وملف التعلم الذي تختاره (الفئة العمرية، والأهداف، والوقت المتاح)، ونتائج القياس، وتقدمك في الوحدات، ونصوصك ومحادثاتك مع المساعد، والشواهد المجتمعية، والتسجيلات الصوتية بموافقة صريحة منفصلة فقط."],
    ["لماذا نجمعها؟", "لتخصيص تعلمك، وحفظ تقدمك، وتمكين المحكّمين والميسّرين من تقييم أدائك، وإعداد تقارير أثر مجمّعة لا تكشف الأفراد."],
    ["من يطّلع عليها؟", "أنت. والمحكّم أو الميسّر المكلّف بتقييمك فيما يخص تقييمك فقط. والجهات الشريكة تطّلع على تقارير مجمعة تُحجب فيها الأعداد الصغيرة، ولا ترى بيانات فردية."],
    ["الذكاء الاصطناعي", "عند تفعيل المساعد الذكي تُرسل نصوصك المكتوبة إلى مزوّد نموذج الذكاء الاصطناعي من الخادم لمعالجة الطلب، ولا تُرسل التسجيلات الصوتية. مفاتيح الخدمات محفوظة في الخادم ولا تظهر في المتصفح."],
    ["حقوقك", "الاطلاع على بياناتك وتصديرها، وتصحيحها، وسحب موافقاتك، وحذف التسجيلات، وحذف حسابك نهائيًا في أي وقت — انسجامًا مع مبادئ نظام حماية البيانات الشخصية في المملكة العربية السعودية."],
    ["الاحتفاظ والأمان", "كلمات المرور مشفّرة بخوارزمية scrypt، والجلسات بملفات تعريف آمنة. تُحدَّد سياسة الاحتفاظ والنسخ الاحتياطي وموقع الاستضافة قبل التشغيل الميداني مع المستفيدين."],
  ];
  return (
    <Container className="py-10">
      <PageHeader eyebrow="الثقة" title="الخصوصية وبياناتي" lead="نسخة تأسيسية تجريبية. تُراجع هذه السياسة نظاميًا قبل إشراك مستفيدين فعليين." />
      <div className="grid gap-6 lg:grid-cols-[1fr_1fr]">
        <Card>
          <ul className="space-y-5">
            {sections.map(([t, b]) => (
              <li key={t}><p className="flex items-center gap-2 font-display font-bold text-brand"><Diamond className="size-2.5 text-gold" />{t}</p><p className="mt-1 text-sm leading-7 text-muted">{b}</p></li>
            ))}
          </ul>
        </Card>
        {me?.user ? <Controls /> : <Card><p className="text-muted">سجّل الدخول لإدارة موافقاتك وتسجيلاتك وتصدير بياناتك أو حذف حسابك.</p></Card>}
      </div>
    </Container>
  );
}
