"use client";

import { useEffect, useRef, useState } from "react";
import { FileText, Loader2, RefreshCw, Sparkles, X } from "lucide-react";
import {
  AI_LANGUAGES,
  AI_MODELS,
  AI_REASONING_MODES,
  DEFAULT_AI_MODEL,
  AI_MAX_QUESTIONS,
  AI_MAX_SOURCE_CHARS,
  AI_MAX_TOPIC_CHARS,
  type AiDifficulty,
  type AiGenerateRequest,
  type AiGenerateResponse,
  type AiLanguage,
  type AiModelTier,
  type AiReasoning,
} from "@/lib/ai-quiz";
import { readLessonText } from "@/lib/parsers";
import { DEFAULT_TIME, TIME_OPTIONS, newDraft, upgradeDraft, validateDraft, type QuestionDraft } from "@/lib/quiz-utils";
import { errorText, useI18n } from "@/components/I18nProvider";
import { useAdmin } from "./AdminProvider";
import QuestionCard from "./QuestionCard";

type Props = {
  onClose: () => void;
  /** `topic` lets the editor fill an empty quiz title. */
  onImport: (questions: QuestionDraft[], topic: string) => void;
};

const COUNTS = [5, 10, 15, 20, 25, 30].filter((n) => n <= AI_MAX_QUESTIONS);
const LANGUAGE_LABELS: Record<AiLanguage, string> = { uz: "O‘zbekcha", ru: "Русский", en: "English" };
const TIERS: AiModelTier[] = ["cheap", "balanced", "best"];

// Remembered between visits: the admin's last settings, and the last generated
// questions until they are added to the quiz (survives a reload or lost connection).
const SETTINGS_KEY = "ai-quiz:settings";
const LAST_KEY = "ai-quiz:last";

type Settings = {
  model: string;
  reasoning: AiReasoning;
  grade: string;
  count: number;
  difficulty: AiDifficulty;
  language: AiLanguage;
  time: number;
};
const DEFAULT_SETTINGS: Settings = {
  model: DEFAULT_AI_MODEL,
  reasoning: "auto",
  grade: "",
  count: 10,
  difficulty: "medium",
  language: "uz",
  time: DEFAULT_TIME,
};

function load<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function save(key: string, value: unknown) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage full or disabled: remembering is best-effort */
  }
}

/** Saved settings; the question language defaults to the UI language. */
function loadSettings(uiLang: AiLanguage): Settings {
  const s = { ...DEFAULT_SETTINGS, language: uiLang, ...load<Partial<Settings>>(SETTINGS_KEY) };
  // Drop values that are no longer valid (e.g. a model removed from the list).
  if (!AI_MODELS.some((m) => m.id === s.model)) s.model = DEFAULT_AI_MODEL;
  if (!AI_REASONING_MODES.includes(s.reasoning)) s.reasoning = "auto";
  if (!COUNTS.includes(s.count)) s.count = DEFAULT_SETTINGS.count;
  if (!(s.language in AI_LANGUAGES)) s.language = uiLang;
  if (!(TIME_OPTIONS as readonly number[]).includes(s.time)) s.time = DEFAULT_TIME;
  return s;
}

