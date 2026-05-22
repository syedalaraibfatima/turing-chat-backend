# TuringTech Test — Backend

Express + MongoDB + JWT backend for the ChatGPT-clone take-home.

## Stack

- **Express 4** — HTTP server
- **MongoDB (Mongoose)** — data store for users, chats, messages
- **bcryptjs** — password hashing
- **jsonwebtoken** — stateless auth tokens
- **dotenv / cors** — config + cross-origin support

## Setup

```bash
cd backend
npm install
cp .env.example .env       # fill in MONGODB_URI and JWT_SECRET
npm run dev                # starts on http://localhost:4000
```

You need a MongoDB connection string in `.env`. Easiest path is a free
[MongoDB Atlas](https://www.mongodb.com/atlas) cluster, but a local
`mongodb://127.0.0.1:27017/turingchat` also works if you have Mongo installed.

## API surface

| Method | Path | Auth | Purpose |
|---|---|---|---|
| GET | `/health` | — | Liveness check |
| POST | `/api/auth/signup` | — | `{ email, password }` → `{ token, user }` |
| POST | `/api/auth/login` | — | `{ email, password }` → `{ token, user }` |
| GET | `/api/chats` | Bearer | List the caller's chats |
| POST | `/api/chats` | Bearer | Create a new empty chat |
| GET | `/api/chats/:id/messages` | Bearer | List messages in a chat |
| POST | `/api/chats/:id/messages` | Bearer | Send a message, get bot reply |

All `/api/chats/*` routes verify both the JWT signature and that the
chat belongs to `req.userId`. Failures return 404 (not 403) so chat ids
can't be enumerated.

## LLM simulation

`services/llmService.js` exposes `getReply(userMessage)` which:

1. Sleeps a random 10–20 seconds (`setTimeout`-based, non-blocking).
2. Returns a multi-sentence canned reply.

The sleep does **not** block the Node event loop — other requests continue
to be served while one request awaits the delay. You can verify this in
Postman by sending a `POST /api/chats/:id/messages` and immediately hitting
`GET /api/chats` in a second tab; the second request returns in <50ms.

To swap this for a real LLM (OpenAI / Anthropic / etc.), replace the body
of `getReply` with an actual HTTP call. The route in `routes/chats.js`
doesn't change.

## Data model

```
User    { _id, email (unique, lowercased), passwordHash, timestamps }
Chat    { _id, userId (ref User, indexed), title, timestamps }
Message { _id, chatId (ref Chat, indexed), role (user|assistant), content, timestamps }
```

Ownership chain: `Message → chatId → Chat.userId === req.userId`.

## Scope notes

- **Custom JWT instead of Supabase** — chose this to ship in the time
  available. The auth surface (signup/login + middleware) is small enough
  to swap for Supabase later without disturbing the chat routes.
- **No refresh tokens** — single 7-day access token. Acceptable for the
  test; production would split this into short-lived access + refresh.
- **No rate limiting / input length caps** — would add `express-rate-limit`
  and per-field length validation before production.
