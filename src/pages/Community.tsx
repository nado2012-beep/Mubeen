import { useState } from "react";
import { Link } from "react-router-dom";
import { CalendarDays, CheckCircle2, Clock, FileUp, MapPin, Star, Users, HeartHandshake } from "lucide-react";
import { api } from "../lib/api";
import { useApi } from "../lib/useApi";
import { useAuth } from "../lib/auth";
import { fmtDate, fmtDateTime, STATUS_LABEL } from "../lib/labels";
import { Badge, Button, Card, Container, Empty, ErrorBox, Field, InfoNote, Input, LinkButton, PageHeader, Select, Spinner, Textarea } from "../components/ui";

function EvidenceForm({ tasks, onDone, preset }: { tasks: any[]; onDone: () => void; preset?: string }) {
  const [task, setTask] = useState(preset ?? tasks[0]?.id ?? "");
  const [text, setText] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [share, setShare] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  return (
    <Card>
      <p className="flex items-center gap-2 font-display font-bold text-brand"><FileUp className="size-5" /> رفع شاهد إنجاز</p>
      <div className="mt-4 grid gap-4">
        <Field label="المهمة"><Select value={task} onChange={(e) => setTask(e.target.value)}>{tasks.map((t) => <option key={t.id} value={t.id}>الأسبوع {t.week}: {t.title}</option>)}</Select></Field>
        <Field label="صف ما أنجزته" hint={tasks.find((t) => t.id === task)?.evidence}><Textarea rows={4} value={text} onChange={(e) => setText(e.target.value)} /></Field>
        <Field label="ملف مرفق (اختياري)" hint="صورة أو PDF أو تسجيل صوتي حتى 4 ميغابايت. يبقى خاصًا بك وبالميسّر."><Input type="file" accept="image/*,application/pdf,audio/*" onChange={(e) => setFile(e.target.files?.[0] ?? null)} /></Field>
        <label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={share} onChange={(e) => setShare(e.target.checked)} className="mt-1.5 accent-[var(--color-brand)]" /> أوافق على عرض هذا الشاهد داخل مجموعتي لأغراض التعلم (لا يُنشر علنًا في أي حال).</label>
      </div>
      {err && <div className="mt-3"><ErrorBox message={err} /></div>}
      <Button className="mt-4" loading={busy} disabled={text.trim().length < 20} onClick={async () => {
        setBusy(true); setErr(null);
        const fd = new FormData();
        fd.append("task_id", task); fd.append("body", text); fd.append("share_consent", String(share));
        if (file) fd.append("file", file);
        try { await api.post("/api/evidence", fd); setText(""); setFile(null); onDone(); } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
      }}>إرسال إلى الميسّر</Button>
    </Card>
  );
}

function Survey({ last, onDone }: { last: any; onDone: () => void }) {
  const [score, setScore] = useState(0);
  const [comment, setComment] = useState("");
  const [sent, setSent] = useState(false);
  return (
    <Card>
      <p className="font-display font-bold text-brand">ما مدى رضاك عن تجربتك في مُبين؟</p>
      {last && <p className="mt-1 text-xs text-muted">آخر تقييم لك: {last.score}/5 في {fmtDate(last.created_at)}</p>}
      <div className="mt-3 flex gap-1" role="radiogroup" aria-label="درجة الرضا">
        {[1, 2, 3, 4, 5].map((n) => <button key={n} role="radio" aria-checked={score === n} aria-label={`${n} من 5`} onClick={() => setScore(n)}><Star className={`size-8 ${n <= score ? "fill-gold text-gold" : "text-line"}`} /></button>)}
      </div>
      <Textarea rows={2} className="mt-3" value={comment} onChange={(e) => setComment(e.target.value)} placeholder="ملاحظاتك تساعدنا على التحسين (اختياري)" aria-label="ملاحظات" />
      <Button className="mt-3" variant="outline" disabled={!score || sent} onClick={async () => { await api.post("/api/surveys", { score, comment: comment || undefined }); setSent(true); onDone(); }}>{sent ? "شكرًا لك!" : "إرسال"}</Button>
    </Card>
  );
}

