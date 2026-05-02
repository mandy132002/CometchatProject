import express from "express";
import cors from "cors";
import http from "http";
import { Server as SocketIOServer } from "socket.io";
import { z } from "zod";
import bcrypt from "bcryptjs";

import { env } from "./env.js";
import {
  acceptFriendRequest,
  createFriendRequest,
  db,
  findRequestBetween,
  getPendingIncomingRequests,
  getPendingOutgoingRequests,
  getUser,
  isFriends,
  listFriends,
  listUsers,
  now,
  rejectFriendRequest,
  upsertUser,
} from "./db.js";
import { getBearerToken, signAppToken, verifyAppToken } from "./auth.js";
import {
  cometChatAddFriends,
  cometChatCreateAuthToken,
  cometChatCreateUserIfMissing,
} from "./cometchat.js";

await db.read();

const app = express();
app.use(express.json({ limit: "1mb" }));
app.use(
  cors({
    origin: env.CLIENT_ORIGIN,
    credentials: true,
  }),
);

app.get("/health", (_req, res) => res.json({ ok: true, ts: now() }));

function asyncHandler(
  fn: (req: express.Request, res: express.Response, next: express.NextFunction) => Promise<unknown>,
) {
  return (req: express.Request, res: express.Response, next: express.NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

function requireAuth(req: express.Request, res: express.Response, next: express.NextFunction) {
  try {
    const token = getBearerToken(req);
    if (!token) return res.status(401).json({ error: "Missing bearer token" });
    (req as any).auth = verifyAppToken(token);
    return next();
  } catch {
    return res.status(401).json({ error: "Invalid token" });
  }
}

const RegisterSchema = z.object({
  uid: z
    .string()
    .min(3)
    .max(48)
    .regex(/^[a-zA-Z0-9_-]+$/, "UID may only contain letters, numbers, _ and -"),
  name: z.string().min(1).max(64),
  password: z.string().min(8).max(72),
});

app.post(
  "/auth/register",
  asyncHandler(async (req, res) => {
  const parsed = RegisterSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });

  const { uid, name, password } = parsed.data;
  const user = upsertUser(uid, name);
  if (user.passwordHash) return res.status(409).json({ error: "User already exists. Please login." });
  user.passwordHash = await bcrypt.hash(password, 10);
  await db.write();

  await cometChatCreateUserIfMissing(uid, name);
  const cometChatAuthToken = await cometChatCreateAuthToken(uid);

  const appToken = signAppToken(uid);
  return res.json({ appToken, cometChatAuthToken, user: { uid, name } });
}),
);

const LoginSchema = z.object({
  uid: z.string().min(1),
  password: z.string().min(1),
});

app.post(
  "/auth/login",
  asyncHandler(async (req, res) => {
  const parsed = LoginSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });

  const user = getUser(parsed.data.uid);
  if (!user) return res.status(404).json({ error: "User not found. Register first." });
  if (!user.passwordHash) return res.status(400).json({ error: "This user has no password set. Please register again." });
  const ok = await bcrypt.compare(parsed.data.password, user.passwordHash);
  if (!ok) return res.status(401).json({ error: "Invalid credentials" });

  const cometChatAuthToken = await cometChatCreateAuthToken(user.uid);
  const appToken = signAppToken(user.uid);
  return res.json({ appToken, cometChatAuthToken, user });
}),
);

app.get("/me", requireAuth, (req, res) => {
  const { uid } = (req as any).auth as { uid: string };
  const user = getUser(uid);
  if (!user) return res.status(404).json({ error: "User not found" });
  return res.json({ user });
});

app.get("/users", requireAuth, (req, res) => {
  const { uid } = (req as any).auth as { uid: string };
  return res.json({ users: listUsers(uid) });
});

app.get("/friends", requireAuth, (req, res) => {
  const { uid } = (req as any).auth as { uid: string };
  return res.json({ friends: listFriends(uid) });
});

app.get("/friend-requests", requireAuth, (req, res) => {
  const { uid } = (req as any).auth as { uid: string };
  return res.json({
    incoming: getPendingIncomingRequests(uid),
    outgoing: getPendingOutgoingRequests(uid),
  });
});

const SendFriendRequestSchema = z.object({ toUid: z.string().min(1) });

app.post(
  "/friend-requests",
  requireAuth,
  asyncHandler(async (req, res) => {
  const parsed = SendFriendRequestSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });

  const { uid: fromUid } = (req as any).auth as { uid: string };
  const toUid = parsed.data.toUid;
  if (fromUid === toUid) return res.status(400).json({ error: "Cannot friend yourself" });

  const toUser = getUser(toUid);
  if (!toUser) return res.status(404).json({ error: "Recipient user not found" });
  if (isFriends(fromUid, toUid)) return res.status(400).json({ error: "Already friends" });

  const existing = findRequestBetween(fromUid, toUid);
  if (existing?.status === "pending") {
    return res.status(400).json({ error: "Friend request already pending" });
  }

  const fr = createFriendRequest(fromUid, toUid);
  await db.write();

  io.to(toUid).emit("friend_request:incoming", { request: fr });

  return res.json({ request: fr });
}),
);

