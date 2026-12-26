const path = require("path");
const fs = require("fs");
const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const { randomUUID } = require("crypto");
const roomOptions = require("../shared/room-options.json");
const { Pool } = require("pg");

const app = express();
const server = http.createServer(app);
const io = new Server(server);
const rooms = new Map();
const dataFile = process.env.ROOM_DATA_FILE || path.join(__dirname, "data", "rooms.json");
const reconnectWindow = 2 * 60 * 1000;
const roomLifetime = 24 * 60 * 60 * 1000;
const pool = process.env.ROOM_DATABASE_URL ? new Pool({ connectionString: process.env.ROOM_DATABASE_URL }) : null;
let pendingWrites = Promise.resolve();

function persist() {
  const snapshot = [...rooms].map(([code, room]) => [code, {
    ...room,
    members: [...room.members].map(([id, member]) => [id, { ...member, socketId: null, disconnectedAt: member.disconnectedAt || Date.now() }]),
    votes: [...room.votes].map(([id, votes]) => [id, [...votes]]),
  }]);
  if (pool) {
    const json = JSON.stringify(snapshot);
    pendingWrites = pendingWrites.then(() => pool.query(
      "INSERT INTO reelmatch_room_state (id, snapshot) VALUES (1, $1::jsonb) ON CONFLICT (id) DO UPDATE SET snapshot = EXCLUDED.snapshot",
      [json]
    )).catch((error) => console.error("Could not save room state:", error.message));
    return;
  }
  try {
    fs.mkdirSync(path.dirname(dataFile), { recursive: true });
    fs.writeFileSync(dataFile + ".tmp", JSON.stringify(snapshot));
    fs.renameSync(dataFile + ".tmp", dataFile);
  } catch (error) {
    console.error("Could not save room state:", error.message);
  }
}

async function restore() {
  let snapshot;
  if (pool) {
    await pool.query("CREATE TABLE IF NOT EXISTS reelmatch_room_state (id INTEGER PRIMARY KEY, snapshot JSONB NOT NULL)");
    const result = await pool.query("SELECT snapshot FROM reelmatch_room_state WHERE id = 1");
    snapshot = result.rows[0]?.snapshot || [];
  } else {
    if (!fs.existsSync(dataFile)) return;
    snapshot = JSON.parse(fs.readFileSync(dataFile, "utf8"));
  }
  try {
    for (const [code, saved] of snapshot) {
      if (Date.now() - saved.updatedAt > roomLifetime) continue;
      rooms.set(code, {
        ...saved, restarting: false,
        members: new Map(saved.members.map(([id, member]) => [id, { ...member, socketId: null, disconnectedAt: Date.now() }])),
        votes: new Map(saved.votes.map(([id, votes]) => [id, new Map(votes)])),
      });
    }
  } catch (error) {
    console.error("Could not restore room state:", error.message);
  }
}

function changed(room) {
  room.updatedAt = Date.now();
  persist();
}

function getRoomPreferences(input = {}) {
  const mood = roomOptions.moods.find((item) => item.id === (input?.mood || "any"));
  const language = roomOptions.languages.find((item) => item.id === (input?.language || "any"));
  return mood && language ? { mood: mood.id, language: language.id } : null;
}

function playerName(value) {
  const name = typeof value === "string" ? value.trim().replace(/\s+/g, " ") : "";
  return name.length >= 1 && name.length <= 24 ? name : "";
}

async function loadVotingMovies(preferences, round = 1) {
  const mood = roomOptions.moods.find((item) => item.id === preferences.mood);
  const params = new URLSearchParams({ language: "en-US", page: String((round - 1) % 3 + 1) });
  let endpoint = "/movie/popular";
  if (mood.genres || preferences.language !== "any") {
    endpoint = "/discover/movie";
    params.set("sort_by", "popularity.desc");
    if (mood.genres) params.set("with_genres", mood.genres);
    if (preferences.language !== "any") params.set("with_original_language", preferences.language);
  }
  async function load() {
    const response = await fetch("https://api.themoviedb.org/3" + endpoint + "?" + params, {
      headers: { Authorization: "Bearer " + process.env.TMDB_TOKEN, accept: "application/json" },
      signal: AbortSignal.timeout(12000),
    });
    if (!response.ok) throw new Error("Could not load the movie list.");
    return response.json();
  }
  let data = await load();
  if (!data.results?.length && params.get("page") !== "1") {
    params.set("page", "1");
    data = await load();
  }
  const movies = data.results?.map(({ id, title, poster_path, vote_average, release_date, overview }) => ({
    id, title, poster_path, vote_average, release_date, overview,
  }));
  if (!movies?.length) throw new Error("No movies are available for these preferences.");
  return movies;
}

