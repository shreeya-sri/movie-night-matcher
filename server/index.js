const path = require("path");
const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const { randomUUID } = require("crypto");

const app = express();
const server = http.createServer(app);
const io = new Server(server);

const rooms = new Map();

app.get("/health", (req, res) => {
  res.json({ status: "Server running" });
});

async function loadVotingMovies() {
  const response = await fetch("https://api.themoviedb.org/3/movie/popular?language=en-US", {
    headers: { Authorization: `Bearer ${process.env.TMDB_TOKEN}`, accept: "application/json" },
    signal: AbortSignal.timeout(12000),
  });
  if (!response.ok) throw new Error("Could not load the movie list.");
  const data = await response.json();
  const movies = data.results?.map(({ id, title, poster_path, vote_average, release_date }) => ({
    id, title, poster_path, vote_average, release_date,
  }));
  if (!movies?.length) throw new Error("No movies are available right now.");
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

  const matches = room.members.size >= 2
    ? room.movies.filter((movie) => voteCounts[movie.id]?.like === room.members.size).map((movie) => movie.id)
    : [];

  for (const memberId of room.members) {
    io.to(memberId).emit("room:update", {
      code,
      memberCount: room.members.size,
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

    if (room.members.size === 0) {
      rooms.delete(code);
    } else {
      broadcastRoom(code);
    }
  }
}

io.on("connection", (socket) => {
  socket.on("room:create", async (callback) => {
    let movies;
    try {
      movies = await loadVotingMovies();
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

    leaveCurrentRoom(socket);
    rooms.set(code, room);
    room.members.add(socket.id);

    socket.join(code);
    socket.data.roomCode = code;

    callback({ success: true, code });
    broadcastRoom(code);
  });

  socket.on("vote:cast", (input, callback) => {
    const code = socket.data.roomCode;
    const room = rooms.get(code);
    const movieId = String(input?.movieId);
    const vote = input?.vote;
    if (!room || !room.members.has(socket.id) || !["like", "pass"].includes(vote)
      || !room.movies.some((movie) => String(movie.id) === movieId)) {
      callback({ success: false, error: "Could not save vote." });
      return;
    }
    const votes = room.votes.get(socket.id) || new Map();
    votes.set(movieId, vote);
    room.votes.set(socket.id, votes);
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
  ];

  if (!routes.includes(req.path)) {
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