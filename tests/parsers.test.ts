import { describe, expect, it } from "vitest";
import { parseQuestionType, parseText } from "@/lib/parsers";
import { validateDraft } from "@/lib/quiz-utils";
import { DICTS } from "@/lib/i18n/dict";

const shape = (text: string) =>
  parseText(text, ["True", "False"]).map((q) => ({
    type: q.question_type,
    text: q.question_text,
    options: q.options,
    correct: q.correct_options,
  }));

describe("parseText", () => {
  it("reads a classic question with an asterisk and a time line", () => {
    const [q] = parseText("1. What is 2 + 2?\nA) 3\n*B) 4\nC) 5\nD) 6\nTime: 28");
    expect(q).toMatchObject({
      question_type: "quiz",
      question_text: "What is 2 + 2?",
      options: ["3", "4", "5", "6"],
      correct_options: [1],
      time_limit: 30,
    });
  });

  it("keeps 2-3 options and reads an Answer: line", () => {
    expect(shape("Capital?\nA) Rome\nB) Paris\nC) Madrid\nAnswer: B")).toEqual([
      { type: "quiz", text: "Capital?", options: ["Rome", "Paris", "Madrid"], correct: [1] },
    ]);
  });

  it("turns several correct answers into a multi question", () => {
    expect(shape("Primes?\n*A) 2\nB) 4\n*C) 5\nD) 9")[0]).toMatchObject({ type: "multi", correct: [0, 2] });
    expect(shape("Primes?\nA) 2\nB) 4\nC) 5\nD) 9\nAnswer: A, C")[0]).toMatchObject({ type: "multi", correct: [0, 2] });
  });

  it("reads poll, true/false and typed answers", () => {
    const qs = shape(
      [
        "Favourite?\nType: poll\nA) Maths\nB) Art",
        "Water is wet.\nType: tf\nAnswer: A",
        "Capital of Uzbekistan?\nType: text\nAnswer: Tashkent | Toshkent",
        "Programming language named after a letter?\nType: text\nAnswer: C",
      ].join("\n\n")
    );
    expect(qs).toEqual([
      { type: "poll", text: "Favourite?", options: ["Maths", "Art"], correct: [] },
      { type: "true_false", text: "Water is wet.", options: ["True", "False"], correct: [0] },
      { type: "type_answer", text: "Capital of Uzbekistan?", options: ["Tashkent", "Toshkent"], correct: [] },
      { type: "type_answer", text: "Programming language named after a letter?", options: ["C"], correct: [] },
    ]);
  });

  it("understands Uzbek keywords", () => {
    const qs = shape("Poytaxt?\nTur: yozma\nJavob: Toshkent\n\nFan?\nTur: so‘rovnoma\nA) Fizika\nB) Kimyo");
    expect(qs.map((q) => q.type)).toEqual(["type_answer", "poll"]);
  });

  it("understands Russian keywords and А) Б) В) Г) letters", () => {
    const qs = shape("Вопрос 1. Столица?\nА) Рим\nБ) Париж\nВ) Мадрид\nГ) Берлин\nОтвет: Б\nВремя: 30\n\nОпрос?\nТип: опрос\nА) Да\nБ) Нет");
    expect(qs).toEqual([
      { type: "quiz", text: "Столица?", options: ["Рим", "Париж", "Мадрид", "Берлин"], correct: [1] },
      { type: "poll", text: "Опрос?", options: ["Да", "Нет"], correct: [] },
    ]);
    expect(shape("Простые?\nА) 2\nБ) 4\nВ) 5\nОтвет: А и В")[0]).toMatchObject({ type: "multi", correct: [0, 2] });
  });

  it("parses the sample templates without errors", () => {
    for (const lang of ["en", "uz", "ru"] as const) {
      const qs = parseText(DICTS[lang].templates.txt, [DICTS[lang].card.tfTrue, DICTS[lang].card.tfFalse]);
      expect(qs).toHaveLength(7);
      for (const q of qs) expect(validateDraft(q), `${lang}: ${q.question_text}`).toEqual([]);
    }
  });
});

describe("parseQuestionType", () => {
  it.each([
    ["quiz", "quiz"],
    ["TF", "true_false"],
    ["True/False", "true_false"],
    ["multi", "multi"],
    ["Bir nechta javob", "multi"],
    ["poll", "poll"],
    ["So‘rovnoma", "poll"],
    ["text", "type_answer"],
    ["Yozma", "type_answer"],
    ["Опрос", "poll"],
    ["Несколько ответов", "multi"],
    ["Верно/Неверно", "true_false"],
    ["текст", "type_answer"],
    ["essay", null],
  ])("%s → %s", (input, expected) => {
    expect(parseQuestionType(input)).toBe(expected);
  });
});

describe("parseXlsx", () => {
  it("parses the sample spreadsheet templates without errors", async () => {
    const XLSX = await import("xlsx");
    const { parseXlsx } = await import("@/lib/parsers");
    for (const lang of ["en", "uz", "ru"] as const) {
      const tpl = DICTS[lang].templates;
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([tpl.xlsxHeader, ...tpl.rows]), tpl.sheet);
      const buffer = XLSX.write(wb, { type: "array", bookType: "xlsx" }) as ArrayBuffer;
      const qs = await parseXlsx(buffer, [DICTS[lang].card.tfTrue, DICTS[lang].card.tfFalse]);
      expect(qs.map((q) => q.question_type)).toEqual(["quiz", "quiz", "true_false", "multi", "poll", "type_answer"]);
      for (const q of qs) expect(validateDraft(q), `${lang}: ${q.question_text}`).toEqual([]);
      expect(qs[5].options.length).toBe(2);
    }
  });
});
