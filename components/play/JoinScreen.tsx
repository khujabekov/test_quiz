"use client";

import { useState } from "react";
import { Loader2, Lock } from "lucide-react";
import { supabase } from "@/lib/supabase";
import type { Participant, Session } from "@/types/quiz";
import { LanguageSwitcher, useI18n } from "@/components/I18nProvider";

export default function JoinScreen({
  lockedPin,
  onJoined,
}: {
  lockedPin: string | null;
  onJoined: (session: Session, participant: Participant) => void;
}) {
  const { t } = useI18n();
  const [pin, setPin] = useState(lockedPin ?? "");
  const [nickname, setNickname] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function join(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const name = nickname.trim().replace(/\s+/g, " ");
    if (!name) return setError(t.play.needNickname);
    setBusy(true);

    const { data: session } = await supabase.from("sessions").select("*").eq("pin_code", pin).maybeSingle();
    if (!session) {
      setBusy(false);
      return setError(t.play.notFound);
    }
    if (session.status === "finished") {
      setBusy(false);
      return setError(t.play.alreadyFinished);
    }

    const { data: participant, error: err } = await supabase
      .from("participants")
      .insert({ session_id: session.id, nickname: name })
      .select()
      .single();
    setBusy(false);

    if (err) {
      return setError(
        err.code === "23505" ? t.play.nicknameTaken : t.play.joinFailed
      );
    }
    onJoined(session, participant);
  }

  return (
    <main className="relative flex min-h-dvh flex-col items-center justify-center p-6">
      <LanguageSwitcher className="absolute right-4 top-4" />
      <h1 className="mb-8 text-center text-5xl font-black drop-shadow">{t.play.title}</h1>
      <form onSubmit={join} className="w-full max-w-sm space-y-4">
        {lockedPin ? (
          <div className="flex items-center justify-center gap-3 rounded-2xl bg-black/25 py-3">
            <Lock className="h-5 w-5 text-white/70" />
            <span className="font-mono text-3xl font-black tracking-[0.25em]">{lockedPin}</span>
          </div>
        ) : (
          <input
            inputMode="numeric"
            autoComplete="off"
            maxLength={6}
            value={pin}
            onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))}
            placeholder={t.play.pinPlaceholder}
            className="w-full rounded-2xl px-4 py-4 text-center text-3xl font-black tracking-widest text-slate-900 outline-none"
          />
        )}
        <input
          autoFocus={!!lockedPin}
          maxLength={20}
          autoComplete="off"
          value={nickname}
          onChange={(e) => setNickname(e.target.value)}
          placeholder={t.play.nickname}
          className="w-full rounded-2xl px-4 py-5 text-center text-3xl font-black text-slate-900 outline-none placeholder:text-slate-300"
        />
        {error && <p className="rounded-2xl bg-red-500 px-4 py-3 text-center text-lg font-bold">{error}</p>}
        <button
          disabled={busy || pin.length !== 6 || !nickname.trim()}
          className="flex w-full items-center justify-center gap-3 rounded-2xl bg-emerald-500 py-5 text-3xl font-black shadow-[0_8px_0_0_#047857] transition active:translate-y-2 active:shadow-none disabled:opacity-50"
        >
          {busy && <Loader2 className="h-7 w-7 animate-spin" />} {t.play.title}
        </button>
      </form>
    </main>
  );
}
