"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowLeft, FileSpreadsheet, FileText, History, Loader2, MonitorPlay, Trash2, Users } from "lucide-react";
import { exportCsv, exportLabels, exportXlsx, loadSessionReport } from "@/lib/export-results";
import type { Session, SessionStatus } from "@/types/quiz";
import { useI18n } from "@/components/I18nProvider";
import type { Dict } from "@/lib/i18n/dict";
import { useAdmin } from "./AdminProvider";

type Row = Pick<
  Session,
  "id" | "quiz_id" | "pin_code" | "mode" | "closes_at" | "status" | "created_at" | "current_question_index"
>;

type StatusKey = keyof Dict["history"]["status"];
const STATUS: Record<SessionStatus, { label: StatusKey; cls: string }> = {
  waiting: { label: "waiting", cls: "bg-sky-100 text-sky-700" },
  question_active: { label: "inProgress", cls: "bg-amber-100 text-amber-800" },
  question_result: { label: "inProgress", cls: "bg-amber-100 text-amber-800" },
  finished: { label: "finished", cls: "bg-emerald-100 text-emerald-700" },
};

const PAGE = 50;

export default function SessionHistory() {
  const { client } = useAdmin();
  const { t, locale } = useI18n();
  const quizFilter = useSearchParams().get("quiz");
  const [rows, setRows] = useState<Row[] | null>(null);
  const [titles, setTitles] = useState<Record<string, string>>({});
  const [players, setPlayers] = useState<Record<string, number>>({});
  const [limit, setLimit] = useState(PAGE);
  const [hasMore, setHasMore] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError("");
    let q = client
      .from("sessions")
      .select("id, quiz_id, pin_code, mode, closes_at, status, created_at, current_question_index")
      .order("created_at", { ascending: false })
      .limit(limit + 1);
    if (quizFilter) q = q.eq("quiz_id", quizFilter);
    const [s, quizzes] = await Promise.all([q, client.from("quizzes").select("id, title")]);
    if (s.error || quizzes.error) return setError((s.error ?? quizzes.error)!.message);
    const list = s.data.slice(0, limit);
    setHasMore(s.data.length > limit);
    setTitles(Object.fromEntries(quizzes.data.map((z) => [z.id, z.title])));

    const counts: Record<string, number> = {};
    if (list.length) {
      const p = await client.from("participants").select("session_id").in("session_id", list.map((r) => r.id));
      p.data?.forEach((r) => (counts[r.session_id] = (counts[r.session_id] ?? 0) + 1));
    }
    setPlayers(counts);
    setRows(list);
  }, [client, quizFilter, limit]);

  useEffect(() => {
    load();
  }, [load]);

  async function download(row: Row, kind: "csv" | "xlsx") {
    setBusy(`${row.id}:${kind}`);
    setError("");
    try {
      const r = await loadSessionReport(client, row.id);
      if (kind === "csv") exportCsv(r.participants, r.questions, r.answers, r.session.pin_code, exportLabels(t));
      else await exportXlsx(r.participants, r.questions, r.answers, r.session.pin_code, exportLabels(t));
    } catch (e) {
      setError((e as Error).message);
    }
    setBusy(null);
  }

  async function remove(row: Row) {
    if (!confirm(t.history.confirmDelete(row.pin_code))) return;
    setBusy(`${row.id}:del`);
    const { error } = await client.from("sessions").delete().eq("id", row.id);
    setBusy(null);
    if (error) return setError(error.message);
    setRows((rs) => rs?.filter((r) => r.id !== row.id) ?? null);
  }

  const fmt = useMemo(() => new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" }), [locale]);

  return (
    <main className="mx-auto max-w-5xl p-4 sm:p-8">
      <Link href="/admin" className="mb-4 inline-flex items-center gap-1 font-extrabold text-violet-700 hover:underline">
        <ArrowLeft className="h-5 w-5" /> {t.common.allQuizzes}
      </Link>
      <h1 className="mb-1 flex items-center gap-3 text-3xl font-black sm:text-4xl">
        <History className="h-8 w-8 text-violet-600" /> {t.history.title}
      </h1>
      <p className="mb-6 font-semibold text-slate-500">
        {quizFilter ? (
          <>
            {t.history.only} “{titles[quizFilter] ?? "…"}” ·{" "}
            <Link href="/admin/sessions" className="text-violet-700 underline">
              {t.history.showAll}
            </Link>
          </>
        ) : (
          t.history.subtitle
        )}
      </p>

      {error && <p className="mb-4 rounded-2xl bg-red-50 px-4 py-3 font-bold text-answer-red">{error}</p>}
      {rows === null && !error && <Loader2 className="mx-auto h-10 w-10 animate-spin text-violet-600" />}
      {rows?.length === 0 && (
        <div className="rounded-3xl bg-white p-10 text-center">
          <p className="text-xl font-extrabold">{t.history.emptyTitle}</p>
          <p className="mt-1 text-slate-500">{t.history.emptyText}</p>
        </div>
      )}

      <ul className="space-y-3">
        {rows?.map((r) => {
          const homeworkOpen =
            r.mode === "homework" && r.status !== "finished" && !!r.closes_at && new Date(r.closes_at).getTime() > Date.now();
          const st = homeworkOpen
            ? { label: "homeworkOpen" as StatusKey, cls: "bg-emerald-100 text-emerald-700" }
            : STATUS[r.mode === "homework" ? "finished" : r.status];
          const n = players[r.id] ?? 0;
          return (
            <li key={r.id} className="flex flex-wrap items-center gap-3 rounded-3xl bg-white p-4 shadow-sm">
              <div className="min-w-0 flex-1">
                <p className="truncate text-lg font-black">{titles[r.quiz_id] ?? t.history.deletedQuiz}</p>
                <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm font-semibold text-slate-500">
                  <span>{fmt.format(new Date(r.created_at))}</span>
                  <span className="font-mono">{t.common.pin(r.pin_code)}</span>
                  <span className="flex items-center gap-1">
                    <Users className="h-4 w-4" /> {n}
                  </span>
                  <span className={`rounded-lg px-2 py-0.5 text-xs font-extrabold ${st.cls}`}>{t.history.status[st.label]}</span>
                </p>
              </div>
              <div className="flex gap-2">
                <Link
                  href={`/host/${r.id}`}
                  title={r.status === "finished" ? t.history.openPodium : t.history.continueHosting}
                  className="flex h-11 items-center gap-2 rounded-2xl bg-violet-600 px-4 font-extrabold text-white hover:bg-violet-700"
                >
                  <MonitorPlay className="h-5 w-5" />
                  <span className="hidden sm:inline">{r.status === "finished" ? t.history.podium : t.history.resume}</span>
                </Link>
                <IconBtn label={t.history.downloadCsv} busy={busy === `${r.id}:csv`} disabled={n === 0} onClick={() => download(r, "csv")}>
                  <FileText className="h-5 w-5" />
                </IconBtn>
                <IconBtn label={t.history.downloadExcel} busy={busy === `${r.id}:xlsx`} disabled={n === 0} onClick={() => download(r, "xlsx")}>
                  <FileSpreadsheet className="h-5 w-5" />
                </IconBtn>
                <IconBtn label={t.history.deleteSession} danger busy={busy === `${r.id}:del`} onClick={() => remove(r)}>
                  <Trash2 className="h-5 w-5" />
                </IconBtn>
              </div>
            </li>
          );
        })}
      </ul>

      {hasMore && (
        <button
          onClick={() => setLimit((l) => l + PAGE)}
          className="mx-auto mt-5 block rounded-2xl bg-white px-6 py-3 font-extrabold text-violet-700 shadow-sm hover:bg-violet-50"
        >
          {t.history.showMore}
        </button>
      )}
    </main>
  );
}

function IconBtn({
  label,
  children,
  onClick,
  busy,
  disabled,
  danger,
}: {
  label: string;
  children: React.ReactNode;
  onClick: () => void;
  busy?: boolean;
  disabled?: boolean;
  danger?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      disabled={busy || disabled}
      title={label}
      aria-label={label}
      className={`flex h-11 w-11 items-center justify-center rounded-2xl disabled:opacity-40 ${
        danger ? "bg-red-100 text-answer-red hover:bg-red-200" : "bg-emerald-100 text-emerald-700 hover:bg-emerald-200"
      }`}
    >
      {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : children}
    </button>
  );
}
