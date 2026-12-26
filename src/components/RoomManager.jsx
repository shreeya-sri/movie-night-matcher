import { useEffect, useState } from "react";
import { socket } from "../services/socket";
import RoomVoting from "./RoomVoting";
import RoomInvite from "./RoomInvite";
import roomOptions from "../../shared/room-options.json";

function inviteCodeFromUrl() {
  const code = new URLSearchParams(window.location.search).get("room")?.toUpperCase() || "";
  return /^[A-F0-9]{8}$/.test(code) ? code : "";
}

function clearInviteFromUrl() {
  const url = new URL(window.location.href);
  if (!url.searchParams.has("room")) return;
  url.searchParams.delete("room");
  window.history.replaceState(window.history.state, "", url);
}

function RoomManager() {
  const [mode, setMode] = useState(() => inviteCodeFromUrl() ? "join" : "menu");
  const [code, setCode] = useState(inviteCodeFromUrl);
  const [mood, setMood] = useState("any");
  const [language, setLanguage] = useState("any");
  const [room, setRoom] = useState(null);
  const [message, setMessage] = useState("");
  const [connected, setConnected] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    function handleConnect() {
      setConnected(true);
      setMessage("");
    }

    function handleDisconnect() {
      setConnected(false);
      setRoom(null);
      setMode("menu");
      setLoading(false);
      setMessage("Disconnected from the room server.");
    }

    function handleUpdate(data) {
      setRoom(data);
    }

    function handleError() {
      setMessage("Cannot connect to the room server.");
    }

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

    socket.timeout(15000).emit("room:create", { mood, language }, (err, response) => {
      setLoading(false);

      if (err || !response?.success) {
        setMessage(response?.error || "Could not create room.");
        return;
      }

      setRoom({
        code: response.code,
        memberCount: 1,
      });
    });
  }

  function handleJoin(event) {
    event.preventDefault();

    const roomCode = code.trim().toUpperCase();

    if (!roomCode) return;

    setLoading(true);
    setMessage("");

    socket.timeout(5000).emit(
      "room:join",
      roomCode,
      (err, response) => {
        setLoading(false);

        if (err || !response?.success) {
          setMessage(response?.error || "Could not join room.");
          return;
        }

        clearInviteFromUrl();
        setRoom({
          code: response.code,
          memberCount: 1,
        });
      }
    );
  }

  function leaveRoom() {
    clearInviteFromUrl();
    socket.emit("room:leave");
    setRoom(null);
    setMode("menu");
    setCode("");
    setMessage("");
  }

  return (
    <main className={room ? "room-page room-active" : "room-page"}>
      <a href="#home" className="back-link">
        ← Back to Home
      </a>

      <div className="room-content">
        <div className="room-art" aria-hidden="true">
          <svg viewBox="0 0 160 160">
            <circle
              cx="80"
              cy="80"
              r="65"
              fill="#252525"
              stroke="#e50914"
              strokeWidth="3"
            />

            <g fill="#101010" stroke="#777" strokeWidth="2">
              <circle cx="80" cy="38" r="17" />
              <circle cx="120" cy="65" r="17" />
              <circle cx="105" cy="112" r="17" />
              <circle cx="55" cy="112" r="17" />
              <circle cx="40" cy="65" r="17" />
            </g>

            <circle cx="80" cy="80" r="8" fill="#e50914" />
          </svg>
        </div>

        {room ? (
          <>
            <h1>Movie Night Room</h1>

            <p className="room-description">
              Share this code with your friends.
            </p>

            <div className="room-code-display">
              {room.code}
            </div>

            <p className="room-description">
              Members connected: {room.memberCount}
            </p>

            {room.preferences && (
              <p className="room-description">
                Mood: {roomOptions.moods.find((item) => item.id === room.preferences.mood)?.label || "Any mood"}
                {" · "}Original language: {roomOptions.languages.find((item) => item.id === room.preferences.language)?.label || "Any language"}
              </p>
            )}

            <RoomInvite code={room.code} />

            <button
              className="room-secondary"
              onClick={leaveRoom}
            >
              Leave Room
            </button>
          </>
        ) : (
          <>
            <h1>Join or Create Room</h1>

            <p className="room-description">
              Start your next movie night with friends.
            </p>

            <div className="room-actions">
              {mode === "menu" ? (
                <>
                  <button
                    className="room-primary"
                    onClick={() => {
                      setMode("create");
                      setMessage("");
                    }}
                    disabled={!connected || loading}
                  >
                    {loading ? "Creating..." : "Create New Room"}
                  </button>

                  <button
                    className="room-secondary"
                    onClick={() => {
                      setMode("join");
                      setMessage("");
                    }}
                  >
                    Join Existing Room
                  </button>
                </>
              ) : mode === "create" ? (
                <form className="room-preferences" onSubmit={handleCreate}>
                  <h2>Room preferences</h2>
                  <label>
                    Mood
                    <select value={mood} onChange={(event) => setMood(event.target.value)}>
                      {roomOptions.moods.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
                    </select>
                  </label>
                  <label>
                    Original movie language
                    <select value={language} onChange={(event) => setLanguage(event.target.value)}>
                      {roomOptions.languages.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
                    </select>
                  </label>
                  <p className="room-description">These filters apply to everyone in the room.</p>
                  <button className="room-primary" type="submit" disabled={!connected || loading}>
                    {loading ? "Creating..." : "Create Room"}
                  </button>
                  <button className="room-secondary" type="button" onClick={() => setMode("menu")} disabled={loading}>
                    Back
                  </button>
                </form>
              ) : (
                <form onSubmit={handleJoin}>
                  <input
                    className="room-code-input"
                    placeholder="Enter room code"
                    aria-label="Room code"
                    value={code}
                    onChange={(event) =>
                      setCode(event.target.value.toUpperCase())
                    }
                    required
                  />

                  <button
                    className="room-primary"
                    type="submit"
                    disabled={!connected || loading}
                  >
                    {loading ? "Joining..." : "Join Room"}
                  </button>

                  <button
                    className="room-secondary"
                    type="button"
                    onClick={() => {
                      clearInviteFromUrl();
                      setCode("");
                      setMode("menu");
                      setMessage("");
                    }}
                  >
                    Back
                  </button>
                </form>
              )}
            </div>
          </>
        )}

        {!connected && (
          <p className="room-description">
            Connecting to room server...
          </p>
        )}

        {message && (
          <p className="room-message" role="status">
            {message}
          </p>
        )}

        <a href="#home" className="bottom-back-link">
          Back to Home
        </a>
      </div>
      {room && <RoomVoting room={room} />}
    </main>
  );
}

export default RoomManager;