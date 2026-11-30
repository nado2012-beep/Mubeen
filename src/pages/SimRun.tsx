import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { CheckCircle2, Flag, Mic, MicOff, RotateCcw, Send, Target, Volume2 } from "lucide-react";
import { api } from "../lib/api";
import { useApi } from "../lib/useApi";
import { useArabicVoice, useDictation } from "../lib/speech";
import { Badge, Button, Card, Container, DemoNotice, ErrorBox, Spinner, Textarea } from "../components/ui";

export default function SimRunPage() {
  const { aid } = useParams();
  return <SimRun key={aid} />;
}

function SimRun() {
  const { aid } = useParams();
  const nav = useNavigate();
  const { data, error, loading, setData } = useApi<any>(`/api/sims/attempt/${aid}`);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [checks, setChecks] = useState<Record<string, boolean>>({});
  const [flagSent, setFlagSent] = useState(false);
  const voice = useArabicVoice();
  const dict = useDictation((t) => setText((x) => (x ? x + " " : "") + t));
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { end.current?.scrollIntoView({ behavior: "smooth", block: "end" }); }, [data?.transcript?.length]);

  if (loading && !data) return <Spinner />;
  if (error || !data) return <Container className="py-10"><ErrorBox message={error ?? ""} /></Container>;
  const sc = data.scenario;
  const evaluated = data.status === "evaluated";
  const learnerTurns = data.transcript.filter((t: any) => t.role === "learner").length;

  const send = async (e?: FormEvent) => {
    e?.preventDefault();
    if (!text.trim()) return;
    setBusy(true); setErr(null);
    try {
      const r = await api.post(`/api/sims/attempt/${aid}/turn`, { text });
      setText("");
      setData({ ...data, transcript: r.transcript });
      setDone(r.done);
      const last = r.transcript[r.transcript.length - 1];
      if (voice.voice && last?.role === "persona") voice.speak(last.text);
    } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };
  const evaluate = async () => {
    setBusy(true); setErr(null);
    try {
      const r = await api.post(`/api/sims/attempt/${aid}/evaluate`, data.mode === "demo" ? { selfChecks: checks } : {});
      setData({ ...data, status: "evaluated", evaluation: r.evaluation, passed: r.passed });
    } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };
  const again = async () => {
    const r = await api.post(`/api/sims/${sc.id}/start`);
    nav(`/lab/attempt/${r.id}`);
  };

  return (
    <Container className="max-w-4xl py-8">
      <Link to="/lab" className="text-sm font-semibold text-brand">← مختبر المحاكاة</Link>
      <h1 className="mt-2 text-2xl sm:text-3xl">{sc.title}</h1>
      <div className="mt-4 grid gap-4 md:grid-cols-[1fr_280px]">
        <Card className="flex min-h-[55vh] flex-col p-0 sm:p-0">
          <div className="flex items-center gap-3 border-b border-line p-4">
            <div className="grid size-11 place-items-center rounded-full bg-brand font-display text-white">{sc.persona.name.replace(/^(د\.|أ\.)\s*/, "")[0]}</div>
            <div className="flex-1"><p className="font-semibold">{sc.persona.name}</p><p className="text-xs text-muted">{sc.persona.role}</p></div>
            <Badge tone={data.mode === "ai" ? "brand" : "gold"}>{data.mode === "ai" ? "محاور ذكي" : "وضع تجريبي"}</Badge>
          </div>
          <div className="flex-1 space-y-3 overflow-y-auto p-4" aria-live="polite">
            {data.transcript.map((t: any, i: number) => (
              <div key={i} className={`flex ${t.role === "learner" ? "justify-start" : "justify-end"}`}>
                <div className={`max-w-[88%] rounded-2xl px-4 py-3 leading-8 ${t.role === "learner" ? "rounded-tr-sm bg-brand text-white" : "rounded-tl-sm border border-line bg-white"}`}>
                  {t.text}
                  {t.role === "persona" && voice.voice && <button onClick={() => voice.speak(t.text)} className="ms-2 text-brand" aria-label="استمع"><Volume2 className="inline size-3.5" /></button>}
                </div>
              </div>
            ))}
            <div ref={end} />
          </div>
          {err && <div className="px-4"><ErrorBox message={err} /></div>}
          {!evaluated && (
            <form onSubmit={send} className="flex items-end gap-2 border-t border-line p-3">
              <Textarea rows={2} value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }} placeholder="اكتب ردّك بالفصحى…" aria-label="ردّك" className="flex-1 resize-none" disabled={done} />
              {dict.supported && <Button type="button" variant={dict.listening ? "danger" : "outline"} onClick={dict.toggle} className="px-3" aria-label="إدخال صوتي">{dict.listening ? <MicOff className="size-5" /> : <Mic className="size-5" />}</Button>}
              <Button type="submit" loading={busy} disabled={!text.trim() || done} className="px-4" aria-label="إرسال"><Send className="size-5" /></Button>
            </form>
          )}
        </Card>
        <div className="space-y-4">
          <Card className="text-sm">
            <p className="flex items-center gap-2 font-display font-bold text-brand"><Target className="size-4" /> هدفك</p>
            <p className="mt-2 leading-7">{sc.goal}</p>
            <p className="mt-3 text-xs text-muted">{sc.context}</p>
          </Card>
          {!evaluated && (
            <Card className="text-sm">
              {data.mode === "demo" ? (
                <>
                  <p className="font-display font-bold text-brand">التقويم الذاتي</p>
                  <p className="mt-1 text-xs text-muted">بعد الحوار، حدّد بصدق ما حققته من محكات:</p>
                  <ul className="mt-3 space-y-2">
                    {sc.criteria.map((c: any) => (
                      <li key={c.id}><label className="flex items-start gap-2"><input type="checkbox" className="mt-1.5 accent-[var(--color-brand)]" checked={!!checks[c.id]} onChange={(e) => setChecks({ ...checks, [c.id]: e.target.checked })} /><span><b>{c.label}</b><span className="block text-xs text-muted">{c.desc}</span></span></label></li>
                    ))}
                  </ul>
                </>
              ) : (
                <>
                  <p className="font-display font-bold text-brand">محكات التقييم</p>
                  <ul className="mt-2 space-y-1">{sc.criteria.map((c: any) => <li key={c.id}><b>{c.label}:</b> <span className="text-muted">{c.desc}</span></li>)}</ul>
                </>
              )}
              <Button className="mt-4 w-full" variant={done ? "primary" : "outline"} loading={busy} disabled={learnerTurns === 0} onClick={evaluate}>إنهاء وتقويم المحاولة</Button>
            </Card>
          )}
        </div>
      </div>

      {evaluated && data.evaluation && (
        <Card className="mt-6 animate-rise">
          <div className="flex flex-col items-center gap-2 text-center">
            {data.passed ? <CheckCircle2 className="size-10 text-success" /> : <RotateCcw className="size-10 text-gold-ink" />}
            <p className="font-display text-4xl font-bold text-brand">{data.evaluation.overall}%</p>
            <p className="font-semibold">{data.passed ? "اجتزت الموقف!" : `لم تبلغ محك الاجتياز (${data.evaluation.threshold}%) بعد.`}</p>
            <Badge tone={data.evaluation.method === "self" ? "gold" : "brand"}>{data.evaluation.method === "self" ? "تقويم ذاتي — وضع تجريبي" : "تقدير آلي مساند — ليس حكمًا نهائيًا"}</Badge>
          </div>
          {data.evaluation.summary && <p className="mt-5 rounded-2xl bg-ivory p-4 leading-8">{data.evaluation.summary}</p>}
          {data.evaluation.method !== "self" && (
            <div className="mt-5 grid gap-4 md:grid-cols-2">
              <div>
                <p className="font-display font-bold text-brand">المحكات</p>
                <ul className="mt-2 space-y-2 text-sm">{data.evaluation.criteria.map((c: any) => <li key={c.id} className="rounded-xl border border-line p-3"><div className="flex justify-between"><b>{c.label}</b><span className="font-display text-brand">{c.score}</span></div><p className="text-muted">{c.comment}</p></li>)}</ul>
              </div>
              <div className="space-y-4 text-sm">
                <div><p className="font-display font-bold text-brand">نقاط القوة</p><ul className="mt-1 list-disc ps-5">{data.evaluation.strengths.map((s: string) => <li key={s}>{s}</li>)}</ul></div>
                <div><p className="font-display font-bold text-brand">للتحسين</p><ul className="mt-1 list-disc ps-5">{data.evaluation.improvements.map((s: string) => <li key={s}>{s}</li>)}</ul></div>
                {data.evaluation.corrections?.length > 0 && <div><p className="font-display font-bold text-brand">تصحيحات مفسّرة</p><ul className="mt-1 space-y-1">{data.evaluation.corrections.map((c: any, i: number) => <li key={i} className="rounded-lg bg-ivory p-2"><span className="line-through decoration-danger">{c.original}</span> ← <b className="text-success">{c.corrected}</b><p className="text-muted">{c.reason}</p></li>)}</ul></div>}
              </div>
            </div>
          )}
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Button onClick={again}><RotateCcw className="size-4" /> أعد المحاولة</Button>
            <Link to="/lab" className="rounded-full px-5 py-2.5 font-semibold text-brand hover:bg-brand-50">موقف آخر</Link>
            {data.evaluation.method !== "self" && <Button variant="ghost" disabled={flagSent} onClick={async () => { const r = prompt("ما الذي تراه غير دقيق في التقييم؟"); if (r && r.trim().length >= 3) { await api.post(`/api/sims/attempt/${aid}/flag`, { reason: r }); setFlagSent(true); } }}><Flag className="size-4" /> {flagSent ? "أُرسل للمراجعة" : "اطلب مراجعة بشرية"}</Button>}
          </div>
          {data.mode === "demo" && <div className="mt-5"><DemoNotice>اعرض محاولتك على الميسّر في مجلس مُبين للحصول على تغذية راجعة بشرية.</DemoNotice></div>}
        </Card>
      )}
    </Container>
  );
}
