import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import {
  AI_DIFFICULTIES,
  AI_MODELS,
  AI_REASONING_MODES,
  DEFAULT_AI_MODEL,
  AI_LANGUAGES,
  AI_MAX_QUESTIONS,
  AI_MAX_SOURCE_CHARS,
  AI_MAX_TOPIC_CHARS,
  normalizeAiQuestions,
  type AiGenerateRequest,
  type AiGenerateResponse,
} from "@/lib/ai-quiz";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

const OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions";

const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

/** Same check the admin panel uses: the database compares the PIN with its stored hash. */
async function isAdmin(pin: string): Promise<boolean> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key || !pin) return false;
  const client = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { "x-admin-pin": pin } },
  });
  const { data, error } = await client.rpc("check_admin");
  return !error && data === true;
}

function parseBody(body: unknown): AiGenerateRequest | null {
  if (!body || typeof body !== "object") return null;
  const b = body as Record<string, unknown>;
  const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");
  const req: AiGenerateRequest = {
    model: str(b.model) || DEFAULT_AI_MODEL,
    reasoning: (str(b.reasoning) || "auto") as AiGenerateRequest["reasoning"],
    topic: str(b.topic),
    grade: str(b.grade),
    count: Number(b.count),
    difficulty: b.difficulty as AiGenerateRequest["difficulty"],
    language: b.language as AiGenerateRequest["language"],
    sourceText: str(b.sourceText),
  };
  if (!req.topic && !req.sourceText) return null;
  if (!AI_MODELS.some((m) => m.id === req.model)) return null;
  if (!AI_REASONING_MODES.includes(req.reasoning)) return null;
  if (req.topic.length > AI_MAX_TOPIC_CHARS || req.grade.length > 100) return null;
  if (req.sourceText.length > AI_MAX_SOURCE_CHARS) return null;
  if (!Number.isInteger(req.count) || req.count < 1 || req.count > AI_MAX_QUESTIONS) return null;
  if (!AI_DIFFICULTIES.includes(req.difficulty)) return null;
  if (!(req.language in AI_LANGUAGES)) return null;
  return req;
}

// Short keys (q = question, o = options, a = index of the correct option):
// output tokens are the expensive ones, and these names repeat for every question.
const SCHEMA = {
  type: "object",
  properties: {
    questions: {
      type: "array",
      items: {
        type: "object",
        properties: {
          q: { type: "string" },
          o: { type: "array", items: { type: "string" } },
          a: { type: "integer" },
        },
        required: ["q", "o", "a"],
        additionalProperties: false,
      },
    },
  },
  required: ["questions"],
  additionalProperties: false,
};

const SYSTEM_PROMPT = [
  "Write multiple-choice questions for a classroom quiz game.",
  "- 4 options, exactly one correct; distractors plausible but clearly wrong.",
  '- No "all/none of the above" or "A and B" options (options get shuffled).',
  "- Question ≤200 chars, option ≤80 chars, no numbering or A)/B) prefixes.",
  "- Only facts you are sure of. No two questions about the same thing.",
  'JSON only: {"questions":[{"q":"question","o":["4 options"],"a":0-based index of correct option}]}',
].join("\n");

/**
 * Model "thinking" (reasoning tokens) made up ~80% of the output and the bill.
 * The admin can force it on or off. In "auto", it is off with lesson text (the
 * answers are in the text) and on for a bare topic, where without it the model
 * got noticeably more facts wrong. OPENROUTER_REASONING=on|off changes "auto".
 */
function wantsReasoning(req: AiGenerateRequest): boolean {
  if (req.reasoning !== "auto") return req.reasoning === "on";
  const mode = process.env.OPENROUTER_REASONING;
  if (mode === "on") return true;
  if (mode === "off") return false;
  return !req.sourceText;
}

/**
 * Questions per model call. Without thinking even 30 questions come back in
 * ~20s, and one call avoids repeating the prompt and parts that overlap.
 * With thinking a 30-question call can run past the timeout, so it is split
 * into smaller parallel calls.
 */
const questionsPerCall = (reasoning: boolean) => (reasoning ? 8 : AI_MAX_QUESTIONS);

