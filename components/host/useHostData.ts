"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { AppSupabaseClient } from "@/lib/supabase";
import { sameRows } from "@/lib/timing";
import type { Answer, Participant, Question, Session } from "@/types/quiz";

/** `error` value when the session row does not exist (translated by HostView). */
export const SESSION_NOT_FOUND = "session_not_found";

const byJoined = (a: Participant, b: Participant) => a.joined_at.localeCompare(b.joined_at);

/** Loads the session + quiz and keeps participants/answers/session live via Realtime. */
export function useHostData(client: AppSupabaseClient, sessionId: string) {
  const [session, setSession] = useState<Session | null>(null);
  const [quizTitle, setQuizTitle] = useState("");
  const [questions, setQuestions] = useState<Question[]>([]);
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [answers, setAnswers] = useState<Answer[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const loaded = useRef(false);

  const applyParticipants = useCallback((rows: Participant[]) => {
    setParticipants((cur) => (sameRows(cur, rows) ? cur : rows));
  }, []);

  /** Everything: participants + every answer of the session. */
  const refreshLive = useCallback(async () => {
    const [p, a] = await Promise.all([
      client.from("participants").select("*").eq("session_id", sessionId).order("joined_at"),
      client.from("answers").select("*").eq("session_id", sessionId),
    ]);
    if (p.data) applyParticipants(p.data);
    if (a.data) {
      const rows = a.data;
      setAnswers((cur) => (sameRows(cur, rows) ? cur : rows));
    }
  }, [client, sessionId, applyParticipants]);

  /** Cheap poll while a question runs: participants + only this question's answers. */
  const refreshRound = useCallback(
    async (questionId: string) => {
      const [p, a] = await Promise.all([
        client.from("participants").select("*").eq("session_id", sessionId).order("joined_at"),
        client.from("answers").select("*").eq("session_id", sessionId).eq("question_id", questionId),
      ]);
      if (p.data) applyParticipants(p.data);
      if (a.data) {
        const rows = a.data;
        setAnswers((cur) => {
          const mine = cur.filter((x) => x.question_id === questionId);
          if (sameRows(mine, rows)) return cur;
          return [...cur.filter((x) => x.question_id !== questionId), ...rows];
        });
      }
    },
    [client, sessionId, applyParticipants]
  );

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const s = await client.from("sessions").select("*").eq("id", sessionId).single();
      if (cancelled) return;
      if (s.error || !s.data) {
        setError(SESSION_NOT_FOUND);
        return setLoading(false);
      }
      const [q, quiz] = await Promise.all([
        client.from("questions").select("*").eq("quiz_id", s.data.quiz_id).order("order_index"),
        client.from("quizzes").select("title").eq("id", s.data.quiz_id).single(),
      ]);
      if (cancelled) return;
      if (q.error) setError(q.error.message);
      setSession(s.data);
      setQuestions(q.data ?? []);
      setQuizTitle(quiz.data?.title ?? "");
      await refreshLive();
      loaded.current = true;
      if (!cancelled) setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [client, sessionId, refreshLive]);

  const [connected, setConnected] = useState(true);

  // Realtime: participants (joins + "has answered" flags) and the session row.
  // Answers are admin-only (RLS), so they are fetched over REST, not Realtime.
  useEffect(() => {
    const ch = client
      .channel(`host-${sessionId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "participants", filter: `session_id=eq.${sessionId}` },
        (payload) => {
          if (payload.eventType === "DELETE") {
            const id = (payload.old as { id?: string }).id;
            setParticipants((ps) => ps.filter((p) => p.id !== id));
          } else {
            const row = payload.new as Participant;
            setParticipants((ps) =>
              ps.some((p) => p.id === row.id)
                ? ps.map((p) => (p.id === row.id ? row : p))
                : [...ps, row].sort(byJoined)
            );
          }
        }
      )
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "sessions", filter: `id=eq.${sessionId}` },
        (payload) => setSession(payload.new as Session)
      )
      .subscribe((status) => {
        const ok = status === "SUBSCRIBED";
        setConnected(ok);
        if (ok && loaded.current) refreshLive();
      });
    return () => {
      client.removeChannel(ch);
    };
  }, [client, sessionId, refreshLive]);

  // Polling safety net: every 3s while the socket is down, 10s as a heartbeat otherwise.
  useEffect(() => {
    const id = setInterval(() => loaded.current && refreshLive(), connected ? 10000 : 3000);
    const wake = () => document.visibilityState === "visible" && loaded.current && refreshLive();
    document.addEventListener("visibilitychange", wake);
    window.addEventListener("online", wake);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", wake);
      window.removeEventListener("online", wake);
    };
  }, [connected, refreshLive]);

  // Round answers are final once a question moves to results / the quiz ends.
  const status = session?.status;
  useEffect(() => {
    if (loaded.current && (status === "question_result" || status === "finished")) refreshLive();
  }, [status, refreshLive]);

  /**
   * Reloads the questions. Called when the game leaves the lobby: the teacher
   * may have edited the quiz while the lobby was open (edits are blocked by the
   * database only once a question is on screen).
   */
  const reloadQuestions = useCallback(async () => {
    const quizId = session?.quiz_id;
    if (!quizId) return;
    const { data, error } = await client.from("questions").select("*").eq("quiz_id", quizId).order("order_index");
    if (error) throw error;
    setQuestions(data ?? []);
  }, [client, session?.quiz_id]);

  /** Removes a player (their answers go with them: ON DELETE CASCADE). */
  const kick = useCallback(
    async (participantId: string) => {
      const { error } = await client.from("participants").delete().eq("id", participantId);
      if (error) throw error;
      setParticipants((ps) => ps.filter((p) => p.id !== participantId));
      setAnswers((as) => as.filter((a) => a.participant_id !== participantId));
    },
    [client]
  );

  return {
    session,
    setSession,
    quizTitle,
    questions,
    participants,
    answers,
    loading,
    error,
    connected,
    refreshLive,
    refreshRound,
    reloadQuestions,
    kick,
  };
}
