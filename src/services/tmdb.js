async function fetchTMDB(path, signal) {
  const response = await fetch(`/api/tmdb${path}`, {
    signal,
  });

  if (!response.ok) {
    throw new Error("Could not load movie data");
  }

  return response.json();
}

export async function getMovies(query = "", genre = "", signal) {
  const params = new URLSearchParams({
    language: "en-US",
  });

  let path;

  if (query.trim()) {
    path = "/search/movie";
    params.set("query", query.trim());
  } else if (genre) {
    path = "/discover/movie";
    params.set("with_genres", genre);
  } else {
    path = "/movie/popular";
  }

  const data = await fetchTMDB(
    `${path}?${params}`,
    signal
  );

  if (query.trim() && genre) {
    return data.results.filter((movie) =>
      movie.genre_ids.includes(Number(genre))
    );
  }

  return data.results;
}

export async function getGenres(signal) {
  const data = await fetchTMDB(
    "/genre/movie/list",
    signal
  );

  return data.genres;
}
export async function getWatchRegions(signal) {
  const data = await fetchTMDB("/watch/providers/regions?language=en-US", signal);
  return data.results;
}

export async function getWatchProviders(movieId, signal) {
  const data = await fetchTMDB("/movie/" + movieId + "/watch/providers", signal);
  return data.results;
}
