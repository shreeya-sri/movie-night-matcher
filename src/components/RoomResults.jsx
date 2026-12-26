import MatchStreaming from "./MatchStreaming";
import MovieDetails from "./MovieDetails";
import WatchlistButton from "./WatchlistButton";

function RoomResults({ room, onLeave, onAgain, loading, message }) {
  const match = room.movies.find((movie) => (room.matches || []).includes(movie.id));
  const noMatch = room.phase === "no-match";
  return (
    <main className="room-page room-active results-page">
      <section className="results-content">
        <span className="eyebrow">MOVIE NIGHT RESULTS · ROUND {room.round}</span>
        <h1>{noMatch ? "No Match This Round" : "It’s a Match!"}</h1>
        <p className="room-description">{noMatch
          ? "Everyone finished voting, but no movie received a Like from the whole group."
          : "Everyone liked this movie. Voting has ended."}</p>
        {match && !noMatch && <>
          <article className="vote-card results-card">
            {match.poster_path ? <img src={"https://image.tmdb.org/t/p/w300" + match.poster_path} alt={match.title + " poster"} />
              : <div className="vote-poster-placeholder">No poster available</div>}
            <div className="vote-card-info">
              <h2>{match.title}</h2>
              <p>{match.release_date?.slice(0, 4) || "Unknown year"}</p>
              <p>Group match</p>
              <WatchlistButton movie={match} />
              <MovieDetails id={match.id} />
            </div>
          </article>
          <MatchStreaming movies={[match]} />
        </>}
        {room.isHost ? <button className="room-primary results-leave" onClick={onAgain} disabled={loading}>
          {loading ? "Loading next round..." : "Play Again"}
        </button> : <p className="lobby-waiting">Waiting for the host to start another round.</p>}
        {message && <p className="room-message" role="alert">{message}</p>}
        <button className="room-secondary results-leave" onClick={onLeave}>Back to Rooms</button>
      </section>
    </main>
  );
}
export default RoomResults;
