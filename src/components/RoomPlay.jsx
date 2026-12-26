import RoomVoting from "./RoomVoting";

function RoomPlay({ room, onLeave }) {
  return (
    <main className="room-page room-active voting-page">
      <header className="voting-header">
        <span className="eyebrow">VOTING SESSION - ROUND {room.round}</span>
        <h1>Movie Night Voting</h1>
        <p className="room-description">Room {room.code} · {room.memberCount} connected</p>
        <button className="room-secondary lobby-leave" onClick={onLeave}>Leave Room</button>
      </header>
      <RoomVoting room={room} />
    </main>
  );
}

export default RoomPlay;
