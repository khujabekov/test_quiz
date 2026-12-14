"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Loader2, Maximize, Minimize, Volume2, VolumeX, WifiOff, X } from "lucide-react";
import { buildRows } from "@/lib/leaderboard";
import { setSoundEnabled, sfx } from "@/lib/sounds";
import { questionDeadline, useClockOffset, usePassed, useWakeLock } from "@/lib/timing";
import { useAdmin } from "@/components/admin/AdminProvider";
import HomeworkHost from "./HomeworkHost";
import Lobby from "./Lobby";
import Podium from "./Podium";
import QuestionView from "./QuestionView";
import ResultView from "./ResultView";
import { LanguageSwitcher, useI18n } from "@/components/I18nProvider";
import { SESSION_NOT_FOUND, useHostData } from "./useHostData";

export default function HostView({ sessionId }: { sessionId: string }) {
  const { client } = useAdmin();
  const { t } = useI18n();
  const { session, setSession, quizTitle, questions, participants, answers, loading, error, connected, refreshRound, reloadQuestions, kick } =
    useHostData(client, sessionId);
  const [soundOn, setSoundOn] = useState(false); // muted by default; the choice is remembered
  const [fullscreen, setFullscreen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState("");
  const offset = useClockOffset(client); // client clock − server clock, ms
  const advancedKey = useRef<string | null>(null);

  // Sound preference
  useEffect(() => {
    if (localStorage.getItem("quiz_sound") === "on") setSoundOn(true);
  }, []);
  const soundLoaded = useRef(false);
  useEffect(() => {
    setSoundEnabled(soundOn);
    if (soundLoaded.current) localStorage.setItem("quiz_sound", soundOn ? "on" : "off");
    soundLoaded.current = true;
  }, [soundOn]);

  useWakeLock(true); // keep the projector from going to sleep mid-quiz

  const status = session?.status;
  const question = session ? questions[session.current_question_index] : undefined;

  // The countdown itself ticks inside QuestionView; here we only need to know when it ends.
  const deadline =
    status === "question_active" ? questionDeadline(session?.question_started_at, question?.time_limit, offset) : null;
  // 1s grace after the countdown hits 0 so answers tapped at the buzzer still arrive.
  const expired = usePassed(deadline, 1000);

  const roundAnswers = useMemo(
    () => (question ? answers.filter((a) => a.question_id === question.id) : []),
    [answers, question]
  );
  // "Has answered" comes from participants (Realtime-friendly); answer rows are admin-only.
  // Answer rows (REST) count too, so a missed Realtime event can't leave the round hanging.
  const answeredCount = useMemo(() => {
    if (!question) return 0;
    const answeredIds = new Set(roundAnswers.map((a) => a.participant_id));
    return participants.filter((p) => p.answered_question_index === question.order_index || answeredIds.has(p.id))
      .length;
  }, [participants, roundAnswers, question]);
  const allAnswered = participants.length > 0 && answeredCount >= participants.length;

  // While a question runs, re-check who has answered every 1.5s (Realtime is the fast path).
  const questionId = status === "question_active" ? question?.id : undefined;
  useEffect(() => {
    if (!questionId) return;
    const id = setInterval(() => refreshRound(questionId), 1500);
    return () => clearInterval(id);
  }, [questionId, refreshRound]);
  const rows = useMemo(
    () => (status === "question_result" ? buildRows(participants, roundAnswers) : []),
    [status, participants, roundAnswers]
  );
  const roundKey = session ? `${session.id}:${session.current_question_index}` : "";

  async function setStatus(next: "question_result" | "finished") {
    const { data, error } = await client.from("sessions").update({ status: next }).eq("id", sessionId).select().single();
    if (error) throw error;
    setSession(data);
  }

  // Auto-advance to results: timer hit 0, or everyone answered.
  useEffect(() => {
    if (status !== "question_active" || (!expired && !allAnswered)) return;
    const go = async () => {
      if (advancedKey.current === roundKey) return;
      advancedKey.current = roundKey;
      try {
        await setStatus("question_result");
      } catch (e) {
        advancedKey.current = null;
        setActionError((e as Error).message);
      }
    };
    if (expired) {
      go();
      return;
    }
    const t = setTimeout(go, 700); // brief beat so the last answer registers
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, expired, allAnswered, roundKey]);

  // Sound effects
  const prevCount = useRef(0);
  useEffect(() => {
    if (status === "waiting" && session?.mode === "live" && participants.length > prevCount.current) sfx.join();
    prevCount.current = participants.length;
  }, [participants.length, status, session?.mode]);
  useEffect(() => {
    if (status === "question_active") sfx.start();
    if (status === "question_result") sfx.reveal();
    if (status === "finished") sfx.fanfare();
  }, [status, roundKey]);
  const prevAnswered = useRef(0);
  useEffect(() => {
    if (status === "question_active" && answeredCount > prevAnswered.current) sfx.answer();
    prevAnswered.current = status === "question_active" ? answeredCount : 0;
  }, [answeredCount, status]);

  async function startQuestion(index: number) {
    setBusy(true);
    setActionError("");
    if (session?.status === "waiting") {
      try {
        await reloadQuestions();
      } catch (e) {
        setActionError((e as Error).message);
        return setBusy(false);
      }
    }
    const { data, error } = await client.rpc("start_question", { p_session_id: sessionId, p_index: index });
    if (error) setActionError(error.message);
    else {
      advancedKey.current = null;
      setSession(data);
    }
    setBusy(false);
  }

  /** Teacher ends the question before the timer runs out. */
  async function endQuestionNow() {
    if (!session || session.status !== "question_active" || advancedKey.current === roundKey) return;
    advancedKey.current = roundKey;
    setBusy(true);
    try {
      await setStatus("question_result");
    } catch (e) {
      advancedKey.current = null;
      setActionError((e as Error).message);
    }
    setBusy(false);
  }

  async function removePlayer(id: string) {
    setActionError("");
    try {
      await kick(id);
    } catch (e) {
      setActionError((e as Error).message);
    }
  }

  async function next() {
    if (!session) return;
    if (session.current_question_index + 1 < questions.length) {
      await startQuestion(session.current_question_index + 1);
    } else {
      setBusy(true);
      try {
        await setStatus("finished");
      } catch (e) {
        setActionError((e as Error).message);
      }
      setBusy(false);
    }
  }

  // Full screen + keyboard shortcuts: Space / → = start or next, F = full screen, M = mute
  useEffect(() => {
    const onChange = () => setFullscreen(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);
  const toggleFullscreen = () =>
    document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen().catch(() => {});

  const actionRef = useRef<() => void>(() => {});
  actionRef.current = () => {
    if (busy || !session || session.mode === "homework") return;
    if (session.status === "waiting" && participants.length > 0) startQuestion(0);
    else if (session.status === "question_result") next();
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey || ["INPUT", "TEXTAREA"].includes(t.tagName)) return;
      if (e.key === " " || e.key === "ArrowRight") {
        e.preventDefault();
        actionRef.current();
      } else if (e.key === "f" || e.key === "F") toggleFullscreen();
      else if (e.key === "m" || e.key === "M") setSoundOn((on) => !on);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  let body: React.ReactNode;
  if (loading) {
    body = (
      <div className="flex h-[calc(100vh-4rem)] items-center justify-center">
        <Loader2 className="h-16 w-16 animate-spin" />
      </div>
    );
  } else if (error || !session) {
    body = (
      <div className="flex h-[calc(100vh-4rem)] flex-col items-center justify-center gap-4 text-center">
        <p className="text-3xl font-black">{!error || error === SESSION_NOT_FOUND ? t.host.notFound : error}</p>
        <Link href="/admin" className="rounded-2xl bg-white px-6 py-3 text-xl font-black text-violet-900">
          {t.host.backToDashboard}
        </Link>
      </div>
    );
  } else if (session.mode === "homework") {
    body = (
      <HomeworkHost
        client={client}
        session={session}
        onSession={setSession}
        title={quizTitle}
        questions={questions}
        participants={participants}
        answers={answers}
        onKick={removePlayer}
      />
    );
  } else if (session.status === "waiting") {
    body = (
      <Lobby
        session={session}
        title={quizTitle}
        participants={participants}
        questionCount={questions.length}
        starting={busy}
        onStart={() => startQuestion(0)}
        onKick={removePlayer}
      />
    );
  } else if (session.status === "finished") {
    body = <Podium participants={participants} questions={questions} answers={answers} pin={session.pin_code} />;
  } else if (!question) {
    body = <p className="p-10 text-3xl font-black">{t.host.noQuestion(session.current_question_index + 1)}</p>;
  } else if (session.status === "question_active") {
    body = (
      <QuestionView
        question={question}
        index={session.current_question_index}
        total={questions.length}
        deadline={deadline}
        answered={answeredCount}
        participantCount={participants.length}
        ending={busy}
        onEndNow={endQuestionNow}
      />
    );
  } else {
    body = (
      <ResultView
        question={question}
        index={session.current_question_index}
        total={questions.length}
        roundAnswers={roundAnswers}
        rows={rows}
        isLast={session.current_question_index + 1 >= questions.length}
        advancing={busy}
        onNext={next}
      />
    );
  }

  return (
    <div className="min-h-screen text-white">
      <header className="flex h-16 items-center gap-3 px-4">
        <Link
          href="/admin"
          title={t.host.leave}
          aria-label={t.host.leave}
          className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/10 hover:bg-white/20"
        >
          <X className="h-6 w-6" />
        </Link>
        {session && status !== "waiting" && session.mode === "live" && (
          <span className="rounded-xl bg-white/10 px-4 py-2 font-mono text-xl font-bold">{t.common.pin(session.pin_code)}</span>
        )}
        {actionError && <span className="rounded-xl bg-red-500 px-4 py-2 font-bold">{actionError}</span>}
        {!connected && (
          <span className="flex items-center gap-2 rounded-xl bg-amber-500 px-4 py-2 font-bold text-slate-900">
            <WifiOff className="h-5 w-5" /> {t.common.reconnecting}
          </span>
        )}
        <LanguageSwitcher className="ml-auto" />
        <button
          onClick={() => setSoundOn((s) => !s)}
          title={`${soundOn ? t.host.mute : t.host.unmute} (M)`}
          aria-label={soundOn ? t.host.mute : t.host.unmute}
          className="flex h-11 items-center gap-2 rounded-xl bg-white/10 px-3 font-bold hover:bg-white/20"
        >
          {soundOn ? <Volume2 className="h-6 w-6" /> : <VolumeX className="h-6 w-6" />}
          <span className="hidden sm:inline">{soundOn ? t.host.soundOn : t.host.soundOff}</span>
        </button>
        <button
          onClick={toggleFullscreen}
          title={`${fullscreen ? t.host.exitFullscreen : t.host.enterFullscreen} (F)`}
          aria-label={fullscreen ? t.host.exitFullscreen : t.host.enterFullscreen}
          className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/10 hover:bg-white/20"
        >
          {fullscreen ? <Minimize className="h-6 w-6" /> : <Maximize className="h-6 w-6" />}
        </button>
      </header>
      {body}
    </div>
  );
}
