import { io, Socket } from "socket.io-client";
import { loadSession } from "./storage";

const BACKEND_URL = import.meta.env.VITE_BACKEND_URL || "http://localhost:8080";

let socket: Socket | null = null;

export function getSocket() {
  const session = loadSession();
  if (!session?.appToken) return null;
  if (socket) return socket;
  socket = io(BACKEND_URL, {
    transports: ["websocket"],
    auth: { token: session.appToken },
  });
  return socket;
}

export function disconnectSocket() {
  socket?.disconnect();
  socket = null;
}

