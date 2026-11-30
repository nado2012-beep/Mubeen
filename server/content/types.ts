export type Dimension = "reading" | "listening" | "speaking" | "writing" | "accuracy" | "interaction";

export type Exercise =
  | { type: "mcq"; id: string; prompt: string; options: string[]; answer: number; explain: string }
  | { type: "order"; id: string; prompt: string; tokens: string[]; explain: string }
  | { type: "open"; id: string; prompt: string; rubric: string[] };

export interface UnitContent {
  /** النموذج اللغوي الواضح */
  model: {
    title: string;
    kind: "dialogue" | "text" | "pairs";
    lines?: { speaker: string; text: string }[];
    text?: string;
    pairs?: { a: string; b: string; note: string }[];
  };
  /** شرح مصغر تفاعلي: نقاط قصيرة */
  explain: { title: string; body: string; example?: string }[];
  exercises: Exercise[];
  /** موقف محاكاة مرتبط بالوحدة */
  simulation: { scenarioId: string; note: string };
  /** مهمة تطبيقية واقعية */
  task: { title: string; steps: string[] };
}

export interface SeedUnit {
  id: string;
  track: string;
  sort: number;
  title: string;
  objective: string;
  minutes: number;
  content: UnitContent;
}
