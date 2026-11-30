import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { ArrowLeft, ArrowRight, CheckCircle2, Volume2, XCircle, RotateCcw, MessagesSquare, ClipboardCheck, Target, BookOpenText, Lightbulb, PencilLine, Trophy, Sparkles } from "lucide-react";
import { api } from "../lib/api";
import { useApi } from "../lib/useApi";
import { useArabicVoice } from "../lib/speech";
import { useAuth } from "../lib/auth";
import { Badge, Button, Card, Container, DemoNotice, ErrorBox, LinkButton, PilotBadge, Progress, Spinner, Textarea } from "../components/ui";
import { Diamond, GoldRule } from "../components/brand";

type Ex = { type: "mcq"; id: string; prompt: string; options: string[] } | { type: "order"; id: string; prompt: string; tokens: string[] } | { type: "open"; id: string; prompt: string; rubric: string[] };
const STEPS = [
  { k: "goal", label: "الهدف", icon: Target },
  { k: "model", label: "النموذج", icon: BookOpenText },
  { k: "explain", label: "الشرح", icon: Lightbulb },
  { k: "practice", label: "التدريب", icon: PencilLine },
  { k: "result", label: "التقويم", icon: ClipboardCheck },
  { k: "sim", label: "المحاكاة", icon: MessagesSquare },
  { k: "task", label: "المهمة", icon: Trophy },
] as const;

function OrderEx({ ex, value, onChange, locked }: { ex: Extract<Ex, { type: "order" }>; value: string[]; onChange: (v: string[]) => void; locked: boolean }) {
  const remaining = useMemo(() => {
    const pool = [...ex.tokens];
    for (const v of value) pool.splice(pool.indexOf(v), 1);
    return pool;
  }, [ex.tokens, value]);
  return (
    <div>
      <div className="min-h-14 rounded-2xl border-2 border-dashed border-brand/25 bg-brand-50/50 p-3" aria-label="الترتيب الذي اخترته">
        <div className="flex flex-wrap gap-2">
          {value.length === 0 && <span className="text-sm text-muted">اضغط البطاقات بالترتيب الصحيح…</span>}
          {value.map((t, i) => (
            <button key={i} disabled={locked} onClick={() => onChange(value.filter((_, j) => j !== i))} className="rounded-xl bg-brand px-3 py-1.5 text-white shadow-soft">{t}</button>
          ))}
        </div>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {remaining.map((t, i) => (
          <button key={t + i} disabled={locked} onClick={() => onChange([...value, t])} className="rounded-xl border border-line bg-white px-3 py-1.5 transition hover:border-brand hover:bg-brand-50">{t}</button>
        ))}
      </div>
    </div>
  );
}

