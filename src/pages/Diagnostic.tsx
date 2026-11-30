import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { ArrowLeft, BookOpen, Ear, Fingerprint, Handshake, Mic, PenLine, SpellCheck, Volume2, CheckCircle2, Clock } from "lucide-react";
import { api } from "../lib/api";
import { useApi } from "../lib/useApi";
import { useArabicVoice } from "../lib/speech";
import { useAuth } from "../lib/auth";
import { fmtDate } from "../lib/labels";
import { Recorder } from "../components/Recorder";
import { Badge, Button, Card, Container, DemoNotice, ErrorBox, InfoNote, PageHeader, Progress, Spinner, Textarea } from "../components/ui";

type Item = { id: string; prompt: string; options: string[] };
type Form = {
  id: string;
  reading: { passage: string; items: Item[] };
  listening: { script: string; items: Item[] };
  accuracy: Item[];
  interaction: Item[];
  writing: { prompt: string; minWords: number; maxWords: number };
  speaking: { prompt: string; seconds: number };
};
const SECTIONS = [
  { id: "reading", label: "الفهم المقروء", icon: BookOpen },
  { id: "listening", label: "الفهم المسموع", icon: Ear },
  { id: "accuracy", label: "السلامة اللغوية", icon: SpellCheck },
  { id: "interaction", label: "التفاعل والتواصل", icon: Handshake },
  { id: "writing", label: "التعبير الكتابي", icon: PenLine },
  { id: "speaking", label: "التعبير الشفهي", icon: Mic },
] as const;

function Mcq({ items, onSubmit }: { items: Item[]; onSubmit: (a: Record<string, number>) => Promise<void> }) {
  const [ans, setAns] = useState<Record<string, number>>({});
  const [busy, setBusy] = useState(false);
  return (
    <div className="space-y-6">
      {items.map((it, n) => (
        <fieldset key={it.id}>
          <legend className="mb-3 font-semibold"><span className="me-2 font-display text-gold-ink">{n + 1}.</span>{it.prompt}</legend>
          <div className="grid gap-2">
            {it.options.map((o, i) => (
              <label key={i} className={`flex cursor-pointer items-center gap-3 rounded-xl border-2 px-4 py-3 transition ${ans[it.id] === i ? "border-brand bg-brand-50" : "border-line hover:border-brand/30"}`}>
                <input type="radio" name={it.id} checked={ans[it.id] === i} onChange={() => setAns({ ...ans, [it.id]: i })} className="accent-[var(--color-brand)]" />
                {o}
              </label>
            ))}
          </div>
        </fieldset>
      ))}
      <Button disabled={Object.keys(ans).length < items.length} loading={busy} onClick={async () => { setBusy(true); try { await onSubmit(ans); } finally { setBusy(false); } }}>
        احفظ وانتقل <ArrowLeft className="size-4" />
      </Button>
    </div>
  );
}

