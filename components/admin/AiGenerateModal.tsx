"use client";

import { useRef, useState } from "react";
import { FileText, Loader2, RefreshCw, Sparkles, X } from "lucide-react";
import {
  AI_ERROR_TEXT,
  AI_LANGUAGES,
  AI_MAX_QUESTIONS,
  AI_MAX_SOURCE_CHARS,
  AI_MAX_TOPIC_CHARS,
  type AiDifficulty,
  type AiGenerateRequest,
  type AiGenerateResponse,
  type AiLanguage,
} from "@/lib/ai-quiz";
import { readLessonText } from "@/lib/parsers";
import { DEFAULT_TIME, TIME_OPTIONS, newDraft, validateDraft, type QuestionDraft } from "@/lib/quiz-utils";
import { useAdmin } from "./AdminProvider";
import QuestionCard from "./QuestionCard";

type Props = {
  onClose: () => void;
  /** `topic` lets the editor fill an empty quiz title. */
  onImport: (questions: QuestionDraft[], topic: string) => void;
};

const COUNTS = [5, 10, 15, 20, 25, 30].filter((n) => n <= AI_MAX_QUESTIONS);
const DIFFICULTY_LABELS: Record<AiDifficulty, string> = { easy: "Easy", medium: "Medium", hard: "Hard" };
const LANGUAGE_LABELS: Record<AiLanguage, string> = { uz: "O‘zbekcha", ru: "Русский", en: "English" };

