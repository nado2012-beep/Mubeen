import { useState } from "react";
import { Link } from "react-router-dom";
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis } from "recharts";
import { ArrowLeft, Award, CalendarDays, CheckCircle2, Flame, Fingerprint, Gauge, Lock, Repeat, Sparkles, Star, Target, Trophy, Feather, Timer } from "lucide-react";
import { api } from "../lib/api";
import { useApi } from "../lib/useApi";
import { fmtDateTime } from "../lib/labels";
import { Recorder } from "../components/Recorder";
import { Badge, Button, Card, Container, ErrorBox, Progress, Spinner, Textarea, LinkButton, Empty } from "../components/ui";
import { Diamond, Eyebrow } from "../components/brand";

const DAY = ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];

function GoalRing({ done, goal }: { done: number; goal: number }) {
  const pct = Math.min(1, goal ? done / goal : 0);
  const r = 34, c = 2 * Math.PI * r;
  return (
    <div className="relative size-24">
      <svg viewBox="0 0 80 80" className="size-24 -rotate-90">
        <circle cx="40" cy="40" r={r} fill="none" stroke="var(--color-brand-50)" strokeWidth="8" />
        <circle cx="40" cy="40" r={r} fill="none" stroke={pct >= 1 ? "var(--color-gold)" : "var(--color-brand)"} strokeWidth="8" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - pct)} className="transition-all duration-700" />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center leading-tight">
        <div><span className="font-display text-xl font-bold text-brand">{Math.round(done)}</span><span className="block text-[10px] text-muted">من {goal} د</span></div>
      </div>
    </div>
  );
}

function Challenges({ ch, reload }: { ch: any; reload: () => void }) {
  const [sentence, setSentence] = useState("");
  const [minuteText, setMinuteText] = useState("");
  const [mode, setMode] = useState<"text" | "voice">("text");
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <Card className="border-gold-100 bg-gold-50/50">
        <div className="flex items-center justify-between"><p className="flex items-center gap-2 font-display font-bold text-brand"><Feather className="size-5 text-gold-ink" /> كلمة اليوم</p>{ch.wordDone && <Badge tone="success"><CheckCircle2 className="size-3" /> أنجزت</Badge>}</div>
        <p className="mt-3 font-display text-3xl font-bold text-brand">{ch.word.word}</p>
        <p className="mt-1 text-sm">{ch.word.meaning}</p>
        <p className="mt-1 text-sm text-muted">مثال: {ch.word.example}</p>
        {!ch.wordDone && (
          <div className="mt-4 space-y-2">
            <Textarea rows={2} value={sentence} onChange={(e) => setSentence(e.target.value)} placeholder="استعمل الكلمة في جملة من إنشائك…" aria-label="جملة كلمة اليوم" />
            <Button variant="gold" disabled={sentence.trim().length < 6} onClick={async () => {
              setErr(null);
              try { const r = await api.post("/api/challenges/word", { sentence }); setMsg(r.usesWord ? `أحسنت! +${r.points} نقاط بيان` : "سُجّلت جملتك. تأكد أنها تتضمن كلمة اليوم."); reload(); } catch (e) { setErr((e as Error).message); }
            }}>احفظ جملتي</Button>
          </div>
        )}
      </Card>
      <Card>
        <div className="flex items-center justify-between"><p className="flex items-center gap-2 font-display font-bold text-brand"><Timer className="size-5 text-brand" /> تحدي دقيقة بالفصحى</p>{ch.minuteDone && <Badge tone="success"><CheckCircle2 className="size-3" /> أنجزت</Badge>}</div>
        <p className="mt-3 rounded-xl bg-ivory p-3 text-sm">{ch.topic}</p>
        {!ch.minuteDone && (
          <div className="mt-3">
            <div className="mb-3 flex gap-2 text-sm">
              <button className={`rounded-full px-3 py-1 ${mode === "text" ? "bg-brand text-white" : "bg-brand-50 text-brand"}`} onClick={() => setMode("text")}>كتابة</button>
              <button className={`rounded-full px-3 py-1 ${mode === "voice" ? "bg-brand text-white" : "bg-brand-50 text-brand"}`} onClick={() => setMode("voice")}>تسجيل صوتي</button>
            </div>
            {mode === "text" ? (
              <div className="space-y-2">
                <Textarea rows={3} value={minuteText} onChange={(e) => setMinuteText(e.target.value)} placeholder="اكتب ما ستقوله في دقيقة (نحو 80 كلمة)…" aria-label="نص تحدي الدقيقة" />
                <Button disabled={minuteText.trim().length < 40} onClick={async () => { setErr(null); try { await api.post("/api/challenges/minute", { text: minuteText }); setMsg("أحسنت! أنجزت تحدي اليوم."); reload(); } catch (e) { setErr((e as Error).message); } }}>أنجزت التحدي</Button>
              </div>
            ) : (
              <Recorder endpoint="/api/challenges/minute" maxSeconds={70} submitLabel="احفظ تسجيلي" onDone={() => { setMsg("حُفظ تسجيلك بشكل خاص. أحسنت!"); reload(); }} />
            )}
          </div>
        )}
      </Card>
      {(msg || err) && <div className="md:col-span-2">{err ? <ErrorBox message={err} /> : <p className="rounded-xl bg-[#eaf5ee] p-3 text-sm text-success">{msg}</p>}</div>}
    </div>
  );
}

