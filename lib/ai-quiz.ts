// Shared by the AI generator modal (client) and /api/generate-quiz (server).

export const AI_DIFFICULTIES = ["easy", "medium", "hard"] as const;
export type AiDifficulty = (typeof AI_DIFFICULTIES)[number];

export const AI_LANGUAGES = {
  uz: "Uzbek (Latin script)",
  ru: "Russian",
  en: "English",
} as const;
export type AiLanguage = keyof typeof AI_LANGUAGES;

export const AI_MAX_QUESTIONS = 30;
export const AI_MAX_SOURCE_CHARS = 30_000;
export const AI_MAX_TOPIC_CHARS = 200;

export type AiGenerateRequest = {
  topic: string;
  grade: string;
  count: number;
  difficulty: AiDifficulty;
  language: AiLanguage;
  /** Optional lesson text the questions must be based on. */
  sourceText: string;
};

export type AiQuestion = {
  question_text: string;
  options: [string, string, string, string];
  correct_option_index: number;
};

export type AiGenerateResponse = { questions: AiQuestion[]; skipped: number };

/** Error codes returned by /api/generate-quiz → text for the teacher. */
export const AI_ERROR_TEXT: Record<string, string> = {
  unauthorized: "Your admin session has expired. Log out and log in again.",
  invalid_request: "Some settings are invalid. Check the form and try again.",
  ai_not_configured: "AI is not set up: add OPENROUTER_API_KEY to .env.local and restart the server.",
  ai_auth: "OpenRouter rejected the API key. Check OPENROUTER_API_KEY.",
  ai_no_credits: "Your OpenRouter balance is empty. Top it up at openrouter.ai.",
  ai_rate_limited: "Too many requests to the AI right now. Wait a minute and try again.",
  ai_timeout: "The AI took too long to answer. Try fewer questions.",
  ai_bad_output: "The AI returned questions in a broken format. Try again.",
  ai_failed: "The AI request failed. Try again in a moment.",
};

const shuffle = <T,>(arr: T[]): T[] => {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

/**
 * Turns the model's JSON into clean questions. Drops anything malformed
 * (wrong option count, blank or duplicate options, bad answer index) and
 * shuffles the options, because models put the right answer first far too often.
 */
export function normalizeAiQuestions(raw: unknown): { questions: AiQuestion[]; skipped: number } {
  const list = Array.isArray(raw)
    ? raw
    : raw && typeof raw === "object" && Array.isArray((raw as { questions?: unknown }).questions)
      ? (raw as { questions: unknown[] }).questions
      : null;
  if (!list) return { questions: [], skipped: 0 };

  const questions: AiQuestion[] = [];
  for (const item of list) {
    if (!item || typeof item !== "object") continue;
    // The API asks the model for short keys (q/o/a) to save output tokens.
    const r = item as Record<string, unknown>;
    const question_text = r.q ?? r.question_text;
    const options = r.o ?? r.options;
    const correct_option_index = r.a ?? r.correct_option_index;
    if (typeof question_text !== "string" || !question_text.trim()) continue;
    if (!Array.isArray(options) || options.length !== 4) continue;
    if (!options.every((o) => typeof o === "string" && o.trim())) continue;
    const opts = (options as string[]).map((o) => o.trim());
    if (new Set(opts.map((o) => o.toLowerCase())).size !== 4) continue;
    if (!Number.isInteger(correct_option_index)) continue;
    const correct = correct_option_index as number;
    if (correct < 0 || correct > 3) continue;

    const order = shuffle([0, 1, 2, 3]);
    questions.push({
      question_text: question_text.trim(),
      options: order.map((i) => opts[i]) as AiQuestion["options"],
      correct_option_index: order.indexOf(correct),
    });
  }
  return { questions, skipped: list.length - questions.length };
}