export default function AiGenerateModal({ onClose, onImport }: Props) {
  const { pin } = useAdmin();
  const { t, locale, lang } = useI18n();
  const fileRef = useRef<HTMLInputElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const [initial] = useState(() => {
    const last = load<{ topic: string; drafts: unknown[] }>(LAST_KEY);
    return {
      settings: loadSettings(lang),
      // Drafts saved before question types existed need converting.
      last: last ? { topic: last.topic ?? "", drafts: (last.drafts ?? []).map(upgradeDraft) } : null,
    };
  });
  const [model, setModel] = useState(initial.settings.model);
  const [reasoning, setReasoning] = useState<AiReasoning>(initial.settings.reasoning);
  const [topic, setTopic] = useState(initial.last?.topic ?? "");
  const [grade, setGrade] = useState(initial.settings.grade);
  const [count, setCount] = useState(initial.settings.count);
  const [difficulty, setDifficulty] = useState<AiDifficulty>(initial.settings.difficulty);
  const [language, setLanguage] = useState<AiLanguage>(initial.settings.language);
  const [time, setTime] = useState<number>(initial.settings.time);
  const [sourceText, setSourceText] = useState("");
  const [sourceName, setSourceName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState(initial.last?.drafts.length ? t.ai.restored : "");
  const [drafts, setDrafts] = useState<QuestionDraft[] | null>(initial.last?.drafts.length ? initial.last.drafts : null);

  useEffect(() => {
    save(SETTINGS_KEY, { model, reasoning, grade, count, difficulty, language, time } satisfies Settings);
  }, [model, reasoning, grade, count, difficulty, language, time]);

  // Keep generated (and edited) questions until they are added or discarded.
  useEffect(() => {
    save(LAST_KEY, drafts?.length ? { topic, drafts } : null);
  }, [drafts, topic]);

  // Closing the dialog cancels a running request; the server then stops the AI call.
  useEffect(() => () => abortRef.current?.abort(), []);

  // Warn before reloading or leaving the page while the AI is still writing.
  useEffect(() => {
    if (!busy) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [busy]);

  const canGenerate = (topic.trim() || sourceText.trim()) && !busy;

  async function handleFile(file: File | undefined) {
    if (!file) return;
    setError("");
    try {
      const text = (await readLessonText(file)).trim();
      if (!text) throw new Error(t.ai.noText);
      setSourceText(text.slice(0, AI_MAX_SOURCE_CHARS));
      setSourceName(file.name);
      if (text.length > AI_MAX_SOURCE_CHARS) {
        setNotice(t.ai.longFile(AI_MAX_SOURCE_CHARS.toLocaleString(locale)));
      }
    } catch (e) {
      setError(errorText(t, e, t.ai.readFailed));
    } finally {
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  async function generate() {
    setError("");
    setNotice("");
    setBusy(true);
    const body: AiGenerateRequest = { model, reasoning, topic, grade, count, difficulty, language, sourceText };
    const controller = new AbortController();
    abortRef.current = controller;
    try {
      const res = await fetch("/api/generate-quiz", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-admin-pin": pin },
        body: JSON.stringify(body),
        signal: controller.signal,
      });
      const data = (await res.json().catch(() => ({}))) as Partial<AiGenerateResponse> & { error?: string };
      if (!res.ok || !data.questions) {
        throw new Error(t.ai.errors[data.error ?? ""] ?? t.ai.errors.ai_failed);
      }
      setDrafts(
        data.questions.map((q) =>
          newDraft({
            question_type: "quiz",
            question_text: q.question_text,
            options: [...q.options],
            correct_options: [q.correct_option_index],
            time_limit: time,
          })
        )
      );
      if (data.questions.length < count) {
        setNotice(t.ai.partial(data.questions.length, count));
      }
    } catch (e) {
      if (controller.signal.aborted) return; // dialog closed
      setError(e instanceof Error && e.message !== "Failed to fetch" ? e.message : t.ai.noConnection);
    } finally {
      if (abortRef.current === controller) abortRef.current = null;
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
            <h2 className="text-xl font-extrabold">{t.ai.title}</h2>
            <p className="text-sm text-slate-500">{t.ai.subtitle}</p>
          </div>
          <button
            onClick={onClose}
            aria-label={t.common.close}
            className="ml-auto flex h-10 w-10 items-center justify-center rounded-xl bg-white text-slate-500 hover:text-slate-900"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4 rounded-3xl bg-white p-4 sm:p-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={t.ai.model}>
              <select
                value={model}
                onChange={(e) => setModel(e.target.value)}
                className="w-full rounded-2xl border-4 border-slate-100 bg-slate-50 px-3 py-2 font-semibold outline-none focus:border-violet-400"
              >
                {TIERS.map((tier) => (
                  <optgroup key={tier} label={t.ai.tiers[tier]}>
                    {AI_MODELS.filter((m) => m.tier === tier).map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </Field>
            <Field label={t.ai.reasoning}>
              <Chips
                options={[...AI_REASONING_MODES]}
                value={reasoning}
                onChange={setReasoning}
                render={(r) => t.ai.reasoningModes[r]}
              />
              <p className="mt-1.5 text-xs text-slate-500">{t.ai.reasoningHints[reasoning]}</p>
            </Field>
          </div>

          <Field label={t.ai.topic}>
            <input
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              maxLength={AI_MAX_TOPIC_CHARS}
              placeholder={t.ai.topicPlaceholder}
              className="w-full rounded-2xl border-4 border-slate-100 bg-slate-50 px-4 py-2.5 font-semibold outline-none focus:border-violet-400"
            />
          </Field>

          <Field label={t.ai.grade}>
            <input
              value={grade}
              onChange={(e) => setGrade(e.target.value)}
              maxLength={100}
              placeholder={t.ai.gradePlaceholder}
              className="w-full rounded-2xl border-4 border-slate-100 bg-slate-50 px-4 py-2.5 font-semibold outline-none focus:border-violet-400"
            />
          </Field>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={t.ai.count}>
              <Chips options={COUNTS} value={count} onChange={setCount} render={(n) => String(n)} />
            </Field>
            <Field label={t.ai.difficulty}>
              <Chips
                options={Object.keys(t.ai.difficulties) as AiDifficulty[]}
                value={difficulty}
                onChange={setDifficulty}
                render={(d) => t.ai.difficulties[d]}
              />
            </Field>
            <Field label={t.ai.language}>
              <Chips
                options={Object.keys(AI_LANGUAGES) as AiLanguage[]}
                value={language}
                onChange={setLanguage}
                render={(l) => LANGUAGE_LABELS[l]}
              />
            </Field>
            <Field label={t.ai.time}>
              <Chips options={[...TIME_OPTIONS]} value={time} onChange={setTime} render={(sec) => t.common.seconds(sec)} />
            </Field>
          </div>

          <Field label={t.ai.material}>
            <textarea
              value={sourceText}
              onChange={(e) => {
                setSourceText(e.target.value.slice(0, AI_MAX_SOURCE_CHARS));
                setSourceName("");
              }}
              rows={4}
              placeholder={t.ai.materialPlaceholder}
              className="w-full resize-y rounded-2xl border-4 border-slate-100 bg-slate-50 px-4 py-3 text-sm outline-none focus:border-violet-400"
            />
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <button
                onClick={() => fileRef.current?.click()}
                className="flex items-center gap-1.5 rounded-xl bg-violet-100 px-3 py-1.5 text-sm font-extrabold text-violet-700 hover:bg-violet-200"
              >
                <FileText className="h-4 w-4" /> {t.ai.loadFile}
              </button>
              {sourceName && <span className="text-sm font-bold text-slate-500">{sourceName}</span>}
              {sourceText && (
                <span className="ml-auto text-xs text-slate-400">
                  {sourceText.length.toLocaleString(locale)} / {AI_MAX_SOURCE_CHARS.toLocaleString(locale)}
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
                <Loader2 className="h-5 w-5 animate-spin" /> {t.ai.writing}
              </>
            ) : drafts ? (
              <>
                <RefreshCw className="h-5 w-5" /> {t.ai.again}
              </>
            ) : (
              <>
                <Sparkles className="h-5 w-5" /> {t.ai.generate(count)}
              </>
            )}
          </button>
        </div>

        {error && <p className="mt-3 rounded-2xl bg-red-50 px-4 py-3 text-sm font-bold text-answer-red">{error}</p>}
        {notice && <p className="mt-3 rounded-2xl bg-amber-50 px-4 py-3 text-sm font-bold text-amber-700">{notice}</p>}

        {drafts && (
          <>
            <div className="mt-5 flex items-center gap-2">
              <h3 className="text-lg font-extrabold">{t.common.preview(drafts.length)}</h3>
              {invalid > 0 && (
                <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-extrabold text-amber-700">
                  {t.common.needFixing(invalid)}
                </span>
              )}
              <button
                onClick={() => {
                  setDrafts(null);
                  setNotice("");
                }}
                className="ml-auto rounded-xl px-3 py-1.5 text-sm font-extrabold text-slate-500 hover:bg-white hover:text-answer-red"
              >
                {t.ai.discard}
              </button>
            </div>
            <p className="mb-3 text-sm text-slate-500">
              {t.ai.reviewHint}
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
                {t.common.cancel}
              </button>
              <button
                disabled={drafts.length === 0 || invalid > 0}
                onClick={() => {
                  onImport(drafts, topic.trim());
                  save(LAST_KEY, null);
                  onClose();
                }}
                className="rounded-2xl bg-answer-green px-6 py-3 font-extrabold text-white shadow-[0_5px_0_0_#1b6008] transition active:translate-y-1 active:shadow-none disabled:opacity-40"
              >
                {t.common.addToQuiz(drafts.length)}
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