function OpenEx({ unitId, ex }: { unitId: string; ex: Extract<Ex, { type: "open" }> }) {
  const [text, setText] = useState("");
  const [res, setRes] = useState<any>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  return (
    <div>
      <Textarea rows={4} value={text} onChange={(e) => setText(e.target.value)} placeholder="اكتب إجابتك بالفصحى…" aria-label={ex.prompt} />
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <Button variant="outline" loading={busy} disabled={text.trim().length < 5} onClick={async () => {
          setBusy(true); setErr(null);
          try { setRes(await api.post(`/api/units/${unitId}/open-feedback`, { exerciseId: ex.id, text })); } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
        }}>اطلب تغذية راجعة</Button>
        <span className="text-xs text-muted">تمرين إنتاجي لا يدخل في نسبة الإتقان.</span>
      </div>
      {err && <div className="mt-3"><ErrorBox message={err} /></div>}
      {res?.mode === "demo" && (
        <div className="mt-3 space-y-3">
          <DemoNotice>{res.message}</DemoNotice>
          <ul className="space-y-1 text-sm">{res.rubric.map((r: string) => <li key={r} className="flex items-center gap-2"><input type="checkbox" className="accent-[var(--color-brand)]" aria-label={r} /> {r}</li>)}</ul>
        </div>
      )}
      {res?.mode === "ai" && (
        <div className="mt-3 rounded-2xl border border-line bg-white p-4 text-sm">
          <div className="mb-2 flex items-center gap-2"><Badge tone="gold">تقدير آلي مساند</Badge><span className="font-display text-lg font-bold text-brand">{res.evaluation.overall}/100</span></div>
          <ul className="space-y-1">{res.evaluation.criteria.map((c: any) => <li key={c.name}><b>{c.name}:</b> {c.comment}</li>)}</ul>
          {res.evaluation.corrections.length > 0 && (
            <ul className="mt-3 space-y-2">{res.evaluation.corrections.map((c: any, i: number) => (
              <li key={i} className="rounded-xl bg-ivory p-2"><span className="line-through decoration-danger">{c.original}</span> ← <b className="text-success">{c.corrected}</b> <Badge tone={c.kind === "style" ? "muted" : "danger"}>{c.kind === "style" ? "اختلاف أسلوبي" : "خطأ لغوي"}</Badge><p className="text-muted">{c.reason}</p></li>
            ))}</ul>
          )}
          {res.evaluation.uncertain && <p className="mt-2 text-xs text-gold-ink">بعض الأحكام غير مؤكدة؛ يُنصح بعرضها على الميسّر.</p>}
        </div>
      )}
    </div>
  );
}

