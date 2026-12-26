const path = require("path");
const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const { randomUUID } = require("crypto");
const roomOptions = require("../shared/room-options.json");

const app = express();
const server = http.createServer(app);
const io = new Server(server);

const rooms = new Map();

app.get("/health", (req, res) => {
  res.json({ status: "Server running" });
});

function getRoomPreferences(input = {}) {
  const mood = roomOptions.moods.find((item) => item.id === (input?.mood || "any"));
  const language = roomOptions.languages.find((item) => item.id === (input?.language || "any"));
  return mood && language ? { mood: mood.id, language: language.id } : null;
}

async function loadVotingMovies(preferences) {
  const mood = roomOptions.moods.find((item) => item.id === preferences.mood);
  const params = new URLSearchParams({ language: "en-US" });
  let endpoint = "/movie/popular";
  if (mood.genres || preferences.language !== "any") {
    endpoint = "/discover/movie";
    params.set("sort_by", "popularity.desc");
    if (mood.genres) params.set("with_genres", mood.genres);
    if (preferences.language !== "any") params.set("with_original_language", preferences.language);
  }
  const response = await fetch("https://api.themoviedb.org/3" + endpoint + "?" + params, {
    headers: { Authorization: "Bearer " + process.env.TMDB_TOKEN, accept: "application/json" },
    signal: AbortSignal.timeout(12000),
  });
  if (!response.ok) throw new Error("Could not load the movie list.");
  const data = await response.json();
  const movies = data.results?.map(({ id, title, poster_path, vote_average, release_date }) => ({
    id, title, poster_path, vote_average, release_date,
  }));
  if (!movies?.length) throw new Error("No movies are available for these preferences.");
  return movies;
}

function broadcastRoom(code) {
  const room = rooms.get(code);
  if (!room) return;

  const voteCounts = {};
  for (const votes of room.votes.values()) {
    for (const [movieId, vote] of votes) {
      const counts = voteCounts[movieId] ||= { like: 0, pass: 0 };
      counts[vote] += 1;
    }
  }

  const matches = room.matchId != null ? [room.matchId] : [];

  for (const memberId of room.members) {
    io.to(memberId).emit("room:update", {
      code,
      memberCount: room.members.size,
      preferences: room.preferences,
      phase: room.phase,
      isHost: memberId === room.hostId,
      movies: room.movies,
      myVotes: Object.fromEntries(room.votes.get(memberId) || []),
      voteCounts,
      matches,
    });
  }
}

function leaveCurrentRoom(socket) {
  const code = socket.data.roomCode;
  if (!code) return;

  const room = rooms.get(code);

  socket.leave(code);
  socket.data.roomCode = null;

  if (room) {
    room.members.delete(socket.id);
    room.votes.delete(socket.id);
    if (room.hostId === socket.id) room.hostId = room.members.values().next().value;

    if (room.members.size === 0) {
      rooms.delete(code);
    } else {
      broadcastRoom(code);
    }
  }
}

io.on("connection", (socket) => {
  socket.on("room:create", async (input, acknowledgement) => {
    const callback = typeof input === "function" ? input : acknowledgement;
    const preferences = getRoomPreferences(typeof input === "function" ? {} : input);
    if (!preferences) {
      callback({ success: false, error: "Please choose valid room preferences." });
      return;
    }
    let movies;
    try {
      movies = await loadVotingMovies(preferences);
    } catch {
      callback({ success: false, error: "Could not load movies. Please try again." });
      return;
    }
    if (!socket.connected) return;
    leaveCurrentRoom(socket);

    let code;
    do {
      code = randomUUID().slice(0, 8).toUpperCase();
    } while (rooms.has(code));

    rooms.set(code, {
      members: new Set([socket.id]),
      hostId: socket.id,
      phase: "lobby",
      matchId: null,
      preferences,
      movies,
      votes: new Map(),
    });

    socket.join(code);
    socket.data.roomCode = code;
    callback({ success: true, code });
    broadcastRoom(code);
  });

  socket.on("room:join", (input, callback) => {
    const code = String(input).trim().toUpperCase();
    const room = rooms.get(code);

    if (!room) {
      callback({ success: false, error: "Room not found." });
      return;
    }

    if (socket.data.roomCode === code) {
      callback({ success: true, code });
      broadcastRoom(code);
      return;
    }

    if (room.phase !== "lobby") {
      callback({ success: false, error: "Voting has already started for this room." });
      return;
    }

    leaveCurrentRoom(socket);
    rooms.set(code, room);
    room.members.add(socket.id);

    socket.join(code);
    socket.data.roomCode = code;

    callback({ success: true, code });
    broadcastRoom(code);
  });

  socket.on("room:start", (callback) => {
    const code = socket.data.roomCode;
    const room = rooms.get(code);
    if (!room || room.hostId !== socket.id || room.phase !== "lobby") {
      callback({ success: false, error: "Only the host can start a waiting room." });
      return;
    }
    room.phase = "voting";
    callback({ success: true });
    broadcastRoom(code);
  });

  socket.on("vote:cast", (input, callback) => {
    const code = socket.data.roomCode;
    const room = rooms.get(code);
    const movieId = String(input?.movieId);
    const vote = input?.vote;
    if (!room || room.phase !== "voting" || !room.members.has(socket.id) || !["like", "pass"].includes(vote)
      || !room.movies.some((movie) => String(movie.id) === movieId)) {
      callback({ success: false, error: "Could not save vote." });
      return;
    }
    const votes = room.votes.get(socket.id) || new Map();
    votes.set(movieId, vote);
    room.votes.set(socket.id, votes);
    const unanimous = vote === "like" && room.members.size >= 2
      && [...room.members].every((id) => room.votes.get(id)?.get(movieId) === "like");
    if (unanimous) {
      room.matchId = Number(movieId);
      room.phase = "results";
    }
    callback({ success: true });
    broadcastRoom(code);
  });

  socket.on("room:leave", () => {
    leaveCurrentRoom(socket);
  });

  socket.on("disconnect", () => {
    leaveCurrentRoom(socket);
  });
});
app.use("/api/tmdb", async (req, res) => {
  const routes = [
    "/movie/popular",
    "/search/movie",
    "/discover/movie",
    "/genre/movie/list",
    "/watch/providers/regions",
  ];

  const parts = req.path.split("/");
  const isMovieProviders = parts.length === 5 && parts[1] === "movie"
    && /^[0-9]+$/.test(parts[2]) && parts[3] === "watch" && parts[4] === "providers";
  if (!routes.includes(req.path) && !isMovieProviders) {
    return res.status(404).json({ error: "Not found" });
  }

  try {
    const url = new URL(
      `https://api.themoviedb.org/3${req.path}`
    );

    url.search = new URLSearchParams(req.query).toString();

    const response = await fetch(url, {
      headers: {
        Authorization: `Bearer ${process.env.TMDB_TOKEN}`,
        accept: "application/json",
      },
    });

    return res.status(response.status).json(await response.json());
  } catch {
    return res.status(502).json({ error: "TMDB unavailable" });
  }
});
app.use(express.static(path.join(__dirname, "../dist")));
const PORT = process.env.PORT || 3001;

server.listen(PORT, () => {
  console.log(`Room server running on port ${PORT}`);
});