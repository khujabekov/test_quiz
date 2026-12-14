import { describe, expect, it } from "vitest";
import {
  changeType,
  correctAnswerText,
  draftToRow,
  newDraft,
  normalizeAnswer,
  optionCounts,
  snapTime,
  typedAnswerGroups,
  upgradeDraft,
  validateDraft,
} from "@/lib/quiz-utils";

const TF: [string, string] = ["True", "False"];

describe("validateDraft", () => {
  const q = (p: Parameters<typeof newDraft>[0]) => newDraft({ question_text: "Q", ...p });

  it("quiz needs exactly one correct answer and no empty option", () => {
    expect(validateDraft(q({ options: ["a", "b"], correct_options: [0] }))).toEqual([]);
    expect(validateDraft(q({ options: ["a", ""], correct_options: [0] }))).toEqual([{ option: "B" }]);
    expect(validateDraft(q({ options: ["a", "b"], correct_options: [] }))).toEqual(["correct"]);
    expect(validateDraft(q({ options: ["a", "b"], correct_options: [0, 1] }))).toEqual(["correct"]);
  });

  it("multi needs at least one; poll needs none", () => {
    expect(validateDraft(q({ question_type: "multi", options: ["a", "b", "c"], correct_options: [0, 2] }))).toEqual([]);
    expect(validateDraft(q({ question_type: "multi", options: ["a", "b"], correct_options: [] }))).toEqual(["correct"]);
    expect(validateDraft(q({ question_type: "poll", options: ["a", "b"], correct_options: [] }))).toEqual([]);
  });

  it("type_answer needs one non-blank accepted answer", () => {
    expect(validateDraft(q({ question_type: "type_answer", options: ["", " "] }))).toEqual(["answers"]);
    expect(validateDraft(q({ question_type: "type_answer", options: ["Paris", ""] }))).toEqual([]);
  });
});

describe("changeType", () => {
  const quiz = newDraft({ question_text: "Q", options: ["Paris", "Rome", "Oslo", "Bern"], correct_options: [0] });

  it("to true/false uses the localized labels", () => {
    expect(changeType(quiz, "true_false", TF)).toMatchObject({ options: TF, correct_options: [] });
  });

  it("to type_answer keeps the correct option's text as the accepted answer", () => {
    expect(changeType(quiz, "type_answer", TF)).toMatchObject({ options: ["Paris"], correct_options: [] });
  });

  it("to poll drops the correct answer, to multi keeps it", () => {
    expect(changeType(quiz, "poll", TF).correct_options).toEqual([]);
    expect(changeType(quiz, "multi", TF).correct_options).toEqual([0]);
  });
});

describe("draftToRow", () => {
  it("drops blank typed answers and sorts correct options", () => {
    const typed = newDraft({ question_type: "type_answer", question_text: " Q ", options: ["Paris", " ", "paris "] });
    expect(draftToRow(typed, "quiz", 3)).toMatchObject({ question_text: "Q", options: ["Paris", "paris"], correct_options: [], order_index: 3 });
    const multi = newDraft({ question_type: "multi", question_text: "Q", options: ["a", "b", "c"], correct_options: [2, 0] });
    expect(draftToRow(multi, "quiz", 0).correct_options).toEqual([0, 2]);
  });
});

describe("upgradeDraft", () => {
  it("converts drafts saved before question types existed", () => {
    const old = { id: "x", question_text: "Q", options: ["a", "b", "c", "d"], correct_option_index: 2, time_limit: 30, image_url: null };
    expect(upgradeDraft(old)).toMatchObject({ id: "x", question_type: "quiz", correct_options: [2], time_limit: 30 });
  });
});

describe("answers", () => {
  it("normalizeAnswer matches the database rule", () => {
    expect(normalizeAnswer("  O‘zbekiston.  ")).toBe(normalizeAnswer("o'zbekiston"));
    expect(normalizeAnswer("New   York!")).toBe("new york");
  });

  it("counts multi picks for every option picked", () => {
    expect(optionCounts([{ selected_options: [0, 2] }, { selected_options: [2] }, { selected_options: null }], 3)).toEqual([1, 0, 2]);
  });

  it("groups typed answers", () => {
    const groups = typedAnswerGroups([
      { text_answer: "Toshkent", is_correct: true },
      { text_answer: "toshkent.", is_correct: true },
      { text_answer: "Samarqand", is_correct: false },
    ]);
    expect(groups).toEqual([
      { text: "Toshkent", count: 2, correct: true },
      { text: "Samarqand", count: 1, correct: false },
    ]);
  });

  it("describes the correct answer per type", () => {
    expect(correctAnswerText({ question_type: "multi", options: ["2", "4", "5"], correct_options: [0, 2] })).toBe("A: 2; C: 5");
    expect(correctAnswerText({ question_type: "type_answer", options: ["Kesh", "Shahrisabz"], correct_options: [] })).toBe("Kesh / Shahrisabz");
    expect(correctAnswerText({ question_type: "poll", options: ["a", "b"], correct_options: [] })).toBe("");
  });
});

describe("snapTime", () => {
  it("snaps to the allowed limits", () => {
    expect(snapTime(28)).toBe(30);
    expect(snapTime(0)).toBe(20);
    expect(snapTime(999)).toBe(60);
  });
});
