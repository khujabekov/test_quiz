import { NextResponse } from "next/server";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

export const dynamic = "force-dynamic";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// DB error message -> HTTP status
const ERRORS: Record<string, [number, string]> = {
  already_answered: [409, "already_answered"],
  time_is_up: [410, "time_is_up"],
  question_not_active: [410, "question_not_active"],
  session_finished: [410, "session_finished"],
  participant_not_found: [404, "participant_not_found"],
  invalid_option: [400, "invalid_option"],
  invalid_answer: [400, "invalid_answer"],
};

// One client per server instance instead of one per request (30 students tap at once).
let client: SupabaseClient | null = null;
function getClient(): SupabaseClient | null {
  if (client) return client;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  return client;
}

const MAX_TEXT = 80; // same limit as answers.text_answer (migration 008)

/**
 * Validates the payload, then calls the submit_answer() database function, which
 * does the real work (timing, correctness, scoring) with the correct answer that
 * never leaves the database. The response deliberately contains NO correctness or
 * points: the student only learns the outcome when the host reveals the result.
 */
export async function POST(req: Request) {
  let body: { participantId?: unknown; secret?: unknown; options?: unknown; text?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }
  const { participantId, secret, options, text } = body;
  const validOptions =
    options === null ||
    options === undefined ||
    (Array.isArray(options) &&
      options.length >= 1 &&
      options.length <= 4 &&
      options.every((i) => Number.isInteger(i) && i >= 0 && i <= 3));
  const validText = text === null || text === undefined || (typeof text === "string" && text.length <= MAX_TEXT);
  if (
    typeof participantId !== "string" ||
    !UUID_RE.test(participantId) ||
    typeof secret !== "string" ||
    !UUID_RE.test(secret) ||
    !validOptions ||
    !validText ||
    (options == null && (typeof text !== "string" || !text.trim()))
  ) {
    return NextResponse.json({ error: "invalid_payload" }, { status: 400 });
  }

  const supabase = getClient();
  if (!supabase) return NextResponse.json({ error: "server_misconfigured" }, { status: 500 });

  const { error } = await supabase.rpc("submit_answer", {
    p_participant_id: participantId,
    p_secret: secret,
    p_options: (options as number[] | null | undefined) ?? null,
    p_text: (text as string | null | undefined) ?? null,
  });

  if (error) {
    const hit = Object.keys(ERRORS).find((k) => error.message.includes(k));
    if (hit) return NextResponse.json({ error: ERRORS[hit][1] }, { status: ERRORS[hit][0] });
    return NextResponse.json({ error: "server_error" }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
