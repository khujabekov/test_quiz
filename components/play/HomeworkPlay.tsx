"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { BookOpenCheck, Check, Clock, Loader2, Vote, X } from "lucide-react";
import { rankParticipants } from "@/lib/leaderboard";
import type { StoredPlayer } from "@/lib/player-storage";
import { submitAnswer, SubmitError, supabase } from "@/lib/supabase";
import { questionDeadline, useClockOffset, usePassed, useWakeLock, vibrate } from "@/lib/timing";
import type { HomeworkStep, MyAnswer, Participant, SessionQuestion } from "@/types/quiz";
import { useI18n } from "@/components/I18nProvider";
import AnswerScreen, { type PlayerAnswer } from "./AnswerScreen";
import { FinishedScreen, Message, Spinner } from "./screens";

type Phase =
  | { kind: "loading" }
  | { kind: "ready"; step: HomeworkStep } // between questions: "Start" / "Next"
  | { kind: "question"; step: HomeworkStep }
  | { kind: "sending"; step: HomeworkStep }
  | { kind: "result"; step: HomeworkStep; answer: MyAnswer | null }
  | { kind: "late"; step: HomeworkStep }
  | { kind: "done"; closed: boolean }
  | { kind: "error"; message: string };

/**
 * A homework session on the student's phone: one question at a time from
 * hw_next(), timer kept by the server, result right after each answer.
 */
