import RoomInvite from "./RoomInvite";
import roomOptions from "../../shared/room-options.json";

function RoomLobby({ room, onStart, onLeave, loading, message }) {
  const mood = roomOptions.moods.find((item) => item.id === room.preferences?.mood)?.label || "Any mood";
  const language = roomOptions.languages.find((item) => item.id === room.preferences?.language)?.label || "Any language";
  return (
    <main className="room-page lobby-page">
      <div className="lobby-content">
        <span className="eyebrow">WAITING ROOM</span>
        <h1>Movie Night Lobby</h1>
        <p className="room-description">Invite everyone first. The host starts voting when the group is ready.</p>
        <div className="room-code-display">{room.code}</div>
        <p className="room-description" role="status">Members connected: {room.memberCount}</p>
        <ul className="member-list" aria-label="Room members">
          {(room.members || []).map((member, index) => (
            <li key={index}>{member.name}{member.isHost ? " - Host" : ""}{member.isYou ? " - You" : ""}
              {!member.online ? " - Reconnecting" : ""}</li>
          ))}
        </ul>
        <p className="room-description">{mood} · {language}</p>
        <RoomInvite code={room.code} />
        {room.isHost ? (
          <button className="room-primary" onClick={onStart} disabled={loading}>
            {loading ? "Starting..." : "Start Voting"}
          </button>
        ) : <p className="lobby-waiting" role="status">Waiting for the host to start voting...</p>}
        {message && <p className="room-message" role="alert">{message}</p>}
        <button className="room-secondary lobby-leave" onClick={onLeave}>Leave Room</button>
      </div>
    </main>
  );
}

export default RoomLobby;