/**
 * Splits lesson text at paragraph breaks into `parts` sections of similar length,
 * so each parallel call reads only its own section instead of the whole text.
 */
function splitSource(text: string, parts: number): string[] {
  if (parts <= 1) return [text];
  const paragraphs = text.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
  if (paragraphs.length < parts) return Array(parts).fill(text);
  const target = text.length / parts;
  const sections: string[][] = [[]];
  let size = 0;
  for (const p of paragraphs) {
    if (size >= target && sections.length < parts) {
      sections.push([]);
      size = 0;
    }
    sections[sections.length - 1].push(p);
    size += p.length;
  }
  while (sections.length < parts) sections.push(sections[sections.length - 1]);
  return sections.map((s) => s.join("\n\n"));
}

function buildMessages(req: AiGenerateRequest, count: number, part: number, parts: number, source: string) {
  const lines = [
    `${count} questions.`,
    req.topic && `Topic: ${req.topic}`,
    req.grade && `Students: ${req.grade}`,
    `Difficulty: ${req.difficulty}`,
    `Language: ${AI_LANGUAGES[req.language]}`,
  ];
  if (source) {
    lines.push("Ask only about this lesson text:", "<lesson_text>", source, "</lesson_text>");
  } else if (parts > 1) {
    lines.push(`Part ${part} of ${parts}: split the topic into ${parts} sub-areas and ask only about sub-area ${part}.`);
  }
  return [
    { role: "system", content: SYSTEM_PROMPT },
    { role: "user", content: lines.filter(Boolean).join("\n") },
  ];
}

/** Strips ```json fences some models add despite response_format. */
function parseJson(text: string): unknown {
  const cleaned = text.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
  try {
    return JSON.parse(cleaned);
  } catch {
    return null;
  }
}

export async function POST(req: Request) {
  if (!(await isAdmin(req.headers.get("x-admin-pin") ?? ""))) return fail("unauthorized", 401);

  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) return fail("ai_not_configured", 500);

  let params: AiGenerateRequest | null;
  try {
    params = parseBody(await req.json());
  } catch {
    params = null;
  }
  if (!params) return fail("invalid_request", 400);

  const reasoning = wantsReasoning(params);
  const parts = Math.ceil(params.count / questionsPerCall(reasoning));
  const sizes = Array.from({ length: parts }, (_, i) =>
    Math.floor(params.count / parts) + (i < params.count % parts ? 1 : 0)
  );
  const sources = params.sourceText ? splitSource(params.sourceText, parts) : [];
  const results = await Promise.all(
    sizes.map((n, i) =>
      callModel({
        apiKey,
        model: params.model,
        messages: buildMessages(params, n, i + 1, parts, sources[i] ?? ""),
        reasoning,
        label: `${i + 1}/${parts}`,
        clientSignal: req.signal,
      })
    )
  );

  // Merge the parts, dropping questions that came out twice.
  const seen = new Set<string>();
  const questions: AiGenerateResponse["questions"] = [];
  for (const r of results) {
    if ("error" in r) continue;
    for (const q of r.questions) {
      const key = q.question_text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");
      if (seen.has(key)) continue;
      seen.add(key);
      questions.push(q);
    }
  }
  if (questions.length === 0) {
    const firstError = results.find((r): r is { error: string; status: number } => "error" in r);
    return fail(firstError?.error ?? "ai_bad_output", firstError?.status ?? 502);
  }
  return NextResponse.json({
    questions,
    skipped: Math.max(0, params.count - questions.length),
  } satisfies AiGenerateResponse);
}

type CallResult = AiGenerateResponse | { error: string; status: number };

type CallOptions = {
  apiKey: string;
  model: string;
  messages: ReturnType<typeof buildMessages>;
  reasoning: boolean;
  label: string;
  /** Aborts when the admin closes the dialog, reloads or loses the connection. */
  clientSignal: AbortSignal;
};

