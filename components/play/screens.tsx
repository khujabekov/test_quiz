"use client";

import { useEffect } from "react";
import { motion } from "framer-motion";
import { Check, Clock, Flame, Loader2, Vote, X } from "lucide-react";
import { correctAnswerText } from "@/lib/quiz-utils";
import { vibrate } from "@/lib/timing";
import type { MyAnswer, SessionQuestion } from "@/types/quiz";
import { HOST_OPTIONS } from "@/components/host/host-styles";
import type { PlayerAnswer } from "./AnswerScreen";
import { useI18n } from "@/components/I18nProvider";

function Center({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <main className={`flex min-h-dvh flex-col items-center justify-center gap-5 p-6 text-center ${className}`}>{children}</main>;
}

export function Spinner() {
  return (
    <Center>
      <Loader2 className="h-14 w-14 animate-spin" />
    </Center>
  );
}

export function Message({ title, text, action }: { title: string; text?: string; action?: React.ReactNode }) {
  return (
    <Center>
      <h1 className="text-4xl font-black">{title}</h1>
      {text && <p className="text-xl text-white/80">{text}</p>}
      {action}
    </Center>
  );
}

export function WaitingScreen({ nickname, players }: { nickname: string; players: number }) {
  const { t } = useI18n();
  return (
    <Center>
      <div className="flex gap-3">
        {HOST_OPTIONS.map((o, i) => {
          const Icon = o.icon;
          return (
            <motion.div
              key={i}
              animate={{ y: [0, -22, 0], rotate: [0, 12, 0] }}
              transition={{ repeat: Infinity, duration: 1.2, delay: i * 0.15 }}
              className={`flex h-16 w-16 items-center justify-center rounded-2xl ${o.bg}`}
            >
              <Icon className="h-9 w-9 fill-white text-white" />
            </motion.div>
          );
        })}
      </div>
      <h1 className="text-4xl font-black">{t.play.youreIn}</h1>
      <p className="text-2xl font-bold text-white/90">{t.play.watch}</p>
      <div className="rounded-2xl bg-white px-6 py-3 text-3xl font-black text-violet-800">{nickname}</div>
      <p className="text-lg font-semibold text-white/70">{t.play.playersInLobby(players)}</p>
    </Center>
  );
}

export function SubmittedScreen({
  answer,
  question,
  sending,
}: {
  answer: PlayerAnswer;
  question: SessionQuestion;
  sending: boolean;
}) {
  const { t } = useI18n();
  const picked = answer.options ?? [];
  // One option: the whole screen takes its colour. Several / typed: neutral.
  const single = picked.length === 1 ? HOST_OPTIONS[picked[0]] : null;
  return (
    <Center className={single ? single.bg : "bg-violet-700"}>
      <motion.div
        initial={{ scale: 0 }}
        animate={{ scale: 1 }}
        transition={{ type: "spring", stiffness: 300, damping: 14 }}
        className="flex gap-3"
      >
        {picked.map((i) => {
          const Icon = HOST_OPTIONS[i].icon;
          return <Icon key={i} className={`${single ? "h-28 w-28" : "h-16 w-16"} fill-white text-white`} />;
        })}
      </motion.div>
      {answer.text && (
        <p className="max-w-full break-words rounded-2xl bg-black/25 px-5 py-3 text-3xl font-black">{answer.text}</p>
      )}
      <h1 className="text-4xl font-black">
        {sending ? t.play.sending : question.question_type === "poll" ? t.play.voted : t.play.submitted}
      </h1>
      <p className="text-2xl font-bold text-white/90">{t.play.waitingOthers}</p>
    </Center>
  );
}

export function TimesUpScreen({ late }: { late: boolean }) {
  const { t } = useI18n();
  return (
    <Center className="bg-slate-700">
      <Clock className="h-24 w-24" />
      <h1 className="text-4xl font-black">{late ? t.play.tooLate : t.play.timesUp}</h1>
      <p className="text-xl text-white/80">{t.play.waitingResults}</p>
    </Center>
  );
}

export function ResultScreen({
  answer,
  question,
  rank,
  total,
  score,
  streak,
}: {
  answer: MyAnswer | null;
  question: SessionQuestion | null;
  rank: number;
  total: number;
  score: number;
  streak: number;
}) {
  const { t, locale } = useI18n();
  const poll = question?.question_type === "poll";
  const correct = answer?.is_correct === true;
  const bg = !answer ? "bg-slate-700" : poll ? "bg-violet-600" : correct ? "bg-emerald-500" : "bg-red-500";
  useEffect(() => {
    if (!poll) vibrate(correct ? [40, 60, 40] : 250);
  }, [correct, poll]);
  const answerText =
    question?.options && question.correct_options
      ? correctAnswerText({
          question_type: question.question_type,
          options: question.options,
          correct_options: question.correct_options,
        })
      : "";
  return (
    <Center className={bg}>
      <motion.div initial={{ scale: 0, rotate: -30 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: "spring", stiffness: 250, damping: 12 }}>
        {poll && answer ? (
          <Vote className="h-28 w-28" />
        ) : correct ? (
          <Check className="h-28 w-28" strokeWidth={4} />
        ) : (
          <X className="h-28 w-28" strokeWidth={4} />
        )}
      </motion.div>
      <h1 className="text-5xl font-black">
        {!answer ? t.play.noAnswer : poll ? t.play.voted : correct ? t.play.correct : t.play.incorrect}
      </h1>
      {poll && answer && <p className="text-xl font-bold text-white/90">{t.play.pollThanks}</p>}
      {correct && <p className="text-4xl font-black">{t.play.points(answer.points_earned ?? 0)}</p>}
      {!correct && !poll && answer?.text_answer && (
        <p className="max-w-full break-words text-xl font-bold text-white/90">{t.play.yourAnswer(answer.text_answer)}</p>
      )}
      {!correct && !poll && answerText && (
        <p className="rounded-2xl bg-black/25 px-4 py-2 text-xl font-bold">
          {question?.question_type === "type_answer" ? t.play.acceptedAnswers(answerText) : t.play.correctAnswerText(answerText)}
        </p>
      )}
      {streak >= 2 && (
        <p className="flex items-center gap-1 text-xl font-black text-amber-200">
          <Flame className="h-6 w-6" /> {t.play.streak(streak)}
        </p>
      )}
      <div className="mt-2 rounded-3xl bg-black/25 px-8 py-4">
        <p className="text-3xl font-black">{t.play.place(rank)}</p>
        <p className="text-lg font-semibold text-white/80">
          {t.play.scoreLine(score.toLocaleString(locale), rank, total)}
        </p>
      </div>
    </Center>
  );
}

export function FinishedScreen({ rank, total, score, nickname }: { rank: number; total: number; score: number; nickname: string }) {
  const { t, locale } = useI18n();
  useEffect(() => {
    if (rank <= 3) {
      // Loaded on demand: only podium finishers need it.
      import("canvas-confetti").then(({ default: confetti }) =>
        confetti({ particleCount: 160, spread: 100, origin: { y: 0.4 } })
      );
      vibrate([60, 80, 60, 80, 120]);
    }
  }, [rank]);
  const medal = rank === 1 ? "🥇" : rank === 2 ? "🥈" : rank === 3 ? "🥉" : "🎮";
  return (
    <Center>
      <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 200, damping: 10 }} className="text-9xl">
        {medal}
      </motion.div>
      <h1 className="text-5xl font-black">{t.play.finishedTitle(rank)}</h1>
      <p className="text-2xl font-bold text-white/90">{nickname}</p>
      <div className="rounded-3xl bg-white px-10 py-5 text-violet-800">
        <p className="text-5xl font-black">{score.toLocaleString(locale)}</p>
        <p className="font-bold">{t.play.totalLine(rank, total)}</p>
      </div>
      <p className="text-lg text-white/70">{t.play.thanks}</p>
    </Center>
  );
}
