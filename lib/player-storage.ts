/**
 * The phone's identity in a game. `secret` comes from join_session() and proves
 * to the database that answers really come from this player.
 *
 * Kept in localStorage (not sessionStorage) so a closed tab or a phone that
 * killed the browser can come back to the same player.
 */
export type StoredPlayer = { participantId: string; sessionId: string; nickname: string; secret: string };
const KEY = "quiz_player";

export function loadPlayer(): StoredPlayer | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const p = JSON.parse(raw) as Partial<StoredPlayer>;
    // Entries saved before secrets existed cannot answer any more.
    if (!p.participantId || !p.sessionId || !p.nickname || !p.secret) return null;
    return p as StoredPlayer;
  } catch {
    return null;
  }
}

export function savePlayer(p: StoredPlayer) {
  try {
    localStorage.setItem(KEY, JSON.stringify(p));
  } catch {
    /* private mode / storage full: the game still works until the tab closes */
  }
}

export function clearPlayer() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}
