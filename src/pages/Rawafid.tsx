import { useEffect, useState } from "react";
import { ExternalLink, Search, ShieldCheck, ShieldQuestion, Plus } from "lucide-react";
import { api } from "../lib/api";
import { useAuth } from "../lib/auth";
import { STATUS_LABEL } from "../lib/labels";
import { Badge, Button, Card, Container, Empty, ErrorBox, Field, InfoNote, Input, PageHeader, Select, Spinner, Textarea } from "../components/ui";

const EMPTY = { name: "", owner: "", url: "", license: "غير محدد — بانتظار التحقق", level: "جميع المستويات", skills: "", category: "المعاجم العربية", audience: "عام", purpose: "", content_type: "", description: "", review_status: "needs_verification" };
const CATS = ["المعاجم العربية", "الكتب والمناهج التعليمية", "الدراسات والبحوث العلمية", "المحتوى المرئي والمسموع", "البودكاست", "المنصات التعليمية", "الأدوات اللغوية الذكية", "المبادرات الثقافية والمجتمعية"];

function ResourceForm({ initial, onSaved, onCancel }: { initial?: any; onSaved: () => void; onCancel: () => void }) {
  const [f, setF] = useState<any>(initial ? { ...initial, skills: (initial.skills ?? []).join("، "), url: initial.url ?? "" } : EMPTY);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (k: string) => (e: any) => setF({ ...f, [k]: e.target.value });
  const save = async () => {
    setBusy(true); setErr(null);
    const payload = { ...f, skills: f.skills.split(/[،,]/).map((s: string) => s.trim()).filter(Boolean), url: f.url || null };
    delete payload.id; delete payload.created_at; delete payload.updated_at; delete payload.created_by;
    try { initial?.id ? await api.put(`/api/resources/${initial.id}`, payload) : await api.post("/api/resources", payload); onSaved(); } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };
  return (
    <Card className="border-brand/20">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="اسم المورد"><Input value={f.name} onChange={set("name")} /></Field>
        <Field label="الجهة المالكة"><Input value={f.owner} onChange={set("owner")} /></Field>
        <Field label="الرابط الأصلي"><Input dir="ltr" value={f.url} onChange={set("url")} placeholder="https://" /></Field>
        <Field label="الترخيص"><Input value={f.license} onChange={set("license")} /></Field>
        <Field label="التصنيف"><Select value={f.category} onChange={set("category")}>{CATS.map((c) => <option key={c}>{c}</option>)}</Select></Field>
        <Field label="نوع المحتوى"><Input value={f.content_type} onChange={set("content_type")} placeholder="معجم رقمي، بودكاست…" /></Field>
        <Field label="المستوى"><Input value={f.level} onChange={set("level")} /></Field>
        <Field label="المهارات (مفصولة بفواصل)"><Input value={f.skills} onChange={set("skills")} /></Field>
        <Field label="الفئة المستهدفة"><Input value={f.audience} onChange={set("audience")} /></Field>
        <Field label="حالة المراجعة"><Select value={f.review_status} onChange={set("review_status")}><option value="needs_verification">بحاجة إلى تحقق</option><option value="verified">تم التحقق</option><option value="rejected">مرفوض</option></Select></Field>
        <Field label="الغرض"><Input value={f.purpose} onChange={set("purpose")} /></Field>
        <Field label="الوصف"><Textarea rows={2} value={f.description} onChange={set("description")} /></Field>
      </div>
      {err && <div className="mt-3"><ErrorBox message={err} /></div>}
      <div className="mt-4 flex gap-2"><Button onClick={save} loading={busy}>حفظ</Button><Button variant="ghost" onClick={onCancel}>إلغاء</Button></div>
    </Card>
  );
}

