import { useEffect, useMemo, useState } from "react";
import "./App.css";
import { AuthPage } from "./pages/AuthPage";
import { UsersPage } from "./pages/UsersPage";
import { FriendRequestsPage } from "./pages/FriendRequestsPage";
import { ConversationsPage } from "./pages/ConversationsPage";
import { clearSession, loadSession, type Session } from "./lib/storage";
import { cometChatLoginWithToken, cometChatLogout, ensureCometChatInitialized } from "./lib/cometchat";
import { disconnectSocket, getSocket } from "./lib/socket";
import { getFriendRequests } from "./lib/api";

type Tab = "users" | "requests" | "conversations";

export default function App() {
  const [session, setSession] = useState<Session | null>(() => loadSession());
  const [tab, setTab] = useState<Tab>("users");
  const [refreshToken, setRefreshToken] = useState(0);
  const [bootError, setBootError] = useState<string | null>(null);
  const [pendingIncomingCount, setPendingIncomingCount] = useState(0);

  const title = useMemo(() => {
    if (!session) return "Friend-Only Chat";
    if (tab === "users") return "Users";
    if (tab === "requests") return "Friend Requests";
    return "Conversations";
  }, [session, tab]);

  useEffect(() => {
    document.title = title;
  }, [title]);

  useEffect(() => {
    if (!session) return;
    setBootError(null);
    ensureCometChatInitialized()
      .then(() => cometChatLoginWithToken(session.cometChatAuthToken))
      .then(() => {
        const s = getSocket();
        if (!s) return;
        s.on("friend_request:incoming", () => setRefreshToken((x) => x + 1));
        s.on("friend_request:accepted", () => setRefreshToken((x) => x + 1));
        s.on("friend_request:rejected", () => setRefreshToken((x) => x + 1));
      })
      .catch((e) => setBootError(e instanceof Error ? e.message : "Failed to initialize CometChat"));

    return () => {
      disconnectSocket();
    };
  }, [session]);

  useEffect(() => {
    if (!session) return;
    getFriendRequests()
      .then((fr) => setPendingIncomingCount(fr.incoming.length))
      .catch(() => setPendingIncomingCount(0));
  }, [session, refreshToken]);

  async function onLogout() {
    clearSession();
    disconnectSocket();
    try {
      await cometChatLogout();
    } catch {
      // ignore
    }
    setSession(null);
  }

  if (!session) {
    return (
      <AuthPage
        onAuthed={(s) => {
          setSession(s);
          setTab("users");
          setRefreshToken((x) => x + 1);
        }}
      />
    );
  }

  return (
    <div className="app">
      <header className="topbar">
        <div className="brandRow">
          <div className="brand">Friend-Only Chat</div>
          <div className="muted small">Logged in as {session.user.name}</div>
        </div>
        <div className="topbarActions">
          <button className={tab === "users" ? "tab active" : "tab"} onClick={() => setTab("users")} type="button">
            Users
          </button>
          <button
            className={tab === "requests" ? "tab active" : "tab"}
            onClick={() => setTab("requests")}
            type="button"
          >
            Friend Requests
            {pendingIncomingCount > 0 && <span className="tabBadge">{pendingIncomingCount}</span>}
          </button>
          <button
            className={tab === "conversations" ? "tab active" : "tab"}
            onClick={() => setTab("conversations")}
            type="button"
          >
            Conversations
          </button>
          <button className="secondary" onClick={onLogout} type="button">
            Logout
          </button>
        </div>
      </header>

      {bootError && (
        <div className="bootError">
          {bootError}
          <div className="muted small">
            Check your frontend `.env` (CometChat App ID/Region) and backend `.env` (REST key, JWT secret).
          </div>
        </div>
      )}

      <main className="main">
        {tab === "users" && <UsersPage refreshToken={refreshToken} />}
        {tab === "requests" && <FriendRequestsPage refreshToken={refreshToken} />}
        {tab === "conversations" && <ConversationsPage refreshToken={refreshToken} />}
      </main>
    </div>
  );
}
