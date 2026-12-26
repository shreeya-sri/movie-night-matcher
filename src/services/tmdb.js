const TOKEN = import.meta.env.VITE_TMDB_TOKEN;

export async function getPopularMovies(signal) {
  const response = await fetch(
    "https://api.themoviedb.org/3/movie/popular?language=en-US&page=1",
    {
      headers: {
        Authorization: `Bearer ${TOKEN}`,
        accept: "application/json",
      },
      signal,
    }
  );

  if (!response.ok) {
    throw new Error("Could not load movies");
  }

  const data = await response.json();
  return data.results;
}