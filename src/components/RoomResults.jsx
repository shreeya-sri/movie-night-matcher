import MatchStreaming from "./MatchStreaming";

function RoomResults({ room, onLeave }) {
  const match = room.movies.find((movie) => (room.matches || []).includes(movie.id));

  return (
    <main className="room-page room-active results-page">
      <section className="results-content">
        <span className="eyebrow">MOVIE NIGHT RESULTS</span>
        <h1>It’s a Match!</h1>
        <p className="room-description">Everyone liked this movie. Voting has ended.</p>
        {match && (
          <article className="vote-card results-card">
            {match.poster_path ? (
              <img src={"https://image.tmdb.org/t/p/w300" + match.poster_path} alt={match.title + " poster"} />
            ) : <div className="vote-poster-placeholder">No poster available</div>}
            <div className="vote-card-info">
              <h2>{match.title}</h2>
              <p>{match.release_date?.slice(0, 4) || "Unknown year"}</p>
              <p>Group match</p>
            </div>
          </article>
        )}
        {match && <MatchStreaming movies={[match]} />}
        <button className="room-primary results-leave" onClick={onLeave}>Back to Rooms</button>
      </section>
    </main>
  );
}

export default RoomResults;
