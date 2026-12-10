"use client";

import { createContext, useCallback, useContext, useMemo, useState } from "react";
import { Languages } from "lucide-react";
import { INTL_LOCALE, LANG_COOKIE, LANGS, META, type Lang } from "@/lib/i18n/config";
import { DICTS, type Dict } from "@/lib/i18n/dict";

type I18nCtx = { lang: Lang; t: Dict; locale: string; setLang: (l: Lang) => void };
const Ctx = createContext<I18nCtx | null>(null);

export function useI18n(): I18nCtx {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useI18n must be used inside <I18nProvider>");
  return ctx;
}

/** Translates an error code thrown by lib/ helpers; falls back to the raw message. */
export function errorText(t: Dict, e: unknown, fallback: string): string {
  const msg = e instanceof Error ? e.message : (e as { message?: string } | null)?.message;
  if (!msg) return fallback;
  return t.libErrors[msg] ?? msg;
}

export default function I18nProvider({ initialLang, children }: { initialLang: Lang; children: React.ReactNode }) {
  const [lang, setLangState] = useState<Lang>(initialLang);

  const setLang = useCallback((l: Lang) => {
    setLangState(l);
    document.cookie = `${LANG_COOKIE}=${l}; path=/; max-age=31536000; samesite=lax`;
    document.documentElement.lang = l;
    document.title = META[l].title;
  }, []);

  const value = useMemo(() => ({ lang, t: DICTS[lang], locale: INTL_LOCALE[lang], setLang }), [lang, setLang]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

/** UZ | EN toggle. `tone="dark"` for light backgrounds (admin), `"light"` for coloured ones. */
export function LanguageSwitcher({ tone = "light", className = "" }: { tone?: "light" | "dark"; className?: string }) {
  const { lang, setLang, t } = useI18n();
  const box = tone === "light" ? "bg-white/15 text-white" : "bg-white text-slate-500 shadow-sm";
  const active = tone === "light" ? "bg-white text-violet-800" : "bg-violet-600 text-white";
  return (
    <div role="group" aria-label={t.languageLabel} className={`flex items-center gap-1 rounded-2xl p-1 ${box} ${className}`}>
      <Languages className="mx-1 h-4 w-4 opacity-70" aria-hidden />
      {LANGS.map((l) => (
        <button
          key={l}
          type="button"
          onClick={() => setLang(l)}
          aria-pressed={lang === l}
          className={`rounded-xl px-2.5 py-1 text-sm font-extrabold uppercase transition ${
            lang === l ? active : "hover:bg-black/10"
          }`}
        >
          {l}
        </button>
      ))}
    </div>
  );
}
