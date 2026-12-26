import { db } from "./firebase";
import {
  doc,
  runTransaction,
  arrayUnion,
  serverTimestamp,
  onSnapshot,
} from "firebase/firestore";
function generateRoomCode() {
  return crypto.randomUUID().slice(0, 8).toUpperCase();
}

export async function createRoom(userId) {
  const code = generateRoomCode();
  const roomRef = doc(db, "rooms", code);

  await runTransaction(db, async (transaction) => {
    const snapshot = await transaction.get(roomRef);

    if (snapshot.exists()) {
      throw new Error("Code already exists. Please try again.");
    }

    transaction.set(roomRef, {
      code,
      hostId: userId,
      members: [userId],
      status: "waiting",
      createdAt: serverTimestamp(),
    });
  });

  return code;
}

export async function joinRoom(code, userId) {
  const roomRef = doc(db, "rooms", code.trim().toUpperCase());

  await runTransaction(db, async (transaction) => {
    const snapshot = await transaction.get(roomRef);

    if (!snapshot.exists()) {
      throw new Error("Room not found.");
    }

    transaction.update(roomRef, {
      members: arrayUnion(userId),
    });
  });

  return code.trim().toUpperCase();
}

export function watchRoom(code, onUpdate, onError) {
  const roomRef = doc(db, "rooms", code);

  return onSnapshot(
    roomRef,
    (snapshot) => {
      onUpdate(snapshot.exists() ? snapshot.data() : null);
    },
    onError
  );
}