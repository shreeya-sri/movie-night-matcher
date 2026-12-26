import { useEffect, useState } from "react";
import { getWatchProviders, getWatchRegions } from "../services/tmdb";

function preferredRegion() {
  try {
    return new Intl.Locale(navigator.language).region || "US";
  } catch {
    return "US";
  }
}

const categories = [
  ["flatrate", "Subscription"],
  ["free", "Free"],
  ["ads", "With ads"],
  ["rent", "Rent"],
  ["buy", "Buy"],
];

function MovieAvailability({ movie, region }) {
  const [providers, setProviders] = useState(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    getWatchProviders(movie.id, controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) setProviders(data);
      })
      .catch(() => {
        if (!controller.signal.aborted) setError(true);
      });
    return () => controller.abort();
  }, [movie.id]);

  const local = providers?.[region];
  const available = categories.filter(([key]) => local?.[key]?.length);

  return (
    <article className="availability-card">
      <h3>{movie.title}</h3>
      {error ? <p role="alert">Streaming information could not be loaded.</p>
        : !providers ? <p>Loading availability...</p>
        : !available.length ? <p>No availability listed for this country.</p>
        : available.map(([key, label]) => (
          <div className="provider-group" key={key}>
            <h4>{label}</h4>
            <div className="provider-list">
              {local[key].map((provider) => (
                <span className="provider-chip" key={provider.provider_id}>
                  {provider.logo_path && <img src={"https://image.tmdb.org/t/p/w45" + provider.logo_path} alt="" />}
                  {provider.provider_name}
                </span>
              ))}
            </div>
          </div>
        ))}
      {local?.link && <a className="availability-link" href={local.link} target="_blank" rel="noreferrer">View availability on TMDB</a>}
    </article>
  );
}

function MatchStreaming({ movies }) {
  const [regions, setRegions] = useState([]);
  const [region, setRegion] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    getWatchRegions(controller.signal)
      .then((results) => {
        if (controller.signal.aborted) return;
        const sorted = [...results].sort((a, b) => a.english_name.localeCompare(b.english_name));
        setRegions(sorted);
        const preferred = preferredRegion();
        setRegion(sorted.find((item) => item.iso_3166_1 === preferred)?.iso_3166_1
          || sorted.find((item) => item.iso_3166_1 === "US")?.iso_3166_1
          || sorted[0]?.iso_3166_1 || "");
        if (!sorted.length) setError("No streaming regions are available.");
      })
      .catch(() => {
        if (!controller.signal.aborted) setError("Could not load streaming countries.");
      });
    return () => controller.abort();
  }, []);

  return (
    <section className="match-streaming" aria-label="Streaming availability">
      <h2>Where to Watch</h2>
      <p className="room-description">Check streaming, rental and purchase options for your matches.</p>
      {error && <p role="alert">{error}</p>}
      {!region && !error && <p>Loading countries...</p>}
      {regions.length > 0 && (
        <label className="region-select">
          Country
          <select value={region} onChange={(event) => setRegion(event.target.value)}>
            {regions.map((item) => (
              <option key={item.iso_3166_1} value={item.iso_3166_1}>{item.english_name}</option>
            ))}
          </select>
        </label>
      )}
      {region && movies.map((movie) => <MovieAvailability key={movie.id} movie={movie} region={region} />)}
      <p className="streaming-credit">Streaming data provided by <a href="https://www.justwatch.com/" target="_blank" rel="noreferrer">JustWatch</a>.</p>
    </section>
  );
}

export default MatchStreaming;
