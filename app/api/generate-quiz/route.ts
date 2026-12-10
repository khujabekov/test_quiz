import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import {
  AI_DIFFICULTIES,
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
const DEFAULT_MODEL = "deepseek/deepseek-v4.1-flash-1017";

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
    topic: str(b.topic),
    grade: str(b.grade),
    count: Number(b.count),
    difficulty: b.difficulty as AiGenerateRequest["difficulty"],
    language: b.language as AiGenerateRequest["language"],
    sourceText: str(b.sourceText),
  };
  if (!req.topic && !req.sourceText) return null;
  if (req.topic.length > AI_MAX_TOPIC_CHARS || req.grade.length > 100) return null;
  if (req.sourceText.length > AI_MAX_SOURCE_CHARS) return null;
  if (!Number.isInteger(req.count) || req.count < 1 || req.count > AI_MAX_QUESTIONS) return null;
  if (!AI_DIFFICULTIES.includes(req.difficulty)) return null;
  if (!(req.language in AI_LANGUAGES)) return null;
  return req;
}

const SCHEMA = {
  type: "object",
  properties: {
    questions: {
      type: "array",
      items: {
        type: "object",
        properties: {
          question_text: { type: "string" },
          options: { type: "array", items: { type: "string" } },
          correct_option_index: { type: "integer" },
        },
        required: ["question_text", "options", "correct_option_index"],
        additionalProperties: false,
      },
    },
  },
  required: ["questions"],
  additionalProperties: false,
};

/** One model call writes at most this many questions; bigger requests run in parallel parts. */
const QUESTIONS_PER_CALL = 8;

function buildMessages(req: AiGenerateRequest, count: number, part: number, parts: number) {
  const system = [
    "You write multiple-choice quiz questions for a live classroom game.",
    "Rules for every question:",
    "- Exactly 4 answer options, exactly one of them correct. correct_option_index is the 0-based index of the correct option.",
    "- Wrong options must be plausible but clearly wrong for someone who knows the material.",
    "- Never use options like \"All of the above\", \"None of the above\" or \"A and B\": the options are shuffled later.",
    "- Question text at most 200 characters, each option at most 80 characters. No numbering, no A)/B) prefixes.",
    "- Facts must be accurate. If you are not sure a fact is correct, write a different question.",
    "- No two questions may ask the same thing.",
    'Reply with JSON only: {"questions": [{"question_text": "...", "options": ["...", "...", "...", "..."], "correct_option_index": 0}]}',
  ].join("\n");

  const lines = [
    `Write exactly ${count} questions.`,
    req.topic && `Topic: ${req.topic}`,
    req.grade && `Students: ${req.grade}`,
    `Difficulty: ${req.difficulty}`,
    `Language of questions and options: ${AI_LANGUAGES[req.language]}`,
  ];
  if (parts > 1) {
    lines.push(
      `This is part ${part} of ${parts} of one quiz; the other parts are written separately.`,
      req.sourceText
        ? `Split the lesson text into ${parts} consecutive sections and ask only about section ${part}.`
        : `Split the topic into ${parts} different sub-areas and ask only about sub-area ${part}, so the parts do not overlap.`
    );
  }
  if (req.sourceText) {
    lines.push(
      "Base every question only on the lesson text below; do not ask about anything it does not cover.",
      "<lesson_text>",
      req.sourceText,
      "</lesson_text>"
    );
  }
  return [
    { role: "system", content: system },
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

  const parts = Math.ceil(params.count / QUESTIONS_PER_CALL);
  const sizes = Array.from({ length: parts }, (_, i) =>
    Math.floor(params.count / parts) + (i < params.count % parts ? 1 : 0)
  );
  const results = await Promise.all(sizes.map((n, i) => callModel(apiKey, params, n, i + 1, parts)));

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

const isTimeout = (e: unknown) => e instanceof Error && (e.name === "TimeoutError" || e.name === "AbortError");

type CallResult = AiGenerateResponse | { error: string; status: number };

async function callModel(
  apiKey: string,
  params: AiGenerateRequest,
  count: number,
  part: number,
  parts: number
): Promise<CallResult> {
  const tag = `[generate-quiz ${part}/${parts}]`;
  let res: Response;
  try {
    res = await fetch(OPENROUTER_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "X-Title": "Classroom Quiz",
      },
      body: JSON.stringify({
        model: process.env.OPENROUTER_MODEL || DEFAULT_MODEL,
        messages: buildMessages(params, count, part, parts),
        response_format: {
          type: "json_schema",
          json_schema: { name: "quiz", strict: true, schema: SCHEMA },
        },
        // Only route to providers that actually honour response_format.
        provider: { require_parameters: true },
        temperature: 0.7,
        max_tokens: 16000,
      }),
      signal: AbortSignal.timeout(100_000),
    });
  } catch (e) {
    console.error(tag, "request failed:", e instanceof Error ? e.message : e);
    return isTimeout(e) ? { error: "ai_timeout", status: 504 } : { error: "ai_failed", status: 502 };
  }

  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    console.error(`${tag} OpenRouter ${res.status}: ${detail.slice(0, 500)}`);
    if (res.status === 401 || res.status === 403) return { error: "ai_auth", status: 502 };
    if (res.status === 402) return { error: "ai_no_credits", status: 502 };
    if (res.status === 429) return { error: "ai_rate_limited", status: 429 };
    return { error: "ai_failed", status: 502 };
  }

  // The timeout also covers reading the body, which is where long generations stall.
  let data: {
    choices?: { finish_reason?: string; message?: { content?: string | null } }[];
    error?: { message?: string };
  } | null;
  try {
    data = await res.json();
  } catch (e) {
    console.error(tag, "reading response failed:", e instanceof Error ? e.message : e);
    if (isTimeout(e)) return { error: "ai_timeout", status: 504 };
    data = null;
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
