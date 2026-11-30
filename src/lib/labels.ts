export const ROLE_LABEL: Record<string, string> = {
  learner: "متعلم", admin: "مدير المنصة", reviewer: "محكّم لغوي", facilitator: "ميسّر مجتمعي", impact: "مسؤول قياس الأثر", partner: "جهة شريكة",
};
export const DIM_LABEL: Record<string, string> = {
  reading: "الفهم المقروء", listening: "الفهم المسموع", speaking: "التعبير الشفهي", writing: "التعبير الكتابي", accuracy: "السلامة اللغوية", interaction: "التفاعل والتواصل",
};
export const STATUS_LABEL: Record<string, string> = {
  measured: "مقيس", pending_review: "بانتظار المحكّم", unmeasured: "غير مقيس",
  pilot: "تجريبي — بانتظار التحكيم", approved: "معتمد", draft: "مسودة", archived: "مؤرشف",
  verified: "تم التحقق", needs_verification: "بحاجة إلى تحقق", rejected: "مرفوض",
  submitted: "بانتظار الميسّر", needs_revision: "يحتاج إلى تعديل",
};
export const METHOD_LABEL: Record<string, string> = { auto: "تصحيح آلي للبنود", ai_assisted: "تقدير آلي مساند", human: "محكّم بشري" };

export function fmtDate(d: string | Date, opts: Intl.DateTimeFormatOptions = { dateStyle: "medium" }) {
  try {
    return new Intl.DateTimeFormat("ar-SA-u-ca-gregory-nu-latn", opts).format(new Date(d));
  } catch {
    return new Date(d).toLocaleDateString();
  }
}
export const fmtDateTime = (d: string) => fmtDate(d, { dateStyle: "medium", timeStyle: "short" });
