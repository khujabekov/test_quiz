"use client";

import { memo, useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  GripVertical,
  ImageIcon,
  ImagePlus,
  Loader2,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import {
  MAX_OPTIONS,
  MAX_TYPED_ANSWER,
  MIN_OPTIONS,
  TIME_OPTIONS,
  changeType,
  imageFileToDataUrl,
  optionLabel,
  validateDraft,
  type DraftError,
  type QuestionDraft,
} from "@/lib/quiz-utils";
import { QUESTION_TYPES, type QuestionType } from "@/types/quiz";
import { errorText, useI18n } from "@/components/I18nProvider";
import type { Dict } from "@/lib/i18n/dict";
import { OPTION_STYLES } from "./option-styles";

function draftErrorText(t: Dict, e: DraftError, type: QuestionType): string {
  if (e === "question") return t.card.errors.question;
  if (e === "answers") return t.card.errors.answers;
  if (e === "correct") return type === "multi" ? t.card.errors.correctMulti : t.card.errors.correct;
  return t.card.errors.option(e.option);
}

/** Marks option i as correct: replaces the answer, or toggles it for "multi". */
function toggleCorrect(q: QuestionDraft, i: number): QuestionDraft {
  if (q.question_type === "poll" || q.question_type === "type_answer" || i >= q.options.length) return q;
  if (q.question_type !== "multi") return { ...q, correct_options: [i] };
  const has = q.correct_options.includes(i);
  return { ...q, correct_options: has ? q.correct_options.filter((c) => c !== i) : [...q.correct_options, i].sort() };
}

/** Removes option i and shifts the correct indexes after it. */
function removeOption(q: QuestionDraft, i: number): QuestionDraft {
  return {
    ...q,
    options: q.options.filter((_, j) => j !== i),
    correct_options: q.correct_options.filter((c) => c !== i).map((c) => (c > i ? c - 1 : c)),
  };
}

type Props = {
  index: number;
  total: number;
  q: QuestionDraft;
  onChange: (q: QuestionDraft) => void;
  onRemove: () => void;
  onMove?: (dir: -1 | 1) => void;
  /** Editor-only features (all optional so the import preview can reuse the card). */
  onDuplicate?: () => void;
  onAddNext?: () => void; // Ctrl+Enter
  open?: boolean; // undefined = always expanded
  onToggle?: () => void;
  autoFocus?: boolean;
  dragHandleProps?: { onPointerDown: (e: React.PointerEvent) => void };
};

function QuestionCard({
  index,
  total,
  q,
  onChange,
  onRemove,
  onMove,
  onDuplicate,
  onAddNext,
  open = true,
  onToggle,
  autoFocus,
  dragHandleProps,
}: Props) {
  const { t } = useI18n();
  const errors = validateDraft(q);
  const root = useRef<HTMLDivElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const [imgBusy, setImgBusy] = useState(false);
  const [imgError, setImgError] = useState<string | null>(null);

  async function setImage(file: File | undefined | null) {
    if (!file) return;
    setImgError(null);
    setImgBusy(true);
    try {
      onChange({ ...q, image_url: await imageFileToDataUrl(file) });
    } catch (err) {
      setImgError(errorText(t, err, t.card.imageFailed));
    } finally {
      setImgBusy(false);
    }
  }

  /** Ctrl+V of a screenshot/copied picture anywhere in the card adds it as the question image. */
  function onPaste(e: React.ClipboardEvent) {
    const file = Array.from(e.clipboardData.files).find((f) => f.type.startsWith("image/"));
    if (!file) return;
    e.preventDefault();
    void setImage(file);
  }

  // Newly added question: scroll to it and put the cursor in the question field.
  useEffect(() => {
    if (!autoFocus || !open) return;
    root.current?.scrollIntoView({ block: "center", behavior: "smooth" });
    root.current?.querySelector<HTMLElement>("[data-field]")?.focus({ preventScroll: true });
  }, [autoFocus, open]);

  const fields = () => Array.from(root.current?.querySelectorAll<HTMLElement>("[data-field]") ?? []);

  /**
   * Keyboard flow: Enter jumps to the next field (question → A → B → C → D),
   * Ctrl+Enter adds the next question, Alt+1..4 marks the correct answer.
   */
  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      onAddNext?.();
      return;
    }
    if (e.altKey && /^[1-4]$/.test(e.key)) {
      e.preventDefault();
      onChange(toggleCorrect(q, Number(e.key) - 1));
      return;
    }
    if (e.key === "Enter" && !e.shiftKey && !e.altKey && !e.nativeEvent.isComposing) {
      const list = fields();
      const at = list.indexOf(e.target as HTMLElement);
      if (at < 0) return;
      e.preventDefault();
      if (at < list.length - 1) list[at + 1].focus();
      else onAddNext?.();
    }
  }

  const type = q.question_type;
  const choice = type !== "type_answer";
  const graded = type !== "poll" && choice;
  const correctLabel = graded && q.correct_options.length ? q.correct_options.map(optionLabel).join(", ") : null;
  /** Short summary for the collapsed row / header badge. */
  const summary =
    type === "poll" ? t.card.types.poll : type === "type_answer" ? q.options.find((o) => o.trim()) ?? null : correctLabel;
  const border = errors.length ? "border-amber-300" : "border-white";
  const setType = (next: QuestionType) => onChange(changeType(q, next, [t.card.tfTrue, t.card.tfFalse]));

  // ---- Collapsed: one compact row ---------------------------------------
  if (!open) {
    return (
      <div className={`flex items-center gap-2 rounded-2xl border-4 bg-white p-2 shadow-sm ${border}`}>
        {dragHandleProps && <DragHandle {...dragHandleProps} />}
        <button
          type="button"
          onClick={onToggle}
          className="flex min-w-0 flex-1 items-center gap-3 rounded-xl p-1 text-left hover:bg-violet-50"
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-violet-600 font-extrabold text-white">
            {index + 1}
          </span>
          <span className={`min-w-0 flex-1 truncate font-bold ${q.question_text.trim() ? "" : "text-slate-400"}`}>
            {q.question_text.trim() || t.card.empty}
          </span>
          {q.image_url && <ImageIcon className="h-4 w-4 shrink-0 text-violet-500" aria-label={t.card.hasImage} />}
          {type !== "quiz" && (
            <span className="hidden shrink-0 rounded-full bg-violet-100 px-2 py-0.5 text-xs font-extrabold text-violet-700 md:inline">
              {t.card.types[type]}
            </span>
          )}
          <span className="hidden shrink-0 text-sm font-bold text-slate-400 sm:inline">{t.common.seconds(q.time_limit)}</span>
          {errors.length ? (
            <span className="flex shrink-0 items-center gap-1 rounded-full bg-amber-100 px-2.5 py-1 text-xs font-extrabold text-amber-700">
              <AlertTriangle className="h-3.5 w-3.5" /> {t.card.fix}
            </span>
          ) : (
            <span className="flex max-w-[10rem] shrink-0 items-center gap-1 truncate rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-extrabold text-emerald-700">
              <Check className="h-3.5 w-3.5 shrink-0" strokeWidth={4} /> <span className="truncate">{summary}</span>
            </span>
          )}
          <ChevronDown className="h-5 w-5 shrink-0 text-slate-400" />
        </button>
        {onDuplicate && (
          <IconBtn label={t.card.duplicate} onClick={onDuplicate}>
            <Copy className="h-4 w-4" />
          </IconBtn>
        )}
        <IconBtn label={t.card.remove} danger onClick={onRemove}>
          <Trash2 className="h-4 w-4" />
        </IconBtn>
      </div>
    );
  }

  // ---- Expanded -----------------------------------------------------------
  return (
    <div
      ref={root}
      onKeyDown={onKeyDown}
      onPaste={onPaste}
      className={`rounded-3xl border-4 bg-white p-4 shadow-sm sm:p-5 ${border}`}
    >
      <div className="mb-3 flex items-center gap-2">
        {dragHandleProps && <DragHandle {...dragHandleProps} />}
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-600 font-extrabold text-white">
          {index + 1}
        </span>
        <select
          value={type}
          onChange={(e) => setType(e.target.value as QuestionType)}
          aria-label={t.card.typeLabel}
          title={t.card.typeLabel}
          className="rounded-xl border-2 border-violet-200 bg-violet-50 px-2 py-1 text-sm font-extrabold text-violet-800 outline-none focus:border-violet-500"
        >
          {QUESTION_TYPES.map((qt) => (
            <option key={qt} value={qt}>
              {t.card.types[qt]}
            </option>
          ))}
        </select>
        {graded &&
          (correctLabel ? (
            <span className="hidden items-center gap-1 rounded-full bg-emerald-100 px-3 py-1 text-sm font-extrabold text-emerald-700 sm:flex">
              <Check className="h-4 w-4" strokeWidth={4} /> {t.card.correct(correctLabel)}
            </span>
          ) : (
            <span className="hidden rounded-full bg-amber-100 px-3 py-1 text-sm font-extrabold text-amber-700 sm:inline">
              {type === "multi" ? t.card.pickCorrectMulti : t.card.pickCorrect}
            </span>
          ))}
        <div className="ml-auto flex gap-1">
          {onMove && (
            <>
              <IconBtn label={t.card.moveUp} disabled={index === 0} onClick={() => onMove(-1)}>
                <ArrowUp className="h-4 w-4" />
              </IconBtn>
              <IconBtn label={t.card.moveDown} disabled={index === total - 1} onClick={() => onMove(1)}>
                <ArrowDown className="h-4 w-4" />
              </IconBtn>
            </>
          )}
          {onDuplicate && (
            <IconBtn label={t.card.duplicate} onClick={onDuplicate}>
              <Copy className="h-4 w-4" />
            </IconBtn>
          )}
          {onToggle && (
            <IconBtn label={t.card.collapse} onClick={onToggle}>
              <ChevronUp className="h-4 w-4" />
            </IconBtn>
          )}
          <IconBtn label={t.card.remove} danger onClick={onRemove}>
            <Trash2 className="h-4 w-4" />
          </IconBtn>
        </div>
      </div>

      <textarea
        data-field
        value={q.question_text}
        onChange={(e) => onChange({ ...q, question_text: e.target.value })}
        rows={2}
        placeholder={t.card.questionPlaceholder}
        className="w-full resize-none rounded-2xl border-4 border-slate-100 bg-slate-50 px-4 py-3 text-lg font-bold outline-none focus:border-violet-400"
      />

      <input
        ref={fileInput}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => {
          void setImage(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      {q.image_url ? (
        <div className="relative mt-3 flex justify-center rounded-2xl bg-slate-50 p-2">
          {/* eslint-disable-next-line @next/next/no-img-element -- data URL, nothing for next/image to optimise */}
          <img src={q.image_url} alt={t.card.imageAlt} className="max-h-56 rounded-xl object-contain" />
          <div className="absolute right-3 top-3 flex gap-1">
            <IconBtn label={t.card.replaceImage} onClick={() => fileInput.current?.click()}>
              <ImagePlus className="h-4 w-4" />
            </IconBtn>
            <IconBtn label={t.card.removeImage} danger onClick={() => onChange({ ...q, image_url: null })}>
              <X className="h-4 w-4" />
            </IconBtn>
          </div>
        </div>
      ) : (
        <button
          type="button"
          disabled={imgBusy}
          onClick={() => fileInput.current?.click()}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            void setImage(e.dataTransfer.files[0]);
          }}
          className="mt-3 flex w-full items-center justify-center gap-2 rounded-2xl border-4 border-dashed border-slate-200 px-4 py-3 text-sm font-extrabold text-slate-500 transition hover:border-violet-300 hover:bg-violet-50 hover:text-violet-700 disabled:opacity-60"
        >
          {imgBusy ? <Loader2 className="h-5 w-5 animate-spin" /> : <ImagePlus className="h-5 w-5" />}
          {imgBusy ? t.card.addingImage : t.card.addImage}
        </button>
      )}
      {imgError && <p className="mt-2 text-sm font-semibold text-answer-red">{imgError}</p>}

      {choice ? (
        <>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {q.options.map((text, i) => {
              const s = OPTION_STYLES[i];
              const Icon = s.icon;
              const chosen = graded && q.correct_options.length > 0;
              const correct = graded && q.correct_options.includes(i);
              const canRemove = type !== "true_false" && q.options.length > MIN_OPTIONS;
              return (
                <div
                  key={i}
                  className={`flex items-center gap-2 rounded-2xl p-2 transition ${s.bg} ${s.shadow} ${
                    correct ? "ring-4 ring-emerald-400 ring-offset-2" : chosen && type !== "multi" ? "opacity-60" : ""
                  }`}
                >
                  <Icon className="ml-1 h-6 w-6 shrink-0 fill-white/90 text-white" />
                  <input
                    data-field
                    value={text}
                    onChange={(e) => {
                      const options = [...q.options];
                      options[i] = e.target.value;
                      onChange({ ...q, options });
                    }}
                    placeholder={t.card.option(s.label)}
                    className="min-w-0 flex-1 rounded-xl bg-white/95 px-3 py-2 font-semibold text-slate-900 outline-none placeholder:text-slate-400"
                  />
                  {graded && (
                    <button
                      type="button"
                      title={t.card.markCorrectTitle(i + 1)}
                      aria-label={t.card.markCorrectAria(s.label)}
                      aria-pressed={correct}
                      onClick={() => onChange(toggleCorrect(q, i))}
                      className={`flex h-9 shrink-0 items-center justify-center gap-1 rounded-full border-2 border-white px-2 text-xs font-extrabold transition ${
                        correct ? "bg-emerald-500 text-white" : "bg-white/20 text-white/90 hover:bg-white/40"
                      }`}
                    >
                      <Check className="h-5 w-5" strokeWidth={4} />
                      {correct && <span className="pr-1">{t.card.correctBadge}</span>}
                    </button>
                  )}
                  {canRemove && (
                    <button
                      type="button"
                      title={t.card.removeOption(s.label)}
                      aria-label={t.card.removeOption(s.label)}
                      onClick={() => onChange(removeOption(q, i))}
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-black/15 text-white hover:bg-black/30"
                    >
                      <X className="h-4 w-4" strokeWidth={3} />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
          {type !== "true_false" && q.options.length < MAX_OPTIONS && (
            <button
              type="button"
              onClick={() => onChange({ ...q, options: [...q.options, ""] })}
              className="mt-3 flex items-center gap-1 rounded-xl bg-slate-100 px-3 py-1.5 text-sm font-extrabold text-slate-600 hover:bg-violet-100 hover:text-violet-700"
            >
              <Plus className="h-4 w-4" /> {t.card.addOption}
            </button>
          )}
          {type === "poll" && <p className="mt-2 text-sm font-semibold text-slate-500">{t.card.pollNote}</p>}
          {type === "multi" && <p className="mt-2 text-sm font-semibold text-slate-500">{t.card.multiNote}</p>}
        </>
      ) : (
        <div className="mt-3 space-y-2">
          <p className="text-sm font-semibold text-slate-500">{t.card.typeAnswerNote}</p>
          {q.options.map((text, i) => (
            <div key={i} className="flex items-center gap-2">
              <input
                data-field
                value={text}
                maxLength={MAX_TYPED_ANSWER}
                onChange={(e) => {
                  const options = [...q.options];
                  options[i] = e.target.value;
                  onChange({ ...q, options });
                }}
                placeholder={t.card.answerPlaceholder(i + 1)}
                className="min-w-0 flex-1 rounded-2xl border-4 border-emerald-200 bg-emerald-50 px-4 py-2 font-bold text-slate-900 outline-none focus:border-emerald-400"
              />
              {q.options.length > 1 && (
                <IconBtn label={t.card.removeAnswer} danger onClick={() => onChange(removeOption(q, i))}>
                  <X className="h-4 w-4" />
                </IconBtn>
              )}
            </div>
          ))}
          {q.options.length < MAX_OPTIONS && (
            <button
              type="button"
              onClick={() => onChange({ ...q, options: [...q.options, ""] })}
              className="flex items-center gap-1 rounded-xl bg-slate-100 px-3 py-1.5 text-sm font-extrabold text-slate-600 hover:bg-violet-100 hover:text-violet-700"
            >
              <Plus className="h-4 w-4" /> {t.card.addAnswer}
            </button>
          )}
        </div>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <Clock className="h-5 w-5 text-slate-400" />
        {TIME_OPTIONS.map((sec) => (
          <button
            key={sec}
            type="button"
            onClick={() => onChange({ ...q, time_limit: sec })}
            className={`rounded-xl px-3 py-1.5 text-sm font-extrabold transition ${
              q.time_limit === sec ? "bg-violet-600 text-white" : "bg-slate-100 text-slate-600 hover:bg-violet-100"
            }`}
          >
            {t.common.seconds(sec)}
          </button>
        ))}
        {onAddNext && (
          <span className="ml-auto hidden text-xs font-semibold text-slate-400 lg:inline">
            {t.card.shortcuts}
          </span>
        )}
      </div>

      {errors.length > 0 && (
        <p className="mt-3 flex items-start gap-2 rounded-xl bg-amber-50 px-3 py-2 text-sm font-semibold text-amber-700">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          {errors.map((e) => draftErrorText(t, e, type)).join(" · ")}
        </p>
      )}
    </div>
  );
}

function DragHandle({ onPointerDown }: { onPointerDown: (e: React.PointerEvent) => void }) {
  const { t } = useI18n();
  return (
    <button
      type="button"
      title={t.card.drag}
      aria-label={t.card.drag}
      onPointerDown={onPointerDown}
      className="flex h-9 w-7 shrink-0 cursor-grab touch-none items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-violet-700 active:cursor-grabbing"
    >
      <GripVertical className="h-5 w-5" />
    </button>
  );
}

function IconBtn({
  children,
  label,
  onClick,
  disabled,
  danger,
}: {
  children: React.ReactNode;
  label: string;
  onClick: () => void;
  disabled?: boolean;
  danger?: boolean;
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className={`flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-600 transition disabled:opacity-30 ${
        danger ? "hover:bg-red-100 hover:text-answer-red" : "hover:bg-violet-100 hover:text-violet-700"
      }`}
    >
      {children}
    </button>
  );
}

/** Memoised: typing in one card no longer re-renders every other card. */
export default memo(QuestionCard);