export default function Community() {
  const { me } = useAuth();
  const { data, error, loading, reload } = useApi<any>("/api/community");
  const [err, setErr] = useState<string | null>(null);
  const [hours, setHours] = useState({ hours: "", program_id: "sufara", description: "" });
  if (loading && !data) return <Spinner />;
  if (error || !data) return <Container className="py-10"><ErrorBox message={error ?? ""} /></Container>;
  const mine = data.mine;
  const act = async (fn: () => Promise<unknown>) => { setErr(null); try { await fn(); reload(); } catch (e) { setErr((e as Error).message); } };

  return (
    <Container className="py-10">
      <PageHeader eyebrow="مُبين المجتمعي" title="من الشاشة إلى المجلس" lead="برامج تحوّل التعلم الرقمي إلى ممارسة مجتمعية: لقاءات، ومهام ميدانية أسبوعية، وشواهد إنجاز يقيّمها ميسّرون، وتنعكس على رحلتك ومستواك." />
      {err && <div className="mb-6"><ErrorBox message={err} /></div>}

      <section>
        <h2 className="mb-4 text-xl">البرامج</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {data.programs.map((p: any) => (
            <Card key={p.id} className={p.phase === "expansion" ? "border-dashed bg-ivory/50" : ""}>
              <div className="flex items-center justify-between"><Users className="size-5 text-brand" />{p.phase === "expansion" ? <Badge tone="muted">مرحلة توسعية</Badge> : <Badge tone="brand">التجربة الأولى</Badge>}</div>
              <p className="mt-3 font-display text-lg font-bold text-brand">{p.name}</p>
              <p className="text-sm text-muted">{p.summary}</p>
              <p className="mt-2 text-xs"><b>التجربة:</b> {p.practice}</p>
              <p className="text-xs"><b>المخرج:</b> {p.output}</p>
            </Card>
          ))}
        </div>
      </section>

      <section className="mt-12">
        <h2 className="mb-4 flex items-center gap-2 text-xl"><CalendarDays className="size-5" /> تقويم الأنشطة</h2>
        {data.events.length === 0 ? (
          <Empty title="لا توجد أنشطة مجدولة حاليًا">يُضيف الميسّرون اللقاءات والفعاليات المؤكدة هنا، ولا نعرض مواعيد غير مؤكدة.</Empty>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {data.events.map((e: any) => (
              <Card key={e.id} className="flex flex-col gap-3 sm:flex-row sm:items-center">
                <div className="grid w-20 shrink-0 place-items-center rounded-2xl bg-brand-50 py-3 text-center"><span className="font-display text-2xl font-bold text-brand">{new Date(e.starts_at).getDate()}</span><span className="text-xs text-muted">{fmtDate(e.starts_at, { month: "short" })}</span></div>
                <div className="flex-1">
                  <Badge tone="gold">{e.program_name}</Badge>
                  <p className="mt-1 font-semibold">{e.title}</p>
                  <p className="flex flex-wrap gap-x-3 text-xs text-muted"><span className="flex items-center gap-1"><Clock className="size-3" /> {fmtDateTime(e.starts_at)}</span><span className="flex items-center gap-1"><MapPin className="size-3" /> {e.location}</span><span>{e.registered}/{e.capacity} مسجّل</span></p>
                </div>
                {me?.user ? (
                  e.my_status === "registered" || e.my_status === "attended" ? (
                    <div className="flex flex-col items-end gap-1"><Badge tone="success"><CheckCircle2 className="size-3" /> {e.my_status === "attended" ? "حضرت" : "مسجّل"}</Badge>{e.my_status === "registered" && <button className="text-xs text-muted underline" onClick={() => act(() => api.post(`/api/events/${e.id}/cancel`))}>إلغاء</button>}</div>
                  ) : <Button variant="outline" disabled={e.registered >= e.capacity} onClick={() => act(() => api.post(`/api/events/${e.id}/register`))}>{e.registered >= e.capacity ? "اكتمل" : "سجّل"}</Button>
                ) : <LinkButton to="/register?next=/community" variant="outline">سجّل</LinkButton>}
              </Card>
            ))}
          </div>
        )}
      </section>

      <section className="mt-12" id="tasks">
        <h2 className="mb-4 text-xl">المهام الميدانية الأسبوعية (12 أسبوعًا)</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {data.tasks.map((t: any) => {
            const ev = mine?.evidence.filter((x: any) => x.task_id === t.id) ?? [];
            const best = ev.find((x: any) => x.status === "approved") ?? ev[0];
            return (
              <div key={t.id} className="rounded-2xl border border-line bg-white p-4">
                <div className="flex items-center justify-between"><span className="font-display text-sm text-gold-ink">الأسبوع {t.week}</span>{best && <Badge tone={best.status === "approved" ? "success" : best.status === "needs_revision" ? "danger" : "gold"}>{STATUS_LABEL[best.status]}</Badge>}</div>
                <p className="mt-1 font-semibold">{t.title}</p>
                <p className="text-xs text-muted">{t.program_name}</p>
                <p className="mt-2 text-sm text-muted">{t.description}</p>
              </div>
            );
          })}
        </div>
      </section>

      {me?.user && mine ? (
        <section className="mt-12 grid gap-6 lg:grid-cols-2">
          <div className="space-y-6">
            <EvidenceForm tasks={data.tasks} onDone={reload} />
            <Card>
              <p className="font-display font-bold text-brand">شواهدي</p>
              {mine.evidence.length === 0 ? <p className="mt-2 text-sm text-muted">لم ترفع شواهد بعد.</p> : (
                <ul className="mt-3 space-y-3">
                  {mine.evidence.map((e: any) => (
                    <li key={e.id} className="rounded-xl border border-line p-3 text-sm">
                      <div className="flex items-center justify-between"><span className="text-xs text-muted">{fmtDate(e.created_at)}</span><Badge tone={e.status === "approved" ? "success" : e.status === "needs_revision" ? "danger" : "gold"}>{STATUS_LABEL[e.status]}</Badge></div>
                      <p className="mt-1 line-clamp-2">{e.body}</p>
                      {e.feedback && <p className="mt-2 rounded-lg bg-brand-50 p-2"><b>تغذية الميسّر{e.rating ? ` (${e.rating}/5)` : ""}:</b> {e.feedback}</p>}
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>
          <div className="space-y-6">
            <Card>
              <p className="font-display font-bold text-brand">مجموعتي</p>
              {mine.groups.length === 0 ? <p className="mt-2 text-sm text-muted">يضيفك الميسّر إلى مجموعة تعلم صغيرة (نحو 10 أعضاء) عند انطلاق التجربة.</p> : (
                <ul className="mt-3 space-y-3">
                  {mine.groups.map((g: any) => {
                    const rated = mine.ratings.find((r: any) => r.facilitator_id === g.facilitator_id);
                    return (
                      <li key={g.id} className="rounded-xl border border-line p-3">
                        <p className="font-semibold">{g.name}</p>
                        <p className="text-xs text-muted">{g.program} · الميسّر: {g.facilitator ?? "—"}</p>
                        {g.facilitator_id && (
                          <div className="mt-2 flex items-center gap-1 text-xs"><span className="text-muted">قيّم الميسّر:</span>
                            {[1, 2, 3, 4, 5].map((n) => <button key={n} aria-label={`${n} من 5`} onClick={() => act(() => api.post(`/api/facilitators/${g.facilitator_id}/rate`, { rating: n }))}><Star className={`size-4 ${rated && n <= rated.rating ? "fill-gold text-gold" : "text-line"}`} /></button>)}
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </Card>
            <Card>
              <p className="flex items-center gap-2 font-display font-bold text-brand"><HeartHandshake className="size-5" /> ساعاتي التطوعية</p>
              <div className="mt-3 grid gap-3 sm:grid-cols-[100px_1fr]">
                <Input type="number" min={0.5} max={24} step={0.5} placeholder="الساعات" value={hours.hours} onChange={(e) => setHours({ ...hours, hours: e.target.value })} aria-label="عدد الساعات" />
                <Select value={hours.program_id} onChange={(e) => setHours({ ...hours, program_id: e.target.value })} aria-label="البرنامج">{data.programs.map((p: any) => <option key={p.id} value={p.id}>{p.name}</option>)}</Select>
              </div>
              <Textarea rows={2} className="mt-3" placeholder="ماذا قدّمت؟" value={hours.description} onChange={(e) => setHours({ ...hours, description: e.target.value })} aria-label="وصف التطوع" />
              <Button className="mt-3" variant="outline" disabled={!Number(hours.hours) || hours.description.trim().length < 5} onClick={() => act(async () => { await api.post("/api/volunteer", { hours: Number(hours.hours), program_id: hours.program_id, description: hours.description }); setHours({ ...hours, hours: "", description: "" }); })}>سجّل الساعات</Button>
              {mine.hours.length > 0 && <ul className="mt-3 space-y-1 text-sm">{mine.hours.map((h: any) => <li key={h.id} className="flex justify-between"><span>{h.hours} ساعة — {h.description}</span><Badge tone={h.verified ? "success" : "muted"}>{h.verified ? "موثّقة" : "بانتظار الميسّر"}</Badge></li>)}</ul>}
            </Card>
            <Survey last={mine.survey} onDone={reload} />
          </div>
        </section>
      ) : (
        <div className="mt-12 text-center"><LinkButton to="/register?next=/community"><Users className="size-4" /> انضم إلى المجتمع</LinkButton></div>
      )}
      <div className="mt-8"><InfoNote icon="shield">لا تُنشر التسجيلات أو ملفات المستفيدين علنًا. الشواهد خاصة بك وبميسّر مجموعتك، ويمكنك حذف حسابك وبياناتك من <Link to="/privacy" className="font-semibold underline">صفحة الخصوصية</Link>.</InfoNote></div>
    </Container>
  );
}
