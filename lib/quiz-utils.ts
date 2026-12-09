export const TIME_OPTIONS = [10, 20, 30, 45, 60] as const;
export const DEFAULT_TIME = 20;

/** Editable question as held in the editor / import preview. */
export type QuestionDraft = {
  id: string;
  question_text: string;
  options: string[]; // always length 4
  correct_option_index: number; // -1 = not chosen yet
  time_limit: number;
};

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
    question_text: "",
    options: ["", "", "", ""],
    correct_option_index: -1,
    time_limit: DEFAULT_TIME,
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

export function validateDraft(q: QuestionDraft): string[] {
  const errors: string[] = [];
  if (!q.question_text.trim()) errors.push("Question text is empty");
  q.options.forEach((o, i) => {
    if (!o.trim()) errors.push(`Option ${"ABCD"[i]} is empty`);
  });
  if (q.correct_option_index < 0 || q.correct_option_index > 3) {
    errors.push("Mark the correct answer");
  }
  return errors;
}
