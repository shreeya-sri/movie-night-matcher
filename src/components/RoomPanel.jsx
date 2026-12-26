import { useState } from "react";

function RoomPanel({ onCreate, onJoin }) {
  const [roomCode, setRoomCode] = useState("");

  function handleJoin(event) {
    event.preventDefault();

    if (roomCode.trim()) {
      onJoin(roomCode.trim().toUpperCase());
    }
  }

  return (
    <section className="room-panel">
      <h2>Movie Night Rooms</h2>

      <button onClick={onCreate}>
        Create Room
      </button>

      <form onSubmit={handleJoin}>
        <input
          placeholder="Enter room code"
          aria-label="Room code"
          value={roomCode}
          onChange={(event) => setRoomCode(event.target.value)}
          required
        />

        <button type="submit">Join Room</button>
      </form>
    </section>
  );
}

export default RoomPanel;