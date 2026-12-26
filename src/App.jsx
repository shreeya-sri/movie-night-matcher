import { useEffect, useState } from "react";
import { getMovies, getGenres } from "./services/tmdb";
import RoomManager from "./components/RoomManager";
import MovieDetails from "./components/MovieDetails";
import WatchlistButton from "./components/WatchlistButton";
import WatchlistPage from "./components/WatchlistPage";
import { WatchlistContext, readWatchlist, writeWatchlist, isWatchlistStorageEvent } from "./services/watchlist";
import "./App.css";

function isRoomPage() {
  return window.location.hash === "#rooms" || window.location.hash.startsWith("#rooms/");
}

function currentPage() {
  if (isRoomPage()) return "rooms";
  return window.location.hash === "#watchlist" ? "watchlist" : "home";
}

function AppContent() {
  const [movies, setMovies] = useState([]);
  const [genres, setGenres] = useState([]);
  const [query, setQuery] = useState("");
  const [genre, setGenre] = useState("");
  const [featured, setFeatured] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [page, setPage] = useState(
    currentPage()
  );

  // Switch between the homepage and room screen
  useEffect(() => {
    function handleHashChange() {
      setPage(currentPage());

      if (isRoomPage() ||
          window.location.hash === "#home") {
        window.scrollTo(0, 0);
      }
    }

    window.addEventListener("hashchange", handleHashChange);

    return () => {
      window.removeEventListener("hashchange", handleHashChange);
    };
  }, []);

  // Load movie genres
  useEffect(() => {
    const controller = new AbortController();

    getGenres(controller.signal)
      .then((results) => {
        if (!controller.signal.aborted) {
          setGenres(results);
        }
      })
      .catch((err) => {
        if (err.name !== "AbortError") {
          console.error("Could not load genres.");
        }
      });

    return () => controller.abort();
  }, []);

  // Load and search movies
  useEffect(() => {
    const controller = new AbortController();

    const timer = setTimeout(async () => {
      setLoading(true);
      setError("");

      try {
        const results = await getMovies(
          query,
          genre,
          controller.signal
        );

        if (controller.signal.aborted) return;

        setMovies(results);

        if (!query && !genre) {
          setFeatured((current) =>
            current ||
            results.find((movie) => movie.backdrop_path) ||
            null
          );
        }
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

  const heroBackground = featured?.backdrop_path
  ? {
      backgroundImage: `
        linear-gradient(
          90deg,
          rgba(0, 0, 0, 0.88),
          rgba(0, 0, 0, 0.65),
          rgba(0, 0, 0, 0.88)
        ),
        url(https://image.tmdb.org/t/p/w1280${featured.backdrop_path})
      `,
    }
  : undefined;

  if (page === "watchlist") return <WatchlistPage />;

  // Dedicated room screen
  if (page === "rooms") {
    return (
      <div className="app">
        <RoomManager />
      </div>
    );
  }

  return (
    <div className="app">
      <header className="site-header">
        <a className="brand" href="#home">
          ReelMatch
        </a>

        <nav className="nav-links" aria-label="Main navigation">
          <a href="#explore">Explore</a>
          <a href="#how-it-works">How It Works</a>
          <a href="#watchlist">Watchlist</a>
          <a href="#rooms" className="nav-button">
            Movie Rooms
          </a>
        </nav>
      </header>

      <main>
        {/* Cinematic hero */}
        <section
          id="home"
          className="hero"
          style={heroBackground}
        >
          <div className="hero-content">
            <span className="eyebrow">
              THE GROUP MOVIE EXPERIENCE
            </span>

            <h1>
              Find your next <span className="hero-accent">movie night.</span>
            </h1>

            <p>
              Create a room, invite your friends, and discover
              the movies everyone wants to watch.
            </p>

            <div className="hero-actions">
              <a className="primary-button" href="#rooms">
                Create a Room
              </a>

              <a className="secondary-button" href="#rooms">
                Join a Room
              </a>
            </div>
          </div>
        </section>

        {/* How it works */}
        <section id="how-it-works" className="how-section">
          <h2>How It Works</h2>

          <div className="steps-grid">
            <article className="step-card">
              <span className="step-number">01</span>
              <h3>Create a Room</h3>
              <p>Start a movie night room for your group.</p>
            </article>

            <article className="step-card">
              <span className="step-number">02</span>
              <h3>Invite Friends</h3>
              <p>Share your room code with friends.</p>
            </article>

            <article className="step-card">
              <span className="step-number">03</span>
              <h3>Find a Match</h3>
              <p>Vote on movies and find a pick everyone likes.</p>
            </article>
          </div>
        </section>

        {/* Movie discovery */}
        <section id="explore" className="explore-section">
          <div className="section-heading">
            <span className="eyebrow">MOVIE DISCOVERY</span>

            <h2>
              {query.trim() ? "Search Results" : "Explore Movies"}
            </h2>
          </div>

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

          {loading && <p role="status">Loading movies...</p>}

          {error && <p role="alert">{error}</p>}

          {!loading && !error && movies.length === 0 && (
            <p>No movies found. Try another search.</p>
          )}

          {!loading && !error && (
            <div className="movie-grid">
              {movies.map((movie) => (
                <article className="movie-card" key={movie.id}>
                  {movie.poster_path ? (
                    <img
                      src={`https://image.tmdb.org/t/p/w300${movie.poster_path}`}
                      alt={`${movie.title} poster`}
                      loading="lazy"
                    />
                  ) : (
                    <div className="poster-placeholder">
                      No poster available
                    </div>
                  )}

                  <div className="movie-info">
                    <h3>{movie.title}</h3>

                    <p>★ {movie.vote_average.toFixed(1)}</p>

                    <p>
                      {movie.release_date?.slice(0, 4) ||
                        "Unknown year"}
                    </p>
                    <WatchlistButton movie={movie} />
                    <MovieDetails id={movie.id} />
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </main>

      <footer>
        <p>ReelMatch · Movie Night Matcher</p>

        <p>
          This product uses the TMDB API but is not endorsed or
          certified by TMDB.
        </p>
      </footer>
    </div>
  );
}

function App() {
  const [saved, setSaved] = useState(readWatchlist);
  useEffect(() => {
    function handleStorage(event) {
      if (isWatchlistStorageEvent(event)) setSaved(readWatchlist());
    }
    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  }, []);

  function toggle(movie) {
    const next = saved.some((item) => item.id === movie.id)
      ? saved.filter((item) => item.id !== movie.id)
      : [...saved, { id: movie.id, title: movie.title, poster_path: movie.poster_path, release_date: movie.release_date }];
    writeWatchlist(next);
    setSaved(next);
  }

  return <WatchlistContext.Provider value={{ saved, toggle }}><AppContent /></WatchlistContext.Provider>;
}

export default App;