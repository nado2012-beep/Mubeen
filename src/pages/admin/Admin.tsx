import { useState } from "react";
import { NavLink, Navigate, Route, Routes } from "react-router-dom";
import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis } from "recharts";
import { BarChart3, BookOpen, Building2, ClipboardCheck, Download, LayoutGrid, Users, UsersRound } from "lucide-react";
import { api } from "../../lib/api";
import { useApi } from "../../lib/useApi";
import { useAuth, type Role } from "../../lib/auth";
import { DIM_LABEL, fmtDate, fmtDateTime, ROLE_LABEL, STATUS_LABEL } from "../../lib/labels";
import { Badge, Button, Card, Container, Empty, ErrorBox, Field, InfoNote, Input, PageHeader, Select, Spinner, Stat, Textarea } from "../../components/ui";

const TABS: { to: string; label: string; icon: typeof Users; roles: Role[] }[] = [
  { to: "overview", label: "نظرة عامة", icon: LayoutGrid, roles: ["admin", "reviewer", "facilitator", "impact"] },
  { to: "users", label: "المستخدمون والصلاحيات", icon: Users, roles: ["admin"] },
  { to: "content", label: "المحتوى", icon: BookOpen, roles: ["admin", "reviewer"] },
  { to: "review", label: "المراجعة والتحكيم", icon: ClipboardCheck, roles: ["admin", "reviewer", "facilitator"] },
  { to: "facilitation", label: "التيسير المجتمعي", icon: UsersRound, roles: ["admin", "facilitator"] },
  { to: "impact", label: "قياس الأثر", icon: BarChart3, roles: ["admin", "impact"] },
  { to: "partner", label: "تقارير الشريك", icon: Building2, roles: ["admin", "partner"] },
];

function useAct(reload?: () => void) {
  const [err, setErr] = useState<string | null>(null);
  const act = async (fn: () => Promise<unknown>) => { setErr(null); try { await fn(); reload?.(); } catch (e) { setErr((e as Error).message); } };
  return { err, act };
}

function Overview() {
  const { data } = useApi<any>("/api/admin/overview");
  if (!data) return <Spinner />;
  const c = data.counts;
  return (
    <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
      <Stat label="الحسابات" value={c.users} />
      <Stat label="تقييمات بانتظار المحكّم" value={c.pending} />
      <Stat label="بلاغات مفتوحة" value={c.flags} />
      <Stat label="شواهد بانتظار الميسّر" value={c.evidence} />
      <Stat label="وحدات تجريبية للتحكيم" value={c.pilot_units} />
    </div>
  );
}

