"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Gamepad2 } from "lucide-react";
import { LanguageSwitcher, useI18n } from "@/components/I18nProvider";

export default function Home() {
  const router = useRouter();
  const [pin, setPin] = useState("");
  const { t } = useI18n();
  return (
    <main className="relative flex min-h-dvh flex-col items-center justify-center gap-6 bg-gradient-to-b from-violet-600 to-fuchsia-700 p-6">
      <LanguageSwitcher className="absolute right-4 top-4" />
      <Gamepad2 className="h-20 w-20" />
      <h1 className="text-center text-5xl font-black">{t.home.title}</h1>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          router.push(`/play?pin=${pin}`);
        }}
        className="flex w-full max-w-xs flex-col gap-3"
      >
        <input
          inputMode="numeric"
          maxLength={6}
          value={pin}
          onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))}
          placeholder={t.home.pinPlaceholder}
          className="rounded-2xl px-4 py-4 text-center text-3xl font-black tracking-widest text-slate-900 outline-none"
        />
        <button
          disabled={pin.length !== 6}
          className="rounded-2xl bg-emerald-500 py-4 text-2xl font-black shadow-[0_6px_0_0_#047857] active:translate-y-1.5 active:shadow-none disabled:opacity-50"
        >
          {t.home.enter}
        </button>
      </form>
      <Link href="/admin" className="text-sm font-bold text-white/70 underline">
        {t.home.teacherLogin}
      </Link>
    </main>
  );
}
