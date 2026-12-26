const test = require("node:test");
const assert = require("node:assert/strict");
const { spawn } = require("node:child_process");
const { once } = require("node:events");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { io } = require("socket.io-client");

const root = path.resolve(__dirname, "../..");
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function until(check) {
  for (let i = 0; i < 100; i++) {
    if (check()) return;
    await pause(30);
  }
  throw new Error("Timed out waiting for room state");
}

async function startServer(file) {
  const child = spawn(process.execPath, ["-r", path.join(__dirname, "tmdb-fixture.cjs"), "server/index.js"], {
    cwd: root, env: { ...process.env, PORT: "0", ROOM_DATA_FILE: file }, stdio: ["ignore", "pipe", "pipe"],
  });
  let output = "";
  let errors = "";
  child.stderr.on("data", (chunk) => { errors += chunk; });
  child.stdout.on("data", (chunk) => { output += chunk; });
  await until(() => /port (\d+)/.test(output) || child.exitCode !== null);
  const port = output.match(/port (\d+)/)?.[1];
  if (!port) throw new Error("Server failed: " + errors);
  return { child, url: "http://127.0.0.1:" + port };
}

async function stopServer(server) {
  if (!server || server.child.exitCode !== null || server.child.signalCode !== null) return;
  const exited = once(server.child, "exit");
  server.child.kill();
  await exited;
}

async function connect(url, clients) {
  const socket = io(url, { forceNew: true, reconnection: false, timeout: 3000 });
  clients.push(socket);
  socket.on("room:update", (room) => { socket.room = room; });
  await once(socket, "connect");
  return socket;
}

function emit(socket, event, ...args) {
  return new Promise((resolve, reject) => socket.timeout(3000).emit(event, ...args,
    (error, response) => error ? reject(error) : resolve(response)));
}

test("lobby, no match, replay, reconnect, persistence and first match", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "reelmatch-test-"));
  const file = path.join(dir, "rooms.json");
  const clients = [];
  let server;
  try {
    server = await startServer(file);
    const host = await connect(server.url, clients);
    const guest = await connect(server.url, clients);
    const created = await emit(host, "room:create", { name: "Host", mood: "any", language: "any" });
    assert.equal(created.success, true);
    const joined = await emit(guest, "room:join", { code: created.code, name: "Guest" });
    assert.equal(joined.success, true);
    await until(() => host.room?.members.length === 2);
    assert.equal(host.room.members[1].name, "Guest");
    assert.equal((await emit(guest, "room:start")).success, false);
    assert.equal((await emit(host, "room:start")).success, true);
    for (const socket of [host, guest]) {
      for (const movieId of [101, 202]) assert.equal((await emit(socket, "vote:cast", { movieId, vote: "pass" })).success, true);
    }
    await until(() => host.room?.phase === "no-match" && guest.room?.phase === "no-match");
    assert.equal((await emit(guest, "room:again")).success, false);
    assert.equal((await emit(host, "room:again")).success, true);
    await until(() => guest.room?.round === 2);
    await emit(host, "vote:cast", { movieId: 101, vote: "like" });
    host.disconnect();
    await until(() => guest.room?.memberCount === 1);
    const resumed = await connect(server.url, clients);
    assert.equal((await emit(resumed, "room:resume", created)).success, true);
    await until(() => resumed.room?.myVotes["101"] === "like");
    assert.equal(resumed.room.isHost, true);
    for (const socket of clients) socket.disconnect();
    await stopServer(server);
    server = await startServer(file);
    const restoredHost = await connect(server.url, clients);
    const restoredGuest = await connect(server.url, clients);
    assert.equal((await emit(restoredHost, "room:resume", created)).success, true);
    assert.equal((await emit(restoredGuest, "room:resume", joined)).success, true);
    await until(() => restoredHost.room?.memberCount === 2);
    assert.equal(restoredHost.room.myVotes["101"], "like");
    await emit(restoredGuest, "vote:cast", { movieId: 101, vote: "like" });
    await until(() => restoredHost.room?.phase === "results" && restoredGuest.room?.phase === "results");
    assert.deepEqual(restoredHost.room.matches, [101]);
    assert.equal((await emit(restoredHost, "vote:cast", { movieId: 202, vote: "like" })).success, false);
  } finally {
    clients.forEach((socket) => socket.disconnect());
    await stopServer(server);
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
