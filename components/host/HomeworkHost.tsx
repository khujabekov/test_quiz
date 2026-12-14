"use client";

import { useEffect, useMemo, useState } from "react";
import { BookOpenCheck, CalendarClock, Check, Copy, FileSpreadsheet, FileText, Lock, Loader2, X } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { exportCsv, exportLabels, exportXlsx } from "@/lib/export-results";
import { rankParticipants } from "@/lib/leaderboard";
import type { AppSupabaseClient } from "@/lib/supabase";
import type { Answer, Participant, Question, Session } from "@/types/quiz";
import { useI18n } from "@/components/I18nProvider";

/** Teacher's page for a homework session: share link, deadline, per-student progress, exports. */
export default function HomeworkHost({
  client,
  session,
  onSession,
  title,
  questions,
  participants,
  answers,
  onKick,
}: {
  client: AppSupabaseClient;
  session: Session;
  onSession: (s: Session) => void;
  title: string;
  questions: Question[];
  participants: Participant[];
  answers: Answer[];
  onKick: (participantId: string) => void;
}) {
  const { t, locale } = useI18n();
  const [origin, setOrigin] = useState("");
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => setOrigin(window.location.origin), []);
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);

  const joinUrl = `${origin}/play?pin=${session.pin_code}`;
  const closesAt = session.closes_at ? new Date(session.closes_at) : null;
  const open = session.status !== "finished" && !!closesAt && closesAt.getTime() > now;
  const total = questions.length;

  const correctBy = useMemo(() => {
    const m = new Map<string, number>();
    for (const a of answers) if (a.is_correct) m.set(a.participant_id, (m.get(a.participant_id) ?? 0) + 1);
    return m;
  }, [answers]);
  const ranked = useMemo(() => rankParticipants(participants), [participants]);
  const finished = participants.filter((p) => p.finished_at || p.hw_index >= total).length;

  async function update(values: Partial<Pick<Session, "status" | "closes_at">>) {
    setBusy(true);
    setError("");
    const { data, error: err } = await client.from("sessions").update(values).eq("id", session.id).select().single();
    setBusy(false);
    if (err) return setError(err.message);
    onSession(data);
  }

  function closeNow() {
    if (confirm(t.homework.confirmClose)) void update({ status: "finished" });
  }

  function extend() {
    const base = Math.max(now, closesAt?.getTime() ?? now);
    void update({ closes_at: new Date(base + 24 * 3600 * 1000).toISOString(), status: "waiting" });
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(joinUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* clipboard blocked (http on a LAN IP): the link is on screen anyway */
    }
  }

  const fmt = (d: Date) => d.toLocaleString(locale, { dateStyle: "medium", timeStyle: "short" });

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6 p-4 lg:p-8">
      <div className="flex flex-wrap items-center gap-3">
        <span className="flex items-center gap-2 rounded-xl bg-emerald-500 px-3 py-1.5 font-black">
          <BookOpenCheck className="h-5 w-5" /> {t.homework.badge}
        </span>
        <h1 className="min-w-0 flex-1 truncate text-3xl font-black lg:text-4xl">{title}</h1>
      </div>

      <div className="grid gap-6 lg:grid-cols-[auto_1fr]">
        <section className="flex flex-col items-center gap-3 rounded-3xl bg-white/10 p-5 text-center">
          <h2 className="text-xl font-black">{t.homework.share}</h2>
          <div className="rounded-2xl bg-white p-3">
            {origin ? <QRCodeSVG value={joinUrl} size={180} level="M" marginSize={0} /> : <div className="h-[180px] w-[180px]" />}
          </div>
          <p className="font-mono text-4xl font-black tracking-[0.15em] text-amber-300">{session.pin_code}</p>
          <p className="max-w-xs text-sm text-white/80">{t.homework.shareText}</p>
          <button
            onClick={copy}
            className="flex items-center gap-2 rounded-xl bg-white/15 px-4 py-2 font-bold hover:bg-white/25"
          >
            {copied ? <Check className="h-5 w-5" /> : <Copy className="h-5 w-5" />}
            {copied ? t.homework.copied : t.homework.copyLink}
          </button>
        </section>

        <section className="flex flex-col gap-4 rounded-3xl bg-white/10 p-5">
          <div className="flex flex-wrap items-center gap-3">
            <span
              className={`flex items-center gap-2 rounded-xl px-3 py-1.5 font-bold ${open ? "bg-white/15" : "bg-red-500/80"}`}
            >
              {open ? <CalendarClock className="h-5 w-5" /> : <Lock className="h-5 w-5" />}
              {open && closesAt ? t.homework.due(fmt(closesAt)) : t.homework.closed}
            </span>
            <span className="font-bold text-white/80">{t.homework.summary(participants.length, finished)}</span>
            <div className="ml-auto flex gap-2">
              <button
                onClick={extend}
                disabled={busy}
                className="rounded-xl bg-white/15 px-4 py-2 font-bold hover:bg-white/25 disabled:opacity-50"
              >
                {t.homework.extend}
              </button>
              {open && (
                <button
                  onClick={closeNow}
                  disabled={busy}
                  className="flex items-center gap-2 rounded-xl bg-red-500 px-4 py-2 font-bold hover:bg-red-400 disabled:opacity-50"
                >
                  {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : <Lock className="h-5 w-5" />} {t.homework.closeNow}
                </button>
              )}
            </div>
          </div>
          {error && <p className="rounded-xl bg-red-500 px-4 py-2 font-bold">{error}</p>}

          {ranked.length === 0 ? (
            <p className="py-10 text-center text-xl font-bold text-white/70">{t.homework.empty}</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead className="text-sm uppercase tracking-wide text-white/60">
                  <tr>
                    <th className="py-2 pr-2">#</th>
                    <th className="py-2 pr-2">{t.homework.student}</th>
                    <th className="py-2 pr-2">{t.homework.progress}</th>
                    <th className="py-2 pr-2 text-right">{t.homework.correct}</th>
                    <th className="py-2 pr-2 text-right">{t.homework.score}</th>
                    <th className="py-2 pr-2">{t.homework.state}</th>
                    <th className="py-2" />
                  </tr>
                </thead>
                <tbody>
                  {ranked.map((p) => {
                    const done = !!p.finished_at || p.hw_index >= total;
                    const progress = Math.min(p.hw_index, total);
                    return (
                      <tr key={p.id} className="border-t border-white/10">
                        <td className="py-2 pr-2 font-black">{p.rank}</td>
                        <td className="max-w-[12rem] truncate py-2 pr-2 text-lg font-extrabold">{p.nickname}</td>
                        <td className="py-2 pr-2">
                          <div className="flex items-center gap-2">
                            <div className="h-2.5 w-24 overflow-hidden rounded-full bg-black/30">
                              <div
                                className="h-full rounded-full bg-emerald-400"
                                style={{ width: `${total ? (progress / total) * 100 : 0}%` }}
                              />
                            </div>
                            <span className="text-sm font-bold tabular-nums text-white/80">
                              {progress}/{total}
                            </span>
                          </div>
                        </td>
                        <td className="py-2 pr-2 text-right font-bold tabular-nums">{correctBy.get(p.id) ?? 0}</td>
                        <td className="py-2 pr-2 text-right text-lg font-black tabular-nums text-amber-200">
                          {p.score.toLocaleString(locale)}
                        </td>
                        <td className="py-2 pr-2 text-sm font-bold">
                          {done ? (
                            <span className="text-emerald-300">{t.homework.stateDone}</span>
                          ) : p.hw_index > 0 || p.hw_started_at ? (
                            <span className="text-amber-200">{t.homework.stateWorking}</span>
                          ) : (
                            <span className="text-white/60">{t.homework.stateNotStarted}</span>
                          )}
                        </td>
                        <td className="py-2 text-right">
                          <button
                            onClick={() => confirm(t.lobby.kickConfirm(p.nickname)) && onKick(p.id)}
                            title={t.lobby.kick(p.nickname)}
                            aria-label={t.lobby.kick(p.nickname)}
                            className="rounded-lg p-1 text-white/50 hover:bg-white/10 hover:text-white"
                          >
                            <X className="h-4 w-4" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          <div className="flex flex-wrap gap-3">
            <button
              onClick={() => exportCsv(participants, questions, answers, session.pin_code, exportLabels(t))}
              className="flex items-center gap-2 rounded-2xl bg-emerald-500 px-5 py-2.5 font-black hover:bg-emerald-400"
            >
              <FileText className="h-5 w-5" /> {t.podium.exportCsv}
            </button>
            <button
              onClick={() => exportXlsx(participants, questions, answers, session.pin_code, exportLabels(t))}
              className="flex items-center gap-2 rounded-2xl bg-emerald-500 px-5 py-2.5 font-black hover:bg-emerald-400"
            >
              <FileSpreadsheet className="h-5 w-5" /> {t.podium.exportExcel}
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
