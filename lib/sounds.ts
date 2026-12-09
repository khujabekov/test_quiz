// Tiny synthesized sound effects (Web Audio) — no asset files needed.

let ctx: AudioContext | null = null;
let enabled = true;

export function setSoundEnabled(on: boolean) {
  enabled = on;
  if (on) ctx?.resume().catch(() => {});
}

function audio(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!ctx) {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === "suspended") ctx.resume().catch(() => {});
  return ctx;
}

function tone(freq: number, start: number, dur: number, type: OscillatorType = "sine", gain = 0.15) {
  const c = audio();
  if (!c || !enabled) return;
  const t = c.currentTime + start;
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(c.destination);
  osc.start(t);
  osc.stop(t + dur + 0.05);
}

export const sfx = {
  join: () => {
    tone(660, 0, 0.12, "triangle");
    tone(880, 0.08, 0.15, "triangle");
  },
  start: () => [392, 523, 659, 784].forEach((f, i) => tone(f, i * 0.09, 0.2, "square", 0.08)),
  tick: () => tone(1000, 0, 0.06, "square", 0.04),
  answer: () => tone(740, 0, 0.09, "sine", 0.05),
  reveal: () => {
    tone(523, 0, 0.15, "triangle");
    tone(659, 0.12, 0.15, "triangle");
    tone(784, 0.24, 0.3, "triangle");
  },
  fanfare: () =>
    [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => tone(f, i * 0.14, 0.25, "sawtooth", 0.07)),
};
