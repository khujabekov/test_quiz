import type { Answer, Participant, Question } from "@/types/quiz";
import type { Dict } from "./i18n/dict";
import type { AppSupabaseClient } from "./supabase";
import { rankParticipants } from "./leaderboard";

/** What the exports need from a question (no image: it can be megabytes). */
export type ReportQuestion = Pick<Question, "id" | "question_text" | "options" | "correct_option_index" | "order_index">;

type Cell = string | number;
/** Column / sheet names in the UI language. */
export type ExportLabels = Dict["export"];

function indexAnswers(answers: Answer[]) {
  const byPlayer = new Map<string, Map<string, Answer>>();
  for (const a of answers) {
    let m = byPlayer.get(a.participant_id);
    if (!m) byPlayer.set(a.participant_id, (m = new Map()));
    m.set(a.question_id, a);
  }
  return byPlayer;
}

/** One row per player: rank, score, correct count, points per question. */
function playersTable(participants: Participant[], questions: ReportQuestion[], answers: Answer[], L: ExportLabels): Cell[][] {
  const byPlayer = indexAnswers(answers);
  const header = [
    L.rank,
    L.nickname,
    L.totalScore,
    L.correctAnswers,
    L.accuracy,
    ...questions.map((_, i) => L.questionPoints(i + 1)),
  ];
  const rows = rankParticipants(participants).map((p) => {
    const mine = byPlayer.get(p.id) ?? new Map<string, Answer>();
    let correct = 0;
    for (const a of mine.values()) if (a.is_correct) correct++;
    return [
      p.rank,
      p.nickname,
      p.score,
      correct,
      questions.length ? Math.round((correct / questions.length) * 100) : 0,
      ...questions.map((q) => mine.get(q.id)?.points_earned ?? 0),
    ];
  });
  return [header, ...rows];
}

/** One row per question: how the class did. Shows which topics need revisiting. */
function questionsTable(participants: Participant[], questions: ReportQuestion[], answers: Answer[], L: ExportLabels): Cell[][] {
  const header = ["#", L.question, L.correctAnswer, L.answered, L.correct, L.correctPct, "A", "B", "C", "D", L.noAnswer];
  const byQuestion = new Map<string, Answer[]>();
  for (const a of answers) {
    const list = byQuestion.get(a.question_id);
    if (list) list.push(a);
    else byQuestion.set(a.question_id, [a]);
  }
  const rows = questions.map((q, i) => {
    const list = byQuestion.get(q.id) ?? [];
    const counts = [0, 0, 0, 0];
    let correct = 0;
    for (const a of list) {
      counts[a.selected_option_index]++;
      if (a.is_correct) correct++;
    }
    return [
      i + 1,
      q.question_text,
      `${"ABCD"[q.correct_option_index]}: ${q.options[q.correct_option_index]}`,
      list.length,
      correct,
      list.length ? Math.round((correct / list.length) * 100) : 0,
      ...counts,
      Math.max(0, participants.length - list.length),
    ];
  });
  return [header, ...rows];
}

function save(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportCsv(
  participants: Participant[],
  questions: ReportQuestion[],
  answers: Answer[],
  pin: string,
  labels: ExportLabels
) {
  const esc = (v: Cell) => `"${String(v).replace(/"/g, '""')}"`;
  const csv = playersTable(participants, questions, answers, labels).map((r) => r.map(esc).join(",")).join("\r\n");
  // BOM so Excel opens UTF-8 (Cyrillic, Uzbek letters…) correctly.
  save(new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" }), `quiz-results-${pin}.csv`);
}

export async function exportXlsx(
  participants: Participant[],
  questions: ReportQuestion[],
  answers: Answer[],
  pin: string,
  labels: ExportLabels
) {
  const XLSX = await import("xlsx");
  const wb = XLSX.utils.book_new();
  const players = XLSX.utils.aoa_to_sheet(playersTable(participants, questions, answers, labels));
  players["!cols"] = [{ wch: 6 }, { wch: 22 }, { wch: 12 }, { wch: 15 }, { wch: 11 }];
  XLSX.utils.book_append_sheet(wb, players, labels.resultsSheet);
  const qs = XLSX.utils.aoa_to_sheet(questionsTable(participants, questions, answers, labels));
  qs["!cols"] = [{ wch: 4 }, { wch: 50 }, { wch: 28 }, { wch: 10 }, { wch: 9 }, { wch: 10 }];
  XLSX.utils.book_append_sheet(wb, qs, labels.questionsSheet);
  XLSX.writeFile(wb, `quiz-results-${pin}.xlsx`);
}

/** Everything an export needs for one past session (teacher client). */
export async function loadSessionReport(client: AppSupabaseClient, sessionId: string) {
  const s = await client.from("sessions").select("*").eq("id", sessionId).single();
  if (s.error) throw s.error;
  const [p, q, a] = await Promise.all([
    client.from("participants").select("*").eq("session_id", sessionId),
    client
      .from("questions")
      .select("id, question_text, options, correct_option_index, order_index")
      .eq("quiz_id", s.data.quiz_id)
      .order("order_index"),
    client.from("answers").select("*").eq("session_id", sessionId),
  ]);
  const err = p.error ?? q.error ?? a.error;
  if (err) throw err;
  return {
    session: s.data,
    participants: p.data ?? [],
    questions: (q.data ?? []) as ReportQuestion[],
    answers: a.data ?? [],
  };
}
