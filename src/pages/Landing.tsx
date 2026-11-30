import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Bot, BookOpenCheck, CheckCircle2, Compass, Fingerprint, Gauge, Landmark, Mic, PenLine, Repeat, Sparkles, Target, Users, XCircle, BookMarked, MessagesSquare, Feather, Ear, BookOpen, Scale, Briefcase } from "lucide-react";
import { Arch, BookCurve, Diamond, DiamondRow, Eyebrow, GoldRule, Logo } from "../components/brand";
import { Badge, Container, LinkButton, SectionTitle } from "../components/ui";
import { useAuth } from "../lib/auth";

const CYCLE = [
  { k: "شخّص", d: "بصمتك اللغوية تحدد نقطة البداية", icon: Fingerprint },
  { k: "تعلّم", d: "وحدات مصغّرة من 5 إلى 15 دقيقة", icon: BookOpenCheck },
  { k: "حاكِ", d: "مواقف واقعية مع محاور افتراضي", icon: MessagesSquare },
  { k: "مارس", d: "مهام في الحياة والمجتمع", icon: Users },
  { k: "قوّم", d: "تغذية راجعة مفسّرة وتقويم الميسّر", icon: Gauge },
  { k: "أتقن", d: "أعد المحاولة حتى تبلغ المحك", icon: Repeat },
];

const TRACKS = [
  { n: "مُحاور", s: "المحادثة والتواصل", icon: MessagesSquare, active: true },
  { n: "فصيح", s: "النطق والطلاقة", icon: Mic, active: true },
  { n: "بليغ", s: "الكتابة والأسلوب", icon: PenLine, active: true },
  { n: "بيان", s: "النحو والصرف", icon: Scale },
  { n: "اقرأ", s: "القراءة والفهم", icon: BookOpen },
  { n: "استمع", s: "الفهم السمعي", icon: Ear },
  { n: "خطاب", s: "الإلقاء والإقناع", icon: Sparkles },
  { n: "أصالة", s: "اللغة والثقافة", icon: Feather },
  { n: "عربية المهنة", s: "اللغة في بيئة العمل", icon: Briefcase },
];

const PROGRAMS = [
  { n: "مجالس مُبين", d: "مجتمعات ممارسة وحوار وقراءة" },
  { n: "منبر البيان", d: "الخطابة والإلقاء والمناظرات" },
  { n: "سفراء العربية", d: "التطوع المعرفي والإرشاد اللغوي" },
  { n: "معايشة", d: "تجارب وزيارات ثقافية ميدانية" },
  { n: "صُنّاع البيان", d: "إنتاج المحتوى العربي" },
  { n: "بيت الفصحى", d: "التعلم الأسري — مرحلة توسعية" },
  { n: "العربية في العمل", d: "التمكين اللغوي المؤسسي" },
];

const WEIGHTS = [
  { l: "التعبير الشفهي", w: 25 }, { l: "الفهم المقروء", w: 20 }, { l: "التعبير الكتابي", w: 20 },
  { l: "الفهم المسموع", w: 15 }, { l: "السلامة اللغوية", w: 10 }, { l: "التفاعل والتواصل", w: 10 },
];

const PRACTICES = [
  { n: "Duolingo", p: "التعلم المصغّر والتدرّج والتلعيب" },
  { n: "Duolingo Max", p: "المحادثة والمحاكاة بالذكاء الاصطناعي" },
  { n: "ELSA Speak", p: "مبدأ التغذية الراجعة الصوتية" },
  { n: "Busuu", p: "التعلم التفاعلي والممارسة الاجتماعية" },
  { n: "Memrise", p: "التعلم من السياقات الواقعية" },
  { n: "Khan Academy", p: "التعلم الشخصي والمساعد الذكي" },
  { n: "Toastmasters", p: "الممارسة التطبيقية للخطابة" },
  { n: "Cymraeg 2050", p: "حضور اللغة في الحياة المجتمعية" },
];

const PARTNERS = [
  { n: "مجمع الملك سلمان العالمي للغة العربية", r: "مرجعية لغوية وتكامل الموارد" },
  { n: "جامعة الملك سعود وجامعة الأميرة نورة", r: "تحكيم وتجريب واستقطاب ميسّرين" },
  { n: "المكتبات والمراكز الثقافية والنوادي", r: "استضافة مجالس الممارسة والمعايشات" },
  { n: "شركات التقنية والذكاء الاصطناعي", r: "تطوير وتكامل واستضافة" },
  { n: "المؤسسات المانحة والأوقاف", r: "تمويل التجربة والاستدامة" },
];

