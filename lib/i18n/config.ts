// Shared by server (root layout) and client code — keep this file free of "use client".

export const LANGS = ["uz", "en"] as const;
export type Lang = (typeof LANGS)[number];

export const DEFAULT_LANG: Lang = "uz";
export const LANG_COOKIE = "lang";

export function parseLang(value: string | undefined | null): Lang {
  return (LANGS as readonly string[]).includes(value ?? "") ? (value as Lang) : DEFAULT_LANG;
}

/** Locale for Intl / toLocaleString. */
export const INTL_LOCALE: Record<Lang, string> = { uz: "uz-Latn-UZ", en: "en-US" };

export const META: Record<Lang, { title: string; description: string }> = {
  uz: { title: "Sinf viktorinasi", description: "Sinf uchun jonli interaktiv viktorina" },
  en: { title: "Classroom Quiz", description: "Real-time interactive classroom quiz" },
};