export default function Diagnostic() {
  const { me } = useAuth();
  const nav = useNavigate();
  const [sp] = useSearchParams();
  const status = useApi<{ assessments: { id: string; kind: string; status: string; completed_at: string | null }[] }>("/api/diagnostic/status");
  const [session, setSession] = useState<{ id: string; kind: string; form: Form; done: Record<string, string> } | null>(null);
  const [section, setSection] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const voice = useArabicVoice();
  const [played, setPlayed] = useState(0);

  useEffect(() => { window.scrollTo({ top: 0, behavior: "smooth" }); }, [section]);
  const pre = status.data?.assessments.find((a) => a.kind === "pre");
  const post = status.data?.assessments.find((a) => a.kind === "post");

  const start = async (kind: "pre" | "post") => {
    setError(null);
    try {
      const s = await api.post("/api/diagnostic/start", { kind });
      setSession(s);
      const firstUndone = SECTIONS.findIndex((x) => !s.done[x.id]);
      setSection(firstUndone === -1 ? SECTIONS.length : firstUndone);
    } catch (e) {
      setError((e as Error).message);
    }
  };

  useEffect(() => {
    if (status.data && pre?.status === "in_progress" && !session) start("pre");
    else if (status.data && post?.status === "in_progress" && !session) start("post");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status.data]);

  const next = () => setSection((s) => s + 1);
  const words = text.trim().split(/\s+/).filter(Boolean).length;

  if (status.loading) return <Spinner />;

  if (!session) {
    return (
      <Container className="py-10">
        <PageHeader eyebrow="القياس التشخيصي" title="بصمتي اللغوية" lead="ستة أقسام قصيرة (نحو 20 دقيقة) تكشف مواطن قوتك واحتياجك في القراءة والاستماع والتحدث والكتابة والسلامة اللغوية والتفاعل، ثم نقترح عليك مسارًا مناسبًا." />
        {sp.get("welcome") && <div className="mb-6"><InfoNote>أُنشئ ملفك بنجاح. ننصحك بإجراء «بصمتي» الآن لتكون توصياتك مبنية على أدائك، ويمكنك تخطيها والعودة إليها لاحقًا.</InfoNote></div>}
        {error && <div className="mb-6"><ErrorBox message={error} /></div>}
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <div className="flex items-center gap-3"><Fingerprint className="size-7 text-brand" /><h2 className="text-xl">القياس القبلي</h2></div>
            <p className="mt-3 text-sm text-muted">النموذج (أ). يحدد نقطة البداية.</p>
            {pre?.status === "completed" ? (
              <div className="mt-5 flex flex-wrap items-center gap-3">
                <Badge tone="success"><CheckCircle2 className="size-3" /> مكتمل {pre.completed_at && `— ${fmtDate(pre.completed_at)}`}</Badge>
                <Link to={`/diagnostic/${pre.id}/report`} className="text-sm font-semibold text-brand">عرض التقرير</Link>
              </div>
            ) : (
              <Button className="mt-5" onClick={() => start("pre")}>{pre ? "أكمل القياس" : "ابدأ بصمتي"} <ArrowLeft className="size-4" /></Button>
            )}
          </Card>
          <Card>
            <div className="flex items-center gap-3"><Clock className="size-7 text-gold-ink" /><h2 className="text-xl">القياس البعدي</h2></div>
            <p className="mt-3 text-sm text-muted">النموذج (ب) الموازي. يُجرى بعد فترة من التعلم للمقارنة بالقياس القبلي.</p>
            {post?.status === "completed" ? (
              <div className="mt-5 flex flex-wrap items-center gap-3">
                <Badge tone="success">مكتمل</Badge>
                <Link to={`/diagnostic/${post.id}/report`} className="text-sm font-semibold text-brand">عرض التقرير</Link>
                <Link to="/index" className="text-sm font-semibold text-brand">المقارنة في المؤشر</Link>
              </div>
            ) : (
              <Button className="mt-5" variant="outline" disabled={pre?.status !== "completed"} onClick={() => start("post")}>ابدأ القياس البعدي</Button>
            )}
          </Card>
        </div>
        <div className="mt-6">
          <InfoNote>«بصمتي» أداة تجريبية استرشادية مبنية على عينة بنود قصيرة. لا تمنحك مستوى معتمدًا ولا مكافئًا لإطار CEFR، ويُحكَّم التعبير الشفهي والكتابي بشريًا. الأقسام التي تتخطاها تبقى «غير مقيسة» ولا تُحسب صفرًا.</InfoNote>
        </div>
        {me?.profile?.onboarded_at && !pre && <p className="mt-6 text-center text-sm"><Link to="/dashboard" className="text-muted underline">تخطَّ الآن وانتقل إلى لوحتي</Link></p>}
      </Container>
    );
  }

  const f = session.form;
  const aid = session.id;
  const sec = SECTIONS[section];
  const post_ = (path: string, b: unknown) => api.post(`/api/diagnostic/${aid}/${path}`, b);

  return (
    <Container className="max-w-3xl py-10">
      <div className="mb-6 flex items-center justify-between gap-4">
        <p className="font-display font-bold text-brand">بصمتي اللغوية — {session.kind === "pre" ? "القياس القبلي" : "القياس البعدي"}</p>
        <span className="text-sm text-muted">{Math.min(section + 1, SECTIONS.length)} / {SECTIONS.length}</span>
      </div>
      <Progress value={(section / SECTIONS.length) * 100} label="تقدّم القياس" />
      <ol className="mt-4 flex flex-wrap gap-2">
        {SECTIONS.map((s, i) => (
          <li key={s.id} className={`flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold ${i < section ? "bg-brand text-white" : i === section ? "bg-gold-50 text-gold-ink ring-1 ring-gold" : "bg-ivory text-muted"}`}>
            <s.icon className="size-3.5" />{s.label}
          </li>
        ))}
      </ol>
      {error && <div className="mt-6"><ErrorBox message={error} /></div>}

      <Card className="mt-8 animate-rise" key={section}>
        {sec?.id === "reading" && (
          <>
            <h2 className="text-xl">اقرأ النص ثم أجب</h2>
            <p className="mt-4 rounded-2xl bg-ivory p-5 leading-9">{f.reading.passage}</p>
            <div className="mt-6"><Mcq items={f.reading.items} onSubmit={async (a) => { await post_("section", { dimension: "reading", answers: a }); next(); }} /></div>
          </>
        )}
        {sec?.id === "listening" && (
          <>
            <h2 className="text-xl">استمع ثم أجب</h2>
            {voice.ready && voice.voice ? (
              <>
                <p className="mt-2 text-sm text-muted">يُشغَّل المقطع بصوت عربي من متصفحك. يمكنك الاستماع مرتين على الأكثر.</p>
                <Button className="mt-4" variant="outline" disabled={played >= 2} onClick={() => { voice.speak(f.listening.script, 0.92); setPlayed((p) => p + 1); }}>
                  <Volume2 className="size-4" /> {played === 0 ? "شغّل المقطع" : `أعد الاستماع (${2 - played})`}
                </Button>
                {played > 0 && <div className="mt-6"><Mcq items={f.listening.items} onSubmit={async (a) => { voice.stop(); await post_("section", { dimension: "listening", answers: a }); next(); }} /></div>}
              </>
            ) : voice.ready ? (
              <div className="mt-4 space-y-4">
                <DemoNotice>لا يتوفر صوت عربي في متصفحك أو جهازك لتشغيل المقطع. حتى لا تُقاس هذه المهارة بطريقة غير صحيحة، سيبقى «الفهم المسموع» غير مقيس في هذا القياس. يمكنك تثبيت صوت عربي من إعدادات جهازك ثم إعادة المحاولة.</DemoNotice>
                <Button onClick={async () => { await post_("unmeasured", { dimension: "listening", reason: "لا يتوفر صوت عربي في جهاز المتعلم" }); next(); }}>تابع دون هذا القسم</Button>
              </div>
            ) : <Spinner label="جارٍ تجهيز الصوت…" />}
          </>
        )}
        {sec?.id === "accuracy" && (
          <>
            <h2 className="text-xl">السلامة اللغوية</h2>
            <p className="mt-2 text-sm text-muted">اختر الإجابة الصحيحة نحويًا وإملائيًا.</p>
            <div className="mt-6"><Mcq items={f.accuracy} onSubmit={async (a) => { await post_("section", { dimension: "accuracy", answers: a }); next(); }} /></div>
          </>
        )}
        {sec?.id === "interaction" && (
          <>
            <h2 className="text-xl">التفاعل والتواصل</h2>
            <p className="mt-2 text-sm text-muted">اختر الاستجابة الأنسب للموقف.</p>
            <div className="mt-6"><Mcq items={f.interaction} onSubmit={async (a) => { await post_("section", { dimension: "interaction", answers: a }); next(); }} /></div>
          </>
        )}
        {sec?.id === "writing" && (
          <>
            <h2 className="text-xl">التعبير الكتابي</h2>
            <p className="mt-3 rounded-2xl bg-ivory p-4">{f.writing.prompt}</p>
            <Textarea className="mt-4" rows={8} value={text} onChange={(e) => setText(e.target.value)} placeholder="اكتب هنا بالفصحى…" aria-label="نص التعبير الكتابي" />
            <div className="mt-2 flex justify-between text-xs text-muted">
              <span>{words} كلمة</span>
              <span>المقترح: 80–120 كلمة</span>
            </div>
            <div className="mt-5 flex flex-wrap gap-3">
              <Button loading={busy} disabled={words < f.writing.minWords / 2} onClick={async () => {
                setBusy(true); setError(null);
                try { await post_("writing", { text }); next(); } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
              }}>احفظ وانتقل <ArrowLeft className="size-4" /></Button>
              <Button variant="ghost" onClick={async () => { await post_("unmeasured", { dimension: "writing", reason: "تخطّاه المتعلم" }); next(); }}>تخطَّ القسم</Button>
            </div>
            <p className="mt-4 text-xs text-muted">{me?.ai ? "يقدّم الذكاء الاصطناعي تقديرًا مساندًا قابلًا للمراجعة البشرية، ويُحال غير المؤكد إلى محكّم." : "يُقيَّم نصّك من محكّم بشري، وتظهر النتيجة في تقريرك بعد التقييم."}</p>
          </>
        )}
        {sec?.id === "speaking" && (
          <>
            <h2 className="text-xl">التعبير الشفهي</h2>
            <p className="mt-3 rounded-2xl bg-ivory p-4">{f.speaking.prompt}</p>
            <div className="mt-5"><Recorder endpoint={`/api/diagnostic/${aid}/speaking`} maxSeconds={90} onDone={next} /></div>
            <Button variant="ghost" className="mt-4" onClick={async () => { await post_("unmeasured", { dimension: "speaking", reason: "تخطّاه المتعلم" }); next(); }}>تخطَّ القسم (يبقى غير مقيس)</Button>
          </>
        )}
        {section >= SECTIONS.length && (
          <div className="text-center">
            <CheckCircle2 className="mx-auto size-12 text-success" />
            <h2 className="mt-4 text-2xl">أحسنت! اكتملت أقسام بصمتك</h2>
            <p className="mt-2 text-muted">سنعدّ تقريرك الشخصي الآن.</p>
            <Button className="mt-6" loading={busy} onClick={async () => {
              setBusy(true); setError(null);
              try { await post_("complete", {}); nav(`/diagnostic/${aid}/report`); } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
            }}>اعرض تقريري <ArrowLeft className="size-4" /></Button>
          </div>
        )}
      </Card>
    </Container>
  );
}
