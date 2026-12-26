const key = "reelmatch.roomSession";
export function readRoomSession() {
  try { return JSON.parse(sessionStorage.getItem(key) || "null"); } catch { return null; }
}
export function saveRoomSession(session) {
  try {
    if (session) sessionStorage.setItem(key, JSON.stringify(session));
    else sessionStorage.removeItem(key);
  } catch { /* Storage may be unavailable. */ }
}