function MiniDemo() {
  const [pick, setPick] = useState<number | null>(null);
  const opts = ["ما فهمت شي، ممكن تعيد؟", "هل تتكرم بإعادة السؤال بصيغة أخرى؟", "إيش قصدك؟"];
  const correct = 1;
  return (
    <div className="rounded-[1.75rem] border border-line bg-white p-6 shadow-lift sm:p-8">
      <div className="mb-4 flex items-center justify-between">
        <Badge tone="gold">تجربة مصغّرة · مُحاور</Badge>
        <span className="text-xs text-muted">دقيقة واحدة</span>
      </div>
      <p className="text-sm text-muted">الموقف: في مقابلة وظيفية، لم تفهم سؤال المحاور.</p>
      <p className="mt-2 font-display text-lg font-bold text-brand">ما العبارة الأنسب بالفصحى؟</p>
      <div className="mt-5 grid gap-3">
        {opts.map((o, i) => {
          const chosen = pick === i;
          const state = pick === null ? "" : i === correct ? "border-success bg-[#eaf5ee]" : chosen ? "border-danger bg-[#fbeceb]" : "opacity-60";
          return (
            <button key={o} disabled={pick !== null} onClick={() => setPick(i)} className={`flex items-center justify-between rounded-2xl border-2 border-line px-4 py-3 text-start transition hover:border-brand/40 ${state}`}>
              <span>{o}</span>
              {pick !== null && i === correct && <CheckCircle2 className="size-5 text-success" />}
              {pick !== null && chosen && i !== correct && <XCircle className="size-5 text-danger" />}
            </button>
          );
        })}
      </div>
      {pick !== null && (
        <div className="mt-5 animate-rise rounded-2xl bg-brand-50 p-4 text-sm leading-7">
          <p className="font-semibold text-brand">{pick === correct ? "أحسنت!" : "قريب، لكن انظر إلى البديل:"}</p>
          <p className="mt-1 text-ink">«هل تتكرم بـ…» صيغة تلطيف فصيحة تطلب التوضيح بأدب، وتحافظ على صورتك المهنية. أما العبارتان الأخريان فمن اللهجات، ولكلٍّ مقامه.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button onClick={() => setPick(null)} className="rounded-full border border-brand/20 bg-white px-4 py-1.5 text-xs font-semibold text-brand">أعد المحاولة</button>
            <Link to="/register" className="rounded-full bg-brand px-4 py-1.5 text-xs font-semibold text-white">أكمل الوحدة كاملة</Link>
          </div>
        </div>
      )}
    </div>
  );
}

