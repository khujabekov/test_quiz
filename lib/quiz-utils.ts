import { QUESTION_TYPES, type Question, type QuestionType } from "@/types/quiz";

export const TIME_OPTIONS = [10, 20, 30, 45, 60] as const;
export const DEFAULT_TIME = 20;

/** Editable question as held in the editor / import preview. */
export type QuestionDraft = {
  id: string;
  question_type: QuestionType;
  question_text: string;
  /** Choice texts (2-4), or for type_answer the accepted answers (1-4, blanks dropped on save). */
  options: string[];
  /** Indexes into options. quiz/true_false: one; multi: one or more; poll/type_answer: none. */
  correct_options: number[];
  time_limit: number;
  image_url: string | null;
};

export const MIN_OPTIONS = 2;
export const MAX_OPTIONS = 4;
export const MAX_TYPED_ANSWER = 80;

/** Types whose players pick from options (everything but type_answer). */
export const isChoiceType = (t: QuestionType) => t !== "type_answer";
/** Types with a right answer (everything but poll). */
export const isGradedType = (t: QuestionType) => t !== "poll";

/** crypto.randomUUID() only exists in secure contexts; teachers may use a LAN IP over http. */
export function uuid(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === "x" ? r : (r & 0x3) | 0x8).toString(16);
  });
}

export function newDraft(partial: Partial<QuestionDraft> = {}): QuestionDraft {
  return {
    id: uuid(),
    question_type: "quiz",
    question_text: "",
    options: ["", "", "", ""],
    correct_options: [],
    time_limit: DEFAULT_TIME,
    image_url: null,
    ...partial,
  };
}

/** Nearest allowed time limit (10/20/30/45/60). */
export function snapTime(seconds: number): number {
  if (!Number.isFinite(seconds) || seconds <= 0) return DEFAULT_TIME;
  return TIME_OPTIONS.reduce((best, t) =>
    Math.abs(t - seconds) < Math.abs(best - seconds) ? t : best
  );
}

/** "A".."D" */
export const optionLabel = (i: number) => "ABCD"[i] ?? "?";

/**
 * Switches a draft to another type, keeping what still makes sense.
 * `tf` = the localized ["True", "False"] texts.
 */
export function changeType(q: QuestionDraft, type: QuestionType, tf: [string, string]): QuestionDraft {
  if (type === q.question_type) return q;
  const correctText = q.correct_options.length ? q.options[q.correct_options[0]] ?? "" : "";
  const base = { ...q, question_type: type };
  if (type === "true_false") return { ...base, options: [...tf], correct_options: [] };
  if (type === "type_answer") return { ...base, options: [isChoiceType(q.question_type) ? correctText : q.options[0] ?? ""], correct_options: [] };
  // To a choice type with free options
  const fromFixed = q.question_type === "true_false" || q.question_type === "type_answer";
  const options = fromFixed ? [q.question_type === "type_answer" ? q.options[0] ?? "" : "", "", "", ""] : q.options;
  let correct = fromFixed ? (q.question_type === "type_answer" && options[0] ? [0] : []) : q.correct_options;
  if (type === "poll") correct = [];
  if (type === "quiz") correct = correct.slice(0, 1);
  return { ...base, options, correct_options: correct };
}

/** Problem codes (translated by the UI). */
export type DraftError = "question" | "correct" | "answers" | { option: string };

export function validateDraft(q: QuestionDraft): DraftError[] {
  const errors: DraftError[] = [];
  if (!q.question_text.trim()) errors.push("question");
  if (q.question_type === "type_answer") {
    if (!q.options.some((o) => o.trim())) errors.push("answers");
    return errors;
  }
  q.options.forEach((o, i) => {
    if (!o.trim()) errors.push({ option: optionLabel(i) });
  });
  const n = q.correct_options.filter((i) => i >= 0 && i < q.options.length).length;
  if (q.question_type === "multi" ? n < 1 : q.question_type !== "poll" && n !== 1) errors.push("correct");
  return errors;
}

/** Editor draft of a saved question. */
export function rowToDraft(q: Question): QuestionDraft {
  return {
    id: q.id,
    question_type: q.question_type ?? "quiz",
    question_text: q.question_text,
    options: [...q.options],
    correct_options: [...(q.correct_options ?? [])],
    time_limit: q.time_limit,
    image_url: q.image_url ?? null,
  };
}

/**
 * A draft restored from localStorage. Drafts saved before question types
 * existed have correct_option_index instead of question_type/correct_options.
 */
