"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BookOpenCheck, Copy, History, ListChecks, Loader2, LogOut, Pencil, Play, Plus, Search, Trash2 } from "lucide-react";
import { uuid } from "@/lib/quiz-utils";
import type { Quiz } from "@/types/quiz";
import { LanguageSwitcher, useI18n } from "@/components/I18nProvider";
import { useAdmin } from "./AdminProvider";
import HomeworkModal from "./HomeworkModal";
import { OPTION_STYLES } from "./option-styles";

export default function QuizList() {
  const { client, logout } = useAdmin();
  const router = useRouter();
  const { t } = useI18n();
  const [quizzes, setQuizzes] = useState<Quiz[] | null>(null);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [homeworkFor, setHomeworkFor] = useState<Quiz | null>(null);

  const shown = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!quizzes || !term) return quizzes;
    return quizzes.filter((q) => `${q.title} ${q.description ?? ""}`.toLowerCase().includes(term));
  }, [quizzes, search]);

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

  /** Copies the quiz and all its questions (images included) as "… (copy)". */
  async function duplicate(quiz: Quiz) {
    setBusyId(quiz.id);
    setError("");
    try {
      const { data: qs, error: qErr } = await client
        .from("questions")
        .select("*")
        .eq("quiz_id", quiz.id)
        .order("order_index");
      if (qErr) throw qErr;
      const id = uuid();
      const { error: zErr } = await client
        .from("quizzes")
        .insert({ id, title: `${quiz.title}${t.list.copySuffix}`, description: quiz.description });
      if (zErr) throw zErr;
      if (qs.length) {
        const { error: iErr } = await client.from("questions").insert(
          qs.map((q) => ({
            quiz_id: id,
            question_type: q.question_type,
            question_text: q.question_text,
            options: q.options,
            correct_options: q.correct_options,
            time_limit: q.time_limit,
            order_index: q.order_index,
            image_url: q.image_url,
          }))
        );
        if (iErr) {
          await client.from("quizzes").delete().eq("id", id); // don't leave an empty copy behind
          throw iErr;
        }
      }
      await load();
    } catch (e) {
      setError((e as { message?: string }).message ?? t.list.copyFailed);
    }
    setBusyId(null);
  }

  async function remove(quiz: Quiz) {
    if (!confirm(t.list.confirmDelete(quiz.title))) return;
    setBusyId(quiz.id);
    const { error } = await client.from("quizzes").delete().eq("id", quiz.id);
    setBusyId(null);
    if (error) return setError(error.message.includes("quiz_is_live") ? t.editor.quizIsLive : error.message);
    load();
  }

  return (
    <main className="mx-auto max-w-5xl p-4 sm:p-8">
      <header className="mb-8 flex flex-wrap items-center gap-3">
        <h1 className="text-3xl font-black sm:text-4xl">{t.list.title}</h1>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <LanguageSwitcher tone="dark" />
          <Link
            href="/admin/sessions"
            title={t.list.historyTitle}
            className="flex items-center gap-2 rounded-2xl bg-white px-4 py-3 font-extrabold text-violet-700 shadow-sm hover:bg-violet-50"
          >
            <History className="h-5 w-5" /> <span className="hidden sm:inline">{t.list.history}</span>
          </Link>
          <Link
            href="/admin/quiz/new"
            className="flex items-center gap-2 rounded-2xl bg-answer-green px-5 py-3 font-extrabold text-white shadow-[0_5px_0_0_#1b6008] transition active:translate-y-1 active:shadow-none"
          >
            <Plus className="h-5 w-5" /> {t.list.newQuiz}
          </Link>
          <button
            onClick={logout}
            title={t.list.logout}
            aria-label={t.list.logout}
            className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-slate-500 hover:text-slate-900"
          >
            <LogOut className="h-5 w-5" />
          </button>
        </div>
      </header>

      {quizzes && quizzes.length > 3 && (
        <label className="mb-5 flex items-center gap-2 rounded-2xl bg-white px-4 py-3 shadow-sm focus-within:ring-4 focus-within:ring-violet-200">
          <Search className="h-5 w-5 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t.list.search}
            className="w-full bg-transparent font-semibold outline-none"
          />
        </label>
      )}

      {error && <p className="mb-4 rounded-2xl bg-red-50 px-4 py-3 font-bold text-answer-red">{error}</p>}

      {quizzes === null && !error && <Loader2 className="mx-auto h-10 w-10 animate-spin text-violet-600" />}

      {quizzes?.length === 0 && (
        <div className="rounded-3xl bg-white p-10 text-center">
          <p className="text-xl font-extrabold">{t.list.emptyTitle}</p>
          <p className="mt-1 text-slate-500">{t.list.emptyText}</p>
        </div>
      )}

      {quizzes && quizzes.length > 0 && shown?.length === 0 && (
        <p className="rounded-3xl bg-white p-8 text-center font-bold text-slate-500">{t.list.noMatch(search)}</p>
      )}

      <div className="grid gap-5 sm:grid-cols-2">
        {shown?.map((quiz, i) => {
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
                  <ListChecks className={`h-4 w-4 ${style.text}`} /> {t.common.questionCount(n)}
                </p>
                <div className="mt-4 flex gap-2">
                  <button
                    onClick={() => startSession(quiz)}
                    disabled={busy || n === 0}
                    title={n === 0 ? t.list.addFirst : t.list.startTitle}
                    className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-violet-600 py-2.5 font-extrabold text-white shadow-[0_4px_0_0_#4c1d95] transition active:translate-y-1 active:shadow-none disabled:opacity-40"
                  >
                    {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : <Play className="h-5 w-5 fill-white" />}
                    {t.list.start}
                  </button>
                  <button
                    onClick={() => setHomeworkFor(quiz)}
                    disabled={busy || n === 0}
                    aria-label={t.homework.assignTitle}
                    title={n === 0 ? t.list.addFirst : t.homework.assignTitle}
                    className="flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700 hover:bg-emerald-200 disabled:opacity-40"
                  >
                    <BookOpenCheck className="h-5 w-5" />
                  </button>
                  <Link
                    href={`/admin/quiz/${quiz.id}`}
                    aria-label={t.list.edit}
                    title={t.list.edit}
                    className="flex h-11 w-11 items-center justify-center rounded-2xl bg-sky-100 text-answer-blue hover:bg-sky-200"
                  >
                    <Pencil className="h-5 w-5" />
                  </Link>
                  <button
                    onClick={() => duplicate(quiz)}
                    disabled={busy}
                    aria-label={t.list.duplicate}
                    title={t.list.duplicate}
                    className="flex h-11 w-11 items-center justify-center rounded-2xl bg-violet-100 text-violet-700 hover:bg-violet-200 disabled:opacity-40"
                  >
                    <Copy className="h-5 w-5" />
                  </button>
                  <Link
                    href={`/admin/sessions?quiz=${quiz.id}`}
                    aria-label={t.list.pastSessions}
                    title={t.list.pastSessions}
                    className="flex h-11 w-11 items-center justify-center rounded-2xl bg-amber-100 text-amber-700 hover:bg-amber-200"
                  >
                    <History className="h-5 w-5" />
                  </Link>
                  <button
                    onClick={() => remove(quiz)}
                    disabled={busy}
                    aria-label={t.list.delete}
                    title={t.list.delete}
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
      {homeworkFor && <HomeworkModal quiz={homeworkFor} onClose={() => setHomeworkFor(null)} />}
    </main>
  );
}
