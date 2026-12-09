"use client";

import { AlertTriangle, ArrowDown, ArrowUp, Check, Clock, Trash2 } from "lucide-react";
import { TIME_OPTIONS, validateDraft, type QuestionDraft } from "@/lib/quiz-utils";
import { OPTION_STYLES } from "./option-styles";

type Props = {
  index: number;
  total: number;
  q: QuestionDraft;
  onChange: (q: QuestionDraft) => void;
  onRemove: () => void;
  onMove?: (dir: -1 | 1) => void;
};

export default function QuestionCard({ index, total, q, onChange, onRemove, onMove }: Props) {
  const errors = validateDraft(q);

  return (
    <div
      className={`rounded-3xl border-4 bg-white p-4 shadow-sm sm:p-5 ${
        errors.length ? "border-amber-300" : "border-white"
      }`}
    >
      <div className="mb-3 flex items-center gap-2">
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-600 font-extrabold text-white">
          {index + 1}
        </span>
        <div className="ml-auto flex gap-1">
          {onMove && (
            <>
              <IconBtn label="Move up" disabled={index === 0} onClick={() => onMove(-1)}>
                <ArrowUp className="h-4 w-4" />
              </IconBtn>
              <IconBtn label="Move down" disabled={index === total - 1} onClick={() => onMove(1)}>
                <ArrowDown className="h-4 w-4" />
              </IconBtn>
            </>
          )}
          <IconBtn label="Remove question" danger onClick={onRemove}>
            <Trash2 className="h-4 w-4" />
          </IconBtn>
        </div>
      </div>

      <textarea
        value={q.question_text}
        onChange={(e) => onChange({ ...q, question_text: e.target.value })}
        rows={2}
        placeholder="Type your question…"
        className="w-full resize-none rounded-2xl border-4 border-slate-100 bg-slate-50 px-4 py-3 text-lg font-bold outline-none focus:border-violet-400"
      />

      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        {OPTION_STYLES.map((s, i) => {
          const Icon = s.icon;
          const correct = q.correct_option_index === i;
          return (
            <div
              key={i}
              className={`flex items-center gap-2 rounded-2xl p-2 ${s.bg} ${s.shadow} ${
                correct ? "ring-4 ring-slate-900/80" : ""
              }`}
            >
              <Icon className="ml-1 h-6 w-6 shrink-0 fill-white/90 text-white" />
              <input
                value={q.options[i]}
                onChange={(e) => {
                  const options = [...q.options];
                  options[i] = e.target.value;
                  onChange({ ...q, options });
                }}
                placeholder={`Option ${s.label}`}
                className="min-w-0 flex-1 rounded-xl bg-white/95 px-3 py-2 font-semibold text-slate-900 outline-none placeholder:text-slate-400"
              />
              <button
                type="button"
                title="Mark as correct answer"
                aria-label={`Mark option ${s.label} as correct`}
                aria-pressed={correct}
                onClick={() => onChange({ ...q, correct_option_index: i })}
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 border-white transition ${
                  correct ? "bg-white text-emerald-600" : "bg-white/20 text-transparent hover:text-white/70"
                }`}
              >
                <Check className="h-5 w-5" strokeWidth={4} />
              </button>
            </div>
          );
        })}
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <Clock className="h-5 w-5 text-slate-400" />
        {TIME_OPTIONS.map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => onChange({ ...q, time_limit: t })}
            className={`rounded-xl px-3 py-1.5 text-sm font-extrabold transition ${
              q.time_limit === t
                ? "bg-violet-600 text-white"
                : "bg-slate-100 text-slate-600 hover:bg-violet-100"
            }`}
          >
            {t}s
          </button>
        ))}
      </div>

      {errors.length > 0 && (
        <p className="mt-3 flex items-start gap-2 rounded-xl bg-amber-50 px-3 py-2 text-sm font-semibold text-amber-700">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          {errors.join(" · ")}
        </p>
      )}
    </div>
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
