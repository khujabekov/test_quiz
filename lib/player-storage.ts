export type StoredPlayer = { participantId: string; sessionId: string; nickname: string };
const KEY = "quiz_player";

export function loadPlayer(): StoredPlayer | null {
  try {
    const raw = sessionStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as StoredPlayer) : null;
  } catch {
    return null;
  }
}
export const savePlayer = (p: StoredPlayer) => sessionStorage.setItem(KEY, JSON.stringify(p));
export const clearPlayer = () => sessionStorage.removeItem(KEY);
