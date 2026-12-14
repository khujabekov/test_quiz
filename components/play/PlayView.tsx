"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { rankParticipants } from "@/lib/leaderboard";
import { clearPlayer, loadPlayer, savePlayer, type StoredPlayer } from "@/lib/player-storage";
import { submitAnswer, SubmitError, supabase } from "@/lib/supabase";
import { questionDeadline, useClockOffset, usePassed, useWakeLock, vibrate } from "@/lib/timing";
import type { MyAnswer, Participant, Session, SessionQuestion } from "@/types/quiz";
import { useI18n } from "@/components/I18nProvider";
import AnswerScreen, { type PlayerAnswer } from "./AnswerScreen";
import HomeworkPlay from "./HomeworkPlay";
import JoinScreen from "./JoinScreen";
import {
  FinishedScreen,
  Message,
  ResultScreen,
  Spinner,
  SubmittedScreen,
  TimesUpScreen,
  WaitingScreen,
} from "./screens";

type SendState = "idle" | "sending" | "sent" | "late";

export default function PlayView() {
  const pinParam = useSearchParams().get("pin");
  const { t } = useI18n();
  const lockedPin = pinParam && /^\d{6}$/.test(pinParam) ? pinParam : null;

  const [me, setMe] = useState<StoredPlayer | null>(null);
  const [booting, setBooting] = useState(true);
  const [ended, setEnded] = useState(false);
  const [session, setSession] = useState<Session | null>(null);
  const [question, setQuestion] = useState<SessionQuestion | null>(null);
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [myAnswer, setMyAnswer] = useState<MyAnswer | null>(null);
  const [selected, setSelected] = useState<PlayerAnswer | null>(null);
  /** Last answer that failed to send, so a retry starts from what the player had. */
  const [retryDraft, setRetryDraft] = useState<PlayerAnswer | null>(null);
  const [send, setSend] = useState<SendState>("idle");
  const [error, setError] = useState("");
  const [lobbyCount, setLobbyCount] = useState<number | null>(null);
  const [connected, setConnected] = useState(true);
  const [answerFor, setAnswerFor] = useState<string | null>(null); // question id whose answer lookup finished
  const offset = useClockOffset(supabase);
  const selectedRef = useRef<PlayerAnswer | null>(null);
  selectedRef.current = selected;

  const leave = useCallback(() => {
    clearPlayer();
    setMe(null);
    setSession(null);
    setEnded(true);
  }, []);

  // ---- Resume after refresh -------------------------------------------
  useEffect(() => {
    (async () => {
      const stored = loadPlayer();
      if (stored) {
        const [s, p] = await Promise.all([
          supabase.from("sessions").select("*").eq("id", stored.sessionId).maybeSingle(),
          supabase.from("participants").select("id").eq("id", stored.participantId).maybeSingle(),
        ]);
        const samePin = !lockedPin || s.data?.pin_code === lockedPin;
        if (s.data && p.data && samePin && s.data.status !== "finished") {
          setSession(s.data);
          setMe(stored);
        } else if (s.data && p.data && samePin) {
          setSession(s.data); // finished game: still show the final rank
          setMe(stored);
        } else clearPlayer();
      }
      setBooting(false);
    })();
  }, [lockedPin]);

  // ---- Live session updates -------------------------------------------
  // One Realtime subscription (session row only) + polling. If the socket drops the
  // poll runs every 3s; while connected it is just a 10s heartbeat. Polling also
  // detects being kicked (participant row deleted) and a deleted session.
  const refetchSession = useCallback(async () => {
    if (!me) return;
    const [s, p] = await Promise.all([
      supabase.from("sessions").select("*").eq("id", me.sessionId).maybeSingle(),
      supabase.from("participants").select("id").eq("id", me.participantId).maybeSingle(),
    ]);
    if (s.error || p.error) return; // network error: keep current state, retry on next poll
    if (!s.data || !p.data) return leave();
    const data = s.data;
    if (data.status === "waiting") {
      // Lobby: keep "N players" fresh without a Realtime channel per phone.
      const { count } = await supabase
        .from("participants")
        .select("id", { count: "exact", head: true })
        .eq("session_id", me.sessionId);
      if (count !== null) setLobbyCount(count);
    }
    setSession((cur) =>
      cur &&
      cur.status === data.status &&
      cur.current_question_index === data.current_question_index &&
      cur.question_started_at === data.question_started_at
        ? cur
        : data
    );
  }, [me, leave]);

  // Homework runs its own flow (HomeworkPlay): none of the live polling below.
  const live = session?.mode !== "homework";

  useEffect(() => {
    if (!me || !live) return;
    const ch = supabase
      .channel(`play-${me.sessionId}`)
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "sessions", filter: `id=eq.${me.sessionId}` },
        (payload) => setSession(payload.new as Session)
      )
      .subscribe((status) => {
        const ok = status === "SUBSCRIBED";
        setConnected(ok);
        if (ok) refetchSession(); // catch up on anything missed while offline
      });
    return () => {
      supabase.removeChannel(ch);
    };
  }, [me, live, refetchSession]);

  useEffect(() => {
    if (!me || !live) return;
    const id = setInterval(refetchSession, !connected ? 3000 : session?.status === "waiting" ? 5000 : 10000);
    const wake = () => document.visibilityState === "visible" && refetchSession();
    document.addEventListener("visibilitychange", wake); // phone unlocked / tab refocused
    window.addEventListener("online", wake);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", wake);
      window.removeEventListener("online", wake);
    };
  }, [me, live, connected, refetchSession, session?.status]);

  // ---- Load question / answer / scores when the phase changes -----------
  const status = session?.status;
  const qIndex = session?.current_question_index ?? 0;
  const startedAt = session?.question_started_at ?? null;
  useEffect(() => {
    if (!me || !status || !live) return;
    let cancelled = false;
    setAnswerFor(null); // result screen waits until this phase's answer lookup finishes
    (async () => {
      if (status !== "waiting") {
        const { data: q } = await supabase
          .from("session_questions")
          .select("*")
          .eq("session_id", me.sessionId)
          .eq("order_index", qIndex)
          .maybeSingle();
        if (cancelled) return;
        setQuestion(q);
        if (q) {
          // The host jumps to the results the instant everyone has answered, so the
          // answer row can lag behind the status change. Retry before concluding
          // "no answer" (only when we know we sent one, or the request failed).
          let a: MyAnswer | null = null;
          for (let attempt = 0; attempt < 6; attempt++) {
            const { data, error } = await supabase.rpc("my_answer", {
              p_participant_id: me.participantId,
              p_secret: me.secret,
              p_question_id: q.id,
            });
            if (cancelled) return;
            a = data?.[0] ?? null;
            if (a) break;
            if (!error && selectedRef.current === null) break; // genuinely unanswered
            await new Promise((r) => setTimeout(r, 400));
            if (cancelled) return;
          }
          setMyAnswer(a);
          setAnswerFor(q.id);
          if (a) {
            setSelected({ options: a.selected_options, text: a.text_answer });
            setSend("sent");
          }
        }
      }
      if (status === "waiting" || status === "question_result" || status === "finished") {
        const { data } = await supabase.from("participants").select("*").eq("session_id", me.sessionId);
        if (!cancelled && data) setParticipants(data);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [me, live, status, qIndex]);

  // New question → unlock buttons
  useEffect(() => {
    if (status === "question_active") {
      setSelected(null);
      setRetryDraft(null);
      setSend("idle");
      setMyAnswer(null);
      setError("");
    }
  }, [status, qIndex, startedAt]);

  // The countdown ticks inside AnswerScreen; this screen only needs to know when time is up.
  const deadline =
    status === "question_active" && question?.order_index === qIndex
      ? questionDeadline(startedAt, question.time_limit, offset)
      : null;
  const timeUp = usePassed(deadline);

  useWakeLock(!!me && !!session && live && session.status !== "finished");

  async function answer(a: PlayerAnswer) {
    if (!me || selected !== null || !question) return;
    setSelected(a);
    setSend("sending");
    setError("");
    try {
      vibrate(30);
      await submitAnswer(me.participantId, me.secret, a);
      setSend("sent");
      setRetryDraft(null);
    } catch (e) {
      const code = e instanceof SubmitError ? e.code : "";
      if (code === "already_answered") setSend("sent");
      else if (code === "time_is_up" || code === "question_not_active") setSend("late");
      else {
        setSelected(null); // network / server problem: allow retry
        setRetryDraft(a);
        setSend("idle");
        setError(t.play.sendFailed);
      }
    }
  }

  const ranked = useMemo(() => rankParticipants(participants), [participants]);
  const mine = ranked.find((p) => p.id === me?.participantId);

  // ---- Render ------------------------------------------------------------
  const banner = !connected && me && session && (
    <div className="fixed inset-x-0 top-0 z-50 bg-amber-500 py-1 text-center text-sm font-bold text-slate-900">
      {t.common.reconnecting}
    </div>
  );
  const renderScreen = (): React.ReactNode => {
    if (booting) return <Spinner />;
    if (ended) {
      return (
        <Message
          title={t.play.leftTitle}
          text={t.play.leftText}
          action={
            <button onClick={() => setEnded(false)} className="rounded-2xl bg-white px-6 py-3 text-xl font-black text-violet-800">
              {t.play.joinAnother}
            </button>
          }
        />
      );
    }
  
    if (!me || !session) {
      return (
        <JoinScreen
          lockedPin={lockedPin}
          onJoined={(s, player) => {
            savePlayer(player);
            setSession(s);
            setMe(player);
          }}
        />
      );
    }
  
    if (session.mode === "homework") return <HomeworkPlay me={me} onLeave={leave} />;

    if (session.status === "waiting") {
      return <WaitingScreen nickname={me.nickname} players={lobbyCount ?? (participants.length || 1)} />;
    }
  
    if (session.status === "finished") {
      return mine ? (
        <FinishedScreen rank={mine.rank} total={ranked.length} score={mine.score} nickname={me.nickname} />
      ) : (
        <Spinner />
      );
    }
  
    // Also wait while the next question is still loading (never show the previous one).
    if (!question || question.order_index !== session.current_question_index) return <Spinner />;
  
    if (session.status === "question_active") {
      if (selected !== null && send !== "late") {
        return <SubmittedScreen answer={selected} question={question} sending={send === "sending"} />;
      }
      if (send === "late" || timeUp) return <TimesUpScreen late={send === "late"} />;
      return (
        <>
          <AnswerScreen
            key={question.id}
            question={question}
            deadline={deadline}
            disabled={false}
            initial={retryDraft}
            onAnswer={answer}
          />
          {error && (
            <p className="fixed inset-x-4 top-16 rounded-2xl bg-red-500 px-4 py-3 text-center text-lg font-bold shadow-xl">
              {error}
            </p>
          )}
        </>
      );
    }
  
    // question_result
    if (!mine || answerFor !== question.id) return <Spinner />;
    return (
      <ResultScreen
        answer={myAnswer}
        question={question}
        rank={mine.rank}
        total={ranked.length}
        score={mine.score}
        streak={mine.streak}
      />
    );
  };

  return (
    <>
      {banner}
      {renderScreen()}
    </>
  );
}