const DecideFriendRequestSchema = z.object({
  requestId: z.string().min(1),
  action: z.enum(["accept", "reject"]),
});

app.post(
  "/friend-requests/decide",
  requireAuth,
  asyncHandler(async (req, res) => {
  const parsed = DecideFriendRequestSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });

  const { uid } = (req as any).auth as { uid: string };
  const fr = db.data.friendRequests.find((r) => r.id === parsed.data.requestId) ?? null;
  if (!fr) return res.status(404).json({ error: "Request not found" });
  if (fr.toUid !== uid) return res.status(403).json({ error: "Not your request" });
  if (fr.status !== "pending") return res.status(400).json({ error: "Request is not pending" });

  if (parsed.data.action === "reject") {
    rejectFriendRequest(fr);
    await db.write();
    io.to(fr.fromUid).emit("friend_request:rejected", { request: fr });
    return res.json({ request: fr });
  }

  acceptFriendRequest(fr);
  await db.write();

  // Reflect the friendship inside CometChat so UI Kit shows conversations between friends.
  await cometChatAddFriends(fr.fromUid, fr.toUid);
  await cometChatAddFriends(fr.toUid, fr.fromUid);

  io.to(fr.fromUid).emit("friend_request:accepted", { request: fr });
  io.to(fr.toUid).emit("friend_request:accepted", { request: fr });

  return res.json({ request: fr });
}),
);

/**
 * CometChat "Custom API" moderation webhook endpoint.
 * Configure in CometChat dashboard to BLOCK messages when:
 * - sender and receiver are NOT friends
 */
app.post("/cometchat/moderation", async (req, res) => {
  // We accept multiple payload shapes across CometChat versions.
  const message = (req.body?.data?.message ?? req.body?.data ?? req.body?.message) as any;

  const receiverType = message?.receiverType ?? message?.receiver_type;
  if (receiverType && receiverType !== "user") {
    // This product is friend-only 1:1 chat. Block anything not user-to-user.
    return res.json({ isMatchingCondition: true, confidence: 1, reason: "Only 1:1 user chat allowed" });
  }

  const rawSender = message?.sender ?? message?.data?.entities?.sender?.entity;
  const rawReceiver = message?.receiver ?? message?.data?.entities?.receiver?.entity;

  const senderUid =
    typeof rawSender === "string"
      ? rawSender
      : typeof rawSender?.uid === "string"
        ? rawSender.uid
        : typeof rawSender?.getUid === "function"
          ? rawSender.getUid()
          : null;

  const receiverUid =
    typeof rawReceiver === "string"
      ? rawReceiver
      : typeof rawReceiver?.uid === "string"
        ? rawReceiver.uid
        : typeof rawReceiver?.getUid === "function"
          ? rawReceiver.getUid()
          : typeof message?.receiver === "string"
            ? message.receiver
            : null;

  if (!senderUid || !receiverUid) {
    // If we can't reliably identify users, do not block here (avoid false positives).
    // Use CometChat rule targeting to ensure correct payloads are sent to this endpoint.
    return res.json({ isMatchingCondition: false, confidence: 1, reason: "" });
  }

  const allowed = isFriends(senderUid, receiverUid);
  if (allowed) return res.json({ isMatchingCondition: false, confidence: 1, reason: "" });

  return res.json({ isMatchingCondition: true, confidence: 1, reason: "Users are not friends" });
});

app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  const message = err instanceof Error ? err.message : "Internal Server Error";
  // eslint-disable-next-line no-console
  console.error(err);
  res.status(500).json({ error: message });
});

const httpServer = http.createServer(app);
const io = new SocketIOServer(httpServer, {
  cors: { origin: env.CLIENT_ORIGIN, credentials: true },
});

io.use((socket, next) => {
  try {
    const token =
      socket.handshake.auth?.token ??
      (typeof socket.handshake.headers.authorization === "string"
        ? socket.handshake.headers.authorization.replace(/^Bearer\s+/i, "")
        : null);
    if (!token) return next(new Error("Missing token"));
    const user = verifyAppToken(token);
    (socket as any).auth = user;
    return next();
  } catch {
    return next(new Error("Invalid token"));
  }
});

io.on("connection", (socket) => {
  const { uid } = (socket as any).auth as { uid: string };
  socket.join(uid); // personal room for realtime friend request events
});

httpServer.listen(env.PORT, () => {
  // eslint-disable-next-line no-console
  console.log(`Backend listening on http://localhost:${env.PORT}`);
});

