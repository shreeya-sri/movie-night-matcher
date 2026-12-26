import { useWatchlist } from "../services/watchlist";

function WatchlistButton({ movie }) {
  const { saved, toggle } = useWatchlist();
  const selected = saved.some((item) => item.id === movie.id);
  return (
    <button type="button" className="watchlist-button" aria-pressed={selected} onClick={() => toggle(movie)}>
      {selected ? "Remove from Watchlist" : "Add to Watchlist"}
    </button>
  );
}
export default WatchlistButton;