function UsersTab() {
  const { data, reload } = useApi<any>("/api/admin/users");
  const programs = useApi<any>("/api/community");
  const { err, act } = useAct(reload);
  const [q, setQ] = useState("");
  if (!data) return <Spinner />;
  const list = data.users.filter((u: any) => !q || u.name.includes(q) || u.email.includes(q));
  return (
    <Card>
      <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-lg">المستخدمون ({data.users.length})</h2><Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="بحث بالاسم أو البريد" className="max-w-xs" /></div>
      {err && <div className="mt-3"><ErrorBox message={err} /></div>}
      <div className="mt-4 overflow-x-auto">
        <table className="w-full min-w-[640px] text-sm">
          <thead className="text-muted"><tr><th className="py-2 text-start">الاسم</th><th className="text-start">البريد</th><th className="text-start">الدور</th><th className="text-start">برامج الشريك</th><th className="text-start">التسجيل</th></tr></thead>
          <tbody className="divide-y divide-line">
            {list.map((u: any) => (
              <tr key={u.id}>
                <td className="py-2.5 font-semibold">{u.name}</td>
                <td dir="ltr" className="text-end text-muted">{u.email}</td>
                <td><Select value={u.role} onChange={(e) => act(() => api.put(`/api/admin/users/${u.id}/role`, { role: e.target.value }))} className="py-1.5 text-sm">{data.roles.map((r: string) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}</Select></td>
                <td>{u.role === "partner" && programs.data ? (
                  <select multiple value={u.programs ?? []} onChange={(e) => act(() => api.put(`/api/admin/users/${u.id}/role`, { role: "partner", programs: Array.from(e.target.selectedOptions).map((o) => o.value) }))} className="h-20 rounded-lg border border-line text-xs">
                    {programs.data.programs.map((p: any) => <option key={p.id} value={p.id}>{p.name}</option>)}
                  </select>) : <span className="text-muted">—</span>}</td>
                <td className="text-muted">{fmtDate(u.created_at)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-xs text-muted">لا يستطيع المتعلم تغيير دوره. يمكن أيضًا منح الدور من الطرفية: npm run grant -- email role</p>
    </Card>
  );
}

function UnitEditor({ unit, onDone }: { unit: any; onDone: () => void }) {
  const [json, setJson] = useState(JSON.stringify(unit.content, null, 2));
  const [meta, setMeta] = useState({ title: unit.title, objective: unit.objective, minutes: unit.minutes, mastery_threshold: unit.mastery_threshold, review_note: unit.review_note ?? "" });
  const { err, act } = useAct(onDone);
  return (
    <Card className="border-brand/25">
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="العنوان"><Input value={meta.title} onChange={(e) => setMeta({ ...meta, title: e.target.value })} /></Field>
        <Field label="المدة (5–15 دقيقة)"><Input type="number" min={5} max={15} value={meta.minutes} onChange={(e) => setMeta({ ...meta, minutes: Number(e.target.value) })} /></Field>
        <Field label="الهدف اللغوي"><Textarea rows={2} value={meta.objective} onChange={(e) => setMeta({ ...meta, objective: e.target.value })} /></Field>
        <Field label="محك الإتقان %"><Input type="number" min={50} max={100} value={meta.mastery_threshold} onChange={(e) => setMeta({ ...meta, mastery_threshold: Number(e.target.value) })} /></Field>
      </div>
      <Field label="محتوى الوحدة (JSON: النموذج، الشرح، التمارين، المحاكاة، المهمة)"><Textarea dir="ltr" rows={14} className="font-mono text-xs leading-5" value={json} onChange={(e) => setJson(e.target.value)} /></Field>
      <Field label="ملاحظة التحكيم"><Input value={meta.review_note} onChange={(e) => setMeta({ ...meta, review_note: e.target.value })} /></Field>
      {err && <div className="mt-3"><ErrorBox message={err} /></div>}
      <div className="mt-3 flex gap-2">
        <Button onClick={() => act(async () => { let content; try { content = JSON.parse(json); } catch { throw new Error("صيغة JSON غير صحيحة."); } await api.put(`/api/admin/units/${unit.id}`, { ...meta, content }); })}>حفظ</Button>
        <Button variant="ghost" onClick={onDone}>إغلاق</Button>
      </div>
    </Card>
  );
}

function ContentTab() {
  const { me } = useAuth();
  const { data, reload } = useApi<any>("/api/admin/content");
  const { err, act } = useAct(reload);
  const [edit, setEdit] = useState<string | null>(null);
  if (!data) return <Spinner />;
  const isAdmin = me?.user?.role === "admin";
  return (
    <div className="space-y-6">
      {err && <ErrorBox message={err} />}
      <InfoNote>الوحدات «التجريبية» ظاهرة للمتعلمين مع وسم واضح. يعتمدها المحكّم بعد المراجعة العلمية فتصبح «معتمدة». المسودات لا تظهر للمتعلمين. النطاق التأسيسي المستهدف: 60 وحدة (الحالي {data.units.filter((u: any) => u.status !== "archived").length}).</InfoNote>
      {isAdmin && (
        <Card>
          <h2 className="text-lg">المسارات</h2>
          <div className="mt-3 grid gap-2 sm:grid-cols-3">{data.tracks.map((t: any) => (
            <div key={t.id} className="flex items-center justify-between rounded-xl border border-line px-3 py-2 text-sm"><span>{t.name}</span>
              <Select value={t.status} onChange={(e) => act(() => api.put(`/api/admin/tracks/${t.id}`, { status: e.target.value }))} className="w-32 py-1 text-xs"><option value="active">مفعّل</option><option value="expansion">توسعي</option></Select></div>
          ))}</div>
        </Card>
      )}
      <Card>
        <h2 className="text-lg">الوحدات التعليمية</h2>
        <ul className="mt-3 divide-y divide-line">
          {data.units.map((u: any) => (
            <li key={u.id} className="py-3">
              <div className="flex flex-wrap items-center gap-3">
                <span className="w-24 text-xs text-muted" dir="ltr">{u.id}</span>
                <span className="flex-1 font-semibold">{u.title}</span>
                <Badge tone={u.status === "approved" ? "success" : u.status === "pilot" ? "gold" : "muted"}>{STATUS_LABEL[u.status]}</Badge>
                <Select value={u.status} onChange={(e) => act(() => api.put(`/api/admin/units/${u.id}`, { status: e.target.value }))} className="w-36 py-1 text-xs">
                  <option value="draft">مسودة</option><option value="pilot">تجريبي</option><option value="approved">معتمد</option>{isAdmin && <option value="archived">مؤرشف</option>}
                </Select>
                <Button variant="ghost" className="px-3 py-1 text-xs" onClick={() => setEdit(edit === u.id ? null : u.id)}>تحرير</Button>
              </div>
              {edit === u.id && <div className="mt-3"><UnitEditor unit={u} onDone={() => { setEdit(null); reload(); }} /></div>}
            </li>
          ))}
        </ul>
        {isAdmin && <NewUnit tracks={data.tracks} onDone={reload} />}
      </Card>
      <Card>
        <h2 className="text-lg">القاعدة المعرفية للمساعد (RAG)</h2>
        <ul className="mt-3 divide-y divide-line text-sm">
          {data.kb.map((k: any) => (
            <li key={k.id} className="flex flex-wrap items-center gap-3 py-2.5">
              <Badge tone="muted">{k.topic}</Badge><span className="flex-1">{k.title}</span>
              <Select value={k.status} onChange={(e) => act(() => api.put(`/api/admin/kb/${k.id}`, { status: e.target.value }))} className="w-32 py-1 text-xs"><option value="pilot">تجريبي</option><option value="reviewed">مراجَع</option><option value="archived">مؤرشف</option></Select>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}

function NewUnit({ tracks, onDone }: { tracks: any[]; onDone: () => void }) {
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ id: "", track_id: "muhawir", sort: 10, title: "", objective: "", minutes: 10 });
  const { err, act } = useAct(onDone);
  const template = { model: { title: "", kind: "text", text: "" }, explain: [{ title: "", body: "", example: "" }], exercises: [{ type: "mcq", id: "x1", prompt: "", options: ["", ""], answer: 0, explain: "" }], simulation: { scenarioId: "job-interview", note: "" }, task: { title: "", steps: [""] } };
  if (!open) return <Button variant="outline" className="mt-4" onClick={() => setOpen(true)}>وحدة جديدة (مسودة)</Button>;
  return (
    <div className="mt-4 grid gap-3 rounded-2xl bg-ivory p-4 sm:grid-cols-3">
      <Field label="المعرّف (لاتيني)"><Input dir="ltr" value={f.id} onChange={(e) => setF({ ...f, id: e.target.value })} placeholder="muhawir-06" /></Field>
      <Field label="المسار"><Select value={f.track_id} onChange={(e) => setF({ ...f, track_id: e.target.value })}>{tracks.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</Select></Field>
      <Field label="الترتيب"><Input type="number" value={f.sort} onChange={(e) => setF({ ...f, sort: Number(e.target.value) })} /></Field>
      <Field label="العنوان"><Input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></Field>
      <Field label="الهدف اللغوي"><Input value={f.objective} onChange={(e) => setF({ ...f, objective: e.target.value })} /></Field>
      <div className="flex items-end gap-2"><Button onClick={() => act(async () => { await api.post("/api/admin/units", { ...f, content: template }); setOpen(false); })}>إنشاء</Button><Button variant="ghost" onClick={() => setOpen(false)}>إلغاء</Button></div>
      {err && <div className="sm:col-span-3"><ErrorBox message={err} /></div>}
      <p className="text-xs text-muted sm:col-span-3">تُنشأ الوحدة مسودة بقالب فارغ، ثم تُستكمل من زر «تحرير» وتُرسل للتحكيم.</p>
    </div>
  );
}

function ReviewTab() {
  const { data, reload } = useApi<any>("/api/admin/review");
  const { err, act } = useAct(reload);
  const [scores, setScores] = useState<Record<string, { score: string; note: string }>>({});
  const [res, setRes] = useState<Record<number, string>>({});
  if (!data) return <Spinner />;
  return (
    <div className="space-y-6">
      {err && <ErrorBox message={err} />}
      <Card>
        <h2 className="text-lg">تقييمات بانتظار المحكّم ({data.pending.length})</h2>
        <p className="mt-1 text-sm text-muted">التعبير الشفهي والكتابي، والتقديرات الآلية المساندة التي لم تُراجع بعد.</p>
        {data.pending.length === 0 ? <div className="mt-3"><Empty title="لا توجد تقييمات معلقة" /></div> : (
          <ul className="mt-4 space-y-4">
            {data.pending.map((p: any) => {
              const key = p.assessment_id + p.dimension;
              const s = scores[key] ?? { score: p.score ?? "", note: "" };
              return (
                <li key={key} className="rounded-2xl border border-line p-4">
                  <div className="flex flex-wrap items-center gap-2"><b>{p.learner}</b><Badge tone="brand">{DIM_LABEL[p.dimension]}</Badge><Badge tone="muted">{p.kind === "pre" ? "قبلي" : "بعدي"}</Badge>{p.method === "ai_assisted" && <Badge tone="gold">تقدير آلي مساند: {p.score ?? "—"}</Badge>}</div>
                  {p.dimension === "writing" && p.writing?.text && <p className="mt-3 whitespace-pre-line rounded-xl bg-ivory p-3 text-sm leading-7">{p.writing.text}</p>}
                  {p.dimension === "speaking" && p.detail?.recordingId && <audio controls preload="none" className="mt-3 w-full" src={`/api/recordings/${p.detail.recordingId}/audio`} />}
                  <div className="mt-3 grid gap-2 sm:grid-cols-[120px_1fr_auto]">
                    <Input type="number" min={0} max={100} placeholder="الدرجة /100" value={s.score} onChange={(e) => setScores({ ...scores, [key]: { ...s, score: e.target.value } })} aria-label="الدرجة" />
                    <Input placeholder="ملاحظة للمتعلم" value={s.note} onChange={(e) => setScores({ ...scores, [key]: { ...s, note: e.target.value } })} aria-label="ملاحظة" />
                    <Button disabled={s.score === ""} onClick={() => act(() => api.post("/api/admin/review/score", { assessmentId: p.assessment_id, dimension: p.dimension, score: Number(s.score), note: s.note }))}>اعتماد</Button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
      <Card>
        <h2 className="text-lg">بلاغات وإحالات المساعد والمحاكاة ({data.flags.length})</h2>
        {data.flags.length === 0 ? <p className="mt-2 text-sm text-muted">لا توجد بلاغات مفتوحة.</p> : (
          <ul className="mt-3 space-y-3">{data.flags.map((f: any) => (
            <li key={f.id} className="rounded-xl border border-line p-3 text-sm">
              <div className="flex flex-wrap items-center gap-2"><Badge tone="muted">{f.kind === "assistant" ? "المساعد" : f.kind === "sim" ? "المحاكاة" : "تمرين"}</Badge><span className="text-muted">{f.learner} · {fmtDateTime(f.created_at)}</span></div>
              <p className="mt-2"><b>السبب:</b> {f.reason}</p>
              {f.excerpt && <p className="mt-1 line-clamp-3 rounded-lg bg-ivory p-2 text-muted">{f.excerpt}</p>}
              <div className="mt-2 flex gap-2"><Input value={res[f.id] ?? ""} onChange={(e) => setRes({ ...res, [f.id]: e.target.value })} placeholder="القرار أو التصويب" /><Button variant="outline" disabled={(res[f.id] ?? "").length < 3} onClick={() => act(() => api.post(`/api/admin/flags/${f.id}/resolve`, { resolution: res[f.id] }))}>إغلاق</Button></div>
            </li>
          ))}</ul>
        )}
      </Card>
      <Card>
        <h2 className="text-lg">موارد روافد بحاجة إلى تحقق ({data.resources.length})</h2>
        <p className="mt-1 text-sm text-muted">تحقّق من الجهة والرابط والترخيص والمستوى، ثم حدّث الحالة من صفحة روافد.</p>
        <ul className="mt-3 space-y-1 text-sm">{data.resources.map((r: any) => <li key={r.id} className="flex justify-between gap-2"><span>{r.name} <span className="text-muted">— {r.owner}</span></span>{r.url && <a href={r.url} target="_blank" rel="noreferrer" className="text-brand">الرابط</a>}</li>)}</ul>
      </Card>
    </div>
  );
}

function FacilitationTab() {
  const { data, reload } = useApi<any>("/api/admin/facilitation");
  const { err, act } = useAct(reload);
  const [g, setG] = useState({ program_id: "majalis", name: "", capacity: 10 });
  const [ev, setEv] = useState({ program_id: "majalis", group_id: "", title: "", description: "", starts_at: "", location: "", capacity: 20 });
  const [member, setMember] = useState<Record<string, string>>({});
  const [review, setReview] = useState<Record<string, { rating: number; feedback: string }>>({});
  const [regs, setRegs] = useState<{ id: string; list: any[] } | null>(null);
  if (!data) return <Spinner />;
  return (
    <div className="space-y-6">
      {err && <ErrorBox message={err} />}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <h2 className="text-lg">مجموعات التعلم</h2>
          <div className="mt-3 grid gap-2 sm:grid-cols-[1fr_1fr_80px_auto]">
            <Select value={g.program_id} onChange={(e) => setG({ ...g, program_id: e.target.value })}>{data.programs.map((p: any) => <option key={p.id} value={p.id}>{p.name}</option>)}</Select>
            <Input value={g.name} onChange={(e) => setG({ ...g, name: e.target.value })} placeholder="اسم المجموعة" />
            <Input type="number" value={g.capacity} onChange={(e) => setG({ ...g, capacity: Number(e.target.value) })} aria-label="السعة" />
            <Button disabled={g.name.length < 2} onClick={() => act(async () => { await api.post("/api/admin/groups", g); setG({ ...g, name: "" }); })}>إنشاء</Button>
          </div>
          <ul className="mt-4 space-y-3">{data.groups.map((gr: any) => (
            <li key={gr.id} className="rounded-xl border border-line p-3 text-sm">
              <div className="flex flex-wrap items-center gap-2"><b>{gr.name}</b><Badge tone="muted">{gr.program}</Badge><span className="text-muted">{gr.members}/{gr.capacity}</span>{gr.rating && <Badge tone="gold">تقييم الميسّر {gr.rating}/5</Badge>}</div>
              <p className="mt-1 text-xs text-muted">{data.members.filter((m: any) => m.group_id === gr.id).map((m: any) => m.name).join("، ") || "لا أعضاء بعد"}</p>
              <div className="mt-2 flex gap-2"><Input dir="ltr" value={member[gr.id] ?? ""} onChange={(e) => setMember({ ...member, [gr.id]: e.target.value })} placeholder="learner@email" /><Button variant="outline" onClick={() => act(async () => { await api.post(`/api/admin/groups/${gr.id}/members`, { email: member[gr.id] }); setMember({ ...member, [gr.id]: "" }); })}>إضافة</Button></div>
            </li>
          ))}</ul>
        </Card>
        <Card>
          <h2 className="text-lg">الأنشطة والتقويم</h2>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            <Select value={ev.program_id} onChange={(e) => setEv({ ...ev, program_id: e.target.value })}>{data.programs.map((p: any) => <option key={p.id} value={p.id}>{p.name}</option>)}</Select>
            <Select value={ev.group_id} onChange={(e) => setEv({ ...ev, group_id: e.target.value })}><option value="">مفتوح للجميع</option>{data.groups.map((x: any) => <option key={x.id} value={x.id}>{x.name}</option>)}</Select>
            <Input value={ev.title} onChange={(e) => setEv({ ...ev, title: e.target.value })} placeholder="عنوان النشاط" />
            <Input type="datetime-local" value={ev.starts_at} onChange={(e) => setEv({ ...ev, starts_at: e.target.value })} aria-label="الموعد" />
            <Input value={ev.location} onChange={(e) => setEv({ ...ev, location: e.target.value })} placeholder="المكان (مقر مؤكد)" />
            <Input type="number" value={ev.capacity} onChange={(e) => setEv({ ...ev, capacity: Number(e.target.value) })} aria-label="السعة" />
          </div>
          <Textarea rows={2} className="mt-2" value={ev.description} onChange={(e) => setEv({ ...ev, description: e.target.value })} placeholder="وصف مختصر" />
          <Button className="mt-2" disabled={!ev.title || !ev.starts_at || !ev.location} onClick={() => act(async () => { await api.post("/api/admin/events", { ...ev, group_id: ev.group_id || null }); setEv({ ...ev, title: "", description: "", starts_at: "", location: "" }); })}>إضافة النشاط</Button>
          <ul className="mt-4 space-y-2 text-sm">{data.events.map((e: any) => (
            <li key={e.id} className="rounded-xl border border-line p-3">
              <div className="flex items-center justify-between gap-2"><span><b>{e.title}</b> <span className="text-muted">· {e.program} · {fmtDateTime(e.starts_at)}</span></span><button className="text-xs font-semibold text-brand" onClick={async () => setRegs({ id: e.id, list: (await api.get(`/api/admin/events/${e.id}/registrations`)).registrations })}>الحضور ({e.registered})</button></div>
              {regs?.id === e.id && <ul className="mt-2 space-y-1">{regs!.list.length === 0 ? <li className="text-muted">لا مسجلين.</li> : regs!.list.map((r) => <li key={r.user_id} className="flex items-center justify-between"><span>{r.name}</span><label className="flex items-center gap-1 text-xs"><input type="checkbox" defaultChecked={r.status === "attended"} onChange={(ev2) => act(() => api.post(`/api/admin/events/${e.id}/attendance`, { userId: r.user_id, attended: ev2.target.checked }))} /> حضر</label></li>)}</ul>}
            </li>
          ))}</ul>
        </Card>
      </div>
      <Card>
        <h2 className="text-lg">شواهد الإنجاز</h2>
        {data.evidence.length === 0 ? <div className="mt-3"><Empty title="لا توجد شواهد">تظهر هنا شواهد أعضاء مجموعاتك.</Empty></div> : (
          <ul className="mt-3 space-y-4">{data.evidence.map((e: any) => {
            const r = review[e.id] ?? { rating: e.rating ?? 4, feedback: e.feedback ?? "" };
            return (
              <li key={e.id} className="rounded-2xl border border-line p-4 text-sm">
                <div className="flex flex-wrap items-center gap-2"><b>{e.learner}</b><Badge tone="muted">{e.task ?? "شاهد حر"}</Badge><Badge tone={e.status === "approved" ? "success" : e.status === "needs_revision" ? "danger" : "gold"}>{STATUS_LABEL[e.status]}</Badge><span className="text-muted">{fmtDate(e.created_at)}</span></div>
                <p className="mt-2 whitespace-pre-line leading-7">{e.body}</p>
                {e.file_name && <a href={`/api/evidence/${e.id}/file`} target="_blank" rel="noreferrer" className="mt-1 inline-block text-brand underline">المرفق: {e.file_name}</a>}
                <div className="mt-3 grid gap-2 sm:grid-cols-[110px_1fr]">
                  <Select value={r.rating} onChange={(ev2) => setReview({ ...review, [e.id]: { ...r, rating: Number(ev2.target.value) } })} aria-label="التقييم">{[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n} / 5</option>)}</Select>
                  <Input value={r.feedback} onChange={(ev2) => setReview({ ...review, [e.id]: { ...r, feedback: ev2.target.value } })} placeholder="تغذية راجعة مفسّرة للمتعلم" />
                </div>
                <div className="mt-2 flex gap-2">
                  <Button onClick={() => act(() => api.post(`/api/admin/evidence/${e.id}/review`, { status: "approved", ...r }))}>اعتماد</Button>
                  <Button variant="outline" onClick={() => act(() => api.post(`/api/admin/evidence/${e.id}/review`, { status: "needs_revision", ...r }))}>يحتاج إلى تعديل</Button>
                </div>
              </li>
            );
          })}</ul>
        )}
      </Card>
      <Card>
        <h2 className="text-lg">الساعات التطوعية</h2>
        {data.hours.length === 0 ? <p className="mt-2 text-sm text-muted">لا توجد ساعات مسجلة.</p> : (
          <ul className="mt-3 space-y-2 text-sm">{data.hours.map((h: any) => <li key={h.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line p-3"><span><b>{h.learner}</b> — {h.hours} ساعة: {h.description}</span>{h.verified ? <Badge tone="success">موثّقة</Badge> : <Button variant="outline" className="py-1 text-xs" onClick={() => act(() => api.post(`/api/admin/volunteer/${h.id}/verify`))}>توثيق</Button>}</li>)}</ul>
        )}
      </Card>
    </div>
  );
}

function WeightsEditor() {
  const { me } = useAuth();
  const { data, reload } = useApi<any>("/api/admin/settings/weights");
  const [w, setW] = useState<Record<string, number> | null>(null);
  const { err, act } = useAct(reload);
  if (!data) return null;
  const cur = w ?? data.weights;
  const sum = Object.values(cur).reduce((s: number, x) => s + Number(x), 0);
  const canEdit = me?.user?.role === "admin";
  return (
    <Card>
      <h2 className="text-lg">أوزان مؤشر مُبين</h2>
      <p className="mt-1 text-sm text-muted">أوزان أولية تحتاج إلى التحكيم العلمي. {canEdit ? "يجب أن يساوي المجموع 100." : "يعدّلها مدير المنصة."}</p>
      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        {Object.keys(DIM_LABEL).map((d) => (
          <Field key={d} label={DIM_LABEL[d]}><Input type="number" min={0} max={100} disabled={!canEdit} value={cur[d]} onChange={(e) => setW({ ...cur, [d]: Number(e.target.value) })} /></Field>
        ))}
      </div>
      <p className={`mt-3 text-sm font-semibold ${sum === 100 ? "text-success" : "text-danger"}`}>المجموع: {sum}</p>
      {err && <div className="mt-2"><ErrorBox message={err} /></div>}
      {canEdit && <div className="mt-3 flex gap-2"><Button disabled={sum !== 100 || !w} onClick={() => act(async () => { await api.put("/api/admin/settings/weights", { weights: cur }); setW(null); })}>حفظ الأوزان</Button><Button variant="ghost" onClick={() => setW(data.defaults)}>استعادة أوزان الوثيقة</Button></div>}
    </Card>
  );
}

function ImpactTab() {
  const { data } = useApi<any>("/api/admin/impact");
  if (!data) return <Spinner />;
  const k = data.kpis, t = data.targets;
  const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)}%` : "—");
  return (
    <div className="space-y-6">
      <InfoNote>جميع المؤشرات محسوبة من السجلات الفعلية في قاعدة البيانات. {t.note}</InfoNote>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="عدد المستفيدين" value={k.learners} hint={`المستهدف ${t.learners} · نشطون 30 يومًا: ${k.active30}`} />
        <Stat label="معدل الاستكمال (75% من الوحدات)" value={pct(k.completion.completers, k.learners)} hint={`${k.completion.completers} من ${k.learners} · المستهدف ${t.completionRate}%`} />
        <Stat label="التقدم اللغوي (متوسط فرق المؤشر)" value={data.progress.index.avgDelta ?? "—"} hint={`${data.progress.index.n} أزواج مكتملة · المستهدف +${t.avgImprovement}`} />
        <Stat label="المشاركة المجتمعية" value={k.community.participants} hint={`${k.community.approvedEvidence} شاهد معتمد · ${k.community.registrations} تسجيل`} />
        <Stat label="أنجزوا 8 مهام معتمدة" value={pct(k.community.eightTasks, k.learners)} hint={`المستهدف ${t.eightTasksRate}%`} />
        <Stat label="الساعات التطوعية الموثقة" value={k.volunteerHours.verified} hint={`المسجلة: ${k.volunteerHours.logged}`} />
        <Stat label="الموارد المراجعة" value={k.resources.verified} hint={`من ${k.resources.total} مفهرس · المستهدف ${t.resources}`} />
        <Stat label="رضا المستفيدين" value={k.satisfaction.avg ?? "—"} hint={`${k.satisfaction.responses} استجابة · راضون ${pct(k.satisfaction.satisfied, k.satisfaction.responses)} · المستهدف ${t.satisfactionRate}%`} />
        <Stat label="الاستمرارية بعد 60 يومًا" value={pct(k.retention.retained, k.retention.eligible)} hint={`${k.retention.eligible} مؤهلون للقياس · المستهدف ${t.retentionRate}%`} />
        <Stat label="أكملوا القياس القبلي / البعدي" value={`${k.preAssessed} / ${k.postAssessed}`} />
        <Stat label="الوحدات المنشورة" value={k.completion.totalUnits} hint={`المستهدف ${t.units} وحدة`} />
        <Stat label="إجمالي الوحدات المتقنة" value={k.masteredUnits} />
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <h2 className="text-lg">النشاط الأسبوعي (12 أسبوعًا)</h2>
          {data.weekly.length === 0 ? <p className="mt-2 text-sm text-muted">لا يوجد نشاط بعد.</p> : (
            <div className="mt-4 h-56" dir="ltr"><ResponsiveContainer><AreaChart data={data.weekly}><XAxis dataKey="week" tick={{ fontSize: 10 }} reversed /><Tooltip contentStyle={{ fontFamily: "Noto Sans Arabic", borderRadius: 12 }} formatter={(v, n) => [v, n === "active" ? "متعلمون نشطون" : "دقائق"]} /><Area type="monotone" dataKey="active" stroke="#044d47" fill="#044d47" fillOpacity={0.15} /></AreaChart></ResponsiveContainer></div>
          )}
        </Card>
        <Card>
          <h2 className="text-lg">الفروق القبلية البعدية حسب البعد</h2>
          <table className="mt-3 w-full text-sm"><thead className="text-muted"><tr><th className="py-2 text-start">البعد</th><th>عدد الأزواج</th><th>متوسط الفرق</th></tr></thead>
            <tbody className="divide-y divide-line">{data.progress.byDimension.map((d: any) => <tr key={d.dimension}><td className="py-2">{DIM_LABEL[d.dimension]}</td><td className="text-center">{d.n}</td><td className="text-center font-display font-bold text-brand">{d.avgDelta ?? "—"}</td></tr>)}</tbody></table>
          <p className="mt-3 text-xs text-muted">{data.progress.note}</p>
        </Card>
      </div>
      <WeightsEditor />
      <a href="/api/admin/impact.csv" className="inline-flex items-center gap-2 rounded-full bg-brand px-5 py-2.5 font-semibold text-white"><Download className="size-4" /> تصدير تقرير المؤشرات (CSV)</a>
    </div>
  );
}

function PartnerTab() {
  const { data } = useApi<any>("/api/admin/partner");
  if (!data) return <Spinner />;
  if (!data.report) return <Empty title="لا توجد برامج مرتبطة">{data.note}</Empty>;
  const v = (x: number | null) => (x === null ? <span className="text-sm text-muted">محجوب (&lt;5)</span> : x);
  const r = data.report;
  return (
    <div className="space-y-6">
      <InfoNote icon="shield">{data.note}</InfoNote>
      <p className="text-sm">البرامج: {data.programs.map((p: any) => p.name).join("، ")}</p>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="المستفيدون في البرامج" value={v(r.learners)} />
        <Stat label="النشطون آخر 30 يومًا" value={v(r.active30)} />
        <Stat label="المستكملون" value={v(r.completers)} />
        <Stat label="المشاركون مجتمعيًا" value={v(r.participants)} />
        <Stat label="الشواهد المعتمدة" value={v(r.approvedEvidence)} />
        <Stat label="تسجيلات الأنشطة" value={v(r.registrations)} />
        <Stat label="الساعات التطوعية الموثقة" value={v(r.volunteerHours)} />
        <Stat label="متوسط الرضا" value={v(r.satisfaction)} />
      </div>
    </div>
  );
}

export default function Admin() {
  const { me } = useAuth();
  const role = me?.user?.role;
  if (!role || role === "learner") return <Container className="py-10"><ErrorBox message="هذه الصفحة مخصصة لفريق مُبين وشركائه." /></Container>;
  const tabs = TABS.filter((t) => role === "admin" || t.roles.includes(role));
  return (
    <Container className="py-10">
      <PageHeader eyebrow={ROLE_LABEL[role]} title="لوحة الإدارة والتيسير" lead="لوحات مستقلة بحسب الصلاحيات. كل ما يظهر هنا محسوب من بيانات المنصة الفعلية." />
      <nav className="mb-8 flex gap-2 overflow-x-auto pb-1" aria-label="أقسام الإدارة">
        {tabs.map((t) => <NavLink key={t.to} to={t.to} className={({ isActive }) => `flex shrink-0 items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold ${isActive ? "bg-brand text-white" : "bg-brand-50 text-brand hover:bg-brand-100"}`}><t.icon className="size-4" />{t.label}</NavLink>)}
      </nav>
      <Routes>
        <Route index element={<Navigate to={tabs[0].to} replace />} />
        {tabs.some((t) => t.to === "overview") && <Route path="overview" element={<Overview />} />}
        {tabs.some((t) => t.to === "users") && <Route path="users" element={<UsersTab />} />}
        {tabs.some((t) => t.to === "content") && <Route path="content" element={<ContentTab />} />}
        {tabs.some((t) => t.to === "review") && <Route path="review" element={<ReviewTab />} />}
        {tabs.some((t) => t.to === "facilitation") && <Route path="facilitation" element={<FacilitationTab />} />}
        {tabs.some((t) => t.to === "impact") && <Route path="impact" element={<ImpactTab />} />}
        {tabs.some((t) => t.to === "partner") && <Route path="partner" element={<PartnerTab />} />}
        <Route path="*" element={<Navigate to={tabs[0].to} replace />} />
      </Routes>
    </Container>
  );
}
