export const TIME_OPTIONS = [10, 20, 30, 45, 60] as const;
export const DEFAULT_TIME = 20;

/** Editable question as held in the editor / import preview. */
export type QuestionDraft = {
  id: string;
  question_text: string;
  options: string[]; // always length 4
  correct_option_index: number; // -1 = not chosen yet
  time_limit: number;
  image_url: string | null;
};

/** crypto.randomUUID() only exists in secure contexts; teachers may use a LAN IP over http. */
export function uuid(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === "x" ? r : (r & 0x3) | 0x8).toString(16);
  });
}

export function newDraft(partial: Partial<QuestionDraft> = {}): QuestionDraft {
  return {
    id: uuid(),
    question_text: "",
    options: ["", "", "", ""],
    correct_option_index: -1,
    time_limit: DEFAULT_TIME,
    image_url: null,
    ...partial,
  };
}

/** Nearest allowed time limit (10/20/30/45/60). */
export function snapTime(seconds: number): number {
  if (!Number.isFinite(seconds) || seconds <= 0) return DEFAULT_TIME;
  return TIME_OPTIONS.reduce((best, t) =>
    Math.abs(t - seconds) < Math.abs(best - seconds) ? t : best
  );
}

/** Problem codes (translated by the UI): empty question, empty option A–D, no correct answer. */
export type DraftError = "question" | "correct" | { option: string };

export function validateDraft(q: QuestionDraft): DraftError[] {
  const errors: DraftError[] = [];
  if (!q.question_text.trim()) errors.push("question");
  q.options.forEach((o, i) => {
    if (!o.trim()) errors.push({ option: "ABCD"[i] });
  });
  if (q.correct_option_index < 0 || q.correct_option_index > 3) {
    errors.push("correct");
  }
  return errors;
}

const MAX_IMAGE_SIDE = 1280;
const MAX_IMAGE_CHARS = 1_400_000; // DB limit is 1.5M (migration 006)

/**
 * Errors are codes (not_image / image_unreadable / image_too_large) translated by the UI.
 * Shrinks a picture to at most 1280px and returns it as a JPEG data URL,
 * small enough to store in the question row.
 */
export async function imageFileToDataUrl(file: File): Promise<string> {
  if (!file.type.startsWith("image/")) throw new Error("not_image");
  const src = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("image_unreadable"));
      el.src = src;
    });
    let scale = Math.min(1, MAX_IMAGE_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
    for (let quality = 0.85; ; ) {
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
      const ctx = canvas.getContext("2d")!;
      ctx.fillStyle = "#ffffff"; // transparent PNGs → white, not black
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const url = canvas.toDataURL("image/jpeg", quality);
      if (url.length <= MAX_IMAGE_CHARS) return url;
      if (quality > 0.5) quality -= 0.15;
      else scale *= 0.75;
      if (scale < 0.05) throw new Error("image_too_large");
    }
  } finally {
    URL.revokeObjectURL(src);
  }
}
