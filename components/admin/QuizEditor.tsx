"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Loader2, Plus, Save, UploadCloud } from "lucide-react";
import { newDraft, uuid, validateDraft, type QuestionDraft } from "@/lib/quiz-utils";
import type { QuestionInsert } from "@/types/quiz";
import { useAdmin } from "./AdminProvider";
import ImportModal from "./ImportModal";
import QuestionCard from "./QuestionCard";

export default function QuizEditor({ quizId }: { quizId: string | null }) {
  const { client } = useAdmin();
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [questions, setQuestions] = useState<QuestionDraft[]>([]);
  const [loading, setLoading] = useState(quizId !== null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [showImport, setShowImport] = useState(false);

  useEffect(() => {
    if (!quizId) return setQuestions([newDraft()]);
    (async () => {
      const [quiz, qs] = await Promise.all([
        client.from("quizzes").select("*").eq("id", quizId).single(),
        client.from("questions").select("*").eq("quiz_id", quizId).order("order_index"),
      ]);
      if (quiz.error || qs.error) {
        setError(quiz.error?.message ?? qs.error?.message ?? "Failed to load quiz");
      } else {
        setTitle(quiz.data.title);
        setDescription(quiz.data.description ?? "");
        setQuestions(
          qs.data.map((q) => ({
            id: q.id,
            question_text: q.question_text,
            options: [...q.options],
            correct_option_index: q.correct_option_index,
            time_limit: q.time_limit,
          }))
        );
      }
      setLoading(false);
    })();
  }, [client, quizId]);

  function move(i: number, dir: -1 | 1) {
    const next = [...questions];
    [next[i], next[i + dir]] = [next[i + dir], next[i]];
    setQuestions(next);
  }

  async function save() {
    setError("");
    if (!title.trim()) return setError("Give your quiz a title.");
    if (questions.length === 0) return setError("Add at least one question.");
    const bad = questions.findIndex((q) => validateDraft(q).length > 0);
    if (bad >= 0) return setError(`Question ${bad + 1} needs fixing.`);

    setSaving(true);
    try {
      const id = quizId ?? uuid();
      const quizRow = { id, title: title.trim(), description: description.trim() || null };
      const { error: qErr } = await client.from("quizzes").upsert(quizRow);
      if (qErr) throw qErr;

      // Remove deleted questions (keeps ids of the rest so past answers survive).
      const keep = questions.map((q) => q.id);
      const del = client.from("questions").delete().eq("quiz_id", id);
      const { error: dErr } = await del.not("id", "in", `(${keep.join(",")})`);
      if (dErr) throw dErr;

      const rows: QuestionInsert[] = questions.map((q, i) => ({
        id: q.id,
        quiz_id: id,
        question_text: q.question_text.trim(),
        options: q.options.map((o) => o.trim()) as QuestionInsert["options"],
        correct_option_index: q.correct_option_index as QuestionInsert["correct_option_index"],
        time_limit: q.time_limit,
        order_index: i,
      }));
      const { error: uErr } = await client.from("questions").upsert(rows);
      if (uErr) throw uErr;

      router.push("/admin");
    } catch (e) {
      setError(e instanceof Error ? e.message : (e as { message?: string }).message ?? "Save failed");
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="h-10 w-10 animate-spin text-violet-600" />
      </div>
    );
  }

  return (
    <main className="mx-auto max-w-4xl p-4 pb-32 sm:p-8">
      <Link href="/admin" className="mb-4 inline-flex items-center gap-1 font-extrabold text-violet-700 hover:underline">
        <ArrowLeft className="h-5 w-5" /> All quizzes
      </Link>
      <h1 className="mb-5 text-3xl font-black">{quizId ? "Edit quiz" : "New quiz"}</h1>

      <div className="rounded-3xl bg-white p-5 shadow-sm">
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Quiz title"
          className="w-full rounded-2xl border-4 border-slate-100 bg-slate-50 px-4 py-3 text-xl font-extrabold outline-none focus:border-violet-400"
        />
        <input
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Description (optional)"
          className="mt-3 w-full rounded-2xl border-4 border-slate-100 bg-slate-50 px-4 py-2.5 font-semibold outline-none focus:border-violet-400"
        />
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-3">
        <h2 className="text-xl font-black">Questions ({questions.length})</h2>
        <button
          onClick={() => setShowImport(true)}
          className="ml-auto flex items-center gap-2 rounded-2xl bg-answer-blue px-4 py-2.5 font-extrabold text-white shadow-[0_5px_0_0_#0d4c96] transition active:translate-y-1 active:shadow-none"
        >
          <UploadCloud className="h-5 w-5" /> Import from file
        </button>
      </div>

      <div className="mt-4 space-y-5">
        {questions.map((q, i) => (
          <QuestionCard
            key={q.id}
            index={i}
            total={questions.length}
            q={q}
            onChange={(nq) => setQuestions(questions.map((p) => (p.id === q.id ? nq : p)))}
            onRemove={() => setQuestions(questions.filter((p) => p.id !== q.id))}
            onMove={(dir) => move(i, dir)}
          />
        ))}
      </div>

      <button
        onClick={() => setQuestions([...questions, newDraft()])}
        className="mt-5 flex w-full items-center justify-center gap-2 rounded-3xl border-4 border-dashed border-violet-300 py-4 text-lg font-extrabold text-violet-700 hover:bg-violet-50"
      >
        <Plus className="h-6 w-6" /> Add question
      </button>

      <div className="fixed inset-x-0 bottom-0 z-40 border-t-4 border-white bg-white/90 p-3 backdrop-blur">
        <div className="mx-auto flex max-w-4xl items-center gap-3">
          <p className="min-w-0 flex-1 truncate text-sm font-bold text-answer-red">{error}</p>
          <button
            onClick={save}
            disabled={saving}
            className="flex items-center gap-2 rounded-2xl bg-answer-green px-6 py-3 text-lg font-extrabold text-white shadow-[0_5px_0_0_#1b6008] transition active:translate-y-1 active:shadow-none disabled:opacity-50"
          >
            {saving ? <Loader2 className="h-5 w-5 animate-spin" /> : <Save className="h-5 w-5" />} Save quiz
          </button>
        </div>
      </div>

      {showImport && (
        <ImportModal
          onClose={() => setShowImport(false)}
          onImport={(imported) => {
            // Replace the lone empty starter question instead of keeping it.
            const base = questions.filter((q) => q.question_text.trim() || q.options.some((o) => o.trim()));
            setQuestions([...base, ...imported]);
          }}
        />
      )}
    </main>
  );
}
