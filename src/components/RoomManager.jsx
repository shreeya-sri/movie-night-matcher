import { useEffect, useState } from "react";
import { socket } from "../services/socket";
import RoomLobby from "./RoomLobby";
import RoomPlay from "./RoomPlay";
import RoomResults from "./RoomResults";
import { readRoomSession, saveRoomSession } from "../services/roomSession";
import roomOptions from "../../shared/room-options.json";

function inviteCodeFromUrl() {
  const queryCode = new URLSearchParams(window.location.search).get("room");
  const routeCode = window.location.hash.split("/")[2];
  const code = (queryCode || routeCode || "").toUpperCase();
  return /^[A-F0-9]{8}$/.test(code) ? code : "";
}

function clearInviteFromUrl() {
  const url = new URL(window.location.href);
  if (url.searchParams.has("room")) url.searchParams.delete("room");
  window.history.replaceState(window.history.state, "", url);
}

function showRoomPage(phase, code) {
  const url = new URL(window.location.href);
  url.searchParams.delete("room");
  const page = ["results", "no-match"].includes(phase) ? "results" : phase === "voting" ? "vote" : "lobby";
  url.hash = "rooms/" + page + "/" + code;
  if (window.location.href !== url.toString()) {
    window.history.replaceState(window.history.state, "", url);
    window.scrollTo(0, 0);
  }
}

