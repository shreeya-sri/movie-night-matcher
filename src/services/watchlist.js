import { createContext, useContext } from "react";

export const WatchlistContext = createContext(null);
export const useWatchlist = () => useContext(WatchlistContext);
const key = "reelmatch.watchlist";

export function readWatchlist() {
  try {
    const data = JSON.parse(localStorage.getItem(key) || "[]");
    return Array.isArray(data) ? data.filter((movie) => Number.isInteger(movie?.id) && typeof movie.title === "string") : [];
  } catch { return []; }
}

export function writeWatchlist(movies) {
  try { localStorage.setItem(key, JSON.stringify(movies)); } catch { /* Storage may be unavailable. */ }
}

export function isWatchlistStorageEvent(event) {
  return event.key === key || event.key === null;
}