export default function Rawafid() {
  const { me } = useAuth();
  const canEdit = me?.user && ["admin", "reviewer"].includes(me.user.role);
  const [q, setQ] = useState("");
  const [filters, setFilters] = useState({ category: "", skill: "", level: "", type: "", audience: "" });
  const [data, setData] = useState<any>(null);
  const [err, setErr] = useState<string | null>(null);
  const [editing, setEditing] = useState<any>(null);

  const load = async () => {
    const p = new URLSearchParams();
    if (q) p.set("q", q);
    for (const [k, v] of Object.entries(filters)) if (v) p.set(k, v);
    try { setData(await api.get(`/api/resources?${p}`)); setErr(null); } catch (e) { setErr((e as Error).message); }
  };
  useEffect(() => { const t = setTimeout(load, 250); return () => clearTimeout(t); /* eslint-disable-next-line */ }, [q, filters]);

  return (
    <Container className="py-10">
      <PageHeader eyebrow="المستودع المعرفي العربي" title="روافد" lead="مكتبة رقمية تجمع الموارد والمبادرات والمنصات العربية القائمة وتنظمها، وتحيل إلى مصادرها الأصلية دون نسخ محتواها." actions={canEdit && <Button onClick={() => setEditing({})}><Plus className="size-4" /> إضافة مورد</Button>} />
      {editing && <div className="mb-6"><ResourceForm initial={editing.id ? editing : undefined} onCancel={() => setEditing(null)} onSaved={() => { setEditing(null); load(); }} /></div>}
      <div className="grid gap-6 lg:grid-cols-[260px_1fr]">
        <aside className="space-y-4">
          <div className="relative">
            <Search className="pointer-events-none absolute start-3 top-3 size-5 text-muted" />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="ابحث في روافد…" className="ps-10" aria-label="بحث" />
          </div>
          {data && (
            <>
              <Field label="التصنيف"><Select value={filters.category} onChange={(e) => setFilters({ ...filters, category: e.target.value })}><option value="">الكل</option>{data.facets.categories.map((c: string) => <option key={c}>{c}</option>)}</Select></Field>
              <Field label="المهارة"><Select value={filters.skill} onChange={(e) => setFilters({ ...filters, skill: e.target.value })}><option value="">الكل</option>{data.facets.skills.map((c: string) => <option key={c}>{c}</option>)}</Select></Field>
              <Field label="المستوى"><Select value={filters.level} onChange={(e) => setFilters({ ...filters, level: e.target.value })}><option value="">الكل</option>{data.facets.levels.map((c: string) => <option key={c}>{c}</option>)}</Select></Field>
              <Field label="الفئة / الغرض"><Select value={filters.audience} onChange={(e) => setFilters({ ...filters, audience: e.target.value })}><option value="">الكل</option>{data.facets.audiences.map((c: string) => <option key={c}>{c}</option>)}</Select></Field>
              <Field label="نوع المحتوى"><Select value={filters.type} onChange={(e) => setFilters({ ...filters, type: e.target.value })}><option value="">الكل</option>{data.facets.types.map((c: string) => <option key={c}>{c}</option>)}</Select></Field>
            </>
          )}
          <InfoNote icon="shield">نعتمد الإحالات الرقمية والمصادر المفتوحة والاتفاقيات النظامية، ولا ننسخ المحتوى المحمي دون تصريح.</InfoNote>
        </aside>
        <div>
          {err && <ErrorBox message={err} />}
          {!data ? <Spinner /> : (
            <>
              <p className="mb-4 text-sm text-muted">{data.resources.length} مورد ظاهر · {data.total} مورد مفهرس (المستهدف التأسيسي 200 مورد بعد المراجعة)</p>
              {data.resources.length === 0 ? <Empty title="لا توجد نتائج">جرّب كلمات بحث أو مرشحات أخرى.</Empty> : (
                <div className="grid gap-4 md:grid-cols-2">
                  {data.resources.map((r: any) => (
                    <Card key={r.id} className="flex flex-col">
                      <div className="flex items-start justify-between gap-2">
                        <Badge tone="muted">{r.category}</Badge>
                        {r.review_status === "verified" ? <Badge tone="success"><ShieldCheck className="size-3" /> {STATUS_LABEL.verified}</Badge> : <Badge tone={r.review_status === "rejected" ? "danger" : "gold"}><ShieldQuestion className="size-3" /> {STATUS_LABEL[r.review_status]}</Badge>}
                      </div>
                      <h2 className="mt-3 text-lg">{r.name}</h2>
                      <p className="text-sm text-gold-ink">{r.owner}</p>
                      <p className="mt-2 flex-1 text-sm leading-7 text-muted">{r.description}</p>
                      <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
                        <dt className="text-muted">النوع</dt><dd>{r.content_type}</dd>
                        <dt className="text-muted">المستوى</dt><dd>{r.level}</dd>
                        <dt className="text-muted">المهارات</dt><dd>{r.skills.join("، ") || "—"}</dd>
                        <dt className="text-muted">الترخيص</dt><dd>{r.license}</dd>
                      </dl>
                      <div className="mt-4 flex items-center gap-3">
                        {r.url ? <a href={r.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-sm font-semibold text-brand">زيارة المصدر الأصلي <ExternalLink className="size-3.5" /></a> : <span className="text-xs text-muted">الرابط بانتظار التحقق</span>}
                        {canEdit && <button className="ms-auto text-xs font-semibold text-muted underline" onClick={() => setEditing(r)}>تعديل</button>}
                      </div>
                    </Card>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </Container>
  );
}
