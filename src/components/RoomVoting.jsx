import { useState } from "react";
import { socket } from "../services/socket";
import MatchStreaming from "./MatchStreaming";

function RoomVoting({ room }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const movies = room.movies || [];
  const myVotes = room.myVotes || {};
  const movie = movies.find((item) => !myVotes[item.id]);
  const matches = movies.filter((item) => (room.matches || []).includes(item.id));
  const counts = movie ? room.voteCounts?.[movie.id] : null;

  function castVote(vote) {
    if (!movie || busy || !socket.connected) return;
    setBusy(true);
    setError("");
    socket.timeout(5000).emit("vote:cast", { movieId: movie.id, vote }, (err, response) => {
      setBusy(false);
      if (err || !response?.success) {
        setError(response?.error || "Vote could not be saved. Try again.");
      }
    });
  }

  return (
    <section className="room-voting" aria-label="Movie voting">
      <h2>Vote on Movies</h2>
      <p className="room-description">Like or pass each movie. Your group updates live.</p>
      <p className="vote-progress" role="status">
        Your votes: {Object.keys(myVotes).length} / {movies.length}
      </p>
      {matches.length > 0 && (
        <div className="match-banner" role="status">
          <strong>Group match!</strong> {matches.map((item) => item.title).join(", ")}
        </div>
      )}
      {matches.length > 0 && <MatchStreaming movies={matches} />}
      {movie ? (
        <article className="vote-card" key={movie.id}>
          {movie.poster_path ? (
            <img src={`https://image.tmdb.org/t/p/w300${movie.poster_path}`} alt={`${movie.title} poster`} />
          ) : <div className="vote-poster-placeholder">No poster available</div>}
          <div className="vote-card-info">
            <h3>{movie.title}</h3>
            <p>{movie.release_date?.slice(0, 4) || "Unknown year"}</p>
            <p>{counts ? counts.like + counts.pass : 0} group votes on this movie</p>
            <div className="vote-actions">
              <button className="vote-like" disabled={busy} onClick={() => castVote("like")}>Like</button>
              <button className="vote-pass" disabled={busy} onClick={() => castVote("pass")}>Pass</button>
            </div>
          </div>
        </article>
      ) : (
        <p className="room-description">{movies.length ? "You have voted on every movie." : "Loading movies..."}</p>
      )}
      {error && <p className="room-message" role="alert">{error}</p>}
    </section>
  );
}

export default RoomVoting;
