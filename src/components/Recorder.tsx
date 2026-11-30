import { useState } from "react";
import { Mic, Square, RotateCcw, Upload, ShieldCheck } from "lucide-react";
import { useRecorder } from "../lib/speech";
import { useAuth } from "../lib/auth";
import { api } from "../lib/api";
import { Button, ErrorBox } from "./ui";

/**
 * تسجيل صوتي بموافقة صريحة منفصلة. التسجيل خاص، يراه المتعلم ومن يقيّمه فقط، وقابل للحذف من صفحة الخصوصية.
 */
export function Recorder({ endpoint, extra, maxSeconds = 90, onDone, submitLabel = "إرسال التسجيل" }: { endpoint: string; extra?: Record<string, string>; maxSeconds?: number; onDone: () => void; submitLabel?: string }) {
  const { me, refresh } = useAuth();
  const r = useRecorder(maxSeconds);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [agree, setAgree] = useState(false);
  const consented = me?.consents?.voice_recording === true;

  if (!r.supported) return <ErrorBox message="متصفحك لا يدعم التسجيل الصوتي. جرّب متصفحًا حديثًا، أو تخطَّ هذا القسم ليبقى غير مقيس." />;

  if (!consented) {
    return (
      <div className="rounded-2xl border border-brand-100 bg-brand-50 p-5">
        <p className="flex items-center gap-2 font-display font-bold text-brand"><ShieldCheck className="size-5" /> موافقة على التسجيل الصوتي</p>
        <ul className="mt-3 list-disc space-y-1 ps-5 text-sm leading-7 text-ink">
          <li>يُحفظ التسجيل في حسابك بشكل خاص، ولا يُنشر علنًا.</li>
          <li>يستمع إليه المحكّم أو الميسّر المكلّف بتقييمك فقط.</li>
          <li>لا تحلل المنصة نطقك آليًا؛ التقييم بشري.</li>
          <li>يمكنك حذف أي تسجيل أو سحب الموافقة في أي وقت من صفحة «الخصوصية وبياناتي».</li>
        </ul>
        <label className="mt-4 flex items-center gap-2 text-sm font-semibold">
          <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} className="size-4 accent-[var(--color-brand)]" />
          أوافق على تسجيل صوتي وحفظه وفق ما سبق
        </label>
        <Button className="mt-4" disabled={!agree} onClick={async () => { await api.post("/api/consents", { kind: "voice_recording", granted: true }); await refresh(); }}>
          متابعة
        </Button>
      </div>
    );
  }

  const send = async () => {
    if (!r.blob) return;
    setSending(true);
    setError(null);
    try {
      const fd = new FormData();
      fd.append("audio", r.blob, "recording.webm");
      fd.append("duration", String(r.seconds));
      for (const [k, v] of Object.entries(extra ?? {})) fd.append(k, v);
      await api.post(endpoint, fd);
      onDone();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="rounded-2xl border border-line bg-white p-5">
      <div className="flex flex-wrap items-center gap-3">
        {r.state !== "recording" && r.state !== "done" && <Button onClick={r.start}><Mic className="size-4" /> ابدأ التسجيل</Button>}
        {r.state === "recording" && (
          <>
            <Button variant="danger" onClick={r.stop}><Square className="size-4" /> إيقاف</Button>
            <span className="flex items-center gap-2 font-display text-lg text-danger" aria-live="polite">
              <span className="size-2.5 animate-pulse rounded-full bg-danger" /> {r.seconds} / {maxSeconds} ث
            </span>
          </>
        )}
        {r.state === "done" && r.blob && (
          <>
            <audio controls src={URL.createObjectURL(r.blob)} className="h-10 max-w-full" />
            <Button variant="outline" onClick={r.reset}><RotateCcw className="size-4" /> إعادة</Button>
            <Button onClick={send} loading={sending}><Upload className="size-4" /> {submitLabel}</Button>
          </>
        )}
      </div>
      {r.error && <p className="mt-3 text-sm text-danger">{r.error}</p>}
      {error && <div className="mt-3"><ErrorBox message={error} /></div>}
    </div>
  );
}
