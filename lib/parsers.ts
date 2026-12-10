import { newDraft, snapTime, type QuestionDraft } from "./quiz-utils";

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
 *   D) Berlin
 *   Answer: B        <- or an "Answer:" line instead of an asterisk
 */

const OPTION_RE = /^(\*)?\s*\(?([A-Da-d])[).:]\s*(.*?)\s*(\*)?$/;
const ANSWER_RE =
  /^(?:answer|ans|correct(?:\s+answer)?|javob|to['’`]?g['’`]?ri\s+javob)\s*[:=\-]\s*\(?([A-Da-d])\b/i;
const TIME_RE = /^(?:time(?:\s*limit)?|vaqt)\s*[:=]\s*(\d+)/i;
const NUMBERING_RE = /^(?:q(?:uestion)?\s*)?\d+\s*[).:]\s*/i;

type Block = {
  q: string[];
  opts: (string | undefined)[];
  correct: number;
  time: number;
  hasOpt: boolean;
  hasAnswer: boolean;
};

const emptyBlock = (): Block => ({
  q: [],
  opts: [],
  correct: -1,
  time: 20,
  hasOpt: false,
  hasAnswer: false,
});

export function parseText(raw: string): QuestionDraft[] {
  const lines = raw.replace(/\r/g, "").split("\n").map((l) => l.trim());
  const out: QuestionDraft[] = [];
  let cur: Block | null = null;

  const flush = () => {
    if (cur && (cur.q.length > 0 || cur.hasOpt)) {
      out.push(
        newDraft({
          question_text: cur.q.join(" ").trim(),
          options: [0, 1, 2, 3].map((i) => cur!.opts[i] ?? ""),
          correct_option_index: cur.correct,
          time_limit: snapTime(cur.time),
        })
      );
    }
    cur = null;
  };

  for (const line of lines) {
    if (!line) continue;

    const ans = ANSWER_RE.exec(line);
    if (ans && cur) {
      cur.correct = ans[1].toUpperCase().charCodeAt(0) - 65;
      cur.hasAnswer = true;
      continue;
    }

    const time = TIME_RE.exec(line);
    if (time && cur) {
      cur.time = Number(time[1]);
      continue;
    }

    const opt = OPTION_RE.exec(line);
    if (opt) {
      if (!cur) cur = emptyBlock();
      const idx = opt[2].toUpperCase().charCodeAt(0) - 65;
      cur.opts[idx] = opt[3];
      cur.hasOpt = true;
      if (opt[1] || opt[4]) cur.correct = idx;
      continue;
    }

    // Anything else is question text; it starts a new block once the previous one has options/answer.
    if (cur && (cur.hasOpt || cur.hasAnswer)) flush();
    if (!cur) cur = emptyBlock();
    cur.q.push(cur.q.length === 0 ? line.replace(NUMBERING_RE, "") : line);
  }
  flush();
  return out;
}

function correctFromCell(cell: unknown, options: string[]): number {
  const s = String(cell ?? "").trim();
  if (/^[A-Da-d]$/.test(s)) return s.toUpperCase().charCodeAt(0) - 65;
  if (/^[1-4]$/.test(s)) return Number(s) - 1;
  const byText = options.findIndex((o) => o.trim().toLowerCase() === s.toLowerCase());
  return s && byText >= 0 ? byText : -1;
}

/** Columns: Question | Option A | Option B | Option C | Option D | Correct (A/B/C/D) | Time (optional) */
export async function parseXlsx(buffer: ArrayBuffer): Promise<QuestionDraft[]> {
  const XLSX = await import("xlsx");
  const wb = XLSX.read(buffer, { type: "array" });
  const sheet = wb.Sheets[wb.SheetNames[0]];
  if (!sheet) return [];
  const rows = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
    header: 1,
    blankrows: false,
    defval: "",
  });

  const body = rows.length && /question|savol/i.test(String(rows[0][0] ?? "")) ? rows.slice(1) : rows;
  return body
    .filter((r) => r.some((c) => String(c).trim() !== ""))
    .map((r) => {
      const options = [1, 2, 3, 4].map((i) => String(r[i] ?? "").trim());
      const t = Number(r[6]);
      return newDraft({
        question_text: String(r[0] ?? "").trim(),
        options,
        correct_option_index: correctFromCell(r[5], options),
        time_limit: snapTime(t),
      });
    });
}

export async function parseDocx(buffer: ArrayBuffer): Promise<QuestionDraft[]> {
  const mammoth = await import("mammoth");
  const { value } = await mammoth.extractRawText({ arrayBuffer: buffer });
  return parseText(value);
}

function readFile<T extends string | ArrayBuffer>(file: File, mode: "text" | "buffer"): Promise<T> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as T);
    reader.onerror = () => reject(reader.error ?? new Error("Could not read the file"));
    if (mode === "text") reader.readAsText(file);
    else reader.readAsArrayBuffer(file);
  });
}

/** Picks the parser from the file extension. */
export async function parseQuizFile(file: File): Promise<QuestionDraft[]> {
  const ext = file.name.split(".").pop()?.toLowerCase();
  if (ext === "txt") return parseText(await readFile<string>(file, "text"));
  if (ext === "docx") return parseDocx(await readFile<ArrayBuffer>(file, "buffer"));
  if (ext === "xlsx") return parseXlsx(await readFile<ArrayBuffer>(file, "buffer"));
  throw new Error("Unsupported file type. Use .txt, .docx or .xlsx");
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
  throw new Error("Unsupported file type. Use .txt or .docx");
}

// ---- Sample templates ----------------------------------------------------

export const SAMPLE_TXT = `What is 2 + 2?
A) 3
*B) 4
C) 5
D) 6
Time: 10

Which planet is known as the Red Planet?
A) Venus
B) Jupiter
C) Mars
D) Saturn
Answer: C
Time: 20

What is the capital of France?
A) Rome
B) Paris
C) Madrid
D) Berlin
Answer: B
`;

function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

export function downloadTxtTemplate() {
  download(new Blob([SAMPLE_TXT], { type: "text/plain;charset=utf-8" }), "quiz-template.txt");
}

export async function downloadXlsxTemplate() {
  const XLSX = await import("xlsx");
  const ws = XLSX.utils.aoa_to_sheet([
    ["Question", "Option A", "Option B", "Option C", "Option D", "Correct (A/B/C/D)", "Time (optional)"],
    ["What is 2 + 2?", "3", "4", "5", "6", "B", 10],
    ["Which planet is known as the Red Planet?", "Venus", "Jupiter", "Mars", "Saturn", "C", 20],
    ["What is the capital of France?", "Rome", "Paris", "Madrid", "Berlin", "B", ""],
  ]);
  ws["!cols"] = [{ wch: 44 }, { wch: 16 }, { wch: 16 }, { wch: 16 }, { wch: 16 }, { wch: 18 }, { wch: 16 }];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Questions");
  XLSX.writeFile(wb, "quiz-template.xlsx");
}
