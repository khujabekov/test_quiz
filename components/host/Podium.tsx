"use client";

import { useEffect } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { FileSpreadsheet, FileText, Home, Trophy } from "lucide-react";
import { exportCsv, exportLabels, exportXlsx } from "@/lib/export-results";
import { rankParticipants } from "@/lib/leaderboard";
import type { Answer, Participant, Question } from "@/types/quiz";
import { useI18n } from "@/components/I18nProvider";

const PLACES = [
  { rank: 2, height: "h-48 lg:h-64", color: "bg-slate-300", medal: "🥈", delay: 0.6 },
  { rank: 1, height: "h-64 lg:h-96", color: "bg-amber-400", medal: "🥇", delay: 1.4 },
  { rank: 3, height: "h-36 lg:h-48", color: "bg-orange-500", medal: "🥉", delay: 0.2 },
];

export default function Podium({
  participants,
  questions,
  answers,
  pin,
}: {
  participants: Participant[];
  questions: Question[];
  answers: Answer[];
  pin: string;
}) {
  const { t, locale } = useI18n();
  const ranked = rankParticipants(participants);
  const rest = ranked.slice(3);

  useEffect(() => {
    let timer: ReturnType<typeof setInterval> | undefined;
    let burst: ReturnType<typeof setTimeout> | undefined;
    let alive = true;
    import("canvas-confetti").then(({ default: confetti }) => {
      if (!alive) return;
      const end = Date.now() + 5000;
      timer = setInterval(() => {
        if (Date.now() > end) return clearInterval(timer);
        confetti({ particleCount: 6, angle: 60, spread: 70, origin: { x: 0, y: 0.7 } });
        confetti({ particleCount: 6, angle: 120, spread: 70, origin: { x: 1, y: 0.7 } });
      }, 120);
      burst = setTimeout(() => confetti({ particleCount: 200, spread: 120, origin: { y: 0.5 } }), 1600);
    });
    return () => {
      alive = false;
      clearInterval(timer);
      clearTimeout(burst);
    };
  }, []);

  return (
    <div className="flex min-h-[calc(100vh-4rem)] flex-col items-center gap-6 p-6 lg:p-10">
      <h1 className="flex items-center gap-4 text-5xl font-black lg:text-7xl">
        <Trophy className="h-14 w-14 text-amber-300 lg:h-20 lg:w-20" /> {t.podium.title}
      </h1>

      <div className="flex flex-1 items-end justify-center gap-4 lg:gap-8">
        {PLACES.map((pl) => {
          const p = ranked[pl.rank - 1];
          return (
            <div key={pl.rank} className="flex w-44 flex-col items-center lg:w-72">
              {p && (
                <motion.div
                  initial={{ opacity: 0, y: -30 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: pl.delay + 0.7 }}
                  className="mb-3 text-center"
                >
                  <div className="text-5xl">{pl.medal}</div>
                  <p className="max-w-full truncate text-3xl font-black lg:text-4xl">{p.nickname}</p>
                  <p className="text-2xl font-bold text-amber-200">{p.score.toLocaleString(locale)}</p>
                </motion.div>
              )}
              <motion.div
                initial={{ scaleY: 0 }}
                animate={{ scaleY: 1 }}
                style={{ originY: 1 }}
                transition={{ delay: pl.delay, type: "spring", stiffness: 80, damping: 14 }}
                className={`flex w-full items-start justify-center rounded-t-3xl pt-3 text-6xl font-black text-white/90 ${pl.height} ${pl.color}`}
              >
                {pl.rank}
              </motion.div>
            </div>
          );
        })}
      </div>

      {rest.length > 0 && (
        <ul className="flex max-w-5xl flex-wrap justify-center gap-3">
          {rest.map((p) => (
            <li key={p.id} className="rounded-2xl bg-white/15 px-4 py-2 text-xl font-bold">
              {p.rank}. {p.nickname} <span className="text-amber-200">{p.score.toLocaleString(locale)}</span>
            </li>
          ))}
        </ul>
      )}

      <div className="flex flex-wrap justify-center gap-4">
        <ExportBtn onClick={() => exportCsv(participants, questions, answers, pin, exportLabels(t))} icon={<FileText className="h-7 w-7" />}>
          {t.podium.exportCsv}
        </ExportBtn>
        <ExportBtn onClick={() => exportXlsx(participants, questions, answers, pin, exportLabels(t))} icon={<FileSpreadsheet className="h-7 w-7" />}>
          {t.podium.exportExcel}
        </ExportBtn>
        <Link
          href="/admin"
          className="flex items-center gap-3 rounded-3xl bg-white/15 px-8 py-4 text-2xl font-black hover:bg-white/25"
        >
          <Home className="h-7 w-7" /> {t.podium.dashboard}
        </Link>
      </div>
    </div>
  );
}

function ExportBtn({ children, icon, onClick }: { children: React.ReactNode; icon: React.ReactNode; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="flex items-center gap-3 rounded-3xl bg-emerald-500 px-8 py-4 text-2xl font-black shadow-[0_6px_0_0_#047857] transition hover:bg-emerald-400 active:translate-y-1.5 active:shadow-none"
    >
      {icon} {children}
    </button>
  );
}
