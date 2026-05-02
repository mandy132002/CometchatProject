# Friend-only chat (CometChat)

Friends-only messaging demo: users discover each other, send friend requests, then chat with **CometChat React UI Kit**. Backend stores users/friendships and issues CometChat auth tokens.

---

## Fresh laptop setup

### 1) Requirements

- **Node.js** (v18+ recommended; use whatever your team standardizes)
- **npm** (comes with Node)
- A **CometChat** app (Dashboard → Credentials)

### 2) Get the code

```bash
# Place the project folder wherever you want, then:
cd socialMediaApp
```

### 3) Install dependencies

```bash
# Installs root workspace deps + frontend/backend deps
npm install
```

### 4) Backend environment (`backend/.env`)

```bash
# Copy the template:
cp backend/.env.example backend/.env

# Edit backend/.env and fill real values from CometChat Dashboard → Credentials.
# Important:
# - JWT_SECRET: random string used ONLY by this backend to sign app sessions (not CometChat).
# - COMETCHAT_REST_API_KEY must be a REST key with fullAccess scope (required for “add friends” REST calls).
```

Generate a random `JWT_SECRET`:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

### 5) Frontend environment (`frontend/.env`)

```bash
# Copy the template:
cp frontend/.env.example frontend/.env

# Edit frontend/.env:
# - VITE_BACKEND_URL should match where backend runs (default http://localhost:8080)
# - VITE_COMETCHAT_APP_ID / VITE_COMETCHAT_REGION must match your CometChat app
```

### 6) Run the app (dev)

```bash
# Starts backend + frontend together
npm run dev
```

Open:

- Frontend: `http://localhost:5173`
- Backend health: `http://localhost:8080/health`

### 7) Quick smoke test

```bash
# Register user A + user B in two browsers/incognito profiles (password >= 8 chars).
# Flow:
# Users tab → send friend request
# Friend Requests tab → accept
# Conversations tab → chat
```

---

## Optional: backend enforcement (friends-only messaging)

If you need **server-side blocking** (not just UI hiding), configure CometChat **Moderation → Custom API** to POST to:

`/cometchat/moderation`

Your backend must be reachable on **HTTPS** from CometChat (use a tunnel like ngrok/cloudflared during local testing).

---

## Common issues

- **401 after changing `JWT_SECRET`**: clear browser Local Storage key `smapp.session.v1`, login again.
- **403 CometChat REST**: `COMETCHAT_REST_API_KEY` isn’t fullAccess / wrong scope.
