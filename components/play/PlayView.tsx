"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { rankParticipants } from "@/lib/leaderboard";
import { clearPlayer, loadPlayer, savePlayer, type StoredPlayer } from "@/lib/player-storage";
import { submitAnswer, SubmitError, supabase } from "@/lib/supabase";
import type { MyAnswer, Participant, Session, SessionQuestion } from "@/types/quiz";
import AnswerScreen from "./AnswerScreen";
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
  const lockedPin = pinParam && /^\d{6}$/.test(pinParam) ? pinParam : null;

  const [me, setMe] = useState<StoredPlayer | null>(null);
  const [booting, setBooting] = useState(true);
  const [ended, setEnded] = useState(false);
  const [session, setSession] = useState<Session | null>(null);
  const [question, setQuestion] = useState<SessionQuestion | null>(null);
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [myAnswer, setMyAnswer] = useState<MyAnswer | null>(null);
  const [selected, setSelected] = useState<number | null>(null);
  const [send, setSend] = useState<SendState>("idle");
  const [error, setError] = useState("");
  const [now, setNow] = useState(() => Date.now());
  const [connected, setConnected] = useState(true);
  const [answerFor, setAnswerFor] = useState<string | null>(null); // question id whose answer lookup finished
  const offset = useRef(0);
  const selectedRef = useRef<number | null>(null);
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

  // Server clock offset for the synchronized countdown
  useEffect(() => {
    const t0 = Date.now();
    supabase.rpc("server_now").then(({ data }) => {
      if (data) offset.current = (t0 + Date.now()) / 2 - new Date(data).getTime();
    });
  }, []);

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
    setSession((cur) =>
      cur &&
      cur.status === data.status &&
      cur.current_question_index === data.current_question_index &&
      cur.question_started_at === data.question_started_at
        ? cur
        : data
    );
  }, [me, leave]);

  useEffect(() => {
    if (!me) return;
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
  }, [me, refetchSession]);

  useEffect(() => {
    if (!me) return;
    const id = setInterval(refetchSession, connected ? 10000 : 3000);
    const wake = () => document.visibilityState === "visible" && refetchSession();
    document.addEventListener("visibilitychange", wake); // phone unlocked / tab refocused
    window.addEventListener("online", wake);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", wake);
      window.removeEventListener("online", wake);
    };
  }, [me, connected, refetchSession]);

  // ---- Load question / answer / scores when the phase changes -----------
  const status = session?.status;
  const qIndex = session?.current_question_index ?? 0;
  const startedAt = session?.question_started_at ?? null;
  useEffect(() => {
    if (!me || !status) return;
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
            setSelected(a.selected_option_index);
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
  }, [me, status, qIndex]);

  // New question → unlock buttons
  useEffect(() => {
    if (status === "question_active") {
      setSelected(null);
      setSend("idle");
      setMyAnswer(null);
      setError("");
      setNow(Date.now());
    }
  }, [status, qIndex, startedAt]);

  // Countdown ticker
  useEffect(() => {
    if (status !== "question_active") return;
    const id = setInterval(() => setNow(Date.now()), 100);
    return () => clearInterval(id);
  }, [status]);

  const timeLeft =
    status === "question_active" && question && startedAt
      ? question.time_limit - (now - offset.current - new Date(startedAt).getTime()) / 1000
      : 0;

  async function pick(i: number) {
    if (!me || selected !== null || !question) return;
    setSelected(i);
    setSend("sending");
    setError("");
    try {
      await submitAnswer(me.participantId, i);
      setSend("sent");
    } catch (e) {
      const code = e instanceof SubmitError ? e.code : "";
      if (code === "already_answered") setSend("sent");
      else if (code === "time_is_up" || code === "question_not_active") setSend("late");
      else {
        setSelected(null); // network / server problem: allow retry
        setSend("idle");
        setError("Could not send — tap again!");
      }
    }
  }

  const ranked = useMemo(() => rankParticipants(participants), [participants]);
  const mine = ranked.find((p) => p.id === me?.participantId);

  // ---- Render ------------------------------------------------------------
  const banner = !connected && me && session && (
    <div className="fixed inset-x-0 top-0 z-50 bg-amber-500 py-1 text-center text-sm font-bold text-slate-900">
      Reconnecting…
    </div>
  );
  const renderScreen = (): React.ReactNode => {
  if (booting) return <Spinner />;
    if (ended) {
      return (
        <Message
          title="You left the game"
          text="Scan the QR code again to rejoin."
          action={
            <button onClick={() => setEnded(false)} className="rounded-2xl bg-white px-6 py-3 text-xl font-black text-violet-800">
              Join another game
            </button>
          }
        />
      );
    }
  
    if (!me || !session) {
      return (
        <JoinScreen
          lockedPin={lockedPin}
          onJoined={(s, p) => {
            const player = { participantId: p.id, sessionId: s.id, nickname: p.nickname };
            savePlayer(player);
            setSession(s);
            setMe(player);
          }}
        />
      );
    }
  
    if (session.status === "waiting") return <WaitingScreen nickname={me.nickname} players={participants.length || 1} />;
  
    if (session.status === "finished") {
      return mine ? (
        <FinishedScreen rank={mine.rank} total={ranked.length} score={mine.score} nickname={me.nickname} />
      ) : (
        <Spinner />
      );
    }
  
    if (!question) return <Spinner />;
  
    if (session.status === "question_active") {
      if (selected !== null && send !== "late") return <SubmittedScreen selected={selected} sending={send === "sending"} />;
      if (send === "late" || timeLeft <= 0) return <TimesUpScreen late={send === "late"} />;
      return (
        <>
          <AnswerScreen question={question} timeLeft={timeLeft} disabled={false} onPick={pick} />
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
