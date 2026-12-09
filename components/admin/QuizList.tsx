"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ListChecks, Loader2, LogOut, Pencil, Play, Plus, Trash2 } from "lucide-react";
import type { Quiz } from "@/types/quiz";
import { useAdmin } from "./AdminProvider";
import { OPTION_STYLES } from "./option-styles";

export default function QuizList() {
  const { client, logout } = useAdmin();
  const router = useRouter();
  const [quizzes, setQuizzes] = useState<Quiz[] | null>(null);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    const [qz, qs] = await Promise.all([
      client.from("quizzes").select("*").order("created_at", { ascending: false }),
      client.from("questions").select("quiz_id"),
    ]);
    if (qz.error || qs.error) return setError((qz.error ?? qs.error)!.message);
    const c: Record<string, number> = {};
    qs.data.forEach((r) => (c[r.quiz_id] = (c[r.quiz_id] ?? 0) + 1));
    setCounts(c);
    setQuizzes(qz.data);
  }, [client]);

  useEffect(() => {
    load();
  }, [load]);

  async function startSession(quiz: Quiz) {
    setBusyId(quiz.id);
    setError("");
    const { data, error } = await client.from("sessions").insert({ quiz_id: quiz.id }).select().single();
    if (error) {
      setBusyId(null);
      return setError(error.message);
    }
    router.push(`/host/${data.id}`);
  }

  async function remove(quiz: Quiz) {
    if (!confirm(`Delete "${quiz.title}" and all its questions and past sessions? This cannot be undone.`)) return;
    setBusyId(quiz.id);
    const { error } = await client.from("quizzes").delete().eq("id", quiz.id);
    setBusyId(null);
    if (error) return setError(error.message);
    load();
  }

  return (
    <main className="mx-auto max-w-5xl p-4 sm:p-8">
      <header className="mb-8 flex flex-wrap items-center gap-3">
        <h1 className="text-3xl font-black sm:text-4xl">My quizzes</h1>
        <div className="ml-auto flex gap-2">
          <Link
            href="/admin/quiz/new"
            className="flex items-center gap-2 rounded-2xl bg-answer-green px-5 py-3 font-extrabold text-white shadow-[0_5px_0_0_#1b6008] transition active:translate-y-1 active:shadow-none"
          >
            <Plus className="h-5 w-5" /> New quiz
          </Link>
          <button
            onClick={logout}
            title="Log out"
            aria-label="Log out"
            className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-slate-500 hover:text-slate-900"
          >
            <LogOut className="h-5 w-5" />
          </button>
        </div>
      </header>

      {error && <p className="mb-4 rounded-2xl bg-red-50 px-4 py-3 font-bold text-answer-red">{error}</p>}

      {quizzes === null && !error && <Loader2 className="mx-auto h-10 w-10 animate-spin text-violet-600" />}

      {quizzes?.length === 0 && (
        <div className="rounded-3xl bg-white p-10 text-center">
          <p className="text-xl font-extrabold">No quizzes yet</p>
          <p className="mt-1 text-slate-500">Create one by hand or import a .docx, .xlsx or .txt file.</p>
        </div>
      )}

      <div className="grid gap-5 sm:grid-cols-2">
        {quizzes?.map((quiz, i) => {
          const n = counts[quiz.id] ?? 0;
          const style = OPTION_STYLES[i % 4];
          const busy = busyId === quiz.id;
          return (
            <article key={quiz.id} className="overflow-hidden rounded-3xl bg-white shadow-sm">
              <div className={`h-3 ${style.bg}`} />
              <div className="p-5">
                <h2 className="truncate text-xl font-black">{quiz.title}</h2>
                <p className="mt-1 line-clamp-2 min-h-[2.5rem] text-sm text-slate-500">{quiz.description}</p>
                <p className="mt-2 flex items-center gap-1.5 text-sm font-extrabold text-slate-600">
                  <ListChecks className={`h-4 w-4 ${style.text}`} /> {n} question{n === 1 ? "" : "s"}
                </p>
                <div className="mt-4 flex gap-2">
                  <button
                    onClick={() => startSession(quiz)}
                    disabled={busy || n === 0}
                    title={n === 0 ? "Add questions first" : "Start live session"}
                    className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-violet-600 py-2.5 font-extrabold text-white shadow-[0_4px_0_0_#4c1d95] transition active:translate-y-1 active:shadow-none disabled:opacity-40"
                  >
                    {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : <Play className="h-5 w-5 fill-white" />}
                    Start Live Session
                  </button>
                  <Link
                    href={`/admin/quiz/${quiz.id}`}
                    aria-label="Edit"
                    title="Edit"
                    className="flex h-11 w-11 items-center justify-center rounded-2xl bg-sky-100 text-answer-blue hover:bg-sky-200"
                  >
                    <Pencil className="h-5 w-5" />
                  </Link>
                  <button
                    onClick={() => remove(quiz)}
                    disabled={busy}
                    aria-label="Delete"
                    title="Delete"
                    className="flex h-11 w-11 items-center justify-center rounded-2xl bg-red-100 text-answer-red hover:bg-red-200 disabled:opacity-40"
                  >
                    <Trash2 className="h-5 w-5" />
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </main>
  );
}
