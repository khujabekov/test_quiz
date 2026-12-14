"use client";

import { memo, useState } from "react";
import { Check, Send } from "lucide-react";
import { MAX_TYPED_ANSWER } from "@/lib/quiz-utils";
import { useTimeLeft } from "@/lib/timing";
import type { SessionQuestion } from "@/types/quiz";

/** What a player sends: picked option indexes, or typed text. */
export type PlayerAnswer = { options: number[] | null; text: string | null };
import { HOST_OPTIONS } from "@/components/host/host-styles";
import { useI18n } from "@/components/I18nProvider";

/** Only this bar re-renders while the clock runs; the four big buttons stay put. */
function TimerBar({ deadline, total }: { deadline: number | null; total: number }) {
  const timeLeft = useTimeLeft(deadline);
  const frac = Math.max(0, Math.min(1, timeLeft / total));
  const bar = frac > 0.5 ? "bg-emerald-400" : frac > 0.25 ? "bg-amber-400" : "bg-red-400";
  return (
    <>
      <div className="h-5 flex-1 overflow-hidden rounded-full bg-black/30">
        <div
          className={`h-full origin-left rounded-full ${bar}`}
          style={{ transform: `scaleX(${frac})`, transition: "transform 0.12s linear" }}
        />
      </div>
      <span className="w-9 text-right text-2xl font-black tabular-nums">{Math.max(0, Math.ceil(timeLeft))}</span>
    </>
  );
}

export default memo(function AnswerScreen({
  question,
  deadline,
  disabled,
  initial,
  imageUrl,
  showText = false,
  onAnswer,
}: {
  question: SessionQuestion;
  /** Homework has no projector: the phone shows the picture and the question text. */
  imageUrl?: string | null;
  showText?: boolean;
  /** Client-clock ms when the countdown hits 0. */
  deadline: number | null;
  disabled: boolean;
  /** A previous attempt that failed to send (network): start from it. */
  initial?: PlayerAnswer | null;
  onAnswer: (answer: PlayerAnswer) => void;
}) {
  const { t } = useI18n();
  const [picked, setPicked] = useState<number[]>(question.question_type === "multi" ? initial?.options ?? [] : []);
  const [text, setText] = useState(initial?.text ?? "");
  const type = question.question_type;
  const options = question.options ?? [];
  const multi = type === "multi";

  const header = (
    <>
      <div className="flex items-center gap-3">
        <span className="rounded-xl bg-white px-3 py-1.5 text-lg font-black text-violet-800">
          {t.play.questionShort(question.order_index + 1)}
        </span>
        <TimerBar deadline={deadline} total={question.time_limit} />
      </div>
      {showText && (
        <h1 className="rounded-2xl bg-white px-4 py-3 text-center text-xl font-black leading-tight text-slate-900">
          {question.question_text}
        </h1>
      )}
      {imageUrl && (
        // eslint-disable-next-line @next/next/no-img-element -- data URL from the question row
        <img src={imageUrl} alt="" className="mx-auto max-h-[28vh] rounded-2xl bg-white object-contain p-1" />
      )}
    </>
  );

  if (type === "type_answer") {
    const value = text.trim();
    return (
      <main className="flex h-dvh flex-col gap-4 p-3">
        {header}
        <form
          className="flex flex-1 flex-col justify-center gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (value && !disabled) onAnswer({ options: null, text: value });
          }}
        >
          <label htmlFor="typed" className="text-center text-2xl font-black">
            {t.play.typeYourAnswer}
          </label>
          <input
            id="typed"
            autoFocus
            autoComplete="off"
            autoCapitalize="off"
            maxLength={MAX_TYPED_ANSWER}
            value={text}
            disabled={disabled}
            onChange={(e) => setText(e.target.value)}
            className="w-full rounded-2xl px-4 py-5 text-center text-3xl font-black text-slate-900 outline-none"
          />
          <button
            disabled={disabled || !value}
            className="flex items-center justify-center gap-3 rounded-2xl bg-emerald-500 py-5 text-3xl font-black shadow-[0_8px_0_0_#047857] transition active:translate-y-2 active:shadow-none disabled:opacity-50"
          >
            <Send className="h-8 w-8" /> {t.play.send}
          </button>
        </form>
      </main>
    );
  }

  return (
    <main className="flex h-dvh flex-col gap-3 p-3">
      {header}
      {multi && <p className="text-center text-lg font-bold text-white/90">{t.play.pickAll}</p>}

      <div className="grid flex-1 grid-cols-1 gap-3 pb-1">
        {options.map((label, i) => {
          const o = HOST_OPTIONS[i];
          const Icon = o.icon;
          const on = picked.includes(i);
          return (
            <button
              key={i}
              disabled={disabled}
              aria-pressed={multi ? on : undefined}
              onClick={() => {
                if (!multi) return onAnswer({ options: [i], text: null });
                setPicked((cur) => (cur.includes(i) ? cur.filter((x) => x !== i) : [...cur, i]));
              }}
              className={`flex touch-manipulation items-center gap-4 rounded-3xl px-5 text-left transition active:scale-95 disabled:opacity-50 ${o.bg} ${o.shadow} ${
                multi && on ? "ring-8 ring-white" : multi && picked.length ? "opacity-70" : ""
              }`}
            >
              <Icon className="h-12 w-12 shrink-0 fill-white text-white" />
              <span className="flex-1 text-2xl font-extrabold leading-tight sm:text-3xl">
                <span className="mr-2 rounded-lg bg-black/25 px-2.5 py-0.5 text-xl">{o.label}</span>
                {label}
              </span>
              {multi && on && <Check className="h-10 w-10 shrink-0" strokeWidth={4} />}
            </button>
          );
        })}
      </div>

      {multi && (
        <button
          disabled={disabled || picked.length === 0}
          onClick={() => onAnswer({ options: [...picked].sort((a, b) => a - b), text: null })}
          className="flex items-center justify-center gap-3 rounded-2xl bg-white py-4 text-2xl font-black text-violet-800 transition active:scale-95 disabled:opacity-50"
        >
          <Send className="h-7 w-7" /> {t.play.sendPicked(picked.length)}
        </button>
      )}
    </main>
  );
});
