import { useEffect, useMemo, useState } from "react";
import { listFriends, listUsers, sendFriendRequest, type FriendRequest, type User, getFriendRequests } from "../lib/api";

type Props = {
  refreshToken: number;
};

export function UsersPage({ refreshToken }: Props) {
  const [users, setUsers] = useState<User[]>([]);
  const [friends, setFriends] = useState<User[]>([]);
  const [incoming, setIncoming] = useState<FriendRequest[]>([]);
  const [outgoing, setOutgoing] = useState<FriendRequest[]>([]);
  const [busyUid, setBusyUid] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");

  async function refresh() {
    setError(null);
    const [{ users }, { friends }, fr] = await Promise.all([listUsers(), listFriends(), getFriendRequests()]);
    setUsers(users);
    setFriends(friends);
    setIncoming(fr.incoming);
    setOutgoing(fr.outgoing);
  }

  useEffect(() => {
    refresh().catch((e) => setError(e instanceof Error ? e.message : "Failed to load users"));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refreshToken]);

  const friendsSet = useMemo(() => new Set(friends.map((f) => f.uid)), [friends]);
  const incomingFromSet = useMemo(() => new Set(incoming.map((r) => r.fromUid)), [incoming]);
  const outgoingToSet = useMemo(() => new Set(outgoing.map((r) => r.toUid)), [outgoing]);

  const filteredUsers = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return users;
    return users.filter((u) => `${u.name} ${u.uid}`.toLowerCase().includes(q));
  }, [users, query]);

  function avatarUrl(uid: string) {
    // Deterministic "random" human avatar per UID.
    return `https://i.pravatar.cc/160?u=${encodeURIComponent(uid)}`;
  }

  async function onSendRequest(toUid: string) {
    setBusyUid(toUid);
    setError(null);
    try {
      await sendFriendRequest(toUid);
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to send request");
    } finally {
      setBusyUid(null);
    }
  }

  return (
    <div className="panel">
      <div className="panelHeader">
        <div>
          <div className="title">Users</div>
          <div className="muted">Discover users and send friend requests.</div>
        </div>
        <button className="secondary" onClick={() => refresh().catch(() => {})} type="button">
          Refresh
        </button>
      </div>

      {error && <div className="error">{error}</div>}

      <div className="usersToolbar">
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search users by name or UID…"
        />
        {query.trim() && (
          <button className="secondary" onClick={() => setQuery("")} type="button">
            Clear
          </button>
        )}
      </div>

      <div className="userGrid">
        {filteredUsers.map((u) => {
          const isFriend = friendsSet.has(u.uid);
          const hasIncoming = incomingFromSet.has(u.uid);
          const hasOutgoing = outgoingToSet.has(u.uid);

          return (
            <div key={u.uid} className="userTile">
              <div className="userTileTop">
                <img className="avatar" src={avatarUrl(u.uid)} alt="" loading="lazy" />
                <div className="userTileTitle">
                  <div className="name">{u.name}</div>
                  <div className="uid">@{u.uid}</div>
                </div>
              </div>

              <div className="meta">
                {isFriend && <span className="pill ok">Friend</span>}
                {hasIncoming && <span className="pill warn">Requested you</span>}
                {hasOutgoing && <span className="pill info">Pending</span>}
              </div>

              <div className="userTileActions">
                <button
                  className="primary"
                  disabled={isFriend || hasOutgoing || hasIncoming || busyUid === u.uid}
                  onClick={() => onSendRequest(u.uid)}
                  type="button"
                >
                  {busyUid === u.uid ? "Sending…" : isFriend ? "Friends" : hasIncoming ? "Check requests" : "Add friend"}
                </button>
              </div>
            </div>
          );
        })}

        {users.length === 0 && (
          <div className="empty">No other users yet. Register another UID in a new browser tab.</div>
        )}
        {users.length > 0 && filteredUsers.length === 0 && (
          <div className="empty">No users match “{query.trim()}”.</div>
        )}
      </div>
    </div>
  );
}

