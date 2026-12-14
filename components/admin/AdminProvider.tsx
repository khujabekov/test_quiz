"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { Loader2, Lock } from "lucide-react";
import { createAdminClient, MIN_ADMIN_PIN_LENGTH, verifyAdminPin, type AppSupabaseClient } from "@/lib/supabase";
import { LanguageSwitcher, useI18n } from "@/components/I18nProvider";

type AdminCtx = { client: AppSupabaseClient; pin: string; logout: () => void };
const Ctx = createContext<AdminCtx | null>(null);
const STORAGE_KEY = "quiz_admin_pin";

export function useAdmin(): AdminCtx {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useAdmin must be used inside <AdminProvider>");
  return ctx;
}

export default function AdminProvider({ children }: { children: React.ReactNode }) {
  const [pin, setPin] = useState<string | null>(null);
  const [booting, setBooting] = useState(true);
  const [input, setInput] = useState("");
  const [error, setError] = useState("");
  const [checking, setChecking] = useState(false);
  const { t } = useI18n();

  // Restore a PIN remembered for this browser tab.
  useEffect(() => {
    const stored = sessionStorage.getItem(STORAGE_KEY);
    if (!stored) return setBooting(false);
    verifyAdminPin(stored)
      .then((ok) => ok && setPin(stored))
      .finally(() => setBooting(false));
  }, []);

  const client = useMemo(() => (pin ? createAdminClient(pin) : null), [pin]);

  const logout = useCallback(() => {
    sessionStorage.removeItem(STORAGE_KEY);
    setPin(null);
    setInput("");
  }, []);

  async function login(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    // The only check is the database's: the PIN is never shipped in the JS bundle.
    // The database also rejects PINs shorter than MIN_ADMIN_PIN_LENGTH.
    if (input.length < MIN_ADMIN_PIN_LENGTH) return setError(t.login.tooShort(MIN_ADMIN_PIN_LENGTH));
    setChecking(true);
    const ok = await verifyAdminPin(input);
    setChecking(false);
    if (!ok) return setError(t.login.wrongPin);
    sessionStorage.setItem(STORAGE_KEY, input);
    setPin(input);
  }

  if (booting) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="h-10 w-10 animate-spin text-violet-600" />
      </div>
    );
  }

  if (!client || !pin) {
    return (
      <div className="relative flex min-h-screen items-center justify-center p-4">
        <LanguageSwitcher tone="dark" className="absolute right-4 top-4" />
        <form
          onSubmit={login}
          className="w-full max-w-sm rounded-3xl border-4 border-white bg-white p-8 text-center shadow-[0_8px_0_0_#6d28d9]"
        >
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-violet-600 text-white">
            <Lock className="h-8 w-8" />
          </div>
          <h1 className="text-2xl font-extrabold">{t.login.title}</h1>
          <p className="mb-5 mt-1 text-sm text-slate-500">{t.login.subtitle}</p>
          <input
            type="password"
            autoFocus
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={t.login.placeholder}
            className="w-full rounded-2xl border-4 border-slate-200 px-4 py-3 text-center text-2xl font-bold tracking-widest outline-none focus:border-violet-500"
          />
          {error && <p className="mt-3 text-sm font-semibold text-answer-red">{error}</p>}
          <button
            disabled={!input || checking}
            className="mt-5 flex w-full items-center justify-center gap-2 rounded-2xl bg-violet-600 py-3 text-lg font-extrabold text-white shadow-[0_5px_0_0_#4c1d95] transition active:translate-y-1 active:shadow-none disabled:opacity-50"
          >
            {checking && <Loader2 className="h-5 w-5 animate-spin" />} {t.login.submit}
          </button>
        </form>
      </div>
    );
  }

  return <Ctx.Provider value={{ client, pin, logout }}>{children}</Ctx.Provider>;
}
