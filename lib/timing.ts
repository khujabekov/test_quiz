"use client";

import { useEffect, useState } from "react";
import type { AppSupabaseClient } from "./supabase";

/**
 * Client clock − server clock, in ms (0 until measured). Countdowns use it so they
 * match the database, which is what scoring (submit_answer) uses.
 */
export function useClockOffset(client: AppSupabaseClient): number {
  const [offset, setOffset] = useState(0);
  useEffect(() => {
    let alive = true;
    const t0 = Date.now();
    client.rpc("server_now").then(({ data }) => {
      if (alive && data) setOffset(Math.round((t0 + Date.now()) / 2 - new Date(data).getTime()));
    });
    return () => {
      alive = false;
    };
  }, [client]);
  return offset;
}

/** When a question's countdown hits 0, in client-clock ms (null if no question is running). */
export function questionDeadline(
  startedAt: string | null | undefined,
  timeLimit: number | undefined,
  offset: number
): number | null {
  if (!startedAt || !timeLimit) return null;
  return new Date(startedAt).getTime() + offset + timeLimit * 1000;
}

/**
 * Seconds left until `deadline`, refreshed every 100ms. Only the component that calls
 * this re-renders, so put it in a small leaf (the countdown), not in a whole screen.
 */
export function useTimeLeft(deadline: number | null): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (deadline === null) return;
    setNow(Date.now());
    const id = setInterval(() => {
      const n = Date.now();
      setNow(n);
      if (n > deadline + 2000) clearInterval(id);
    }, 100);
    return () => clearInterval(id);
  }, [deadline]);
  return deadline === null ? 0 : (deadline - now) / 1000;
}

/**
 * True once `deadline` (+ `graceMs`) has passed. Uses one timeout instead of a ticker,
 * so the parent screen re-renders once, not ten times a second.
 */
export function usePassed(deadline: number | null, graceMs = 0): boolean {
  const target = deadline === null ? null : deadline + graceMs;
  const [passedFor, setPassedFor] = useState<number | null>(null);
  useEffect(() => {
    if (target === null) return;
    const ms = target - Date.now();
    if (ms <= 0) {
      setPassedFor(target);
      return;
    }
    const t = setTimeout(() => setPassedFor(target), ms);
    return () => clearTimeout(t);
  }, [target]);
  // Keyed by the target, so a new question never inherits the previous "passed".
  return target !== null && (passedFor === target || Date.now() >= target);
}

/** Keeps the screen awake (projector / phone) while `active`. Silently does nothing where unsupported. */
export function useWakeLock(active: boolean) {
  useEffect(() => {
    if (!active || typeof navigator === "undefined" || !("wakeLock" in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    let alive = true;
    const acquire = async () => {
      if (document.visibilityState !== "visible" || (lock && !lock.released)) return;
      try {
        const l = await navigator.wakeLock.request("screen");
        if (alive) lock = l;
        else l.release().catch(() => {});
      } catch {
        /* denied (battery saver, not focused…): not important */
      }
    };
    acquire();
    // The lock is dropped whenever the page is hidden; take it again on return.
    document.addEventListener("visibilitychange", acquire);
    return () => {
      alive = false;
      document.removeEventListener("visibilitychange", acquire);
      lock?.release().catch(() => {});
    };
  }, [active]);
}

/** Short buzz on phones that support it. */
export function vibrate(pattern: number | number[]) {
  try {
    navigator.vibrate?.(pattern);
  } catch {
    /* unsupported */
  }
}

/** Same rows as before? Lets polling skip a re-render when nothing changed. */
export function sameRows<T>(a: T[], b: T[]): boolean {
  return a.length === b.length && JSON.stringify(a) === JSON.stringify(b);
}
