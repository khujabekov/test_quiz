"use client";

import { useEffect, useState } from "react";
import { animate, AnimatePresence, motion } from "framer-motion";
import { ArrowRight, Check, ChevronDown, ChevronUp, Flag, Flame, Minus, X } from "lucide-react";
import type { LeaderRow } from "@/lib/leaderboard";
import type { Answer, Question } from "@/types/quiz";
import { useI18n } from "@/components/I18nProvider";
import { HOST_OPTIONS } from "./host-styles";

function AnimatedNumber({ value }: { value: number }) {
  const { locale } = useI18n();
  const [shown, setShown] = useState(value);
  useEffect(() => {
    const controls = animate(shown, value, { duration: 1, onUpdate: (v) => setShown(Math.round(v)) });
    return () => controls.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);
  return <>{shown.toLocaleString(locale)}</>;
}

function RankChange({ delta }: { delta: number }) {
  if (delta === 0) return <Minus className="h-6 w-6 text-white/40" />;
  const up = delta > 0;
  return (
    <span className={`flex items-center text-xl font-black ${up ? "text-emerald-300" : "text-red-300"}`}>
      {up ? <ChevronUp className="h-6 w-6" /> : <ChevronDown className="h-6 w-6" />}
      {Math.abs(delta)}
    </span>
  );
}

export default function ResultView({
  question,
  index,
  total,
  roundAnswers,
  rows,
  isLast,
  advancing,
  onNext,
}: {
  question: Question;
  index: number;
  total: number;
  roundAnswers: Answer[];
  rows: LeaderRow[];
  isLast: boolean;
  advancing: boolean;
  onNext: () => void;
}) {
  const { t } = useI18n();
  const [showAll, setShowAll] = useState(false);
  const counts = [0, 0, 0, 0];
  for (const a of roundAnswers) counts[a.selected_option_index]++;
  const max = Math.max(1, ...counts);
  const answeredTotal = roundAnswers.length;
  const correctPct = answeredTotal ? Math.round((counts[question.correct_option_index] / answeredTotal) * 100) : 0;
  const visible = showAll ? rows : rows.slice(0, 5);

  return (
    <div className="flex min-h-[calc(100vh-4rem)] flex-col gap-6 p-6 lg:p-10">
      <div className="rounded-3xl bg-white px-8 py-5 text-center shadow-xl">
        <p className="text-lg font-bold text-violet-600">
          {t.result.questionOf(index + 1, total)}
        </p>
        <h2 className="text-2xl font-black text-slate-900 lg:text-4xl">{question.question_text}</h2>
      </div>

      <div className="grid flex-1 gap-6 lg:grid-cols-2">
        {/* Bar chart */}
        <section className="flex flex-col rounded-3xl bg-black/25 p-6">
          <div className="mb-4 flex items-baseline gap-3">
            <h3 className="text-2xl font-black">{t.result.answers}</h3>
            {answeredTotal > 0 && (
              <span className="ml-auto text-xl font-bold text-white/80">
                <span className="text-emerald-300">{correctPct}%</span> {t.result.correct}
              </span>
            )}
          </div>
          <div className="grid flex-1 grid-cols-4 items-end gap-4" style={{ minHeight: 280 }}>
            {HOST_OPTIONS.map((o, i) => {
              const Icon = o.icon;
              const correct = i === question.correct_option_index;
              return (
                <div key={i} className="flex h-full flex-col items-center justify-end gap-2">
                  <span className="flex items-center gap-1 text-4xl font-black">
                    {counts[i]}
                    {correct && <Check className="h-8 w-8 text-white" strokeWidth={4} />}
                  </span>
                  <div className="flex w-full flex-1 items-end">
                    <motion.div
                      initial={{ height: 0 }}
                      animate={{ height: `${Math.max(counts[i] > 0 ? 6 : 2, (counts[i] / max) * 100)}%` }}
                      transition={{ type: "spring", stiffness: 70, damping: 15, delay: i * 0.1 }}
                      className={`w-full rounded-t-2xl ${o.bar} ${correct ? "ring-4 ring-white" : "opacity-40"}`}
                    />
                  </div>
                  <div
                    className={`flex w-full items-center justify-center gap-2 rounded-2xl py-2 ${o.bg} ${
                      correct ? "ring-4 ring-white" : "opacity-40"
                    }`}
                  >
                    <Icon className="h-6 w-6 fill-white" />
                    <span className="text-xl font-black">{o.label}</span>
                  </div>
                </div>
              );
            })}
          </div>
          <p className="mt-4 rounded-2xl bg-emerald-500/20 px-4 py-3 text-center text-2xl font-extrabold">
            ✔ {HOST_OPTIONS[question.correct_option_index].label}: {question.options[question.correct_option_index]}
          </p>
        </section>

        {/* Leaderboard */}
        <section className="flex flex-col rounded-3xl bg-black/25 p-6">
          <div className="mb-4 flex items-center">
            <h3 className="text-2xl font-black">{t.result.leaderboard}</h3>
            {rows.length > 5 && (
              <button
                onClick={() => setShowAll((s) => !s)}
                className="ml-auto rounded-xl bg-white/15 px-4 py-1.5 text-lg font-bold hover:bg-white/25"
              >
                {showAll ? t.result.top5 : t.result.showAll(rows.length)}
              </button>
            )}
          </div>
          <ul className="relative space-y-3 overflow-y-auto" style={{ maxHeight: "52vh" }}>
            <AnimatePresence initial={false}>
              {visible.map((r) => (
                <motion.li
                  key={r.id}
                  layout
                  initial={{ opacity: 0, x: 40 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ type: "spring", stiffness: 160, damping: 20 }}
                  className="flex items-center gap-4 rounded-2xl bg-white px-4 py-3 text-slate-900 shadow-lg"
                >
                  <span
                    className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-2xl font-black text-white ${
                      r.rank === 1 ? "bg-amber-500" : r.rank === 2 ? "bg-slate-400" : r.rank === 3 ? "bg-orange-600" : "bg-violet-500"
                    }`}
                  >
                    {r.rank}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-2xl font-extrabold">{r.nickname}</span>
                  {r.streak >= 2 && (
                    <span className="flex items-center text-xl font-black text-orange-500" title={t.result.streak(r.streak)}>
                      <Flame className="h-6 w-6 fill-orange-400" />
                      {r.streak}
                    </span>
                  )}
                  {r.correct === null ? (
                    <span className="text-sm font-bold text-slate-400">{t.result.noAnswer}</span>
                  ) : r.correct ? (
                    <span className="text-2xl font-black text-emerald-600">+{r.gained}</span>
                  ) : (
                    <X className="h-6 w-6 text-red-500" strokeWidth={4} />
                  )}
                  <RankChange delta={r.prevRank - r.rank} />
                  <span className="w-28 text-right text-3xl font-black text-violet-700">
                    <AnimatedNumber value={r.score} />
                  </span>
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
        </section>
      </div>

      <div className="flex justify-end">
        <button
          onClick={onNext}
          disabled={advancing}
          className="flex items-center gap-3 rounded-3xl bg-emerald-500 px-10 py-5 text-3xl font-black shadow-[0_8px_0_0_#047857] transition enabled:hover:bg-emerald-400 enabled:active:translate-y-2 enabled:active:shadow-none disabled:opacity-50"
        >
          {isLast ? (
            <>
              <Flag className="h-8 w-8" /> {t.result.finish}
            </>
          ) : (
            <>
              {t.result.next} <ArrowRight className="h-8 w-8" />
            </>
          )}
        </button>
      </div>
    </div>
  );
}
