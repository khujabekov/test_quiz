import type { Dict } from "./i18n/dict";
import { MAX_OPTIONS, MIN_OPTIONS, newDraft, snapTime, type QuestionDraft } from "./quiz-utils";
import type { QuestionType } from "@/types/quiz";

/*
 * Text format (.txt / .docx):
 *
 *   What is 2 + 2?
 *   A) 3
 *   *B) 4            <- asterisk marks the correct answer
 *   C) 5
 *   D) 6
 *   Time: 30         <- optional
 *
 *   Capital of France?
 *   A) Rome
 *   B) Paris
 *   C) Madrid
 *   Answer: B        <- or an "Answer:" line instead of an asterisk (2-4 options)
 *
 *   Which are prime?
 *   *A) 2
 *   B) 4
 *   *C) 5            <- several correct answers = "multiple answers" question
 *
 *   Favourite subject?
 *   Type: poll       <- optional type line: quiz, tf, multi, poll, text
 *   A) Maths
 *   B) Art
 *
 *   Capital of Uzbekistan?
 *   Type: text
 *   Answer: Toshkent | Tashkent   <- typed answer: every accepted spelling
 *
 * Uzbek and Russian keywords work too (Javob / Ответ, Vaqt / Время, Tur / Тип),
 * and Russian-style option letters А) Б) В) Г).
 */

