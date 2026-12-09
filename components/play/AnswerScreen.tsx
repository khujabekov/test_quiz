"use client";

import type { SessionQuestion } from "@/types/quiz";
import { HOST_OPTIONS } from "@/components/host/host-styles";

export default function AnswerScreen({
  question,
  timeLeft,
  disabled,
  onPick,
}: {
  question: SessionQuestion;
  timeLeft: number;
  disabled: boolean;
  onPick: (i: number) => void;
}) {
  const frac = Math.max(0, Math.min(1, timeLeft / question.time_limit));
  const bar = frac > 0.5 ? "bg-emerald-400" : frac > 0.25 ? "bg-amber-400" : "bg-red-400";

  return (
    <main className="flex h-dvh flex-col gap-3 p-3">
      <div className="flex items-center gap-3">
        <span className="rounded-xl bg-white px-3 py-1.5 text-lg font-black text-violet-800">
          Q{question.order_index + 1}
        </span>
        <div className="h-5 flex-1 overflow-hidden rounded-full bg-black/30">
          <div
            className={`h-full rounded-full ${bar}`}
            style={{ width: `${frac * 100}%`, transition: "width 0.12s linear" }}
          />
        </div>
        <span className="w-9 text-right text-2xl font-black tabular-nums">{Math.max(0, Math.ceil(timeLeft))}</span>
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
}
