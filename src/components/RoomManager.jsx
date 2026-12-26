import { useEffect, useRef, useState } from "react";
import { signInAnonymously } from "firebase/auth";
import { auth } from "../services/firebase";
import {
  createRoom,
  joinRoom,
  watchRoom,
} from "../services/rooms";
import RoomPanel from "./RoomPanel";

function RoomManager() {
  const [activeRoom, setActiveRoom] = useState("");
  const [room, setRoom] = useState(null);
  const [message, setMessage] = useState("");
  const busy = useRef(false);

  useEffect(() => {
    if (!activeRoom) return;

    const unsubscribe = watchRoom(
      activeRoom,
      setRoom,
      () => setMessage("Could not listen to room updates.")
    );

    return unsubscribe;
  }, [activeRoom]);

  async function handleRoomAction(code) {
    if (busy.current) return;
    busy.current = true;
    setMessage("Loading...");

    try {
      await auth.authStateReady();

      const user =
        auth.currentUser || (await signInAnonymously(auth)).user;

      const roomCode = code
        ? await joinRoom(code, user.uid)
        : await createRoom(user.uid);

      setActiveRoom(roomCode);
      setMessage("");
    } catch (error) {
      setMessage(`Could not open room: ${error.message}`);
    } finally {
      busy.current = false;
    }
  }

  function leaveRoom() {
    setActiveRoom("");
    setRoom(null);
    setMessage("");
  }

  if (activeRoom) {
    return (
      <section className="room-panel">
        <h2>Movie Night Room</h2>
        <p>Room code: {activeRoom}</p>
        <p>Members: {room?.members.length ?? "Loading..."}</p>
        <button onClick={leaveRoom}>Leave Screen</button>
        <p role="status">{message}</p>
      </section>
    );
  }

  return (
    <>
      <RoomPanel
        onCreate={() => handleRoomAction()}
        onJoin={handleRoomAction}
      />
      <p role="status">{message}</p>
    </>
  );
}

export default RoomManager;