const OPTION_RE = /^(\*)?\s*\(?([A-Da-dАБВГабвг])[).:]\s*(.*?)\s*(\*)?$/;
const ANSWER_RE =
  /^(?:answer|ans|correct(?:\s+answer)?|javob|to['’`‘]?g['’`‘]?ri\s+javob|ответ|правильный\s+ответ|верный(?:\s+ответ)?)\s*[:=\-]\s*(.+)$/i;
const TIME_RE = /^(?:time(?:\s*limit)?|vaqt|время)\s*[:=]\s*(\d+)/i;
const TYPE_RE = /^(?:type|turi?|тип)\s*:\s*(.+)$/i;
const NUMBERING_RE = /^(?:(?:q(?:uestion)?|вопрос|savol)\s*)?\d+\s*[).:]\s*/i;
const LETTERS_RE = /^\(?[A-Da-dАБВГабвг]\)?(?:\s*(?:[,;&/]|and|va|и)?\s*\(?[A-Da-dАБВГабвг]\)?)*$/i;

/** Option letter → index: A-D, or the Russian А Б В Г. */
function letterIndex(ch: string): number {
  const latin = "ABCD".indexOf(ch.toUpperCase());
  return latin >= 0 ? latin : "АБВГ".indexOf(ch.toUpperCase());
}

/** Maps a type name (English or Uzbek, as typed by a teacher) to a question type. */
export function parseQuestionType(value: string): QuestionType | null {
  const v = value.trim().toLowerCase().replace(/[‘’`ʻʼ]/g, "'").replace(/[\s_\-]+/g, " ");
  if (/^(quiz|test|single|bitta|тест|викторина)$/.test(v)) return "quiz";
  if (/^(tf|t\/f|true ?false|true\/false|to'g'ri\/noto'g'ri|to'g'ri noto'g'ri|ha\/yo'q|верно\/неверно|верно неверно|да\/нет)$/.test(v))
    return "true_false";
  if (/^(multi|multiple|multiple answers?|ko'p|ko'p javobli|bir nechta( javob)?|несколько( ответов)?|множественный( выбор)?)$/.test(v))
    return "multi";
  if (/^(poll|survey|so'rovnoma|ovoz|опрос|голосование)$/.test(v)) return "poll";
  if (/^(text|typed?|type answer|open|yozma|yozma javob|matn|текст|ввод( ответа)?|свободный ответ)$/.test(v))
    return "type_answer";
  return null;
}

/** "A, C" / "b" / "A va D" → [0, 2] / [1] / [0, 3]; anything else → null. */
function lettersToIndexes(value: string): number[] | null {
  const v = value.trim();
  if (!LETTERS_RE.test(v)) return null;
  const letters = v.toUpperCase().replace(/\bAND\b|\bVA\b|(^|\s)И(\s|$)/g, " ").match(/[A-DАБВГ]/g) ?? [];
  return [...new Set(letters.map(letterIndex))].sort((a, b) => a - b);
}

const splitAnswers = (value: string) =>
  value
    .split(/[|;]/)
    .map((a) => a.trim())
    .filter(Boolean)
    .slice(0, MAX_OPTIONS);

type Block = {
  q: string[];
  opts: (string | undefined)[];
  starred: number[];
  answer: string | null;
  type: QuestionType | null;
  time: number;
  hasOpt: boolean;
};

const emptyBlock = (): Block => ({ q: [], opts: [], starred: [], answer: null, type: null, time: 20, hasOpt: false });

/** Builds a draft from what a block / spreadsheet row said. `tf` = localized True/False texts. */
function buildDraft(
  text: string,
  rawOptions: (string | undefined)[],
  correct: number[],
  answer: string | null,
  explicitType: QuestionType | null,
  time: number,
  tf: [string, string]
): QuestionDraft {
  const filled = rawOptions.map((o) => (o ?? "").trim());
  const lastFilled = filled.reduce((last, o, i) => (o ? i : last), -1);
  const letters = answer !== null ? lettersToIndexes(answer) : null;
  const type: QuestionType =
    explicitType ??
    (lastFilled < 0 && answer && !letters
      ? "type_answer"
      : new Set([...correct, ...(letters ?? [])]).size > 1
        ? "multi"
        : "quiz");

  if (type === "type_answer") {
    const accepted = answer ? splitAnswers(answer) : filled.filter(Boolean).slice(0, MAX_OPTIONS);
    return newDraft({
      question_type: type,
      question_text: text,
      options: accepted.length ? accepted : [""],
      correct_options: [],
      time_limit: snapTime(time),
    });
  }

  let options =
    type === "true_false" && lastFilled < 0
      ? [...tf]
      : filled.slice(0, Math.max(type === "true_false" ? 2 : MIN_OPTIONS, lastFilled + 1));
  if (type === "true_false") options = options.slice(0, 2);
  let correctOptions = [...new Set([...correct, ...(letters ?? [])])].filter((i) => i < options.length).sort((a, b) => a - b);
  if (type === "poll") correctOptions = [];
  if (type === "quiz" || type === "true_false") correctOptions = correctOptions.length === 1 ? correctOptions : [];
  return newDraft({ question_type: type, question_text: text, options, correct_options: correctOptions, time_limit: snapTime(time) });
}

export function parseText(raw: string, tf: [string, string] = ["True", "False"]): QuestionDraft[] {
  const lines = raw.replace(/\r/g, "").split("\n").map((l) => l.trim());
  const out: QuestionDraft[] = [];
  let cur: Block | null = null;

  const flush = () => {
    const b = cur;
    if (b && (b.q.length > 0 || b.hasOpt)) {
      out.push(buildDraft(b.q.join(" ").trim(), b.opts, b.starred, b.answer, b.type, b.time, tf));
    }
    cur = null;
  };

  for (const line of lines) {
    if (!line) continue;

    const ans = ANSWER_RE.exec(line);
    if (ans && cur) {
      cur.answer = ans[1].trim();
      continue;
    }

    const time = TIME_RE.exec(line);
    if (time && cur) {
      cur.time = Number(time[1]);
      continue;
    }

    const type = TYPE_RE.exec(line);
    const parsedType = type ? parseQuestionType(type[1]) : null;
    if (parsedType && cur) {
      cur.type = parsedType;
      continue;
    }

    const opt = OPTION_RE.exec(line);
    if (opt) {
      if (!cur) cur = emptyBlock();
      const idx = letterIndex(opt[2]);
      cur.opts[idx] = opt[3];
      cur.hasOpt = true;
      if (opt[1] || opt[4]) cur.starred.push(idx);
      continue;
    }

    // Anything else is question text; it starts a new block once the previous one has options/answer.
    if (cur && (cur.hasOpt || cur.answer !== null)) flush();
    if (!cur) cur = emptyBlock();
    cur.q.push(cur.q.length === 0 ? line.replace(NUMBERING_RE, "") : line);
  }
  flush();
  return out;
}

/** Correct-answer cell: letters ("A", "A, C"), numbers ("2", "1,3") or an option's text. */
function correctFromCell(cell: unknown, options: string[]): number[] {
  const s = String(cell ?? "").trim();
  if (!s) return [];
  const letters = lettersToIndexes(s);
  if (letters) return letters;
  if (/^[1-4](\s*[,;]\s*[1-4])*$/.test(s)) return [...new Set(s.match(/[1-4]/g)!.map((d) => Number(d) - 1))].sort();
  const byText = options.findIndex((o) => o.trim().toLowerCase() === s.toLowerCase());
  return byText >= 0 ? [byText] : [];
}

/**
 * Columns: Question | Option A | Option B | Option C | Option D | Correct | Time (optional) | Type (optional)
 * Correct: A / B / C / D, several for "multi" ("A, C"), or for a typed answer the
 * accepted spellings ("Toshkent | Tashkent").
 */
export async function parseXlsx(buffer: ArrayBuffer, tf: [string, string] = ["True", "False"]): Promise<QuestionDraft[]> {
  const XLSX = await import("xlsx");
  const wb = XLSX.read(buffer, { type: "array" });
  const sheet = wb.Sheets[wb.SheetNames[0]];
  if (!sheet) return [];
  const rows = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
    header: 1,
    blankrows: false,
    defval: "",
  });

  const body = rows.length && /question|savol|вопрос/i.test(String(rows[0][0] ?? "")) ? rows.slice(1) : rows;
  return body
    .filter((r) => r.some((c) => String(c).trim() !== ""))
    .map((r) => {
      const options = [1, 2, 3, 4].map((i) => String(r[i] ?? "").trim());
      const type = parseQuestionType(String(r[7] ?? ""));
      const correctCell = String(r[5] ?? "").trim();
      const correct = type === "type_answer" ? [] : correctFromCell(correctCell, options);
      const answer = type === "type_answer" || (correct.length === 0 && correctCell && !options.some(Boolean)) ? correctCell : null;
      return buildDraft(String(r[0] ?? "").trim(), options, correct, answer, type, Number(r[6]), tf);
    });
}

export async function parseDocx(buffer: ArrayBuffer, tf?: [string, string]): Promise<QuestionDraft[]> {
  const mammoth = await import("mammoth");
  const { value } = await mammoth.extractRawText({ arrayBuffer: buffer });
  return parseText(value, tf);
}

function readFile<T extends string | ArrayBuffer>(file: File, mode: "text" | "buffer"): Promise<T> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as T);
    reader.onerror = () => reject(reader.error ?? new Error("read_failed"));
    if (mode === "text") reader.readAsText(file);
    else reader.readAsArrayBuffer(file);
  });
}

