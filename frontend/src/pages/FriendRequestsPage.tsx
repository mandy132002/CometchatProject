import { useEffect, useState } from "react";
import { decideFriendRequest, getFriendRequests, type FriendRequest } from "../lib/api";

type Props = {
  refreshToken: number;
};

export function FriendRequestsPage({ refreshToken }: Props) {
  const [incoming, setIncoming] = useState<FriendRequest[]>([]);
  const [outgoing, setOutgoing] = useState<FriendRequest[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function refresh() {
    const fr = await getFriendRequests();
    setIncoming(fr.incoming);
    setOutgoing(fr.outgoing);
  }

  useEffect(() => {
    setError(null);
    refresh().catch((e) => setError(e instanceof Error ? e.message : "Failed to load requests"));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refreshToken]);

  async function decide(requestId: string, action: "accept" | "reject") {
    setBusyId(requestId);
    setError(null);
    try {
      await decideFriendRequest(requestId, action);
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to update request");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="panel">
      <div className="panelHeader">
        <div>
          <div className="title">Friend Requests</div>
          <div className="muted">Incoming requests arrive here in real time.</div>
        </div>
        <button className="secondary" onClick={() => refresh().catch(() => {})} type="button">
          Refresh
        </button>
      </div>

      {error && <div className="error">{error}</div>}

      <div className="split">
        <div>
          <div className="subtitle">Incoming</div>
          <div className="list">
            {incoming.map((r) => (
              <div key={r.id} className="listItem">
                <div className="listMain">
                  <div className="name">{r.fromUid}</div>
                  <div className="meta">
                    <span className="pill warn">Pending</span>
                  </div>
                </div>
                <div className="listActions">
                  <button
                    className="primary"
                    disabled={busyId === r.id}
                    onClick={() => decide(r.id, "accept")}
                    type="button"
                  >
                    {busyId === r.id ? "…" : "Accept"}
                  </button>
                  <button
                    className="danger"
                    disabled={busyId === r.id}
                    onClick={() => decide(r.id, "reject")}
                    type="button"
                  >
                    Reject
                  </button>
                </div>
              </div>
            ))}
            {incoming.length === 0 && <div className="empty">No incoming requests.</div>}
          </div>
        </div>

        <div>
          <div className="subtitle">Outgoing</div>
          <div className="list">
            {outgoing.map((r) => (
              <div key={r.id} className="listItem">
                <div className="listMain">
                  <div className="name">{r.toUid}</div>
                  <div className="meta">
                    <span className="pill info">Pending</span>
                  </div>
                </div>
                <div className="listActions">
                  <span className="muted small">Waiting</span>
                </div>
              </div>
            ))}
            {outgoing.length === 0 && <div className="empty">No outgoing requests.</div>}
          </div>
        </div>
      </div>
    </div>
  );
}

