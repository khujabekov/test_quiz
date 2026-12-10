import type { Answer, Participant } from "@/types/quiz";

export type LeaderRow = {
  id: string;
  nickname: string;
  score: number;
  gained: number;
  rank: number;
  prevRank: number;
  /** null = did not answer this round */
  correct: boolean | null;
  streak: number;
};

const byScore = (a: { score: number; joined_at: string }, b: { score: number; joined_at: string }) =>
  b.score - a.score || a.joined_at.localeCompare(b.joined_at);

/** Plain ranking by total score. */
export function rankParticipants(participants: Participant[]): (Participant & { rank: number })[] {
  return [...participants].sort(byScore).map((p, i) => ({ ...p, rank: i + 1 }));
}

/** Leaderboard after a round: points gained this round and rank movement. */
export function buildRows(participants: Participant[], roundAnswers: Answer[]): LeaderRow[] {
  const byParticipant = new Map(roundAnswers.map((a) => [a.participant_id, a]));
  const withGain = participants.map((p) => {
    const a = byParticipant.get(p.id);
    return { ...p, gained: a?.points_earned ?? 0, correct: a ? a.is_correct : null };
  });
  const prevRank = new Map(
    [...withGain]
      .map((p) => ({ ...p, score: p.score - p.gained }))
      .sort(byScore)
      .map((p, i) => [p.id, i + 1] as const)
  );
  return [...withGain].sort(byScore).map((p, i) => ({
    id: p.id,
    nickname: p.nickname,
    score: p.score,
    gained: p.gained,
    rank: i + 1,
    prevRank: prevRank.get(p.id) ?? i + 1,
    correct: p.correct,
    streak: p.streak,
  }));
}

export function ordinal(n: number): string {
  const v = n % 100;
  if (v >= 11 && v <= 13) return `${n}th`;
  return `${n}${["th", "st", "nd", "rd"][n % 10 > 3 ? 0 : n % 10]}`;
}
