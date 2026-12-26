import { useEffect, useState } from "react";
import { getMovies, getGenres } from "./services/tmdb";
import "./App.css";

function App() {
  const [movies, setMovies] = useState([]);
  const [genres, setGenres] = useState([]);
  const [query, setQuery] = useState("");
  const [genre, setGenre] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();

    getGenres(controller.signal)
      .then(setGenres)
      .catch((err) => {
        if (err.name !== "AbortError") {
          setError("Could not load genres.");
        }
      });

    return () => controller.abort();
  }, []);

  useEffect(() => {
    const controller = new AbortController();

    const timer = setTimeout(async () => {
      setLoading(true);
      setError("");

      try {
        const results = await getMovies(query, genre, controller.signal);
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
    }, 300);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, genre]);

  return (
    <main className="app">
      <header className="header">
        <h1>🍿 Movie Night Matcher</h1>
        <p>Find your next movie night pick.</p>
      </header>

      <div className="filters">
        <input
          type="search"
          placeholder="Search movies..."
          aria-label="Search movies"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />

        <select
          aria-label="Filter by genre"
          value={genre}
          onChange={(event) => setGenre(event.target.value)}
        >
          <option value="">All genres</option>
          {genres.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name}
            </option>
          ))}
        </select>
      </div>

      <h2>{query ? "Search Results" : "Explore Movies"}</h2>

      {loading && <p>Loading movies...</p>}
      {error && <p>{error}</p>}

      {!loading && !error && movies.length === 0 && (
        <p>No movies found.</p>
      )}

      {!loading && !error && (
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
                <p>{movie.release_date?.slice(0, 4) || "Unknown year"}</p>
              </div>
            </article>
          ))}
        </section>
      )}

      <footer>
        This product uses the TMDB API but is not endorsed or certified by TMDB.
      </footer>
    </main>
  );
}

export default App;