export default function Dashboard() {
  const { data: d, error, loading, reload } = useApi<any>("/api/dashboard");
  if (loading && !d) return <Spinner />;
  if (error || !d) return <Container className="py-10"><ErrorBox message={error ?? "تعذّر التحميل"} onRetry={reload} /></Container>;
  const completion = d.overall.total ? Math.round((d.overall.mastered / d.overall.total) * 100) : 0;
  const trackDone = d.trackUnits.filter((u: any) => u.status === "mastered").length;
  const weekDays = Array.from({ length: 7 }, (_, i) => {
    const dt = new Date(Date.now() - (6 - i) * 86400000 + 3 * 3600000);
    const key = dt.toISOString().slice(0, 10);
    const row = d.weekly.days.find((w: any) => w.d === key);
    return { name: DAY[dt.getUTCDay()], minutes: row ? Math.round(row.minutes) : 0 };
  });
  const weekMinutes = weekDays.reduce((s, x) => s + x.minutes, 0);

  return (
    <Container className="py-8 sm:py-10">
      <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <Eyebrow>رحلتك اللغوية</Eyebrow>
          <h1 className="text-2xl sm:text-3xl">أهلًا بك يا {d.user.name} 👋</h1>
          <p className="mt-2 text-muted">مستواك الحالي: <b className="text-brand">{d.level.current.name}</b>{d.level.next && <> — التالي: {d.level.next.name}</>}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Badge tone="gold" className="px-3 py-1 text-sm"><Star className="size-4" /> {d.points} نقطة بيان</Badge>
          <Badge tone="brand" className="px-3 py-1 text-sm"><Flame className="size-4" /> {d.badges.streak} {d.badges.streak === 1 ? "يوم" : "أيام"} متتالية</Badge>
        </div>
      </div>

      {!d.latestAssessment && (
        <Card className="mb-6 border-gold-100 bg-gold-50/60">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <Fingerprint className="size-8 shrink-0 text-gold-ink" />
              <div>
                <p className="font-display font-bold text-brand">{d.inProgressAssessment ? "أكمل بصمتك اللغوية" : "اكتشف بصمتك اللغوية"}</p>
                <p className="text-sm text-muted">توصياتك الحالية مبنية على أهدافك فقط. أجرِ «بصمتي» لتُبنى على أدائك الفعلي.</p>
              </div>
            </div>
            <LinkButton to="/diagnostic" variant="gold">ابدأ الآن</LinkButton>
          </div>
        </Card>
      )}

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Card className="col-span-2 flex items-center gap-5 lg:col-span-1">
          <GoalRing done={d.goal.done} goal={d.goal.minutes} />
          <div><p className="font-display font-bold text-brand">هدفك اليومي</p><p className="text-sm text-muted">{d.goal.done >= d.goal.minutes ? "أنجزت هدف اليوم!" : `${Math.max(0, Math.round(d.goal.minutes - d.goal.done))} دقائق متبقية`}</p></div>
        </Card>
        <Card><p className="flex items-center gap-2 text-sm text-muted"><Target className="size-4" /> نسبة الإنجاز</p><p className="mt-1 font-display text-3xl font-bold text-brand">{completion}%</p><Progress value={completion} className="mt-2" /><p className="mt-2 text-xs text-muted">{d.overall.mastered} من {d.overall.total} وحدة متقنة</p></Card>
        <Card><p className="flex items-center gap-2 text-sm text-muted"><Flame className="size-4" /> سلسلة الممارسة</p><p className="mt-1 font-display text-3xl font-bold text-brand">{d.badges.streak}</p><p className="mt-2 text-xs text-muted">أطول سلسلة: {d.badges.longest}</p></Card>
        <Card>
          <p className="flex items-center gap-2 text-sm text-muted"><Gauge className="size-4" /> مؤشر مُبين</p>
          {d.index ? (<><p className="mt-1 font-display text-3xl font-bold text-brand">{d.index.complete ? d.index.index : d.index.partialIndex ?? "—"}</p><p className="mt-2 text-xs text-muted">{d.index.complete ? "مكتمل" : `جزئي — اكتمال ${d.index.coverage}%`}</p></>) : <p className="mt-2 text-sm text-muted">بعد «بصمتي»</p>}
          <Link to="/index" className="mt-2 inline-block text-xs font-semibold text-brand">التفاصيل</Link>
        </Card>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <Card>
          <div className="flex items-center justify-between">
            <div><p className="text-sm text-muted">رحلة التعلم الحالية</p><h2 className="text-xl">{d.track?.name} — {d.track?.subtitle}</h2></div>
            <Link to={`/tracks/${d.track?.id}`} className="text-sm font-semibold text-brand">المسار كاملًا</Link>
          </div>
          <Progress value={d.trackUnits.length ? (trackDone / d.trackUnits.length) * 100 : 0} className="mt-4" />
          <ol className="mt-4 space-y-2">
            {d.trackUnits.map((u: any, i: number) => (
              <li key={u.id}>
                <Link to={`/units/${u.id}`} className="flex items-center gap-3 rounded-xl px-3 py-2.5 transition hover:bg-brand-50">
                  <span className={`grid size-8 shrink-0 place-items-center rounded-full text-sm font-bold ${u.status === "mastered" ? "bg-brand text-white" : u.status ? "bg-gold-50 text-gold-ink ring-1 ring-gold" : "bg-ivory text-muted"}`}>
                    {u.status === "mastered" ? <CheckCircle2 className="size-4" /> : i + 1}
                  </span>
                  <span className="flex-1">{u.title}</span>
                  <span className="text-xs text-muted">{u.minutes} د</span>
                </Link>
              </li>
            ))}
          </ol>
        </Card>
        <div className="space-y-6">
          <Card>
            <h2 className="text-lg">الدروس الموصى بها</h2>
            {d.recommended.length ? (
              <ul className="mt-3 space-y-2">
                {d.recommended.map((r: any) => (
                  <li key={r.kind + r.id}>
                    <Link to={`/units/${r.id}${r.kind === "review" ? "?mode=review" : ""}`} className="flex items-center gap-3 rounded-xl border border-line px-3 py-3 hover:border-brand/40">
                      {r.kind === "review" ? <Repeat className="size-5 text-gold-ink" /> : <Sparkles className="size-5 text-brand" />}
                      <span className="flex-1 text-sm">{r.title}</span>
                      <Badge tone={r.kind === "review" ? "gold" : "brand"}>{r.kind === "review" ? "مراجعة متباعدة" : "التالي"}</Badge>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : <p className="mt-3 text-sm text-muted">أتقنت وحدات مسارك! جرّب مسارًا آخر أو موقف محاكاة.</p>}
          </Card>
          <Card>
            <h2 className="text-lg">مستواك التالي{d.level.next ? `: ${d.level.next.name}` : ""}</h2>
            {d.level.next ? (
              <ul className="mt-3 space-y-2 text-sm">
                {d.level.progress.map((p: any) => (
                  <li key={p.label} className="flex items-center gap-2">
                    {p.done ? <CheckCircle2 className="size-4 text-success" /> : <Lock className="size-4 text-muted" />}
                    <span className="flex-1">{p.label}</span>
                    <span className="font-display text-brand">{p.have}/{p.need}</span>
                  </li>
                ))}
              </ul>
            ) : <p className="mt-2 text-sm text-muted">بلغت أعلى مستوى في مُبين. أحسنت!</p>}
            <p className="mt-3 text-xs text-muted">الانتقال بين المستويات بالمهام اللغوية الحقيقية، لا بجمع النقاط.</p>
          </Card>
        </div>
      </div>

      <section className="mt-8">
        <h2 className="mb-4 text-xl">التحدي اللغوي اليومي</h2>
        <Challenges ch={d.challenge} reload={reload} />
      </section>

      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <Card>
          <div className="flex items-center justify-between"><h2 className="text-lg">تقريرك الأسبوعي</h2><span className="text-sm text-muted">{Math.round(weekMinutes)} دقيقة</span></div>
          <div className="mt-4 h-40" dir="ltr">
            <ResponsiveContainer>
              <BarChart data={weekDays}>
                <XAxis dataKey="name" tick={{ fontSize: 11, fontFamily: "Noto Sans Arabic", fill: "#55635f" }} axisLine={false} tickLine={false} reversed />
                <Tooltip cursor={{ fill: "#eef5f4" }} formatter={(v) => [`${v} دقيقة`, "الممارسة"]} contentStyle={{ fontFamily: "Noto Sans Arabic", borderRadius: 12 }} />
                <Bar dataKey="minutes" fill="#044d47" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-4 grid grid-cols-4 gap-2 text-center text-xs">
            {[["محاولات", d.weekly.counts.units], ["إتقان", d.weekly.counts.mastered], ["محاكاة", d.weekly.counts.sims], ["تحديات", d.weekly.counts.challenges]].map(([l, v]) => (
              <div key={l as string} className="rounded-xl bg-ivory py-2"><p className="font-display text-lg font-bold text-brand">{v}</p><p className="text-muted">{l}</p></div>
            ))}
          </div>
        </Card>
        <Card>
          <div className="flex items-center justify-between"><h2 className="text-lg">المهام المجتمعية القادمة</h2><Link to="/community" className="text-sm font-semibold text-brand">المجتمع</Link></div>
          {d.upcoming.length === 0 && d.openTasks.length === 0 && <div className="mt-4"><Empty title="لا توجد مهام قادمة">سجّل في نشاط من صفحة المجتمع.</Empty></div>}
          <ul className="mt-3 space-y-2">
            {d.upcoming.map((e: any) => (
              <li key={e.id} className="flex items-start gap-3 rounded-xl border border-line p-3"><CalendarDays className="mt-0.5 size-5 text-brand" /><div><p className="text-sm font-semibold">{e.title}</p><p className="text-xs text-muted">{e.program} · {fmtDateTime(e.starts_at)} · {e.location}</p></div></li>
            ))}
            {d.openTasks.map((t: any) => (
              <li key={t.id} className="flex items-start gap-3 rounded-xl border border-dashed border-line p-3"><Diamond className="mt-2 size-2.5 text-gold" /><div><p className="text-sm font-semibold">مهمة الأسبوع {t.week}: {t.title}</p><Link to="/community#tasks" className="text-xs font-semibold text-brand">ارفع شاهد الإنجاز</Link></div></li>
            ))}
          </ul>
        </Card>
      </div>

      <Card className="mt-8">
        <div className="flex items-center justify-between"><h2 className="flex items-center gap-2 text-lg"><Award className="size-5 text-gold" /> شارات الإتقان</h2><Link to="/portfolio" className="text-sm font-semibold text-brand">ملف الإنجاز</Link></div>
        <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {d.badges.list.map((b: any) => (
            <li key={b.id} className={`rounded-2xl border p-3 text-center ${b.earned ? "border-gold-100 bg-gold-50" : "border-line bg-white opacity-55"}`} title={b.desc}>
              <Trophy className={`mx-auto size-7 ${b.earned ? "text-gold" : "text-muted"}`} />
              <p className="mt-1 text-sm font-semibold">{b.name}</p>
              <p className="text-[11px] leading-4 text-muted">{b.desc}</p>
            </li>
          ))}
        </ul>
      </Card>
      <div className="mt-6 text-center"><LinkButton to="/portfolio" variant="ghost">ملف الإنجاز الشخصي <ArrowLeft className="size-4" /></LinkButton></div>
    </Container>
  );
}
