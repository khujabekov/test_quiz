"use client";

import { memo } from "react";
import { useTimeLeft } from "@/lib/timing";
import type { SessionQuestion } from "@/types/quiz";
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
  onPick,
}: {
  question: SessionQuestion;
  /** Client-clock ms when the countdown hits 0. */
  deadline: number | null;
  disabled: boolean;
  onPick: (i: number) => void;
}) {
  const { t } = useI18n();
  return (
    <main className="flex h-dvh flex-col gap-3 p-3">
      <div className="flex items-center gap-3">
        <span className="rounded-xl bg-white px-3 py-1.5 text-lg font-black text-violet-800">
          {t.play.questionShort(question.order_index + 1)}
        </span>
        <TimerBar deadline={deadline} total={question.time_limit} />
      </div>

      <div className="grid flex-1 grid-cols-1 gap-3 pb-1">
        {HOST_OPTIONS.map((o, i) => {
          const Icon = o.icon;
          return (
            <button
              key={i}
              disabled={disabled}
              onClick={() => onPick(i)}
              className={`flex touch-manipulation items-center gap-4 rounded-3xl px-5 text-left transition active:scale-95 disabled:opacity-50 ${o.bg} ${o.shadow}`}
            >
              <Icon className="h-12 w-12 shrink-0 fill-white text-white" />
              <span className="flex-1 text-2xl font-extrabold leading-tight sm:text-3xl">
                <span className="mr-2 rounded-lg bg-black/25 px-2.5 py-0.5 text-xl">{o.label}</span>
                {question.options[i]}
              </span>
            </button>
          );
        })}
      </div>
    </main>
  );
});
