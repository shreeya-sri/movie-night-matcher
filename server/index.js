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

function broadcastRoom(code) {
  const room = rooms.get(code);
  if (!room) return;

  io.to(code).emit("room:update", {
    code,
    memberCount: room.members.size,
  });
}

function leaveCurrentRoom(socket) {
  const code = socket.data.roomCode;
  if (!code) return;

  const room = rooms.get(code);

  socket.leave(code);
  socket.data.roomCode = null;

  if (room) {
    room.members.delete(socket.id);

    if (room.members.size === 0) {
      rooms.delete(code);
    } else {
      broadcastRoom(code);
    }
  }
}

io.on("connection", (socket) => {
  socket.on("room:create", (callback) => {
    leaveCurrentRoom(socket);

    let code;
    do {
      code = randomUUID().slice(0, 8).toUpperCase();
    } while (rooms.has(code));

    rooms.set(code, {
      members: new Set([socket.id]),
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

    leaveCurrentRoom(socket);
    rooms.set(code, room);
    room.members.add(socket.id);

    socket.join(code);
    socket.data.roomCode = code;

    callback({ success: true, code });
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