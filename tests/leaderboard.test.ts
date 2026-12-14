import { describe, expect, it } from "vitest";
import { buildRows, rankParticipants } from "@/lib/leaderboard";
import type { Answer, Participant } from "@/types/quiz";

const player = (id: string, score: number, joined: string): Participant => ({
  id,
  session_id: "s",
  nickname: id,
  score,
  streak: 0,
  answered_question_index: -1,
  hw_index: 0,
  hw_started_at: null,
  finished_at: null,
  joined_at: joined,
});

describe("rankParticipants", () => {
  it("sorts by score, ties by who joined first", () => {
    const ranked = rankParticipants([player("b", 500, "2"), player("a", 900, "3"), player("c", 500, "1")]);
    expect(ranked.map((p) => [p.id, p.rank])).toEqual([
      ["a", 1],
      ["c", 2],
      ["b", 3],
    ]);
  });
});

describe("buildRows", () => {
  it("shows points gained this round and the previous rank", () => {
    const answers = [{ participant_id: "b", points_earned: 900, is_correct: true }] as Answer[];
    const rows = buildRows([player("a", 1000, "1"), player("b", 1400, "2")], answers);
    expect(rows[0]).toMatchObject({ id: "b", rank: 1, prevRank: 2, gained: 900, correct: true });
    expect(rows[1]).toMatchObject({ id: "a", rank: 2, prevRank: 1, gained: 0, correct: null });
  });
});
