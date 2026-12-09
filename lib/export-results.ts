import type { Answer, Participant, Question } from "@/types/quiz";
import { rankParticipants } from "./leaderboard";

function buildTable(participants: Participant[], questions: Question[], answers: Answer[]): (string | number)[][] {
  const header = [
    "Rank",
    "Nickname",
    "Total score",
    "Correct answers",
    ...questions.map((_, i) => `Q${i + 1} points`),
  ];
  const rows = rankParticipants(participants).map((p) => {
    const mine = answers.filter((a) => a.participant_id === p.id);
    return [
      p.rank,
      p.nickname,
      p.score,
      mine.filter((a) => a.is_correct).length,
      ...questions.map((q) => mine.find((a) => a.question_id === q.id)?.points_earned ?? 0),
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
  URL.revokeObjectURL(url);
}

export function exportCsv(participants: Participant[], questions: Question[], answers: Answer[], pin: string) {
  const esc = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
  const csv = buildTable(participants, questions, answers).map((r) => r.map(esc).join(",")).join("\r\n");
  // BOM so Excel opens UTF-8 (Cyrillic, Uzbek letters…) correctly.
  save(new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" }), `quiz-results-${pin}.csv`);
}

export async function exportXlsx(participants: Participant[], questions: Question[], answers: Answer[], pin: string) {
  const XLSX = await import("xlsx");
  const ws = XLSX.utils.aoa_to_sheet(buildTable(participants, questions, answers));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Results");
  XLSX.writeFile(wb, `quiz-results-${pin}.xlsx`);
}