/** Picks the parser from the file extension. */
export async function parseQuizFile(file: File, tf?: [string, string]): Promise<QuestionDraft[]> {
  const ext = file.name.split(".").pop()?.toLowerCase();
  if (ext === "txt") return parseText(await readFile<string>(file, "text"), tf);
  if (ext === "docx") return parseDocx(await readFile<ArrayBuffer>(file, "buffer"), tf);
  if (ext === "xlsx") return parseXlsx(await readFile<ArrayBuffer>(file, "buffer"), tf);
  throw new Error("unsupported_quiz_file");
}

/** Plain text of a .txt / .docx file (lesson material for the AI generator). */
export async function readLessonText(file: File): Promise<string> {
  const ext = file.name.split(".").pop()?.toLowerCase();
  if (ext === "txt") return readFile<string>(file, "text");
  if (ext === "docx") {
    const mammoth = await import("mammoth");
    const { value } = await mammoth.extractRawText({ arrayBuffer: await readFile<ArrayBuffer>(file, "buffer") });
    return value;
  }
  throw new Error("unsupported_lesson_file");
}

// ---- Sample templates (text comes from the UI language) -------------------

type Templates = Dict["templates"];

function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

export function downloadTxtTemplate(tpl: Templates) {
  download(new Blob([tpl.txt], { type: "text/plain;charset=utf-8" }), "quiz-template.txt");
}

export async function downloadXlsxTemplate(tpl: Templates) {
  const XLSX = await import("xlsx");
  const ws = XLSX.utils.aoa_to_sheet([tpl.xlsxHeader, ...tpl.rows]);
  ws["!cols"] = [{ wch: 44 }, { wch: 16 }, { wch: 16 }, { wch: 16 }, { wch: 16 }, { wch: 20 }, { wch: 16 }, { wch: 16 }];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, tpl.sheet);
  XLSX.writeFile(wb, "quiz-template.xlsx");
}
