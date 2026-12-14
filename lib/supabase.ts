import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/quiz";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error(
    "Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY. Copy .env.example to .env.local and fill them in."
  );
}

export type AppSupabaseClient = SupabaseClient<Database>;

const baseOptions = {
  auth: { persistSession: false, autoRefreshToken: false },
  realtime: { params: { eventsPerSecond: 20 } },
} as const;

/** Public client for students: join, listen in realtime, submit answers. */
export const supabase: AppSupabaseClient = createClient<Database>(
  supabaseUrl,
  supabaseAnonKey,
  baseOptions
);

/**
 * Teacher client. Sends the PIN as `x-admin-pin`, which the database's
 * `is_admin()` function checks before allowing quiz/question/session writes.
 */
export function createAdminClient(pin: string): AppSupabaseClient {
  return createClient<Database>(supabaseUrl!, supabaseAnonKey!, {
    ...baseOptions,
    global: { headers: { "x-admin-pin": pin } },
  });
}

/** Must match is_admin() in supabase/migrations/007_security.sql. */
export const MIN_ADMIN_PIN_LENGTH = 10;

/** Asks the database whether this PIN is the teacher PIN. */
export async function verifyAdminPin(pin: string): Promise<boolean> {
  const { data, error } = await createAdminClient(pin).rpc("check_admin");
  return !error && data === true;
}

/** Thrown by submitAnswer; `code` is the API error (already_answered, time_is_up, …). */
export class SubmitError extends Error {
  constructor(public code: string) {
    super(code);
  }
}

/** Sends the answer through /api/submit-answer (validated; scoring happens in the database). */
export async function submitAnswer(
  participantId: string,
  secret: string,
  answer: { options: number[] | null; text: string | null }
): Promise<void> {
  let res: Response;
  try {
    res = await fetch("/api/submit-answer", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ participantId, secret, options: answer.options, text: answer.text }),
    });
  } catch {
    throw new SubmitError("network");
  }
  if (!res.ok) {
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    throw new SubmitError(data.error ?? "server_error");
  }
}
