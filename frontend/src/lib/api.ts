import { loadSession } from "./storage";

const BACKEND_URL = import.meta.env.VITE_BACKEND_URL || "http://localhost:8080";

async function apiFetch(path: string, init: RequestInit = {}) {
  const session = loadSession();
  const headers = new Headers(init.headers);
  headers.set("content-type", "application/json");
  if (session?.appToken) headers.set("authorization", `Bearer ${session.appToken}`);

  const res = await fetch(`${BACKEND_URL}${path}`, { ...init, headers });
  const text = await res.text();
  let json: any = null;
  if (text) {
    try {
      json = JSON.parse(text);
    } catch {
      json = null;
    }
  }
  if (!res.ok) {
    const err = json?.error;
    const zodFieldErrors =
      err && typeof err === "object" && "fieldErrors" in err
        ? (err as any).fieldErrors
        : null;
    const fieldMsg =
      zodFieldErrors && typeof zodFieldErrors === "object"
        ? Object.entries(zodFieldErrors)
            .flatMap(([k, v]) => (Array.isArray(v) ? v.map((s) => `${k}: ${s}`) : []))
            .join("\n")
        : "";

    const msg =
      json?.error?.message ??
      (typeof err === "string" ? err : null) ??
      (fieldMsg ? fieldMsg : null) ??
      (text ? `Request failed: ${res.status} (${text.slice(0, 160)})` : `Request failed: ${res.status}`);
    throw new Error(msg);
  }
  return json;
}

export type User = { uid: string; name: string; createdAt: number };
export type FriendRequest = {
  id: string;
  fromUid: string;
  toUid: string;
  status: "pending" | "accepted" | "rejected";
  createdAt: number;
  updatedAt: number;
};

export async function register(uid: string, name: string, password: string) {
  return apiFetch("/auth/register", {
    method: "POST",
    body: JSON.stringify({ uid, name, password }),
  }) as Promise<{
    appToken: string;
    cometChatAuthToken: string;
    user: { uid: string; name: string };
  }>;
}

export async function login(uid: string, password: string) {
  return apiFetch("/auth/login", { method: "POST", body: JSON.stringify({ uid, password }) }) as Promise<{
    appToken: string;
    cometChatAuthToken: string;
    user: { uid: string; name: string; createdAt: number };
  }>;
}

export async function listUsers() {
  return apiFetch("/users") as Promise<{ users: User[] }>;
}

export async function listFriends() {
  return apiFetch("/friends") as Promise<{ friends: User[] }>;
}

export async function getFriendRequests() {
  return apiFetch("/friend-requests") as Promise<{ incoming: FriendRequest[]; outgoing: FriendRequest[] }>;
}

export async function sendFriendRequest(toUid: string) {
  return apiFetch("/friend-requests", { method: "POST", body: JSON.stringify({ toUid }) }) as Promise<{
    request: FriendRequest;
  }>;
}

export async function decideFriendRequest(requestId: string, action: "accept" | "reject") {
  return apiFetch("/friend-requests/decide", {
    method: "POST",
    body: JSON.stringify({ requestId, action }),
  }) as Promise<{ request: FriendRequest }>;
}

