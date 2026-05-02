import jwt from "jsonwebtoken";
import { env } from "./env.js";

export type AuthUser = { uid: string };

export function signAppToken(uid: string) {
  return jwt.sign({ uid } satisfies AuthUser, env.JWT_SECRET, { expiresIn: "7d" });
}

export function verifyAppToken(token: string): AuthUser {
  const decoded = jwt.verify(token, env.JWT_SECRET);
  if (typeof decoded !== "object" || decoded === null || typeof (decoded as any).uid !== "string") {
    throw new Error("Invalid token payload");
  }
  return { uid: (decoded as any).uid };
}

export function getBearerToken(req: { headers: Record<string, unknown> }) {
  const raw = req.headers["authorization"];
  if (typeof raw !== "string") return null;
  const m = raw.match(/^Bearer\s+(.+)$/i);
  return m?.[1] ?? null;
}

