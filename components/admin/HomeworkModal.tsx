"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { BookOpenCheck, Loader2, X } from "lucide-react";
import type { Quiz } from "@/types/quiz";
import { useI18n } from "@/components/I18nProvider";
import { useAdmin } from "./AdminProvider";

/** "YYYY-MM-DDTHH:mm" in local time, the value format of <input type="datetime-local">. */
function toLocalInput(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** Default deadline: one week from now, on the hour. */
function defaultDeadline(): string {
  const d = new Date(Date.now() + 7 * 24 * 3600 * 1000);
  d.setMinutes(0, 0, 0);
  return toLocalInput(d);
}

/** Creates a homework session for a quiz and opens its progress page. */
export default function HomeworkModal({ quiz, onClose }: { quiz: Quiz; onClose: () => void }) {
  const { client } = useAdmin();
  const { t } = useI18n();
  const router = useRouter();
  const [deadline, setDeadline] = useState(defaultDeadline);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const closes = new Date(deadline);
    if (!deadline || Number.isNaN(closes.getTime()) || closes.getTime() <= Date.now()) return setError(t.homework.deadlinePast);
    setBusy(true);
    const { data, error: err } = await client
      .from("sessions")
      .insert({ quiz_id: quiz.id, mode: "homework", closes_at: closes.toISOString() })
      .select("id")
      .single();
    if (err) {
      setBusy(false);
      return setError(err.message);
    }
    router.push(`/host/${data.id}`);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4" onClick={onClose}>
      <form
        onSubmit={create}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-3xl bg-gradient-to-br from-violet-50 to-sky-50 p-6 text-slate-900 shadow-2xl"
      >
        <div className="mb-4 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-600 text-white">
            <BookOpenCheck className="h-6 w-6" />
          </div>
          <div className="min-w-0">
            <h2 className="text-xl font-extrabold">{t.homework.assignTitle}</h2>
            <p className="truncate text-sm font-bold text-slate-500">{quiz.title}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.common.close}
            className="ml-auto flex h-10 w-10 items-center justify-center rounded-xl bg-white text-slate-500 hover:text-slate-900"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <p className="mb-4 text-sm text-slate-600">{t.homework.assignText}</p>
        <label htmlFor="hw-deadline" className="mb-1 block font-extrabold">
          {t.homework.deadline}
        </label>
        <input
          id="hw-deadline"
          type="datetime-local"
          required
          value={deadline}
          min={toLocalInput(new Date())}
          onChange={(e) => setDeadline(e.target.value)}
          className="w-full rounded-2xl border-4 border-slate-100 bg-white px-4 py-3 text-lg font-bold outline-none focus:border-violet-400"
        />
        {error && <p className="mt-3 text-sm font-semibold text-answer-red">{error}</p>}
        <button
          disabled={busy}
          className="mt-5 flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-600 py-3 text-lg font-extrabold text-white shadow-[0_5px_0_0_#065f46] transition active:translate-y-1 active:shadow-none disabled:opacity-50"
        >
          {busy && <Loader2 className="h-5 w-5 animate-spin" />} {t.homework.create}
        </button>
      </form>
    </div>
  );
}
