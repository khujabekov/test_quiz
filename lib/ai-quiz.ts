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

export type AiModelTier = "cheap" | "balanced" | "best";

/**
 * Models the admin can pick (OpenRouter ids). Only these are accepted by the
 * API, so nobody can point the key at an arbitrary expensive model. Every one
 * supports JSON-schema output; add more by id from https://openrouter.ai/models.
 */
export const AI_MODELS: readonly { id: string; name: string; tier: AiModelTier }[] = [
  { id: "deepseek/deepseek-v4.1-flash-1017", name: "DeepSeek V4.1 Flash", tier: "cheap" },
  { id: "anthropic/claude-haiku-5.5", name: "Claude Haiku 5.5", tier: "cheap" },
  { id: "openai/gpt-6-luna", name: "GPT-6 Luna", tier: "cheap" },
  { id: "qwen/qwen3.8-flash", name: "Qwen3.8 Flash", tier: "cheap" },
  { id: "z-ai/glm-5.3-flash", name: "GLM 5.3 Flash", tier: "cheap" },
  { id: "mistralai/mistral-large-4-0", name: "Mistral Large 4", tier: "balanced" },
  { id: "google/gemini-3.8-flash", name: "Gemini 3.8 Flash", tier: "balanced" },
  { id: "x-ai/grok-4.7", name: "Grok 4.7", tier: "balanced" },
  { id: "anthropic/claude-sonnet-5.5", name: "Claude Sonnet 5.5", tier: "balanced" },
  { id: "openai/gpt-6.1-sol", name: "GPT-6.1 Sol", tier: "balanced" },
  { id: "anthropic/claude-opus-5.5", name: "Claude Opus 5.5", tier: "best" },
  { id: "google/gemini-4-argon", name: "Gemini 4 Argon", tier: "best" },
  { id: "openai/gpt-6.2-astra", name: "GPT-6.2 Astra", tier: "best" },
];
export const DEFAULT_AI_MODEL = AI_MODELS[0].id;

/** auto: off when lesson text is given (answers are in the text), on for a bare topic. */
export const AI_REASONING_MODES = ["auto", "on", "off"] as const;
export type AiReasoning = (typeof AI_REASONING_MODES)[number];

export type AiGenerateRequest = {
  model: string;
  reasoning: AiReasoning;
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

// Error codes returned by /api/generate-quiz are translated in lib/i18n/dict.tsx (ai.errors).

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
