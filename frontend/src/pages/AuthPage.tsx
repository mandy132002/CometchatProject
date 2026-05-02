import { useMemo, useState } from "react";
import { login, register } from "../lib/api";
import { saveSession, type Session } from "../lib/storage";
import { cometChatLoginWithToken } from "../lib/cometchat";

type Props = {
  onAuthed: (session: Session) => void;
};

export function AuthPage({ onAuthed }: Props) {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [uid, setUid] = useState("");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const canSubmit = useMemo(() => {
    if (!uid.trim()) return false;
    if (mode === "register" && !name.trim()) return false;
    if (!password) return false;
    return !busy;
  }, [uid, name, password, mode, busy]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const result =
        mode === "register"
          ? await register(uid.trim(), name.trim(), password)
          : await login(uid.trim(), password);

      const session: Session = {
        appToken: result.appToken,
        cometChatAuthToken: result.cometChatAuthToken,
        user: { uid: result.user.uid, name: result.user.name },
      };

      await cometChatLoginWithToken(session.cometChatAuthToken);
      saveSession(session);
      onAuthed(session);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth">
      <div className="authCard">
        <div className="authHeader">
          <div className="brand">Friend-Only Chat</div>
          <div className="muted">
            Built with CometChat. Messaging is enabled only after friend acceptance.
          </div>
        </div>

        <div className="segmented">
          <button
            className={mode === "login" ? "seg active" : "seg"}
            onClick={() => setMode("login")}
            type="button"
          >
            Login
          </button>
          <button
            className={mode === "register" ? "seg active" : "seg"}
            onClick={() => setMode("register")}
            type="button"
          >
            Register
          </button>
        </div>

        <form onSubmit={onSubmit} className="form">
          <label className="field">
            <div className="label">UID</div>
            <input
              value={uid}
              onChange={(e) => setUid(e.target.value)}
              placeholder="e.g. mandark_01"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
            />
            <div className="hint">Letters, numbers, `_` and `-` work best.</div>
          </label>

          {mode === "register" && (
            <label className="field">
              <div className="label">Display name</div>
              <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" />
            </label>
          )}

          <label className="field">
            <div className="label">Password</div>
            <input
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={mode === "register" ? "Min 8 characters" : "Your password"}
              type="password"
            />
          </label>

          {error && <div className="error">{error}</div>}

          <button className="primary" disabled={!canSubmit} type="submit">
            {busy ? "Please wait…" : mode === "register" ? "Create account" : "Login"}
          </button>

          <div className="muted small">
            Note: this demo uses your backend to generate a CometChat Auth Token (no Auth Key in the frontend).
          </div>
        </form>
      </div>
    </div>
  );
}