export default function UnitPlayer() {
  const { id } = useParams();
  const [sp] = useSearchParams();
  const review = sp.get("mode") === "review";
  const { me } = useAuth();
  const { data, error, loading, reload } = useApi<any>(`/api/units/${id}`);
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<Record<string, unknown>>({});
  const [result, setResult] = useState<any>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [task, setTask] = useState("");
  const [taskSaved, setTaskSaved] = useState(false);
  const started = useRef(Date.now());
  const voice = useArabicVoice();

  useEffect(() => {
    setStep(review ? 3 : 0);
    setAnswers({});
    setResult(null);
    started.current = Date.now();
  }, [id, review]);
  useEffect(() => { if (data?.progress?.task_response) setTask(data.progress.task_response); }, [data]);
  useEffect(() => { window.scrollTo({ top: 0, behavior: "smooth" }); }, [step]);

  if (loading && !data) return <Spinner />;
  if (error || !data) return <Container className="py-10"><ErrorBox message={error ?? ""} /></Container>;
  const u = data.unit;
  const c = u.content;
  const exercises: Ex[] = c.exercises;
  const graded = exercises.filter((e) => e.type !== "open");
  const answered = graded.filter((e) => (e.type === "order" ? (answers[e.id] as string[] | undefined)?.length === e.tokens.length : answers[e.id] !== undefined)).length;
  const resultFor = (eid: string) => result?.results.find((r: any) => r.id === eid);
  const idx = data.siblings.findIndex((s: any) => s.id === u.id);
  const nextUnit = data.siblings[idx + 1];

  const submit = async () => {
    setBusy(true); setErr(null);
    try {
      const r = await api.post(`/api/units/${u.id}/submit`, { answers, mode: review ? "review" : "learn", seconds: Math.round((Date.now() - started.current) / 1000) });
      setResult(r);
      setStep(4);
    } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };
  const retry = () => {
    setAnswers({});
    setResult(null);
    started.current = Date.now();
    reload();
    setStep(3);
  };

  return (
    <Container className="max-w-3xl py-8">
      <div className="mb-2 flex flex-wrap items-center gap-2 text-sm text-muted">
        <Link to={`/tracks/${data.track.id}`} className="font-semibold text-brand">{data.track.name}</Link>
        <span>·</span><span>الوحدة {idx + 1} من {data.siblings.length}</span>
        <PilotBadge status={u.status} />
        {review && <Badge tone="gold">مراجعة متباعدة</Badge>}
      </div>
      <h1 className="text-2xl sm:text-3xl">{u.title}</h1>
      <GoldRule className="mt-3" />

      <nav className="mt-6 flex gap-1 overflow-x-auto pb-1" aria-label="مراحل الوحدة">
        {STEPS.map((s, i) => (
          <button key={s.k} onClick={() => (i < 4 || result) && setStep(i)} disabled={i >= 4 && !result} className={`flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition ${i === step ? "bg-brand text-white" : i < step ? "bg-brand-50 text-brand" : "bg-ivory text-muted"} disabled:opacity-60`}>
            <s.icon className="size-3.5" /> {s.label}
          </button>
        ))}
      </nav>
      <Progress value={((step + 1) / STEPS.length) * 100} className="mt-3" label="تقدّم الوحدة" />

      <div className="mt-8 animate-rise" key={step}>
        {step === 0 && (
          <Card>
            <p className="flex items-center gap-2 font-display font-bold text-brand"><Target className="size-5" /> الهدف اللغوي</p>
            <p className="mt-3 text-lg leading-9">{u.objective}</p>
            <div className="mt-5 flex flex-wrap gap-2 text-sm">
              <Badge tone="muted">{u.minutes} دقائق تقريبًا</Badge>
              <Badge tone="muted">محك الإتقان {u.mastery_threshold}%</Badge>
              {data.progress?.best_score != null && <Badge tone="brand">أفضل نتيجة سابقة {data.progress.best_score}%</Badge>}
            </div>
            <p className="mt-5 text-sm text-muted">ستمرّ بنموذج لغوي، وشرح مصغّر، وتدريبات، وتقويم مفسّر، ثم موقف محاكاة ومهمة واقعية. أعد المحاولة حتى تبلغ المحك.</p>
          </Card>
        )}

        {step === 1 && (
          <Card>
            <div className="flex items-center justify-between gap-3">
              <p className="font-display font-bold text-brand">{c.model.title}</p>
              {voice.voice ? <Button variant="ghost" onClick={() => voice.speak(c.model.kind === "dialogue" ? c.model.lines.map((l: any) => l.text).join(" ") : c.model.kind === "text" ? c.model.text : c.model.pairs.map((p: any) => `${p.a}، ${p.b}`).join("، "))}><Volume2 className="size-4" /> استمع</Button> : voice.ready && <span className="text-xs text-muted">لا يتوفر صوت عربي في جهازك للاستماع.</span>}
            </div>
            {c.model.kind === "dialogue" && (
              <div className="mt-5 space-y-3">
                {c.model.lines.map((l: any, i: number) => (
                  <div key={i} className={`flex ${i % 2 ? "justify-end" : ""}`}>
                    <div className={`max-w-[88%] rounded-2xl px-4 py-3 ${i % 2 ? "rounded-tl-sm bg-brand-50" : "rounded-tr-sm border border-line bg-white"}`}>
                      <p className="text-xs font-semibold text-gold-ink">{l.speaker}</p>
                      <p className="leading-8">{l.text}</p>
                      {voice.voice && <button onClick={() => voice.speak(l.text)} className="mt-1 text-xs text-brand" aria-label="استمع إلى الجملة"><Volume2 className="inline size-3.5" /></button>}
                    </div>
                  </div>
                ))}
              </div>
            )}
            {c.model.kind === "text" && <p className="mt-5 whitespace-pre-line rounded-2xl bg-ivory p-5 leading-9">{c.model.text}</p>}
            {c.model.kind === "pairs" && (
              <div className="mt-5 grid gap-3">
                {c.model.pairs.map((p: any, i: number) => (
                  <div key={i} className="rounded-2xl border border-line p-4">
                    <div className="flex flex-wrap items-center gap-3">
                      <button className="font-display text-xl font-bold text-brand" onClick={() => voice.speak(p.a, 0.75)}>{p.a}</button>
                      <Diamond className="size-2 text-gold" />
                      <button className="text-lg font-semibold text-ink" onClick={() => voice.speak(p.b, 0.75)}>{p.b}</button>
                    </div>
                    <p className="mt-2 text-sm text-muted">{p.note}</p>
                  </div>
                ))}
              </div>
            )}
          </Card>
        )}

        {step === 2 && (
          <div className="grid gap-4">
            {c.explain.map((e: any, i: number) => (
              <Card key={i}>
                <p className="flex items-center gap-2 font-display font-bold text-brand"><span className="grid size-7 place-items-center rounded-full bg-gold-50 text-sm text-gold-ink">{i + 1}</span>{e.title}</p>
                <p className="mt-2 leading-8">{e.body}</p>
                {e.example && <p className="mt-3 rounded-xl border-s-4 border-gold bg-gold-50/60 px-4 py-2 text-sm">{e.example}</p>}
              </Card>
            ))}
          </div>
        )}

        {step === 3 && (
          <div className="space-y-5">
            {exercises.map((e, n) => (
              <Card key={e.id + (result ? "r" : "")}>
                <p className="mb-4 font-semibold"><span className="me-2 font-display text-gold-ink">{n + 1}.</span>{e.prompt}</p>
                {e.type === "mcq" && (
                  <div className="grid gap-2">
                    {e.options.map((o, i) => (
                      <button key={i} onClick={() => setAnswers({ ...answers, [e.id]: i })} className={`rounded-xl border-2 px-4 py-3 text-start transition ${answers[e.id] === i ? "border-brand bg-brand-50" : "border-line hover:border-brand/30"}`}>{o}</button>
                    ))}
                  </div>
                )}
                {e.type === "order" && <OrderEx ex={e} value={(answers[e.id] as string[]) ?? []} onChange={(v) => setAnswers({ ...answers, [e.id]: v })} locked={false} />}
                {e.type === "open" && <OpenEx unitId={u.id} ex={e} />}
              </Card>
            ))}
            {err && <ErrorBox message={err} />}
            <div className="flex items-center justify-between gap-3">
              <span className="text-sm text-muted">أجبت عن {answered} من {graded.length}</span>
              <Button onClick={submit} loading={busy} disabled={answered < graded.length}>تحقّق من إجاباتي</Button>
            </div>
          </div>
        )}

        {step === 4 && result && (
          <div className="space-y-5">
            <Card className={result.passed ? "border-success/30 bg-[#f3faf5]" : "border-gold-100 bg-gold-50/60"}>
              <div className="flex flex-col items-center gap-2 text-center">
                {result.passed ? <CheckCircle2 className="size-12 text-success" /> : <RotateCcw className="size-12 text-gold-ink" />}
                <p className="font-display text-4xl font-bold text-brand">{result.score}%</p>
                <p className="font-semibold">{result.passed ? (result.newlyMastered ? "أتقنت الوحدة! 🎉" : "أحسنت، ما زلت متقنًا لها.") : `لم تبلغ محك الإتقان (${result.threshold}%) بعد — راجع التغذية الراجعة وأعد المحاولة.`}</p>
                {result.points > 0 && <Badge tone="gold"><Sparkles className="size-3" /> +{result.points} نقطة بيان</Badge>}
                {result.nextReviewDays && <p className="text-sm text-muted">موعد المراجعة المتباعدة التالية بعد {result.nextReviewDays} {result.nextReviewDays === 1 ? "يوم" : "أيام"}.</p>}
              </div>
            </Card>
            {exercises.filter((e) => e.type !== "open").map((e) => {
              const r = resultFor(e.id);
              return (
                <Card key={e.id} className="text-sm">
                  <p className="flex items-start gap-2 font-semibold">{r?.correct ? <CheckCircle2 className="size-5 shrink-0 text-success" /> : <XCircle className="size-5 shrink-0 text-danger" />}{e.prompt}</p>
                  {!r?.correct && (
                    <p className="mt-2 rounded-xl bg-[#eaf5ee] px-3 py-2">الإجابة الصحيحة: <b>{e.type === "mcq" ? e.options[r.expected] : (r.expected as string[]).join(" ")}</b></p>
                  )}
                  <p className="mt-2 leading-7 text-muted">{r?.explain}</p>
                </Card>
              );
            })}
            <div className="flex flex-wrap justify-between gap-3">
              {!result.passed ? <Button onClick={retry}><RotateCcw className="size-4" /> أعد المحاولة</Button> : <Button variant="outline" onClick={retry}><RotateCcw className="size-4" /> تدرّب مرة أخرى</Button>}
              <Button onClick={() => setStep(5)}>تابع إلى المحاكاة <ArrowLeft className="size-4" /></Button>
            </div>
          </div>
        )}

        {step === 5 && (
          <Card>
            <p className="flex items-center gap-2 font-display font-bold text-brand"><MessagesSquare className="size-5" /> موقف محاكاة</p>
            <p className="mt-3 leading-8">{c.simulation.note}</p>
            {!me?.ai && <p className="mt-3 text-sm text-muted">المحاكاة حاليًا في الوضع التجريبي: محاور بأدوار مكتوبة مسبقًا وتقويم ذاتي.</p>}
            <div className="mt-5 flex flex-wrap gap-3">
              <LinkButton to={`/lab?start=${c.simulation.scenarioId}`}>ابدأ الموقف</LinkButton>
              <Button variant="ghost" onClick={() => setStep(6)}>إلى المهمة الواقعية <ArrowLeft className="size-4" /></Button>
            </div>
          </Card>
        )}

        {step === 6 && (
          <Card>
            <p className="flex items-center gap-2 font-display font-bold text-brand"><Trophy className="size-5 text-gold" /> مهمة تطبيقية: {c.task.title}</p>
            <ol className="mt-4 space-y-2">
              {c.task.steps.map((s: string, i: number) => <li key={i} className="flex gap-3"><span className="grid size-6 shrink-0 place-items-center rounded-full bg-brand-50 text-xs font-bold text-brand">{i + 1}</span>{s}</li>)}
            </ol>
            <p className="mt-5 text-sm font-semibold">بعد التنفيذ، صف ما أنجزته (يُحفظ في ملف إنجازك):</p>
            <Textarea className="mt-2" rows={4} value={task} onChange={(e) => { setTask(e.target.value); setTaskSaved(false); }} aria-label="وصف المهمة المنجزة" />
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <Button variant="outline" disabled={task.trim().length < 10} onClick={async () => { setErr(null); try { await api.post(`/api/units/${u.id}/task`, { response: task }); setTaskSaved(true); } catch (e) { setErr((e as Error).message); } }}>احفظ في ملف إنجازي</Button>
              {taskSaved && <span className="text-sm text-success">حُفظت ✓</span>}
            </div>
            {err && <div className="mt-3"><ErrorBox message={err} /></div>}
            <div className="mt-8 flex flex-wrap justify-between gap-3 border-t border-line pt-5">
              <LinkButton to={`/tracks/${data.track.id}`} variant="ghost">العودة إلى المسار</LinkButton>
              {nextUnit && <LinkButton to={`/units/${nextUnit.id}`}>الوحدة التالية: {nextUnit.title} <ArrowLeft className="size-4" /></LinkButton>}
            </div>
          </Card>
        )}
      </div>

      {step < 3 && (
        <div className="mt-8 flex justify-between">
          <Button variant="ghost" onClick={() => setStep((s) => s - 1)} disabled={step === 0}><ArrowRight className="size-4" /> السابق</Button>
          <Button onClick={() => setStep((s) => s + 1)}>{step === 2 ? "ابدأ التدريب" : "التالي"} <ArrowLeft className="size-4" /></Button>
        </div>
      )}
    </Container>
  );
}
