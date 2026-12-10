"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Reorder, useDragControls } from "framer-motion";
import { ArrowLeft, ChevronsDownUp, ChevronsUpDown, Clock, Loader2, Plus, Save, Sparkles, UploadCloud } from "lucide-react";
import { TIME_OPTIONS, newDraft, uuid, validateDraft, type QuestionDraft } from "@/lib/quiz-utils";
import type { QuestionInsert } from "@/types/quiz";
import { useI18n } from "@/components/I18nProvider";
import { useAdmin } from "./AdminProvider";
import AiGenerateModal from "./AiGenerateModal";
import ImportModal from "./ImportModal";
import QuestionCard from "./QuestionCard";

type Snapshot = { title: string; description: string; questions: QuestionDraft[] };

/** Stable handlers keyed by question id, so QuestionCard's memo holds while typing elsewhere. */
type CardActions = {
  toggle: (id: string) => void;
  change: (q: QuestionDraft) => void;
  remove: (id: string) => void;
  duplicate: (id: string) => void;
  addNext: (id: string) => void;
};

function SortableQuestion({
  q,
  index,
  total,
  open,
  autoFocus,
  actions,
}: {
  q: QuestionDraft;
  index: number;
  total: number;
  open: boolean;
  autoFocus: boolean;
  actions: CardActions;
}) {
  const controls = useDragControls();
  const id = q.id;
  const dragHandleProps = useMemo(
    () => ({ onPointerDown: (e: React.PointerEvent) => controls.start(e) }),
    [controls]
  );
  const onToggle = useCallback(() => actions.toggle(id), [actions, id]);
  const onRemove = useCallback(() => actions.remove(id), [actions, id]);
  const onDuplicate = useCallback(() => actions.duplicate(id), [actions, id]);
  const onAddNext = useCallback(() => actions.addNext(id), [actions, id]);
  return (
    <Reorder.Item
      value={q}
      id={`q-${id}`}
      dragListener={false}
      dragControls={controls}
      whileDrag={{ scale: 1.01, boxShadow: "0 12px 30px rgba(0,0,0,0.18)" }}
      className="relative list-none"
    >
      <QuestionCard
        q={q}
        index={index}
        total={total}
        open={open}
        autoFocus={autoFocus}
        onToggle={onToggle}
        onChange={actions.change}
        onRemove={onRemove}
        onDuplicate={onDuplicate}
        onAddNext={onAddNext}
        dragHandleProps={dragHandleProps}
      />
    </Reorder.Item>
  );
}

