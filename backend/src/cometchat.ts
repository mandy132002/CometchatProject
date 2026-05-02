import fetch from "node-fetch";
import { env } from "./env.js";

function baseUrl() {
  return `https://${env.COMETCHAT_APP_ID}.api-${env.COMETCHAT_REGION}.cometchat.io/v3`;
}

function headers() {
  return {
    accept: "application/json",
    "content-type": "application/json",
    apikey: env.COMETCHAT_REST_API_KEY,
  } as const;
}

export async function cometChatCreateUserIfMissing(uid: string, name: string) {
  // Create is idempotent-ish: if user exists it will fail; so we first check.
  const getRes = await fetch(`${baseUrl()}/users/${encodeURIComponent(uid)}`, {
    method: "GET",
    headers: headers(),
  });
  if (getRes.ok) return;

  const res = await fetch(`${baseUrl()}/users`, {
    method: "POST",
    headers: headers(),
    body: JSON.stringify({ uid, name }),
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`CometChat create user failed: ${res.status} ${text}`);
  }
}

export async function cometChatCreateAuthToken(uid: string) {
  const res = await fetch(`${baseUrl()}/users/${encodeURIComponent(uid)}/auth_tokens`, {
    method: "POST",
    headers: headers(),
    body: JSON.stringify({}),
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`CometChat auth token failed: ${res.status} ${text}`);
  }
  const json = (await res.json()) as { data?: { authToken?: string } };
  const token = json.data?.authToken;
  if (!token) throw new Error("CometChat auth token missing in response");
  return token;
}

export async function cometChatAddFriends(uid: string, friendUid: string) {
  const res = await fetch(`${baseUrl()}/users/${encodeURIComponent(uid)}/friends`, {
    method: "POST",
    headers: headers(),
    body: JSON.stringify({ accepted: [friendUid], addToConversations: true }),
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`CometChat add friend failed: ${res.status} ${text}`);
  }
}

