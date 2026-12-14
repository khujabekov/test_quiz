"use client";

import { memo, useEffect } from "react";
import { motion } from "framer-motion";
import { CheckCircle2, Keyboard, Loader2, SkipForward } from "lucide-react";
import { sfx } from "@/lib/sounds";
import { useTimeLeft } from "@/lib/timing";
import type { Question } from "@/types/quiz";
import { useI18n } from "@/components/I18nProvider";
import { HOST_OPTIONS } from "./host-styles";

/** The only part of the question screen that re-renders every 100ms. */
function CountdownRing({ deadline, total }: { deadline: number | null; total: number }) {
  const timeLeft = useTimeLeft(deadline);
  const seconds = Math.max(0, Math.ceil(timeLeft));
  useEffect(() => {
    if (deadline !== null && seconds > 0 && seconds <= 5) sfx.tick();
  }, [seconds, deadline]);
  const r = 52;
  const circ = 2 * Math.PI * r;
  const frac = Math.max(0, Math.min(1, timeLeft / total));
  const color = frac > 0.5 ? "#34d399" : frac > 0.25 ? "#fbbf24" : "#f87171";
  return (
    <div className="relative h-36 w-36 shrink-0 lg:h-44 lg:w-44">
      <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90">
        <circle cx="60" cy="60" r={r} fill="rgba(0,0,0,0.3)" stroke="rgba(255,255,255,0.2)" strokeWidth="10" />
        <circle
          cx="60"
          cy="60"
          r={r}
          fill="none"
          stroke={color}
          strokeWidth="10"
          strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={circ * (1 - frac)}
          style={{ transition: "stroke-dashoffset 0.12s linear, stroke 0.3s" }}
        />
      </svg>
      <motion.span
        key={seconds}
        initial={{ scale: 1.3 }}
        animate={{ scale: 1 }}
        className="absolute inset-0 flex items-center justify-center text-6xl font-black tabular-nums lg:text-7xl"
      >
        {seconds}
      </motion.span>
    </div>
  );
}

export default memo(function QuestionView({
  question,
  index,
  total,
  deadline,
  answered,
  participantCount,
  ending = false,
  onEndNow,
  revealed = false,
}: {
  question: Question;
  index: number;
  total: number;
  /** Client-clock ms when the countdown hits 0. */
  deadline: number | null;
  answered: number;
  participantCount: number;
  ending?: boolean;
  onEndNow?: () => void;
  revealed?: boolean;
}) {
  const { t } = useI18n();
  return (
    <div className="flex min-h-[calc(100vh-4rem)] flex-col gap-6 p-6 lg:p-10">
      <div className="flex items-center gap-6">
        <span className="rounded-2xl bg-white px-5 py-2 text-2xl font-black text-violet-900">
          {index + 1} / {total}
        </span>
        <div className="flex-1 rounded-3xl bg-white px-8 py-6 text-center shadow-xl">
          <h2 className="text-3xl font-black leading-tight text-slate-900 lg:text-5xl">{question.question_text}</h2>
        </div>
        <CountdownRing deadline={deadline} total={question.time_limit} />
      </div>

      {question.image_url && (
        <div className="flex min-h-0 justify-center">
          {/* eslint-disable-next-line @next/next/no-img-element -- data URL from the question row */}
          <img
            src={question.image_url}
            alt=""
            className="max-h-[34vh] rounded-3xl bg-white object-contain p-2 shadow-xl"
          />
        </div>
      )}

      <div className="relative flex items-center justify-center">
        <div className="rounded-full bg-black/30 px-8 py-3 text-3xl font-black">
          <span className="text-amber-300">{answered}</span> / {participantCount} {t.question.answered}
        </div>
        {onEndNow && (
          <button
            onClick={onEndNow}
            disabled={ending}
            title={t.question.endNowTitle}
            className="absolute right-0 flex items-center gap-2 rounded-2xl bg-white/15 px-4 py-2.5 text-lg font-extrabold hover:bg-white/25 disabled:opacity-50"
          >
            {ending ? <Loader2 className="h-5 w-5 animate-spin" /> : <SkipForward className="h-5 w-5" />}
            <span className="hidden md:inline">{t.question.endNow}</span>
          </button>
        )}
      </div>

      {question.question_type !== "quiz" && (
        <p className="text-center text-2xl font-extrabold text-white/90">
          {question.question_type === "multi"
            ? t.question.hintMulti
            : question.question_type === "poll"
              ? t.question.hintPoll
              : question.question_type === "true_false"
                ? t.question.hintTrueFalse
                : null}
        </p>
      )}

      {question.question_type === "type_answer" ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-4 rounded-3xl bg-black/25 p-8 text-center">
          <Keyboard className="h-20 w-20 text-white/80" />
          <p className="text-4xl font-black">{t.question.typeOnPhone}</p>
          {revealed && (
            <p className="rounded-2xl bg-emerald-500 px-6 py-3 text-3xl font-black">✔ {question.options.join(" / ")}</p>
          )}
        </div>
      ) : (
        <div className="grid flex-1 grid-cols-2 gap-5">
          {question.options.map((text, i) => {
            const o = HOST_OPTIONS[i];
            const Icon = o.icon;
            const correct = revealed && question.correct_options.includes(i);
            const dim = revealed && question.question_type !== "poll" && !correct;
            return (
              <motion.div
                key={i}
                initial={{ y: 40, opacity: 0 }}
                animate={{ y: 0, opacity: dim ? 0.35 : 1 }}
                transition={{ delay: i * 0.08 }}
                className={`flex items-center gap-5 rounded-3xl px-7 py-6 ${o.bg} ${o.shadow} ${
                  correct ? "ring-8 ring-white" : ""
                }`}
              >
                <Icon className="h-12 w-12 shrink-0 fill-white text-white lg:h-16 lg:w-16" />
                <span className="flex-1 text-3xl font-extrabold leading-tight lg:text-4xl">{text}</span>
                {correct && <CheckCircle2 className="h-14 w-14 shrink-0 text-white" />}
              </motion.div>
            );
          })}
        </div>
      )}
    </div>
  );
});