export default function HomeworkPlay({ me, onLeave }: { me: StoredPlayer; onLeave: () => void }) {
  const { t } = useI18n();
  const offset = useClockOffset(supabase);
  const [phase, setPhase] = useState<Phase>({ kind: "loading" });
  const [players, setPlayers] = useState<Participant[]>([]);
  useWakeLock(phase.kind === "question");

  const fail = useCallback(
    (message: string) => {
      if (message.includes("participant_not_found")) return onLeave(); // removed by the teacher
      setPhase({ kind: "error", message: t.play.joinFailed });
    },
    [onLeave, t.play.joinFailed]
  );

  const step = useCallback(
    async (start: boolean) => {
      setPhase({ kind: "loading" });
      const { data, error } = await supabase.rpc("hw_next", {
        p_participant_id: me.participantId,
        p_secret: me.secret,
        p_start: start,
      });
      const s = data?.[0];
      if (error || !s) return fail(error?.message ?? "");
      if (s.done) return setPhase({ kind: "done", closed: s.closed && s.idx < s.total });
      setPhase(s.question_id ? { kind: "question", step: s } : { kind: "ready", step: s });
    },
    [me, fail]
  );

  // First look: peek without starting a timer (resumes a running question after a reload).
  useEffect(() => {
    void step(false);
  }, [step]);

  // Final ranking once done.
  useEffect(() => {
    if (phase.kind !== "done") return;
    supabase
      .from("participants")
      .select("*")
      .eq("session_id", me.sessionId)
      .then(({ data }) => data && setPlayers(data));
  }, [phase.kind, me.sessionId]);

  const current = phase.kind === "question" || phase.kind === "sending" ? phase.step : null;
  const question = useMemo<SessionQuestion | null>(
    () =>
      current && current.question_id && current.question_type && current.time_limit !== null
        ? {
            id: current.question_id,
            session_id: me.sessionId,
            quiz_id: "",
            question_type: current.question_type,
            question_text: current.question_text ?? "",
            options: current.options,
            correct_options: null,
            time_limit: current.time_limit,
            order_index: current.idx,
          }
        : null,
    [current, me.sessionId]
  );
  const deadline = question && current ? questionDeadline(current.started_at, question.time_limit, offset) : null;
  const timeUp = usePassed(deadline, 500);
  useEffect(() => {
    if (phase.kind === "question" && timeUp) setPhase({ kind: "late", step: phase.step });
  }, [phase, timeUp]);

  async function answer(a: PlayerAnswer) {
    if (phase.kind !== "question" || !question) return;
    const s = phase.step;
    setPhase({ kind: "sending", step: s });
    vibrate(30);
    try {
      await submitAnswer(me.participantId, me.secret, a);
    } catch (e) {
      const code = e instanceof SubmitError ? e.code : "";
      if (code === "time_is_up" || code === "question_not_active") return setPhase({ kind: "late", step: s });
      if (code === "session_finished") return setPhase({ kind: "done", closed: true });
      if (code === "participant_not_found") return onLeave();
      if (code !== "already_answered") return setPhase({ kind: "question", step: s }); // network: try again
    }
    const { data } = await supabase.rpc("my_answer", {
      p_participant_id: me.participantId,
      p_secret: me.secret,
      p_question_id: question.id,
    });
    const mine = data?.[0] ?? null;
    if (mine && question.question_type !== "poll") vibrate(mine.is_correct ? [40, 60, 40] : 250);
    setPhase({ kind: "result", step: s, answer: mine });
  }

  if (phase.kind === "loading") return <Spinner />;
  if (phase.kind === "error") return <Message title={phase.message} />;

  if (phase.kind === "done") {
    if (phase.closed) return <Message title={t.homework.closedTitle} text={t.homework.closedText} />;
    const ranked = rankParticipants(players);
    const mine = ranked.find((p) => p.id === me.participantId);
    if (!mine) return <Spinner />;
    return (
      <>
        <FinishedScreen rank={mine.rank} total={ranked.length} score={mine.score} nickname={me.nickname} />
        <p className="fixed inset-x-4 bottom-4 text-center text-sm font-semibold text-white/70">{t.homework.doneText}</p>
      </>
    );
  }

  if (phase.kind === "ready") {
    const first = phase.step.idx === 0;
    return (
      <Centered>
        <BookOpenCheck className="h-24 w-24" />
        <h1 className="text-4xl font-black">{first ? t.homework.intro(phase.step.total) : t.homework.questionOf(phase.step.idx + 1, phase.step.total)}</h1>
        {first && <p className="max-w-sm text-lg font-semibold text-white/85">{t.homework.introText}</p>}
        <p className="rounded-2xl bg-white px-6 py-2 text-2xl font-black text-violet-800">{me.nickname}</p>
        <BigButton onClick={() => step(true)}>{first ? t.homework.start : t.homework.next}</BigButton>
      </Centered>
    );
  }

  if ((phase.kind === "question" || phase.kind === "sending") && question) {
    if (phase.kind === "sending") return <Spinner />;
    return (
      <AnswerScreen
        key={question.id}
        question={question}
        deadline={deadline}
        disabled={false}
        imageUrl={phase.step.image_url}
        showText
        onAnswer={answer}
      />
    );
  }

  const s = "step" in phase ? phase.step : null;
  const last = s ? s.idx + 1 >= s.total : false;
  const nextButton = (
    <BigButton onClick={() => step(true)}>{last ? t.homework.finish : t.homework.next}</BigButton>
  );

  if (phase.kind === "late") {
    return (
      <Centered className="bg-slate-700">
        <Clock className="h-24 w-24" />
        <h1 className="text-4xl font-black">{t.play.timesUp}</h1>
        <p className="text-xl text-white/80">{t.homework.timeUp}</p>
        {nextButton}
      </Centered>
    );
  }

  if (phase.kind === "result") {
    const a = phase.answer;
    const poll = s?.question_type === "poll";
    const correct = a?.is_correct === true;
    return (
      <Centered className={poll ? "bg-violet-600" : correct ? "bg-emerald-500" : "bg-red-500"}>
        <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 250, damping: 12 }}>
          {poll ? <Vote className="h-24 w-24" /> : correct ? <Check className="h-24 w-24" strokeWidth={4} /> : <X className="h-24 w-24" strokeWidth={4} />}
        </motion.div>
        <h1 className="text-5xl font-black">{poll ? t.play.voted : correct ? t.play.correct : t.play.incorrect}</h1>
        {correct && <p className="text-4xl font-black">{t.play.points(a?.points_earned ?? 0)}</p>}
        {!correct && !poll && a?.text_answer && <p className="text-xl font-bold">{t.play.yourAnswer(a.text_answer)}</p>}
        {s && <p className="font-bold text-white/80">{t.homework.questionOf(s.idx + 1, s.total)}</p>}
        {nextButton}
      </Centered>
    );
  }

  return <Spinner />;
}

function Centered({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <main className={`flex min-h-dvh flex-col items-center justify-center gap-5 p-6 text-center ${className}`}>{children}</main>;
}

function BigButton({ children, onClick }: { children: React.ReactNode; onClick: () => void }) {
  const [busy, setBusy] = useState(false);
  return (
    <button
      disabled={busy}
      onClick={() => {
        setBusy(true);
        onClick();
      }}
      className="mt-2 flex items-center gap-3 rounded-2xl bg-white px-8 py-4 text-2xl font-black text-violet-800 shadow-[0_6px_0_0_rgba(0,0,0,0.25)] transition active:translate-y-1 active:shadow-none disabled:opacity-60"
    >
      {busy && <Loader2 className="h-6 w-6 animate-spin" />} {children}
    </button>
  );
}