export function upgradeDraft(raw: unknown): QuestionDraft {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const type = QUESTION_TYPES.includes(r.question_type as QuestionType) ? (r.question_type as QuestionType) : "quiz";
  const options = Array.isArray(r.options) ? r.options.map((o) => String(o ?? "")) : ["", "", "", ""];
  const correct = Array.isArray(r.correct_options)
    ? r.correct_options.filter((i): i is number => Number.isInteger(i))
    : Number.isInteger(r.correct_option_index) && (r.correct_option_index as number) >= 0
      ? [r.correct_option_index as number]
      : [];
  return newDraft({
    id: typeof r.id === "string" ? r.id : uuid(),
    question_type: type,
    question_text: String(r.question_text ?? ""),
    options,
    correct_options: correct,
    time_limit: Number.isFinite(r.time_limit) ? (r.time_limit as number) : DEFAULT_TIME,
    image_url: typeof r.image_url === "string" ? r.image_url : null,
  });
}

/** Database row for a valid draft (blank accepted answers dropped, correct list sorted). */
export function draftToRow(q: QuestionDraft, quizId: string, orderIndex: number) {
  const typed = q.question_type === "type_answer";
  return {
    id: q.id,
    quiz_id: quizId,
    question_type: q.question_type,
    question_text: q.question_text.trim(),
    options: typed ? q.options.map((o) => o.trim()).filter(Boolean) : q.options.map((o) => o.trim()),
    correct_options: isGradedType(q.question_type) && !typed ? [...new Set(q.correct_options)].sort((a, b) => a - b) : [],
    time_limit: q.time_limit,
    image_url: q.image_url,
    order_index: orderIndex,
  };
}

/**
 * Same comparison as normalize_answer() in the database (migration 008):
 * case-, space- and apostrophe-insensitive, trailing . ! ? ignored.
 */
export function normalizeAnswer(text: string): string {
  return text
    .replace(/[‘’`ʻʼ´]/g, "'")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .replace(/[.!?]+\s*$/, "")
    .trim();
}

const MAX_IMAGE_SIDE = 1280;
const MAX_IMAGE_CHARS = 1_400_000; // DB limit is 1.5M (migration 006)

/**
 * Errors are codes (not_image / image_unreadable / image_too_large) translated by the UI.
 * Shrinks a picture to at most 1280px and returns it as a JPEG data URL,
 * small enough to store in the question row.
 */
export async function imageFileToDataUrl(file: File): Promise<string> {
  if (!file.type.startsWith("image/")) throw new Error("not_image");
  const src = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("image_unreadable"));
      el.src = src;
    });
    let scale = Math.min(1, MAX_IMAGE_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
    for (let quality = 0.85; ; ) {
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
      const ctx = canvas.getContext("2d")!;
      ctx.fillStyle = "#ffffff"; // transparent PNGs → white, not black
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const url = canvas.toDataURL("image/jpeg", quality);
      if (url.length <= MAX_IMAGE_CHARS) return url;
      if (quality > 0.5) quality -= 0.15;
      else scale *= 0.75;
      if (scale < 0.05) throw new Error("image_too_large");
    }
  } finally {
    URL.revokeObjectURL(src);
  }
}

// ---- Results helpers (host screen + exports) --------------------------------

type GradedQuestion = { question_type: QuestionType; options: string[]; correct_options: number[] };

/** "B: Paris" · "A: 2; C: 5" (multi) · "Toshkent / Tashkent" (typed) · "" (poll). */
export function correctAnswerText(q: GradedQuestion): string {
  if (q.question_type === "poll") return "";
  if (q.question_type === "type_answer") return q.options.join(" / ");
  return q.correct_options.map((i) => `${optionLabel(i)}: ${q.options[i] ?? ""}`).join("; ");
}

/** How many answers picked each option (a "multi" answer counts for every option it picked). */
export function optionCounts(answers: { selected_options: number[] | null }[], optionCount: number): number[] {
  const counts = Array.from({ length: optionCount }, () => 0);
  for (const a of answers) for (const i of a.selected_options ?? []) if (i >= 0 && i < optionCount) counts[i]++;
  return counts;
}

export type TypedGroup = { text: string; count: number; correct: boolean };

/** Typed answers grouped the way the database compares them, most common first. */
export function typedAnswerGroups(answers: { text_answer: string | null; is_correct: boolean | null }[]): TypedGroup[] {
  const groups = new Map<string, TypedGroup>();
  for (const a of answers) {
    if (!a.text_answer) continue;
    const key = normalizeAnswer(a.text_answer);
    const g = groups.get(key);
    if (g) g.count++;
    else groups.set(key, { text: a.text_answer.trim(), count: 1, correct: a.is_correct === true });
  }
  return [...groups.values()].sort((a, b) => b.count - a.count || a.text.localeCompare(b.text));
}