function RoomManager() {
  const [mode, setMode] = useState(() => inviteCodeFromUrl() ? "join" : "menu");
  const [code, setCode] = useState(inviteCodeFromUrl);
  const [name, setName] = useState("");
  const [mood, setMood] = useState("any");
  const [language, setLanguage] = useState("any");
  const [room, setRoom] = useState(null);
  const [message, setMessage] = useState("");
  const [connected, setConnected] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    function handleConnect() {
      setConnected(true);
      const session = readRoomSession();
      if (!session?.code || !session?.memberId) { setMessage(""); return; }
      setMessage("Restoring your room...");
      socket.timeout(5000).emit("room:resume", session, (err, response) => {
        if (err) { setMessage("Could not restore the room yet. Reconnect to try again."); return; }
        if (!response?.success) {
          saveRoomSession(null);
          setMode("join");
          setCode(session.code);
          setMessage(response?.error || "Your previous room session has ended.");
        } else setMessage("");
      });
    }
    function handleDisconnect() {
      setConnected(false);
      setRoom(null);
      setMode("menu");
      setLoading(false);
      setMessage("Disconnected. Reconnecting to your room...");
    }
    function handleUpdate(data) {
      setRoom(data);
      showRoomPage(data.phase, data.code);
    }
    function handleError() { setMessage("Cannot connect to the room server."); }
    socket.on("connect", handleConnect);
    socket.on("disconnect", handleDisconnect);
    socket.on("room:update", handleUpdate);
    socket.on("connect_error", handleError);
    socket.connect();
    return () => {
      socket.off("connect", handleConnect);
      socket.off("disconnect", handleDisconnect);
      socket.off("room:update", handleUpdate);
      socket.off("connect_error", handleError);
      socket.disconnect();
    };
  }, []);

  function handleCreate(event) {
    event.preventDefault();
    setLoading(true);
    setMessage("");
    socket.timeout(15000).emit("room:create", { mood, language, name }, (err, response) => {
      setLoading(false);
      if (response?.success) saveRoomSession({ code: response.code, memberId: response.memberId });
      if (err || !response?.success) setMessage(response?.error || "Could not create room.");
    });
  }

  function handleJoin(event) {
    event.preventDefault();
    const roomCode = code.trim().toUpperCase();
    if (!roomCode) return;
    setLoading(true);
    setMessage("");
    socket.timeout(5000).emit("room:join", { code: roomCode, name }, (err, response) => {
      setLoading(false);
      if (response?.success) saveRoomSession({ code: response.code, memberId: response.memberId });
      if (err || !response?.success) setMessage(response?.error || "Could not join room.");
    });
  }

  function startVoting() {
    setLoading(true);
    setMessage("");
    socket.timeout(5000).emit("room:start", (err, response) => {
      setLoading(false);
      if (err || !response?.success) setMessage(response?.error || "Could not start voting.");
    });
  }

  function playAgain() {
    setLoading(true);
    setMessage("");
    socket.timeout(15000).emit("room:again", (err, response) => {
      setLoading(false);
      if (err || !response?.success) setMessage(response?.error || "Could not start another round.");
    });
  }

  function leaveRoom() {
    saveRoomSession(null);
    socket.emit("room:leave");
    const url = new URL(window.location.href);
    url.searchParams.delete("room");
    url.hash = "rooms";
    window.history.replaceState(window.history.state, "", url);
    setRoom(null);
    setMode("menu");
    setCode("");
    setMessage("");
    window.scrollTo(0, 0);
  }

  if (room?.phase === "lobby") {
    return <RoomLobby room={room} onStart={startVoting} onLeave={leaveRoom} loading={loading} message={message} />;
  }
  if (["results", "no-match"].includes(room?.phase)) {
    return <RoomResults room={room} onLeave={leaveRoom} onAgain={playAgain} loading={loading} message={message} />;
  }
  if (room?.phase === "voting") {
    return <RoomPlay room={room} onLeave={leaveRoom} />;
  }

  return (
    <main className="room-page">
      <a href="#home" className="back-link">Back to Home</a>
      <div className="room-content">
        <div className="room-art" aria-hidden="true">
          <svg viewBox="0 0 160 160">
            <circle cx="80" cy="80" r="65" fill="#252525" stroke="#e50914" strokeWidth="3" />
            <g fill="#101010" stroke="#777" strokeWidth="2">
              <circle cx="80" cy="38" r="17" /><circle cx="120" cy="65" r="17" />
              <circle cx="105" cy="112" r="17" /><circle cx="55" cy="112" r="17" />
              <circle cx="40" cy="65" r="17" />
            </g>
            <circle cx="80" cy="80" r="8" fill="#e50914" />
          </svg>
        </div>
        <h1>Join or Create Room</h1>
        <p className="room-description">Start your next movie night with friends.</p>
        <div className="room-actions">
          {mode === "menu" ? (
            <>
              <button className="room-primary" onClick={() => { setMode("create"); setMessage(""); }} disabled={!connected || loading}>Create New Room</button>
              <button className="room-secondary" onClick={() => { setMode("join"); setMessage(""); }}>Join Existing Room</button>
            </>
          ) : mode === "create" ? (
            <form className="room-preferences" onSubmit={handleCreate}>
              <h2>Room preferences</h2>
              <label>Your name
                <input value={name} onChange={(event) => setName(event.target.value)} maxLength={24} required placeholder="Your name" />
              </label>
              <label>Mood
                <select value={mood} onChange={(event) => setMood(event.target.value)}>
                  {roomOptions.moods.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
                </select>
              </label>
              <label>Original movie language
                <select value={language} onChange={(event) => setLanguage(event.target.value)}>
                  {roomOptions.languages.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
                </select>
              </label>
              <p className="room-description">These filters apply to everyone in the room.</p>
              <button className="room-primary" type="submit" disabled={!connected || loading}>{loading ? "Creating..." : "Create Room"}</button>
              <button className="room-secondary" type="button" onClick={() => setMode("menu")} disabled={loading}>Back</button>
            </form>
          ) : (
            <form onSubmit={handleJoin}>
              <input className="room-code-input" placeholder="Your name" aria-label="Your name" value={name}
                onChange={(event) => setName(event.target.value)} maxLength={24} required />
              <input className="room-code-input" placeholder="Enter room code" aria-label="Room code" value={code}
                onChange={(event) => setCode(event.target.value.toUpperCase())} required />
              <button className="room-primary" type="submit" disabled={!connected || loading}>{loading ? "Joining..." : "Join Room"}</button>
              <button className="room-secondary" type="button" onClick={() => {
                clearInviteFromUrl(); setCode(""); setMode("menu"); setMessage("");
              }} disabled={loading}>Back</button>
            </form>
          )}
        </div>
        {!connected && <p className="room-description">Connecting to room server...</p>}
        {message && <p className="room-message" role="status">{message}</p>}
        <a href="#home" className="bottom-back-link">Back to Home</a>
      </div>
    </main>
  );
}

export default RoomManager;