export default function QuizEditor({ quizId }: { quizId: string | null }) {
  const { client } = useAdmin();
  const router = useRouter();
  const { t: tr } = useI18n();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [questions, setQuestions] = useState<QuestionDraft[]>([]);
  const [loading, setLoading] = useState(quizId !== null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [showImport, setShowImport] = useState(false);
  const [showAi, setShowAi] = useState(false);
  const [openIds, setOpenIds] = useState<Set<string>>(new Set());
  const [focusId, setFocusId] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [draftFound, setDraftFound] = useState<Snapshot | null>(null);
  const loadedJson = useRef("");
  const draftKey = `quiz-draft:${quizId ?? "new"}`;

  useEffect(() => {
    (async () => {
      let t = "";
      let d = "";
      let qs: QuestionDraft[];
      if (!quizId) {
        qs = [newDraft()];
        setOpenIds(new Set([qs[0].id]));
        setFocusId(qs[0].id);
      } else {
        const [quiz, rows] = await Promise.all([
          client.from("quizzes").select("*").eq("id", quizId).single(),
          client.from("questions").select("*").eq("quiz_id", quizId).order("order_index"),
        ]);
        if (quiz.error || rows.error) {
          setError(quiz.error?.message ?? rows.error?.message ?? tr.editor.loadFailed);
          setLoading(false);
          return;
        }
        t = quiz.data.title;
        d = quiz.data.description ?? "";
        qs = rows.data.map((q) => ({
          id: q.id,
          question_text: q.question_text,
          options: [...q.options],
          correct_option_index: q.correct_option_index,
          time_limit: q.time_limit,
          image_url: q.image_url ?? null,
        }));
      }
      setTitle(t);
      setDescription(d);
      setQuestions(qs);
      loadedJson.current = JSON.stringify({ title: t, description: d, questions: qs });

      // Unsaved draft from a previous visit (closed tab, crash, accidental back)?
      try {
        const raw = localStorage.getItem(draftKey);
        if (raw && raw !== loadedJson.current) setDraftFound(JSON.parse(raw) as Snapshot);
      } catch {
        /* storage unavailable or corrupt: ignore */
      }
      setReady(true);
      setLoading(false);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the load-error text needn't re-trigger loading
  }, [client, quizId, draftKey]);

  // Autosave the work in progress (debounced) until the quiz is saved.
  useEffect(() => {
    if (!ready || draftFound) return;
    const json = JSON.stringify({ title, description, questions });
    const blank = !title.trim() && !description.trim() && questions.every((q) => !q.question_text.trim() && !q.image_url && q.options.every((o) => !o.trim()));
    const id = setTimeout(() => {
      try {
        if (json === loadedJson.current || blank) localStorage.removeItem(draftKey);
        else localStorage.setItem(draftKey, json);
      } catch {
        /* quota / private mode: autosave is best-effort */
      }
    }, 500);
    return () => clearTimeout(id);
  }, [ready, draftFound, title, description, questions, draftKey]);

  // The focus request is one-shot: clear it so re-opening a card later doesn't steal focus.
  useEffect(() => {
    if (!focusId) return;
    const id = setTimeout(() => setFocusId(null), 600);
    return () => clearTimeout(id);
  }, [focusId]);

  function restoreDraft() {
    if (!draftFound) return;
    setTitle(draftFound.title);
    setDescription(draftFound.description);
    setQuestions(draftFound.questions.map((q) => ({ ...q, image_url: q.image_url ?? null })));
    setOpenIds(new Set(draftFound.questions.filter((q) => validateDraft(q).length > 0).map((q) => q.id)));
    setDraftFound(null);
  }

  function discardDraft() {
    try {
      localStorage.removeItem(draftKey);
    } catch {
      /* ignore */
    }
    setDraftFound(null);
  }

  // Latest questions for the stable handlers below (they run in event handlers, after render).
  const questionsRef = useRef(questions);
  questionsRef.current = questions;

  /** Inserts a question after position `at`; `closeId` collapses the one we came from if it is complete. */
  const insertQuestion = useCallback((at: number, draft: QuestionDraft, closeId?: string) => {
    const current = questionsRef.current;
    const next = [...current];
    next.splice(at + 1, 0, draft);
    setQuestions(next);
    setOpenIds((cur) => {
      const n = new Set(cur);
      n.add(draft.id);
      const from = closeId ? current.find((q) => q.id === closeId) : undefined;
      if (closeId && from && validateDraft(from).length === 0) n.delete(closeId);
      return n;
    });
    setFocusId(draft.id);
  }, []);

  const actions = useMemo<CardActions>(
    () => ({
      toggle: (id) =>
        setOpenIds((cur) => {
          const next = new Set(cur);
          if (!next.delete(id)) next.add(id);
          return next;
        }),
      change: (nq) => setQuestions((qs) => qs.map((p) => (p.id === nq.id ? nq : p))),
      remove: (id) => setQuestions((qs) => qs.filter((p) => p.id !== id)),
      duplicate: (id) => {
        const i = questionsRef.current.findIndex((p) => p.id === id);
        const q = questionsRef.current[i];
        if (q) insertQuestion(i, { ...q, id: uuid(), options: [...q.options] });
      },
      addNext: (id) => {
        const i = questionsRef.current.findIndex((p) => p.id === id);
        const q = questionsRef.current[i];
        if (q) insertQuestion(i, newDraft({ time_limit: q.time_limit }), q.id);
      },
    }),
    [insertQuestion]
  );

  /** Appends imported / AI questions, replacing the lone empty starter question. */
  function addQuestions(imported: QuestionDraft[]) {
    const base = questions.filter((q) => q.question_text.trim() || q.options.some((o) => o.trim()));
    setQuestions([...base, ...imported]);
    // Keep the list tidy: only new questions that still need fixing stay open.
    setOpenIds((cur) => {
      const n = new Set(cur);
      imported.filter((q) => validateDraft(q).length > 0).forEach((q) => n.add(q.id));
      return n;
    });
  }

  function setAllTimes(t: number) {
    setQuestions(questions.map((q) => ({ ...q, time_limit: t })));
  }

  const allOpen = questions.length > 0 && questions.every((q) => openIds.has(q.id));

  async function save() {
    setError("");
    if (!title.trim()) return setError(tr.editor.needTitle);
    if (questions.length === 0) return setError(tr.editor.needQuestion);
    const badList = questions.map((q, i) => (validateDraft(q).length > 0 ? i : -1)).filter((i) => i >= 0);
    if (badList.length > 0) {
      const first = questions[badList[0]];
      setOpenIds((cur) => new Set(cur).add(first.id));
      setTimeout(() => document.getElementById(`q-${first.id}`)?.scrollIntoView({ block: "center", behavior: "smooth" }), 60);
      return setError(tr.editor.needsFixing(badList[0] + 1, badList.length - 1));
    }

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
        image_url: q.image_url,
        order_index: i,
      }));
      const { error: uErr } = await client.from("questions").upsert(rows);
      if (uErr) throw uErr;

      try {
        localStorage.removeItem(draftKey);
      } catch {
        /* ignore */
      }
      router.push("/admin");
    } catch (e) {
      setError(e instanceof Error ? e.message : (e as { message?: string }).message ?? tr.editor.saveFailed);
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
    <main className="mx-auto max-w-4xl p-4 pb-32 sm:p-8 sm:pb-40">
      <Link href="/admin" className="mb-4 inline-flex items-center gap-1 font-extrabold text-violet-700 hover:underline">
        <ArrowLeft className="h-5 w-5" /> {tr.common.allQuizzes}
      </Link>
      <h1 className="mb-5 text-3xl font-black">{quizId ? tr.editor.editTitle : tr.editor.newTitle}</h1>

      <div className="rounded-3xl bg-white p-5 shadow-sm">
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder={tr.editor.titlePlaceholder}
          className="w-full rounded-2xl border-4 border-slate-100 bg-slate-50 px-4 py-3 text-xl font-extrabold outline-none focus:border-violet-400"
        />
        <input
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder={tr.editor.descriptionPlaceholder}
          className="mt-3 w-full rounded-2xl border-4 border-slate-100 bg-slate-50 px-4 py-2.5 font-semibold outline-none focus:border-violet-400"
        />
      </div>

      {draftFound && (
        <div className="mt-4 flex flex-wrap items-center gap-3 rounded-2xl bg-amber-100 px-4 py-3 font-bold text-amber-900">
          <span className="min-w-0 flex-1">{tr.editor.draftFound(draftFound.questions.length)}</span>
          <button onClick={restoreDraft} className="rounded-xl bg-amber-500 px-4 py-2 font-extrabold text-white hover:bg-amber-600">
            {tr.editor.restore}
          </button>
          <button onClick={discardDraft} className="rounded-xl bg-white px-4 py-2 font-extrabold text-slate-600 hover:bg-slate-100">
            {tr.editor.discard}
          </button>
        </div>
      )}

      <div className="mt-6 flex flex-wrap items-center gap-3">
        <h2 className="text-xl font-black">{tr.editor.questions(questions.length)}</h2>
        {questions.length > 1 && (
          <button
            onClick={() => setOpenIds(allOpen ? new Set() : new Set(questions.map((q) => q.id)))}
            className="flex items-center gap-1.5 rounded-xl bg-white px-3 py-2 text-sm font-extrabold text-violet-700 shadow-sm hover:bg-violet-50"
          >
            {allOpen ? <ChevronsDownUp className="h-4 w-4" /> : <ChevronsUpDown className="h-4 w-4" />}
            {allOpen ? tr.editor.collapseAll : tr.editor.expandAll}
          </button>
        )}
        <button
          onClick={() => setShowAi(true)}
          className="ml-auto flex items-center gap-2 rounded-2xl bg-gradient-to-r from-fuchsia-500 to-violet-600 px-4 py-2.5 font-extrabold text-white shadow-[0_5px_0_0_#4c1d95] transition active:translate-y-1 active:shadow-none"
        >
          <Sparkles className="h-5 w-5" /> {tr.editor.generateAi}
        </button>
        <button
          onClick={() => setShowImport(true)}
          className="flex items-center gap-2 rounded-2xl bg-answer-blue px-4 py-2.5 font-extrabold text-white shadow-[0_5px_0_0_#0d4c96] transition active:translate-y-1 active:shadow-none"
        >
          <UploadCloud className="h-5 w-5" /> {tr.editor.import}
        </button>
      </div>

      {questions.length > 1 && (
        <div className="mt-3 flex flex-wrap items-center gap-2 rounded-2xl bg-white px-3 py-2 shadow-sm">
          <Clock className="h-5 w-5 text-slate-400" />
          <span className="text-sm font-bold text-slate-500">{tr.editor.setAllTimes}</span>
          {TIME_OPTIONS.map((t) => (
            <button
              key={t}
              onClick={() => setAllTimes(t)}
              className="rounded-xl bg-slate-100 px-3 py-1 text-sm font-extrabold text-slate-600 hover:bg-violet-100 hover:text-violet-700"
            >
              {tr.common.seconds(t)}
            </button>
          ))}
        </div>
      )}

      <Reorder.Group axis="y" values={questions} onReorder={setQuestions} className="mt-4 space-y-4">
        {questions.map((q, i) => (
          <SortableQuestion
            key={q.id}
            q={q}
            index={i}
            total={questions.length}
            open={openIds.has(q.id)}
            autoFocus={focusId === q.id}
            actions={actions}
          />
        ))}
      </Reorder.Group>

      <button
        onClick={() => insertQuestion(questions.length - 1, newDraft({ time_limit: questions.at(-1)?.time_limit }), questions.at(-1)?.id)}
        className="mt-5 flex w-full items-center justify-center gap-2 rounded-3xl border-4 border-dashed border-violet-300 py-4 text-lg font-extrabold text-violet-700 hover:bg-violet-50"
      >
        <Plus className="h-6 w-6" /> {tr.editor.addQuestion}
      </button>

      <div className="fixed inset-x-0 bottom-0 z-40 border-t-4 border-white bg-white/90 p-3 backdrop-blur">
        <div className="mx-auto flex max-w-4xl items-center gap-3">
          <p className="min-w-0 flex-1 truncate text-sm font-bold text-answer-red">{error}</p>
          <button
            onClick={save}
            disabled={saving}
            className="flex items-center gap-2 rounded-2xl bg-answer-green px-6 py-3 text-lg font-extrabold text-white shadow-[0_5px_0_0_#1b6008] transition active:translate-y-1 active:shadow-none disabled:opacity-50"
          >
            {saving ? <Loader2 className="h-5 w-5 animate-spin" /> : <Save className="h-5 w-5" />} {tr.editor.save}
          </button>
        </div>
      </div>

      {showImport && (
        <ImportModal onClose={() => setShowImport(false)} onImport={addQuestions} />
      )}

      {showAi && (
        <AiGenerateModal
          onClose={() => setShowAi(false)}
          onImport={(generated, topic) => {
            addQuestions(generated);
            if (!title.trim() && topic) setTitle(topic.slice(0, 120));
          }}
        />
      )}
    </main>
  );
}