function finishRound(room, movieId) {
  if (room.phase !== "voting") return;
  const ids = [...room.members.keys()];
  const candidate = movieId ?? room.movies.find((movie) => ids.every((id) => room.votes.get(id)?.get(String(movie.id)) === "like"))?.id;
  if (ids.length >= 2 && candidate != null && ids.every((id) => room.votes.get(id)?.get(String(candidate)) === "like")) {
    room.matchId = Number(candidate);
    room.phase = "results";
  } else if (ids.length && ids.every((id) => room.movies.every((movie) => room.votes.get(id)?.has(String(movie.id))))) {
    room.phase = "no-match";
  }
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
  for (const [id, member] of room.members) {
    if (!member.socketId) continue;
    io.to(member.socketId).emit("room:update", {
      code, memberCount: [...room.members.values()].filter((m) => m.socketId).length,
      members: [...room.members].map(([key, m]) => ({ name: m.name, online: !!m.socketId, isHost: key === room.hostId, isYou: key === id })),
      preferences: room.preferences, phase: room.phase, round: room.round,
      isHost: id === room.hostId, movies: room.movies,
      myVotes: Object.fromEntries(room.votes.get(id) || []),
      voteCounts, matches: room.matchId != null ? [room.matchId] : [],
    });
  }
}

function attach(socket, code, room, id) {
  room.members.get(id).socketId = socket.id;
  room.members.get(id).disconnectedAt = null;
  socket.data.roomCode = code;
  socket.data.memberId = id;
  socket.join(code);
}

function removeMember(code, room, id) {
  room.members.delete(id);
  room.votes.delete(id);
  if (room.hostId === id) room.hostId = [...room.members.keys()][0];
  if (!room.members.size) {
    rooms.delete(code);
  } else {
    finishRound(room);
  }
  persist();
}

function detach(socket, explicit) {
  const { roomCode: code, memberId: id } = socket.data;
  const room = rooms.get(code);
  if (!room || room.members.get(id)?.socketId !== socket.id) return;
  socket.leave(code);
  socket.data.roomCode = null;
  socket.data.memberId = null;
  if (explicit) removeMember(code, room, id);
  else {
    const member = room.members.get(id);
    member.socketId = null;
    member.disconnectedAt = Date.now();
    changed(room);
  }
  broadcastRoom(code);
}

