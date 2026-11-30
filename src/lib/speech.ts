import { useEffect, useRef, useState } from "react";

/** تحويل النص إلى كلام عبر المتصفح — يعتمد على توفر صوت عربي في جهاز المستخدم */
export function useArabicVoice() {
  const [voice, setVoice] = useState<SpeechSynthesisVoice | null>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      setReady(true);
      return;
    }
    const pick = () => {
      const vs = window.speechSynthesis.getVoices();
      setVoice(vs.find((v) => v.lang?.toLowerCase().startsWith("ar")) ?? null);
      if (vs.length) setReady(true);
    };
    pick();
    window.speechSynthesis.addEventListener("voiceschanged", pick);
    const t = setTimeout(() => setReady(true), 1500);
    return () => {
      window.speechSynthesis.removeEventListener("voiceschanged", pick);
      clearTimeout(t);
    };
  }, []);
  const speak = (text: string, rate = 0.9) => {
    if (!voice) return false;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.voice = voice;
    u.lang = voice.lang;
    u.rate = rate;
    window.speechSynthesis.speak(u);
    return true;
  };
  const stop = () => window.speechSynthesis?.cancel();
  return { voice, ready, speak, stop };
}

/** تسجيل صوتي عبر MediaRecorder — لا يبدأ إلا بإجراء صريح من المستخدم */
export function useRecorder(maxSeconds = 90) {
  const [state, setState] = useState<"idle" | "recording" | "done" | "error">("idle");
  const [blob, setBlob] = useState<Blob | null>(null);
  const [seconds, setSeconds] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const rec = useRef<MediaRecorder | null>(null);
  const timer = useRef<number | null>(null);
  const supported = typeof window !== "undefined" && "MediaRecorder" in window && !!navigator.mediaDevices?.getUserMedia;

  const stop = () => {
    rec.current?.state === "recording" && rec.current.stop();
    if (timer.current) window.clearInterval(timer.current);
  };
  const start = async () => {
    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const chunks: BlobPart[] = [];
      const mr = new MediaRecorder(stream);
      mr.ondataavailable = (e) => chunks.push(e.data);
      mr.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        setBlob(new Blob(chunks, { type: mr.mimeType || "audio/webm" }));
        setState("done");
      };
      rec.current = mr;
      mr.start();
      setSeconds(0);
      setState("recording");
      timer.current = window.setInterval(() => {
        setSeconds((s) => {
          if (s + 1 >= maxSeconds) stop();
          return s + 1;
        });
      }, 1000);
    } catch {
      setError("تعذّر الوصول إلى الميكروفون. تحقّق من إذن المتصفح.");
      setState("error");
    }
  };
  const reset = () => {
    setBlob(null);
    setSeconds(0);
    setState("idle");
  };
  useEffect(() => () => stop(), []);
  return { supported, state, blob, seconds, error, start, stop, reset };
}

/** إدخال صوتي (تحويل الكلام إلى نص) عبر المتصفح إن توفر — لا يقيّم النطق */
export function useDictation(onText: (t: string) => void) {
  const SR = typeof window !== "undefined" ? ((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition) : null;
  const [listening, setListening] = useState(false);
  const ref = useRef<any>(null);
  const toggle = () => {
    if (!SR) return;
    if (listening) {
      ref.current?.stop();
      return;
    }
    const r = new SR();
    r.lang = "ar-SA";
    r.interimResults = false;
    r.onresult = (e: any) => onText(Array.from(e.results).map((x: any) => x[0].transcript).join(" "));
    r.onend = () => setListening(false);
    r.onerror = () => setListening(false);
    ref.current = r;
    r.start();
    setListening(true);
  };
  return { supported: Boolean(SR), listening, toggle };
}
