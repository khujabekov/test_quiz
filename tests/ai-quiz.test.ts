import { describe, expect, it } from "vitest";
import { normalizeAiQuestions } from "@/lib/ai-quiz";

describe("normalizeAiQuestions", () => {
  it("accepts short keys and keeps the right answer after shuffling", () => {
    const { questions, skipped } = normalizeAiQuestions({
      questions: [{ q: " 2 + 2? ", o: ["3", "4", "5", "6"], a: 1 }],
    });
    expect(skipped).toBe(0);
    expect(questions).toHaveLength(1);
    const q = questions[0];
    expect(q.question_text).toBe("2 + 2?");
    expect(q.options[q.correct_option_index]).toBe("4");
    expect([...q.options].sort()).toEqual(["3", "4", "5", "6"]);
  });

  it("drops malformed questions", () => {
    const { questions, skipped } = normalizeAiQuestions([
      { q: "three options", o: ["a", "b", "c"], a: 0 },
      { q: "duplicate options", o: ["a", "A", "b", "c"], a: 0 },
      { q: "bad index", o: ["a", "b", "c", "d"], a: 4 },
      { q: "", o: ["a", "b", "c", "d"], a: 0 },
      "nonsense",
    ]);
    expect(questions).toHaveLength(0);
    expect(skipped).toBe(5);
  });

  it("returns nothing for non-JSON-shaped input", () => {
    expect(normalizeAiQuestions(null)).toEqual({ questions: [], skipped: 0 });
  });
});
