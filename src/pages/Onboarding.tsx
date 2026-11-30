import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { api } from "../lib/api";
import { useAuth } from "../lib/auth";
import { Button, Chip, Container, ErrorBox, Progress } from "../components/ui";
import { Eyebrow, GoldRule } from "../components/brand";

const AGE = [["18-21", "18–21 سنة"], ["22-25", "22–25 سنة"], ["26-35", "26–35 سنة"], ["36plus", "36 سنة فأكثر"], ["under18", "أقل من 18"]];
const EDU = [["secondary", "ثانوي"], ["undergrad", "طالب جامعي"], ["graduate", "دراسات عليا"], ["employee", "موظف"], ["other", "أخرى"]];
const GOALS = [["conversation", "التحدث بثقة في المواقف اليومية"], ["academic", "الدراسة والعروض الأكاديمية"], ["career", "المقابلات وبيئة العمل"], ["writing", "الكتابة الرسمية والإبداعية"], ["confidence", "الإلقاء أمام الجمهور"], ["culture", "تذوق الأدب والثقافة العربية"]];
const SKILLS = [["conversation", "المحادثة"], ["speaking", "الطلاقة والإلقاء"], ["pronunciation", "النطق ومخارج الحروف"], ["writing", "الكتابة"], ["grammar", "النحو والصرف"], ["reading", "القراءة والفهم"]];
const MINUTES = [5, 10, 15, 20];
const INTERESTS = ["الأدب والشعر", "التقنية", "ريادة الأعمال", "الإعلام", "التاريخ والتراث", "العلوم", "الرياضة", "الفنون", "التطوع", "السفر"];
const CONF = ["لا أتحدث بالفصحى تقريبًا", "أتردد كثيرًا", "أتحدث في مواقف محدودة", "أتحدث غالبًا بثقة", "أتحدث بطلاقة وثقة"];

export default function Onboarding() {
  const { me, refresh } = useAuth();
  const nav = useNavigate();
  const [sp] = useSearchParams();
  const [step, setStep] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [f, setF] = useState({ age_group: "", education: "", goals: [] as string[], confidence: 3, skills: [] as string[], daily_minutes: 10, interests: [] as string[] });
  const toggle = (k: "goals" | "skills" | "interests", v: string, max = 3) =>
    setF((s) => ({ ...s, [k]: s[k].includes(v) ? s[k].filter((x) => x !== v) : s[k].length >= max ? s[k] : [...s[k], v] }));

  const steps = [
    { t: "ما فئتك العمرية؟", ok: !!f.age_group, body: <div className="flex flex-wrap gap-2">{AGE.map(([v, l]) => <Chip key={v} active={f.age_group === v} onClick={() => setF({ ...f, age_group: v })}>{l}</Chip>)}</div> },
    { t: "ما مستواك التعليمي أو المهني؟", ok: !!f.education, body: <div className="flex flex-wrap gap-2">{EDU.map(([v, l]) => <Chip key={v} active={f.education === v} onClick={() => setF({ ...f, education: v })}>{l}</Chip>)}</div> },
    { t: "لماذا تريد تطوير فصحاك؟", sub: "اختر حتى ثلاثة أهداف.", ok: f.goals.length > 0, body: <div className="flex flex-wrap gap-2">{GOALS.map(([v, l]) => <Chip key={v} active={f.goals.includes(v)} onClick={() => toggle("goals", v)}>{l}</Chip>)}</div> },
    {
      t: "ما مدى ثقتك في التحدث بالفصحى؟", ok: true,
      body: (
        <div>
          <input type="range" min={1} max={5} value={f.confidence} onChange={(e) => setF({ ...f, confidence: Number(e.target.value) })} className="w-full accent-[var(--color-brand)]" aria-label="مستوى الثقة" />
          <div className="mt-3 rounded-2xl bg-brand-50 p-4 text-center font-display font-bold text-brand">{CONF[f.confidence - 1]}</div>
          <p className="mt-2 text-xs text-muted">تقدير ذاتي يساعدنا على تكييف التجربة، ولا يُعدّ قياسًا لمستواك.</p>
        </div>
      ),
    },
    { t: "ما المهارات التي تريد تطويرها؟", sub: "اختر حتى ثلاث مهارات.", ok: f.skills.length > 0, body: <div className="flex flex-wrap gap-2">{SKILLS.map(([v, l]) => <Chip key={v} active={f.skills.includes(v)} onClick={() => toggle("skills", v)}>{l}</Chip>)}</div> },
    { t: "كم دقيقة تستطيع أن تخصص يوميًا؟", sub: "التدريب اليومي في مُبين مرن بين 5 و15 دقيقة.", ok: true, body: <div className="flex flex-wrap gap-2">{MINUTES.map((m) => <Chip key={m} active={f.daily_minutes === m} onClick={() => setF({ ...f, daily_minutes: m })}>{m} دقائق</Chip>)}</div> },
    { t: "ما المجالات التي تهمك؟", sub: "نستعملها لاقتراح مواضيع التدريب والموارد (اختياري، حتى خمسة).", ok: true, body: <div className="flex flex-wrap gap-2">{INTERESTS.map((v) => <Chip key={v} active={f.interests.includes(v)} onClick={() => toggle("interests", v, 5)}>{v}</Chip>)}</div> },
  ];
  const cur = steps[step];

  const finish = async () => {
    setSaving(true);
    setError(null);
    try {
      await api.put("/api/profile", f);
      await refresh();
      nav(sp.get("next") ?? "/diagnostic?welcome=1");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Container className="max-w-2xl py-12">
      <Eyebrow>مرحبًا {me?.user?.name} — لنتعرّف عليك</Eyebrow>
      <div className="flex items-center gap-3">
        <Progress value={((step + 1) / steps.length) * 100} label="تقدّم الانضمام" />
        <span className="shrink-0 text-sm text-muted">{step + 1} / {steps.length}</span>
      </div>
      <div key={step} className="mt-10 animate-rise">
        <h1 className="text-2xl sm:text-3xl">{cur.t}</h1>
        <GoldRule className="mt-3" />
        {"sub" in cur && cur.sub && <p className="mt-3 text-muted">{cur.sub}</p>}
        <div className="mt-8">{cur.body}</div>
      </div>
      {error && <div className="mt-6"><ErrorBox message={error} /></div>}
      <div className="mt-12 flex items-center justify-between">
        <Button variant="ghost" onClick={() => setStep((s) => s - 1)} disabled={step === 0}><ArrowRight className="size-4" /> السابق</Button>
        {step < steps.length - 1 ? (
          <Button onClick={() => setStep((s) => s + 1)} disabled={!cur.ok}>التالي <ArrowLeft className="size-4" /></Button>
        ) : (
          <Button onClick={finish} loading={saving}>احفظ وانتقل إلى «بصمتي» <ArrowLeft className="size-4" /></Button>
        )}
      </div>
    </Container>
  );
}
