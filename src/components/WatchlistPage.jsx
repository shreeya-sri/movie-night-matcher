import { useWatchlist } from "../services/watchlist";
import WatchlistButton from "./WatchlistButton";
import MovieDetails from "./MovieDetails";

function WatchlistPage() {
  const { saved } = useWatchlist();
  return (
    <main className="watchlist-page explore-section">
      <a className="back-link" href="#home">Back to Home</a>
      <div className="section-heading">
        <span className="eyebrow">YOUR COLLECTION</span>
        <h1>My Watchlist</h1>
        <p className="room-description">Saved on this device and browser.</p>
      </div>
      {saved.length === 0 ? <p>Your watchlist is empty. Explore movies to save one.</p> : (
        <div className="movie-grid">
          {saved.map((movie) => (
            <article className="movie-card" key={movie.id}>
              {movie.poster_path ? <img src={"https://image.tmdb.org/t/p/w300" + movie.poster_path} alt={movie.title + " poster"} loading="lazy" />
                : <div className="poster-placeholder">No poster available</div>}
              <div className="movie-info">
                <h3>{movie.title}</h3>
                <p>{movie.release_date?.slice(0, 4) || "Unknown year"}</p>
                <WatchlistButton movie={movie} />
                <MovieDetails id={movie.id} />
              </div>
            </article>
          ))}
        </div>
      )}
      <a className="bottom-back-link" href="#explore">Explore Movies</a>
    </main>
  );
}
export default WatchlistPage;