io.on("connection", (socket) => {
  socket.on("room:create", async (input, callback) => {
    const preferences = getRoomPreferences(input);
    const name = playerName(input?.name);
    if (!preferences || !name) return callback({ success: false, error: "Enter a name and valid preferences." });
    let movies;
    try { movies = await loadVotingMovies(preferences); }
    catch { return callback({ success: false, error: "Could not load movies. Please try again." }); }
    if (!socket.connected) return;
    detach(socket, true);
    let code;
    do { code = randomUUID().slice(0, 8).toUpperCase(); } while (rooms.has(code));
    const id = randomUUID();
    const room = { members: new Map([[id, { name, socketId: null, disconnectedAt: null }]]),
      hostId: id, phase: "lobby", matchId: null, round: 1, preferences, movies, votes: new Map(), updatedAt: Date.now() };
    rooms.set(code, room);
    attach(socket, code, room, id);
    changed(room);
    callback({ success: true, code, memberId: id });
    broadcastRoom(code);
  });

  socket.on("room:join", (input, callback) => {
    const code = String(input?.code || "").trim().toUpperCase();
    const name = playerName(input?.name);
    const room = rooms.get(code);
    if (!room) return callback({ success: false, error: "Room not found." });
    if (!name) return callback({ success: false, error: "Enter your name." });
    if (room.phase !== "lobby") return callback({ success: false, error: "Voting has already started." });
    if (socket.data.roomCode === code) return callback({ success: false, error: "Already in this room." });
    detach(socket, true);
    const id = randomUUID();
    room.members.set(id, { name, socketId: null, disconnectedAt: null });
    attach(socket, code, room, id);
    changed(room);
    callback({ success: true, code, memberId: id });
    broadcastRoom(code);
  });

  socket.on("room:resume", (input, callback) => {
    const code = String(input?.code || "").toUpperCase();
    const id = input?.memberId;
    const room = rooms.get(code);
    const member = room?.members.get(id);
    if (!member) {
      return callback({ success: false, error: "Your previous room session has ended." });
    }
    if (member.socketId && member.socketId !== socket.id) io.sockets.sockets.get(member.socketId)?.disconnect(true);
    if (socket.data.roomCode && socket.data.roomCode !== code) detach(socket, true);
    attach(socket, code, room, id);
    changed(room);
    callback({ success: true });
    broadcastRoom(code);
  });

  socket.on("room:start", (callback) => {
    const code = socket.data.roomCode;
    const room = rooms.get(code);
    if (!room || room.hostId !== socket.data.memberId || room.phase !== "lobby") {
      return callback({ success: false, error: "Only the host can start a waiting room." });
    }
    room.phase = "voting";
    changed(room);
    callback({ success: true });
    broadcastRoom(code);
  });

  socket.on("room:again", async (callback) => {
    const code = socket.data.roomCode;
    const room = rooms.get(code);
    if (!room || room.hostId !== socket.data.memberId || !["results", "no-match"].includes(room.phase) || room.restarting) {
      return callback({ success: false, error: "Only the host can start another round." });
    }
    room.restarting = true;
    let movies;
    try { movies = await loadVotingMovies(room.preferences, room.round + 1); }
    catch {
      room.restarting = false;
      return callback({ success: false, error: "Could not load the next round. Try again." });
    }
    room.restarting = false;
    if (rooms.get(code) !== room || room.hostId !== socket.data.memberId || !socket.connected) {
      return callback({ success: false, error: "Room changed. Please try again." });
    }
    room.movies = movies;
    room.round += 1;
    room.matchId = null;
    room.votes.clear();
    room.phase = "voting";
    changed(room);
    callback({ success: true });
    broadcastRoom(code);
  });

  socket.on("vote:cast", (input, callback) => {
    const code = socket.data.roomCode;
    const room = rooms.get(code);
    const id = socket.data.memberId;
    const movieId = String(input?.movieId);
    const vote = input?.vote;
    if (!room || room.phase !== "voting" || !room.members.has(id) || !["like", "pass"].includes(vote)
      || !room.movies.some((movie) => String(movie.id) === movieId)) {
      return callback({ success: false, error: "Could not save vote." });
    }
    const votes = room.votes.get(id) || new Map();
    votes.set(movieId, vote);
    room.votes.set(id, votes);
    finishRound(room, movieId);
    changed(room);
    callback({ success: true });
    broadcastRoom(code);
  });

  socket.on("room:leave", () => detach(socket, true));
  socket.on("disconnect", () => detach(socket, false));
});

setInterval(() => {
  for (const [code, room] of rooms) {
    if (Date.now() - room.updatedAt > roomLifetime) {
      rooms.delete(code);
      persist();
      continue;
    }
    let removed = false;
    for (const [id, member] of room.members) {
      if (!member.socketId && member.disconnectedAt && Date.now() - member.disconnectedAt > reconnectWindow) {
        removeMember(code, room, id);
        removed = true;
      }
    }
    if (removed) broadcastRoom(code);
  }
}, 15000).unref();

app.get("/health", (req, res) => res.json({ status: "Server running" }));
app.use("/api/tmdb", async (req, res) => {
  const routes = ["/movie/popular", "/search/movie", "/discover/movie", "/genre/movie/list", "/watch/providers/regions"];
  const isMovieProviders = /^\/movie\/\d+\/watch\/providers$/.test(req.path);
  const isMovieDetails = /^\/movie\/\d+$/.test(req.path);
  if (!routes.includes(req.path) && !isMovieProviders && !isMovieDetails) return res.status(404).json({ error: "Not found" });
  try {
    const url = new URL("https://api.themoviedb.org/3" + req.path);
    url.search = new URLSearchParams(req.query).toString();
    const response = await fetch(url, { headers: { Authorization: "Bearer " + process.env.TMDB_TOKEN, accept: "application/json" } });
    return res.status(response.status).json(await response.json());
  } catch {
    return res.status(502).json({ error: "TMDB unavailable" });
  }
});
app.use(express.static(path.join(__dirname, "../dist")));
const PORT = process.env.PORT ?? 3001;
restore().then(() => {
  server.listen(PORT, () => console.log("Room server running on port " + server.address().port));
}).catch((error) => {
  console.error("Could not initialize room storage:", error.message);
  process.exitCode = 1;
  if (pool) pool.end();
});

if (pool) {
  process.once("SIGTERM", () => {
    io.close(async () => {
      await pendingWrites;
      await pool.end();
      process.exit(0);
    });
  });
}
