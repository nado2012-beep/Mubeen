import Anthropic from "@anthropic-ai/sdk";

/**
 * تكامل Claude API — يعمل في الخادم فقط، ولا يُرسل المفتاح إلى الواجهة.
 * عند غياب المفتاح تعمل المزايا في «وضع تجريبي» معلَن، ولا تُعرض أي نتيجة على أنها تحليل ذكي حقيقي.
 */
let client: Anthropic | null = null;

export function aiAvailable() {
  return Boolean(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN);
}

function getClient() {
  if (!client) client = new Anthropic();
  return client;
}

export const AI_MODEL = () => process.env.MUBEEN_AI_MODEL || "claude-opus-5-5";

export class AiUnavailableError extends Error {}

export interface AiMessage { role: "user" | "assistant"; content: string }

/**
 * يستدعي النموذج بمخرجات JSON مقيدة بمخطط صارم.
 * - تفكير تكيفي ومستوى جهد منخفض/متوسط لملاءمة المحادثة التفاعلية.
 * - تفعيل البدائل من جهة الخادم عند الرفض (fallbacks: "default").
 */
export async function aiJson<T>(opts: {
  system: string;
  messages: AiMessage[];
  schema: Record<string, unknown>;
  effort?: "low" | "medium" | "high";
  maxTokens?: number;
}): Promise<T> {
  if (!aiAvailable()) throw new AiUnavailableError("AI not configured");
  const params = {
    model: AI_MODEL(),
    max_tokens: opts.maxTokens ?? 8000,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    thinking: { type: "adaptive" },
    output_config: { effort: opts.effort ?? "low", format: { type: "json_schema", schema: opts.schema } },
    system: opts.system,
    messages: opts.messages,
  };
  const response = await getClient().beta.messages.create(params as never);
  const msg = response as unknown as Anthropic.Beta.BetaMessage;
  if (msg.stop_reason === "refusal") throw new Error("refusal");
  const text = msg.content.map((b) => (b.type === "text" ? b.text : "")).join("");
  return JSON.parse(text) as T;
}

/** تحويل مخطط مبسط إلى JSON Schema صارم (additionalProperties: false وجميع الحقول مطلوبة) */
export function obj(properties: Record<string, unknown>) {
  return { type: "object", properties, required: Object.keys(properties), additionalProperties: false };
}
export const str = { type: "string" };
export const bool = { type: "boolean" };
export const int = { type: "integer" };
export const arr = (items: unknown) => ({ type: "array", items });
