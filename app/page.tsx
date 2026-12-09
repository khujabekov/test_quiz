"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Gamepad2 } from "lucide-react";

export default function Home() {
  const router = useRouter();
  const [pin, setPin] = useState("");
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-6 bg-gradient-to-b from-violet-600 to-fuchsia-700 p-6">
      <Gamepad2 className="h-20 w-20" />
      <h1 className="text-5xl font-black">Classroom Quiz</h1>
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
          placeholder="Game PIN"
          className="rounded-2xl px-4 py-4 text-center text-3xl font-black tracking-widest text-slate-900 outline-none"
        />
        <button
          disabled={pin.length !== 6}
          className="rounded-2xl bg-emerald-500 py-4 text-2xl font-black shadow-[0_6px_0_0_#047857] active:translate-y-1.5 active:shadow-none disabled:opacity-50"
        >
          Enter
        </button>
      </form>
      <Link href="/admin" className="text-sm font-bold text-white/70 underline">
        Teacher login
      </Link>
    </main>
  );
}