export default function Landing() {
  const { me } = useAuth();
  const authed = Boolean(me?.user);
  const start = authed ? "/dashboard" : "/register";
  return (
    <>
      {/* البطل */}
      <section className="relative overflow-hidden bg-white">
        <div className="bg-lozenge absolute inset-0 opacity-60 [mask-image:linear-gradient(to_bottom,black,transparent)]" />
        <Container className="relative grid items-center gap-12 py-14 lg:grid-cols-[1.15fr_1fr] lg:py-24">
          <div className="animate-rise">
            <Eyebrow>منصة تعليمية تنموية ذكية للعربية الفصيحة</Eyebrow>
            <h1 className="text-[2rem] leading-[1.5] sm:text-5xl sm:leading-[1.45]">
              ماذا لو أصبحت العربية الفصيحة <span className="text-gold-ink">جزءًا من حياتنا اليومية؟</span>
            </h1>
            <GoldRule className="mt-5" />
            <p className="mt-5 font-display text-lg text-brand">بلسان عربي مبين — من التعلّم إلى التمكّن… ومن اللسان إلى الأثر.</p>
            <p className="mt-4 max-w-xl text-[1.05rem] leading-8 text-muted">
              مُبين يجمع بين التعلّم التكيفي، والمحاكاة اللغوية بالذكاء الاصطناعي، والممارسة المجتمعية، وقياسٍ واضح لتطوّرك؛ لتستعمل الفصحى بثقة في الجامعة والعمل والحياة.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <LinkButton to={start} className="px-7 py-3 text-base">
                ابدأ رحلتك <ArrowLeft className="size-4" />
              </LinkButton>
              <LinkButton to={authed ? "/diagnostic" : "/register?next=/diagnostic"} variant="outline" className="px-6 py-3 text-base">
                <Fingerprint className="size-4" /> اكتشف مستواك
              </LinkButton>
              <LinkButton to={authed ? "/assistant" : "/register?next=/assistant"} variant="ghost" className="px-5 py-3 text-base">
                <Bot className="size-4" /> تحدث مع مُبين
              </LinkButton>
            </div>
            <p className="mt-6 text-xs text-muted">نسخة تأسيسية تجريبية موجهة للشباب والجامعيين من 18 إلى 25 عامًا.</p>
          </div>
          <div className="relative mx-auto w-full max-w-md animate-fade">
            <div className="relative overflow-hidden rounded-[2rem] bg-brand p-8 shadow-lift sm:p-10">
              <div className="bg-lozenge-light absolute inset-0" />
              <Arch className="absolute -top-4 left-1/2 h-[118%] w-[95%] -translate-x-1/2 text-gold/40" strokeWidth={1.5} />
              <div className="relative flex justify-center">
                <Logo width={260} eager className="rounded-[1.5rem] shadow-soft" />
              </div>
              <div className="relative mt-6 flex items-center justify-center gap-3 text-sm text-white/85">
                <DiamondRow />
                <span>أصالة اللغة… وذكاء المستقبل</span>
              </div>
            </div>
            <BookCurve className="mx-auto mt-6 h-10 w-48" />
          </div>
        </Container>
      </section>

      {/* دورة مُبين */}
      <section className="border-y border-line bg-ivory">
        <Container className="py-12">
          <p className="mb-6 text-center font-display text-lg font-bold text-brand">دورة مُبين للتمكين اللغوي</p>
          <ol className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {CYCLE.map((c, i) => (
              <li key={c.k} className="relative rounded-2xl bg-white p-4 text-center shadow-soft">
                <span className="absolute end-3 top-3 font-display text-xs text-gold-ink">0{i + 1}</span>
                <c.icon className="mx-auto size-6 text-brand" />
                <p className="mt-2 font-display font-bold text-brand">{c.k}</p>
                <p className="mt-1 text-xs leading-5 text-muted">{c.d}</p>
              </li>
            ))}
          </ol>
        </Container>
      </section>

      {/* التعريف والقيمة */}
      <section>
        <Container className="grid gap-10 py-20 lg:grid-cols-2 lg:items-center">
          <div>
            <SectionTitle eyebrow="عن مُبين" title="ليست منصة دورات… بل منظومة تمكين" lead="يسعى مُبين إلى سدّ الفجوة بين معرفة الفصحى والقدرة على استعمالها في مواقف حقيقية؛ عبر تنظيم الموارد، وتخصيص التعلم، وإتاحة فرص آمنة ومتكررة للممارسة مع تقويم بشري." />
            <p className="text-muted">لا يستبدل مُبين المبادرات العربية القائمة، بل يتكامل معها ويحيل إليها بما يحفظ حقوقها، ويوظّفها وفق احتياج كل متعلم.</p>
          </div>
          <div className="grid gap-4">
            {[
              { t: "المحتوى الرقمي أداة للتدخل", d: "تشخيص، وتعلّم تكيفي، ومحاكاة، وتغذية راجعة مفسّرة.", icon: Compass },
              { t: "المجتمع ميدان للتطبيق", d: "مجالس ومعايشات وتطوع معرفي وإنتاج محتوى.", icon: Users },
              { t: "الكفاية اللغوية نتيجة قابلة للقياس", d: "مؤشر متعدد الأبعاد بقياس قبلي وبعدي وحالة اكتمال واضحة.", icon: Target },
            ].map((x) => (
              <div key={x.t} className="flex gap-4 rounded-2xl border border-line bg-white p-5 shadow-soft">
                <div className="grid size-12 shrink-0 place-items-center rounded-xl bg-brand-50"><x.icon className="size-6 text-brand" /></div>
                <div>
                  <p className="font-display font-bold text-brand">{x.t}</p>
                  <p className="mt-1 text-sm text-muted">{x.d}</p>
                </div>
              </div>
            ))}
          </div>
        </Container>
      </section>

      {/* تجربة مصغرة */}
      <section className="relative overflow-hidden bg-brand-50/60">
        <Container className="grid items-center gap-10 py-20 lg:grid-cols-2">
          <div>
            <SectionTitle eyebrow="جرّب قبل أن تسجّل" title="دقيقة واحدة من تجربة التعلّم" lead="كل وحدة في مُبين تبدأ بهدف قابل للقياس، ثم نموذج لغوي، وشرح مصغّر، وتدريبات متنوعة، وموقف محاكاة، ومهمة واقعية، وتغذية راجعة مفسّرة، وإعادة للمحاولة حتى الإتقان." />
            <ul className="space-y-2 text-sm text-ink">
              {["تصحيح فوري مع بيان السبب", "التمييز بين الخطأ والاختلاف الأسلوبي", "احترام اللهجات بوصفها تنوعًا ثقافيًا"].map((t) => (
                <li key={t} className="flex items-center gap-2"><Diamond className="size-2.5 text-gold" /> {t}</li>
              ))}
            </ul>
          </div>
          <MiniDemo />
        </Container>
      </section>

      {/* المسارات */}
      <section>
        <Container className="py-20">
          <SectionTitle eyebrow="المحفظة التعليمية" title="تسعة مسارات… تبدأ بثلاثة" lead="أولوية النسخة الأولى: مُحاور وفصيح وبليغ، وتُضاف بقية المسارات تدريجيًا بعد المراجعة العلمية." />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {TRACKS.map((t) => (
              <div key={t.n} className={`group relative overflow-hidden rounded-[var(--radius-card)] border p-5 transition ${t.active ? "border-brand/15 bg-white shadow-soft hover:-translate-y-0.5 hover:shadow-lift" : "border-dashed border-line bg-ivory/50"}`}>
                <div className="flex items-start justify-between">
                  <div className={`grid size-12 place-items-center rounded-xl ${t.active ? "bg-brand text-white" : "bg-white text-muted"}`}><t.icon className="size-6" /></div>
                  {t.active ? <Badge tone="brand">متاح الآن</Badge> : <Badge tone="muted">مرحلة توسعية</Badge>}
                </div>
                <p className={`mt-4 font-display text-xl font-bold ${t.active ? "text-brand" : "text-muted"}`}>{t.n}</p>
                <p className="text-sm text-muted">{t.s}</p>
              </div>
            ))}
          </div>
          <div className="mt-8 text-center">
            <LinkButton to="/tracks" variant="outline">استكشف المسارات <ArrowLeft className="size-4" /></LinkButton>
          </div>
        </Container>
      </section>

      {/* المساعد */}
      <section className="relative overflow-hidden bg-brand text-white">
        <div className="bg-lozenge-light absolute inset-0" />
        <Container className="relative grid items-center gap-12 py-20 lg:grid-cols-2">
          <div>
            <SectionTitle light eyebrow="الرفيق اللغوي الذكي" title="«مُبين» يحاورك ويشرح لك… ولا يكتب عنك" lead="محادثة بالفصحى، وشرح ميسّر للقواعد، وتصحيح مفسّر، وبدائل تعبيرية تناسب السياق، وتدريبات على مقاسك — مع إظهار المصادر الداعمة من قاعدة معرفية مراجعة، وإحالة غير المؤكد إلى محكّم بشري." />
            <div className="flex flex-wrap gap-3">
              <LinkButton to={authed ? "/assistant" : "/register?next=/assistant"} variant="light"><Bot className="size-4" /> تحدث مع مُبين</LinkButton>
            </div>
          </div>
          <div className="rounded-[1.75rem] bg-white p-5 text-ink shadow-lift sm:p-6" aria-label="مثال توضيحي لمحادثة">
            <div className="mb-4 flex items-center justify-between">
              <span className="text-xs font-semibold text-muted">مثال توضيحي</span>
              <Badge tone="gold">تصحيح مفسّر</Badge>
            </div>
            <div className="ms-auto max-w-[85%] rounded-2xl rounded-tl-sm bg-brand-50 px-4 py-3 text-sm">إستخدمتُ الحاسوب في كتابة التقرير، وأرسلته للمشرف.</div>
            <div className="mt-3 max-w-[92%] rounded-2xl rounded-tr-sm border border-line px-4 py-3 text-sm leading-7">
              <p>جملتك واضحة! تعديل واحد: «<b className="text-success">استخدمتُ</b>» بهمزة وصل؛ لأنه ماضٍ سداسي.</p>
              <p className="mt-2 text-muted">بديل أدق للمراسلات: «وأرسلتُه <b>إلى</b> المشرف».</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <span className="inline-flex items-center gap-1 rounded-full bg-gold-50 px-2.5 py-0.5 text-xs text-gold-ink"><BookMarked className="size-3" /> المصدر: همزة الوصل وهمزة القطع</span>
              </div>
            </div>
          </div>
        </Container>
      </section>

      {/* المحاكاة والمجتمع */}
      <section>
        <Container className="grid gap-12 py-20 lg:grid-cols-2">
          <div>
            <SectionTitle eyebrow="مختبر المحاكاة اللغوية" title="تدرّب على المواقف قبل أن تعيشها" lead="عشرة مواقف بشخصيات افتراضية وسياق واضح وهدف لغوي ومحكات تقييم وإعادة للمحاولة." />
            <div className="flex flex-wrap gap-2">
              {["عرض مبادرة أمام لجنة", "مقابلة وظيفية", "اجتماع رسمي", "عرض أكاديمي", "حوار ثقافي", "خطاب أمام جمهور", "رسالة رسمية", "مقابلة إعلامية", "جولة في متحف", "قضية مجتمعية"].map((s) => (
                <span key={s} className="rounded-full border border-line bg-white px-3 py-1.5 text-sm">{s}</span>
              ))}
            </div>
            <LinkButton to="/lab" variant="outline" className="mt-6">ادخل المختبر <ArrowLeft className="size-4" /></LinkButton>
          </div>
          <div>
            <SectionTitle eyebrow="مُبين المجتمعي" title="من الشاشة إلى المجلس" lead="تتحوّل الممارسة الرقمية إلى تجربة مجتمعية: لقاءات أسبوعية، ومهام ميدانية، وشواهد إنجاز يقيّمها ميسّرون." />
            <ul className="grid gap-2 sm:grid-cols-2">
              {PROGRAMS.map((p) => (
                <li key={p.n} className="rounded-xl border border-line bg-white px-4 py-3">
                  <p className="font-display text-sm font-bold text-brand">{p.n}</p>
                  <p className="text-xs text-muted">{p.d}</p>
                </li>
              ))}
            </ul>
            <LinkButton to="/community" variant="outline" className="mt-6"><Users className="size-4" /> انضم إلى المجتمع</LinkButton>
          </div>
        </Container>
      </section>

      {/* القياس */}
      <section className="bg-ivory">
        <Container className="grid gap-12 py-20 lg:grid-cols-[1fr_1.1fr] lg:items-center">
          <div>
            <SectionTitle eyebrow="مؤشر مُبين للكفاية اللغوية" title="نقيس التطوّر… لا عدد النقرات" lead="ستة أبعاد بأوزان أولية تحتاج إلى التحكيم العلمي، تُعرض في مخطط راداري، مع مقارنة القياس القبلي بالبعدي." />
            <ul className="space-y-3 text-sm">
              {["لا يُحتسب البعد غير المقاس صفرًا، وتظهر حالة اكتمال التقييم بوضوح.", "يُحكّم الأداء الشفهي والكتابي بشريًا، والتقدير الآلي مساند فقط.", "لا تصنيف في مستويات معتمدة دون أدوات قياس محكّمة."].map((t) => (
                <li key={t} className="flex gap-2"><Diamond className="mt-2 size-2.5 shrink-0 text-gold" /> {t}</li>
              ))}
            </ul>
          </div>
          <div className="rounded-[1.75rem] border border-line bg-white p-6 shadow-soft">
            <p className="mb-4 text-sm font-semibold text-muted">الأوزان الأولية المقترحة في وثيقة المشروع</p>
            <div className="space-y-3">
              {WEIGHTS.map((w) => (
                <div key={w.l}>
                  <div className="mb-1 flex justify-between text-sm"><span>{w.l}</span><span className="font-display font-bold text-brand">{w.w}%</span></div>
                  <div className="h-2.5 rounded-full bg-brand-50"><div className="h-full rounded-full bg-brand" style={{ width: `${w.w * 4}%` }} /></div>
                </div>
              ))}
            </div>
            <p className="mt-5 text-xs text-muted">قابلة للتعديل من لوحة الإدارة بعد التحكيم.</p>
          </div>
        </Container>
      </section>

      {/* المصادر والممارسات */}
      <section>
        <Container className="py-20">
          <SectionTitle eyebrow="المرجعيات" title="مصادر وممارسات نستلهم منها… دون استنساخ" lead="نستفيد من آليات العمل في الممارسات العالمية، ومن اللسانيات التربوية وأدبيات اكتساب اللغة، ونستعمل واصفات CEFR استرشادًا لا اعتمادًا رسميًا." />
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="grid gap-2 sm:grid-cols-2">
              {PRACTICES.map((p) => (
                <div key={p.n} className="rounded-xl border border-line bg-white px-4 py-3">
                  <p className="font-semibold text-brand" dir="ltr" style={{ textAlign: "right" }}>{p.n}</p>
                  <p className="text-xs text-muted">{p.p}</p>
                </div>
              ))}
            </div>
            <div className="rounded-2xl border border-line bg-ivory/60 p-5 text-sm leading-7">
              <p className="mb-2 font-display font-bold text-brand">مراجع علمية من وثيقة المشروع</p>
              <ul className="space-y-2 text-muted">
                <li>العمري، عبد الحق (2025). اللسانيات التربوية وإصلاح تعليم العربية. مجمع الملك سلمان العالمي للغة العربية.</li>
                <li>الدبيان، إبراهيم (2021). تعلم اللغة العربية لغة ثانية عن بعد. مجلة تعليم العربية لغة ثانية.</li>
                <li>الحدقي، إسلام يسري (2022). دليل مواءمة تعليم اللغة مع الإطار المرجعي الأوروبي المشترك (مراجعة كتاب).</li>
              </ul>
              <Link to="/rawafid" className="mt-4 inline-flex items-center gap-1 font-semibold text-brand">تصفّح روافد <ArrowLeft className="size-4" /></Link>
            </div>
          </div>
        </Container>
      </section>

      {/* الشراكات المحتملة */}
      <section className="bg-brand-50/60">
        <Container className="py-20">
          <SectionTitle eyebrow="الشراكات المحتملة" title="منظومة نسعى إلى بنائها معًا" lead="جهات مقترحة في وثيقة المشروع لأدوار محددة. لم تُعقد اتفاقيات معها بعد، ولا تُستخدم شعاراتها أو يُعلن عن مشاركتها دون موافقتها." />
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {PARTNERS.map((p) => (
              <div key={p.n} className="rounded-2xl border border-line bg-white p-5">
                <Landmark className="size-5 text-gold-ink" />
                <p className="mt-2 font-display font-bold text-brand">{p.n}</p>
                <p className="text-sm text-muted">الدور المقترح: {p.r}</p>
                <Badge tone="muted" className="mt-3">شريك محتمل</Badge>
              </div>
            ))}
          </div>
        </Container>
      </section>

      {/* دعوة ختامية */}
      <section>
        <Container className="py-20">
          <div className="relative overflow-hidden rounded-[2rem] bg-brand px-6 py-14 text-center text-white sm:px-12">
            <div className="bg-lozenge-light absolute inset-0" />
            <div className="relative">
              <DiamondRow className="mb-4 justify-center" />
              <h2 className="text-2xl text-white sm:text-3xl">ابدأ بعشر دقائق اليوم</h2>
              <p className="mx-auto mt-3 max-w-xl text-white/85">سجّل، واكتشف بصمتك اللغوية، ثم اتبع مسارًا مقترحًا يناسب هدفك ووقتك.</p>
              <div className="mt-8 flex flex-wrap justify-center gap-3">
                <LinkButton to={start} variant="light" className="px-7 py-3">ابدأ رحلتك</LinkButton>
                <LinkButton to="/tracks" variant="outline" className="border-white/40 bg-transparent px-7 py-3 text-white hover:bg-white/10">استكشف المسارات</LinkButton>
              </div>
            </div>
          </div>
        </Container>
      </section>
    </>
  );
}
