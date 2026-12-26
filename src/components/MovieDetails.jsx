import { useEffect, useState } from "react";

function DetailsContent({ id }) {
  const [details, setDetails] = useState(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/tmdb/movie/" + id + "?append_to_response=videos&language=en-US", { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error("Movie details unavailable");
        return response.json();
      })
      .then(setDetails)
      .catch(() => { if (!controller.signal.aborted) setError(true); });
    return () => controller.abort();
  }, [id]);
  if (error) return <p role="alert">Movie details could not be loaded.</p>;
  if (!details) return <p role="status">Loading details...</p>;
  const trailer = details.videos?.results?.find((video) => video.site === "YouTube" && video.type === "Trailer")
    || details.videos?.results?.find((video) => video.site === "YouTube" && video.type === "Teaser");
  return (
    <div className="movie-details-content">
      <p>{details.overview || "No synopsis available."}</p>
      <p>{details.genres?.map((genre) => genre.name).join(" · ") || "Genre unavailable"}
        {details.runtime ? " · " + details.runtime + " min" : ""}</p>
      {trailer?.key && <a href={"https://www.youtube.com/watch?v=" + encodeURIComponent(trailer.key)} target="_blank" rel="noreferrer">Watch trailer</a>}
    </div>
  );
}

function MovieDetails({ id }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="movie-details">
      <button type="button" className="details-toggle" aria-expanded={open} onClick={() => setOpen(!open)}>
        {open ? "Hide details" : "Movie details"}
      </button>
      {open && <DetailsContent key={id} id={id} />}
    </div>
  );
}
export default MovieDetails;
