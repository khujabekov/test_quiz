"use client";

import { useRef, useState } from "react";
import { FileDown, FileText, Loader2, UploadCloud, X } from "lucide-react";
import { downloadTxtTemplate, downloadXlsxTemplate, parseQuizFile, parseText } from "@/lib/parsers";
import { validateDraft, type QuestionDraft } from "@/lib/quiz-utils";
import QuestionCard from "./QuestionCard";

type Props = { onClose: () => void; onImport: (questions: QuestionDraft[]) => void };

export default function ImportModal({ onClose, onImport }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [parsed, setParsed] = useState<QuestionDraft[] | null>(null);
  const [fileName, setFileName] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [text, setText] = useState("");

  function handleText() {
    setError("");
    setFileName("");
    const questions = parseText(text);
    if (questions.length === 0) {
      setParsed(null);
      setError("No questions found. Each question needs a line of text followed by A) B) C) D) lines.");
    } else {
      setParsed(questions);
    }
  }

  async function handleFile(file: File | undefined) {
    if (!file) return;
    setError("");
    setBusy(true);
    setFileName(file.name);
    try {
      const questions = await parseQuizFile(file);
      if (questions.length === 0) {
        setParsed(null);
        setError("No questions found. Check the format below or download a sample template.");
      } else {
        setParsed(questions);
      }
    } catch (e) {
      setParsed(null);
      setError(e instanceof Error ? e.message : "Could not parse the file");
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  const invalid = parsed ? parsed.filter((q) => validateDraft(q).length > 0).length : 0;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-900/60 p-4 backdrop-blur-sm">
      <div className="my-6 w-full max-w-3xl rounded-3xl bg-gradient-to-br from-violet-50 to-sky-50 p-5 shadow-2xl sm:p-7">
        <div className="mb-4 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-violet-600 text-white">
            <UploadCloud className="h-6 w-6" />
          </div>
          <div>
            <h2 className="text-xl font-extrabold">Import questions</h2>
            <p className="text-sm text-slate-500">Paste text, or upload .docx / .xlsx / .txt</p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close"
            className="ml-auto flex h-10 w-10 items-center justify-center rounded-xl bg-white text-slate-500 hover:text-slate-900"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mb-4 rounded-3xl bg-white p-4">
          <label className="mb-2 block font-extrabold">Paste questions</label>
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={7}
            placeholder={"1. What is 2 + 2?\nA) 3\n*B) 4\nC) 5\nD) 6\n\n2. Capital of France?\nA) Rome\nB) Paris\nC) Madrid\nD) Berlin\nAnswer: B"}
            className="w-full resize-y rounded-2xl border-4 border-slate-100 bg-slate-50 px-4 py-3 font-mono text-sm outline-none focus:border-violet-400"
          />
          <div className="mt-2 flex items-center gap-3">
            <p className="text-xs text-slate-500">
              Copy from Word / Telegram. Mark the correct one with <code>*B)</code> or an <code>Answer: B</code> line.
            </p>
            <button
              onClick={handleText}
              disabled={!text.trim()}
              className="ml-auto shrink-0 rounded-2xl bg-violet-600 px-5 py-2.5 font-extrabold text-white shadow-[0_5px_0_0_#4c1d95] transition active:translate-y-1 active:shadow-none disabled:opacity-40"
            >
              Preview
            </button>
          </div>
        </div>

        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            handleFile(e.dataTransfer.files[0]);
          }}
          onClick={() => inputRef.current?.click()}
          className={`flex cursor-pointer flex-col items-center gap-2 rounded-3xl border-4 border-dashed bg-white px-4 py-8 text-center transition ${
            dragging ? "border-violet-500 bg-violet-50" : "border-violet-200 hover:border-violet-400"
          }`}
        >
          {busy ? <Loader2 className="h-9 w-9 animate-spin text-violet-600" /> : <FileText className="h-9 w-9 text-violet-500" />}
          <p className="font-extrabold">{fileName || "Drop a file here or click to browse"}</p>
          <input
            ref={inputRef}
            type="file"
            accept=".txt,.docx,.xlsx"
            hidden
            onChange={(e) => handleFile(e.target.files?.[0])}
          />
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="text-sm font-bold text-slate-500">Sample templates:</span>
          <TemplateBtn onClick={downloadXlsxTemplate}>.xlsx</TemplateBtn>
          <TemplateBtn onClick={downloadTxtTemplate}>.txt / .docx</TemplateBtn>
        </div>

        <details className="mt-3 rounded-2xl bg-white p-4 text-sm text-slate-600">
          <summary className="cursor-pointer font-extrabold text-slate-800">Supported formats</summary>
          <p className="mt-2">
            <b>.txt / .docx</b> — question line, then <code>A)</code> <code>B)</code> <code>C)</code> <code>D)</code>{" "}
            lines. Mark the correct one with <code>*B) text</code> or an <code>Answer: B</code> line. Optional{" "}
            <code>Time: 30</code>.
          </p>
          <p className="mt-2">
            <b>.xlsx</b> — columns: Question | Option A | Option B | Option C | Option D | Correct (A/B/C/D) | Time
            (optional). Times snap to 10/20/30/45/60s.
          </p>
        </details>

        {error && <p className="mt-3 rounded-2xl bg-red-50 px-4 py-3 text-sm font-bold text-answer-red">{error}</p>}

        {parsed && (
          <>
            <div className="mt-5 flex items-center gap-2">
              <h3 className="text-lg font-extrabold">Preview ({parsed.length})</h3>
              {invalid > 0 && (
                <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-extrabold text-amber-700">
                  {invalid} need fixing
                </span>
              )}
            </div>
            <p className="mb-3 text-sm text-slate-500">Edit anything that looks off, or remove questions you don&apos;t want.</p>
            <div className="space-y-4">
              {parsed.map((q, i) => (
                <QuestionCard
                  key={q.id}
                  index={i}
                  total={parsed.length}
                  q={q}
                  onChange={(nq) => setParsed(parsed.map((p) => (p.id === q.id ? nq : p)))}
                  onRemove={() => setParsed(parsed.filter((p) => p.id !== q.id))}
                />
              ))}
            </div>
            <div className="sticky bottom-0 mt-5 flex justify-end gap-3 rounded-2xl bg-white/90 p-3 backdrop-blur">
              <button onClick={onClose} className="rounded-2xl px-5 py-3 font-extrabold text-slate-500 hover:bg-slate-100">
                Cancel
              </button>
              <button
                disabled={parsed.length === 0 || invalid > 0}
                onClick={() => {
                  onImport(parsed);
                  onClose();
                }}
                className="rounded-2xl bg-answer-green px-6 py-3 font-extrabold text-white shadow-[0_5px_0_0_#1b6008] transition active:translate-y-1 active:shadow-none disabled:opacity-40"
              >
                Add {parsed.length} question{parsed.length === 1 ? "" : "s"} to quiz
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function TemplateBtn({ children, onClick }: { children: React.ReactNode; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="flex items-center gap-1.5 rounded-xl bg-white px-3 py-1.5 text-sm font-extrabold text-violet-700 hover:bg-violet-100"
    >
      <FileDown className="h-4 w-4" /> {children}
    </button>
  );
}
