const TOKEN = import.meta.env.VITE_TMDB_TOKEN;
const BASE_URL = "https://api.themoviedb.org/3";

async function fetchTMDB(path, signal) {
  const response = await fetch(`${BASE_URL}${path}`, {
    headers: {
      Authorization: `Bearer ${TOKEN}`,
      accept: "application/json",
    },
    signal,
  });

  if (!response.ok) {
    throw new Error("Could not load movie data");
  }

  return response.json();
}

export async function getMovies(query = "", genre = "", signal) {
  const params = new URLSearchParams({ language: "en-US" });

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

  const data = await fetchTMDB(`${path}?${params}`, signal);

  if (query.trim() && genre) {
    return data.results.filter((movie) =>
      movie.genre_ids.includes(Number(genre))
    );
  }

  return data.results;
}

export async function getGenres(signal) {
  const data = await fetchTMDB("/genre/movie/list", signal);
  return data.genres;
}