export default function AiGenerateModal({ onClose, onImport }: Props) {
  const { pin } = useAdmin();
  const fileRef = useRef<HTMLInputElement>(null);
  const [topic, setTopic] = useState("");
  const [grade, setGrade] = useState("");
  const [count, setCount] = useState(10);
  const [difficulty, setDifficulty] = useState<AiDifficulty>("medium");
  const [language, setLanguage] = useState<AiLanguage>("uz");
  const [time, setTime] = useState<number>(DEFAULT_TIME);
  const [sourceText, setSourceText] = useState("");
  const [sourceName, setSourceName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [drafts, setDrafts] = useState<QuestionDraft[] | null>(null);

  const canGenerate = (topic.trim() || sourceText.trim()) && !busy;

  async function handleFile(file: File | undefined) {
    if (!file) return;
    setError("");
    try {
      const text = (await readLessonText(file)).trim();
      if (!text) throw new Error("This file has no text.");
      setSourceText(text.slice(0, AI_MAX_SOURCE_CHARS));
      setSourceName(file.name);
      if (text.length > AI_MAX_SOURCE_CHARS) {
        setNotice(`The file is long: only the first ${AI_MAX_SOURCE_CHARS.toLocaleString()} characters will be used.`);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not read the file");
    } finally {
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  async function generate() {
    setError("");
    setNotice("");
    setBusy(true);
    const body: AiGenerateRequest = { topic, grade, count, difficulty, language, sourceText };
    try {
      const res = await fetch("/api/generate-quiz", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-admin-pin": pin },
        body: JSON.stringify(body),
      });
      const data = (await res.json().catch(() => ({}))) as Partial<AiGenerateResponse> & { error?: string };
      if (!res.ok || !data.questions) {
        throw new Error(AI_ERROR_TEXT[data.error ?? ""] ?? AI_ERROR_TEXT.ai_failed);
      }
      setDrafts(data.questions.map((q) => newDraft({ ...q, options: [...q.options], time_limit: time })));
      if (data.questions.length < count) {
        setNotice(`The AI made ${data.questions.length} usable question(s) out of ${count}. You can generate again or add the rest by hand.`);
      }
    } catch (e) {
      setError(e instanceof Error && e.message !== "Failed to fetch" ? e.message : "No connection to the server.");
    } finally {
      setBusy(false);
    }
  }

  const invalid = drafts ? drafts.filter((q) => validateDraft(q).length > 0).length : 0;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-900/60 p-4 backdrop-blur-sm">
      <div className="my-6 w-full max-w-3xl rounded-3xl bg-gradient-to-br from-violet-50 to-sky-50 p-5 shadow-2xl sm:p-7">
        <div className="mb-4 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-fuchsia-500 to-violet-600 text-white">
            <Sparkles className="h-6 w-6" />
          </div>
          <div>
            <h2 className="text-xl font-extrabold">Generate with AI</h2>
            <p className="text-sm text-slate-500">Choose the settings. You review every question before it is added.</p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close"
            className="ml-auto flex h-10 w-10 items-center justify-center rounded-xl bg-white text-slate-500 hover:text-slate-900"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4 rounded-3xl bg-white p-4 sm:p-5">
          <Field label="Topic">
            <input
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              maxLength={AI_MAX_TOPIC_CHARS}
              placeholder="e.g. Fractions, Photosynthesis, Amir Temur"
              className="w-full rounded-2xl border-4 border-slate-100 bg-slate-50 px-4 py-2.5 font-semibold outline-none focus:border-violet-400"
            />
          </Field>

          <Field label="Grade / level (optional)">
            <input
              value={grade}
              onChange={(e) => setGrade(e.target.value)}
              maxLength={100}
              placeholder="e.g. 7th grade, university 1st year"
              className="w-full rounded-2xl border-4 border-slate-100 bg-slate-50 px-4 py-2.5 font-semibold outline-none focus:border-violet-400"
            />
          </Field>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Number of questions">
              <Chips options={COUNTS} value={count} onChange={setCount} render={(n) => String(n)} />
            </Field>
            <Field label="Difficulty">
              <Chips
                options={Object.keys(DIFFICULTY_LABELS) as AiDifficulty[]}
                value={difficulty}
                onChange={setDifficulty}
                render={(d) => DIFFICULTY_LABELS[d]}
              />
            </Field>
            <Field label="Language">
              <Chips
                options={Object.keys(AI_LANGUAGES) as AiLanguage[]}
                value={language}
                onChange={setLanguage}
                render={(l) => LANGUAGE_LABELS[l]}
              />
            </Field>
            <Field label="Time per question">
              <Chips options={[...TIME_OPTIONS]} value={time} onChange={setTime} render={(t) => `${t}s`} />
            </Field>
          </div>

          <Field label="Lesson material (optional)">
            <textarea
              value={sourceText}
              onChange={(e) => {
                setSourceText(e.target.value.slice(0, AI_MAX_SOURCE_CHARS));
                setSourceName("");
              }}
              rows={4}
              placeholder="Paste a paragraph from the textbook. The AI will ask only about this text."
              className="w-full resize-y rounded-2xl border-4 border-slate-100 bg-slate-50 px-4 py-3 text-sm outline-none focus:border-violet-400"
            />
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <button
                onClick={() => fileRef.current?.click()}
                className="flex items-center gap-1.5 rounded-xl bg-violet-100 px-3 py-1.5 text-sm font-extrabold text-violet-700 hover:bg-violet-200"
              >
                <FileText className="h-4 w-4" /> Load .docx / .txt
              </button>
              {sourceName && <span className="text-sm font-bold text-slate-500">{sourceName}</span>}
              {sourceText && (
                <span className="ml-auto text-xs text-slate-400">
                  {sourceText.length.toLocaleString()} / {AI_MAX_SOURCE_CHARS.toLocaleString()}
                </span>
              )}
              <input ref={fileRef} type="file" accept=".txt,.docx" hidden onChange={(e) => handleFile(e.target.files?.[0])} />
            </div>
          </Field>

          <button
            onClick={generate}
            disabled={!canGenerate}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-fuchsia-500 to-violet-600 py-3 text-lg font-extrabold text-white shadow-[0_5px_0_0_#4c1d95] transition active:translate-y-1 active:shadow-none disabled:opacity-40"
          >
            {busy ? (
              <>
                <Loader2 className="h-5 w-5 animate-spin" /> Writing questions… (up to a minute)
              </>
            ) : drafts ? (
              <>
                <RefreshCw className="h-5 w-5" /> Generate again
              </>
            ) : (
              <>
                <Sparkles className="h-5 w-5" /> Generate {count} questions
              </>
            )}
          </button>
        </div>

        {error && <p className="mt-3 rounded-2xl bg-red-50 px-4 py-3 text-sm font-bold text-answer-red">{error}</p>}
        {notice && <p className="mt-3 rounded-2xl bg-amber-50 px-4 py-3 text-sm font-bold text-amber-700">{notice}</p>}

        {drafts && (
          <>
            <div className="mt-5 flex items-center gap-2">
              <h3 className="text-lg font-extrabold">Preview ({drafts.length})</h3>
              {invalid > 0 && (
                <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-extrabold text-amber-700">
                  {invalid} need fixing
                </span>
              )}
            </div>
            <p className="mb-3 text-sm text-slate-500">
              AI can make mistakes. Check that each marked answer is really correct, edit or remove anything that looks off.
            </p>
            <div className="space-y-4">
              {drafts.map((q, i) => (
                <QuestionCard
                  key={q.id}
                  index={i}
                  total={drafts.length}
                  q={q}
                  onChange={(nq) => setDrafts(drafts.map((p) => (p.id === q.id ? nq : p)))}
                  onRemove={() => setDrafts(drafts.filter((p) => p.id !== q.id))}
                />
              ))}
            </div>
            <div className="sticky bottom-0 mt-5 flex justify-end gap-3 rounded-2xl bg-white/90 p-3 backdrop-blur">
              <button onClick={onClose} className="rounded-2xl px-5 py-3 font-extrabold text-slate-500 hover:bg-slate-100">
                Cancel
              </button>
              <button
                disabled={drafts.length === 0 || invalid > 0}
                onClick={() => {
                  onImport(drafts, topic.trim());
                  onClose();
                }}
                className="rounded-2xl bg-answer-green px-6 py-3 font-extrabold text-white shadow-[0_5px_0_0_#1b6008] transition active:translate-y-1 active:shadow-none disabled:opacity-40"
              >
                Add {drafts.length} question{drafts.length === 1 ? "" : "s"} to quiz
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="mb-1.5 block text-sm font-extrabold text-slate-700">{label}</label>
      {children}
    </div>
  );
}

function Chips<T extends string | number>({
  options,
  value,
  onChange,
  render,
}: {
  options: T[];
  value: T;
  onChange: (v: T) => void;
  render: (v: T) => string;
}) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {options.map((o) => (
        <button
          key={String(o)}
          type="button"
          onClick={() => onChange(o)}
          className={`rounded-xl px-3 py-1.5 text-sm font-extrabold transition ${
            o === value ? "bg-violet-600 text-white" : "bg-slate-100 text-slate-600 hover:bg-violet-100 hover:text-violet-700"
          }`}
        >
          {render(o)}
        </button>
      ))}
    </div>
  );
}
