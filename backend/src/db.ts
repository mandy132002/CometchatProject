import { JSONFilePreset } from "lowdb/node";
import { nanoid } from "nanoid";
import path from "node:path";
import { fileURLToPath } from "node:url";
import fs from "node:fs";

export type User = {
  uid: string; // also CometChat UID
  name: string;
  passwordHash?: string;
  createdAt: number;
};

export type FriendRequestStatus = "pending" | "accepted" | "rejected";

export type FriendRequest = {
  id: string;
  fromUid: string;
  toUid: string;
  status: FriendRequestStatus;
  createdAt: number;
  updatedAt: number;
};

export type Friendship = {
  a: string;
  b: string; // always sorted pair (a < b)
  createdAt: number;
};

export type DbSchema = {
  users: User[];
  friendRequests: FriendRequest[];
  friendships: Friendship[];
};

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const dbPath = path.join(__dirname, "..", "data", "db.json");

// Safety migration: earlier versions could create db at repo-root ./data/db.json
const legacyPath = path.join(process.cwd(), "data", "db.json");
if (!fs.existsSync(dbPath) && fs.existsSync(legacyPath)) {
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  fs.copyFileSync(legacyPath, dbPath);
}

export const db = await JSONFilePreset<DbSchema>(dbPath, {
  users: [],
  friendRequests: [],
  friendships: [],
});

export function now() {
  return Date.now();
}

export function createId(prefix: string) {
  return `${prefix}_${nanoid(12)}`;
}

export function normalizePair(u1: string, u2: string) {
  return u1 < u2 ? ({ a: u1, b: u2 } as const) : ({ a: u2, b: u1 } as const);
}

export function isFriends(u1: string, u2: string) {
  if (u1 === u2) return false;
  const { a, b } = normalizePair(u1, u2);
  return db.data.friendships.some((f) => f.a === a && f.b === b);
}

export function upsertUser(uid: string, name: string) {
  const existing = db.data.users.find((u) => u.uid === uid);
  if (existing) {
    existing.name = name;
    return existing;
  }
  const user: User = { uid, name, createdAt: now() };
  db.data.users.push(user);
  return user;
}

export function getUser(uid: string) {
  return db.data.users.find((u) => u.uid === uid) ?? null;
}

export function listUsers(exceptUid?: string) {
  return db.data.users.filter((u) => u.uid !== exceptUid);
}

export function listFriends(uid: string) {
  const friends = new Set<string>();
  for (const f of db.data.friendships) {
    if (f.a === uid) friends.add(f.b);
    if (f.b === uid) friends.add(f.a);
  }
  return [...friends].map((friendUid) => getUser(friendUid)).filter(Boolean) as User[];
}

export function getPendingIncomingRequests(uid: string) {
  return db.data.friendRequests.filter((r) => r.toUid === uid && r.status === "pending");
}

export function getPendingOutgoingRequests(uid: string) {
  return db.data.friendRequests.filter((r) => r.fromUid === uid && r.status === "pending");
}

export function findRequestBetween(u1: string, u2: string) {
  return (
    db.data.friendRequests.find(
      (r) =>
        (r.fromUid === u1 && r.toUid === u2) || (r.fromUid === u2 && r.toUid === u1),
    ) ?? null
  );
}

export function createFriendRequest(fromUid: string, toUid: string) {
  const ts = now();
  const req: FriendRequest = {
    id: createId("fr"),
    fromUid,
    toUid,
    status: "pending",
    createdAt: ts,
    updatedAt: ts,
  };
  db.data.friendRequests.push(req);
  return req;
}

export function acceptFriendRequest(req: FriendRequest) {
  req.status = "accepted";
  req.updatedAt = now();
  const { a, b } = normalizePair(req.fromUid, req.toUid);
  if (!db.data.friendships.some((f) => f.a === a && f.b === b)) {
    db.data.friendships.push({ a, b, createdAt: now() });
  }
}

export function rejectFriendRequest(req: FriendRequest) {
  req.status = "rejected";
  req.updatedAt = now();
}