function requestModel(o: CallOptions, signal: AbortSignal, disableReasoning: boolean) {
  return fetch(OPENROUTER_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${o.apiKey}`,
      "Content-Type": "application/json",
      "X-Title": "Classroom Quiz",
    },
    body: JSON.stringify({
      model: o.model,
      messages: o.messages,
      response_format: {
        type: "json_schema",
        json_schema: { name: "quiz", strict: true, schema: SCHEMA },
      },
      // Only providers that honour response_format, cheapest first. Prices for the
      // same model differ up to 12x between OpenRouter providers. No temperature:
      // several models (Claude, GPT) reject it, which would leave no provider.
      provider: { require_parameters: true, sort: "price" },
      ...(disableReasoning ? { reasoning: { enabled: false } } : {}),
      max_tokens: 16000,
    }),
    signal,
  });
}

async function callModel(o: CallOptions): Promise<CallResult> {
  const tag = `[generate-quiz ${o.label} ${o.model}]`;
  // Stop paying for tokens nobody will see: cancel on timeout or when the admin leaves.
  const signal = AbortSignal.any([o.clientSignal, AbortSignal.timeout(100_000)]);
  // fetch rejects with the signal's reason, which for a client disconnect is
  // Next.js's own error type, so check the signals rather than the error.
  const aborted = (): CallResult | null => {
    if (o.clientSignal.aborted) {
      console.info(tag, "admin left the page, AI request cancelled");
      return { error: "client_gone", status: 499 };
    }
    return signal.aborted ? { error: "ai_timeout", status: 504 } : null;
  };

  let res: Response;
  try {
    res = await requestModel(o, signal, !o.reasoning);
    // Some models cannot switch thinking off; then no provider matches. Retry with the model's default.
    if (!o.reasoning && (res.status === 400 || res.status === 404)) {
      console.warn(tag, `reasoning off rejected (${res.status}): ${(await res.text().catch(() => "")).slice(0, 200)}`);
      res = await requestModel(o, signal, false);
    }
  } catch (e) {
    const abortResult = aborted();
    if (abortResult) return abortResult;
    console.error(tag, "request failed:", e instanceof Error ? e.message : e);
    return { error: "ai_failed", status: 502 };
  }

  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    console.error(`${tag} OpenRouter ${res.status}: ${detail.slice(0, 500)}`);
    if (res.status === 401 || res.status === 403) return { error: "ai_auth", status: 502 };
    if (res.status === 402) return { error: "ai_no_credits", status: 502 };
    if (res.status === 404) return { error: "ai_model_unavailable", status: 502 };
    if (res.status === 429) return { error: "ai_rate_limited", status: 429 };
    return { error: "ai_failed", status: 502 };
  }

  // The timeout also covers reading the body, which is where long generations stall.
  let data: {
    choices?: { finish_reason?: string; message?: { content?: string | null } }[];
    error?: { message?: string };
    usage?: {
      prompt_tokens?: number;
      completion_tokens?: number;
      cost?: number;
      prompt_tokens_details?: { cached_tokens?: number };
      completion_tokens_details?: { reasoning_tokens?: number };
    };
  } | null;
  try {
    data = await res.json();
  } catch (e) {
    const abortResult = aborted();
    if (abortResult) return abortResult;
    console.error(tag, "reading response failed:", e instanceof Error ? e.message : e);
    data = null;
  }

  const u = data?.usage;
  if (u) {
    console.info(
      `${tag} tokens in=${u.prompt_tokens ?? "?"} (cached ${u.prompt_tokens_details?.cached_tokens ?? 0})` +
        ` out=${u.completion_tokens ?? "?"} (reasoning ${u.completion_tokens_details?.reasoning_tokens ?? 0})` +
        (u.cost !== undefined ? ` cost=$${u.cost}` : "")
    );
  }

  const choice = data?.choices?.[0];
  const result = normalizeAiQuestions(parseJson(choice?.message?.content ?? ""));
  if (result.questions.length === 0) {
    console.error(
      `${tag} unusable output (finish_reason=${choice?.finish_reason ?? "?"}): ` +
        (data?.error?.message ?? (choice?.message?.content ?? "").slice(0, 300))
    );
    return { error: "ai_bad_output", status: 502 };
  }
  return result;
}
