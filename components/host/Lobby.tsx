"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Loader2, Play, Users, X } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import type { Participant, Session } from "@/types/quiz";
import { useI18n } from "@/components/I18nProvider";

const CHIP_COLORS = ["bg-red-500", "bg-blue-500", "bg-amber-500", "bg-emerald-500", "bg-fuchsia-500", "bg-cyan-500"];

export default function Lobby({
  session,
  title,
  participants,
  questionCount,
  starting,
  onStart,
  onKick,
}: {
  session: Session;
  title: string;
  participants: Participant[];
  questionCount: number;
  starting: boolean;
  onStart: () => void;
  onKick?: (participantId: string) => void;
}) {
  const { t } = useI18n();
  const [origin, setOrigin] = useState("");
  useEffect(() => setOrigin(window.location.origin), []);
  const joinUrl = `${origin}/play?pin=${session.pin_code}`;

  return (
    <div className="flex min-h-[calc(100vh-4rem)] flex-col gap-8 p-6 lg:p-10">
      <div className="grid flex-1 items-center gap-8 lg:grid-cols-[auto_1fr]">
        <div className="flex flex-col items-center gap-6 lg:flex-row lg:gap-10">
          <div className="rounded-[2rem] bg-white p-5 shadow-2xl">
            {origin ? (
              <QRCodeSVG value={joinUrl} size={320} level="M" marginSize={0} className="h-64 w-64 lg:h-80 lg:w-80" />
            ) : (
              <div className="h-64 w-64 lg:h-80 lg:w-80" />
            )}
          </div>
          <div className="text-center lg:text-left">
            <p className="text-2xl font-bold text-violet-200">{t.lobby.scan}</p>
            <p className="mt-1 break-all text-2xl font-extrabold lg:text-3xl">{origin.replace(/^https?:\/\//, "")}/play</p>
            <p className="mt-6 text-2xl font-bold text-violet-200">{t.lobby.joinPin}</p>
            <p className="font-mono text-7xl font-black tracking-[0.15em] text-amber-300 drop-shadow-lg lg:text-9xl">
              {session.pin_code}
            </p>
          </div>
        </div>

        <div className="min-w-0 lg:pl-6">
          <h1 className="text-3xl font-black lg:text-5xl">{title}</h1>
          <p className="mt-1 text-xl text-violet-200">{t.common.questionCount(questionCount)}</p>
        </div>
      </div>

      <div className="rounded-[2rem] bg-black/25 p-6">
        <div className="mb-4 flex items-center gap-4">
          <div className="flex items-center gap-3 rounded-2xl bg-white px-5 py-3 text-3xl font-black text-violet-900">
            <Users className="h-8 w-8" />
            <motion.span key={participants.length} initial={{ scale: 1.5 }} animate={{ scale: 1 }}>
              {participants.length}
            </motion.span>
          </div>
          <p className="text-2xl font-bold text-violet-100">
            {participants.length === 0 ? t.lobby.waiting : t.lobby.inLobby}
          </p>
          <button
            onClick={onStart}
            disabled={participants.length === 0 || starting}
            className="ml-auto flex items-center gap-3 rounded-3xl bg-emerald-500 px-10 py-5 text-3xl font-black text-white shadow-[0_8px_0_0_#047857] transition enabled:hover:bg-emerald-400 enabled:active:translate-y-2 enabled:active:shadow-none disabled:opacity-40"
          >
            {starting ? <Loader2 className="h-8 w-8 animate-spin" /> : <Play className="h-8 w-8 fill-white" />}
            {t.lobby.start}
          </button>
        </div>

        <ul className="flex max-h-[32vh] flex-wrap gap-3 overflow-y-auto">
          <AnimatePresence>
            {participants.map((p, i) => (
              <motion.li
                key={p.id}
                layout
                initial={{ scale: 0, rotate: -12, opacity: 0 }}
                animate={{ scale: 1, rotate: 0, opacity: 1 }}
                exit={{ scale: 0, opacity: 0 }}
                transition={{ type: "spring", stiffness: 400, damping: 18 }}
                className={`group flex items-center gap-2 rounded-2xl py-2.5 pl-5 text-2xl font-extrabold shadow-lg ${
                  onKick ? "pr-2.5" : "pr-5"
                } ${CHIP_COLORS[i % CHIP_COLORS.length]}`}
              >
                {p.nickname}
                {onKick && (
                  <button
                    onClick={() => confirm(t.lobby.kickConfirm(p.nickname)) && onKick(p.id)}
                    title={t.lobby.kick(p.nickname)}
                    aria-label={t.lobby.kick(p.nickname)}
                    className="flex h-8 w-8 items-center justify-center rounded-lg bg-black/20 opacity-60 transition hover:bg-black/40 hover:opacity-100 group-hover:opacity-100"
                  >
                    <X className="h-5 w-5" strokeWidth={3} />
                  </button>
                )}
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
      </div>
    </div>
  );
}
