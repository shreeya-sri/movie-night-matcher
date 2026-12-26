import { useEffect, useState } from "react";
import "./App.css";
import { getPopularMovies } from "./services/tmdb";

function App() {
  const [movies, setMovies] = useState([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();

    async function loadMovies() {
      try {
        const results = await getPopularMovies(controller.signal);
        setMovies(results);
      } catch (err) {
        if (err.name !== "AbortError") {
          setError(err.message);
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    loadMovies();
    return () => controller.abort();
  }, []);

  return (
  <main className="app">
    <header className="header">
      <h1>🍿 Movie Night Matcher</h1>
      <p>Find your next movie night pick.</p>
    </header>

    <h2>Popular Movies</h2>

    {loading && <p>Loading movies...</p>}
    {error && <p>{error}</p>}

    <section className="movie-grid">
      {movies.map((movie) => (
        <article className="movie-card" key={movie.id}>
          {movie.poster_path && (
            <img
              src={`https://image.tmdb.org/t/p/w300${movie.poster_path}`}
              alt={`${movie.title} poster`}
            />
          )}

          <div className="movie-info">
            <h3>{movie.title}</h3>
            <p>⭐ {movie.vote_average.toFixed(1)}</p>
            <p>{movie.release_date?.slice(0, 4)}</p>
          </div>
        </article>
      ))}
    </section>
  </main>
);
}

export default App;