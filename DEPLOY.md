# Deploying (Render, manual dashboard steps)

This is a 3-service app (Postgres, a model-serving service, and the app
itself split into backend + frontend). These steps use Render's dashboard
directly rather than a `render.yaml` blueprint, because the exact blueprint
field names weren't something I could verify against a real Render account
from the sandbox this was built in — the dashboard flow below is slower but
every step is something you can see succeed before moving to the next.

## 1. Database

Render dashboard → **New → PostgreSQL**. Any plan/region. Once it's up:

```sql
CREATE EXTENSION IF NOT EXISTS vector;
```

(Render Postgres supports pgvector natively — see
render.com/docs/postgresql-extensions — you don't need a custom Postgres
image.) Run that one line in the **PSQL Command** shown on the database's
Info page, or via any Postgres client using the **External Connection
String** shown there. Copy that connection string — the backend needs it as
`DATABASE_URL`.

## 2. Ollama (model-serving) service

Render dashboard → **New → Web Service** → choose **Deploy an existing
image** is wrong here; instead pick **Build and deploy from a Git
repository**, point it at this repo, and set:

- **Root Directory:** `ollama`
- **Runtime:** Docker (it will find `ollama/Dockerfile` automatically)
- **Plan:** at minimum the 2GB-RAM tier. `llama3.2:1b` + `nomic-embed-text`
  comfortably need more headroom than a 512MB free-tier instance — if the
  service crash-loops, this is the first thing to check (`render logs`, look
  for an OOM kill).
- **Health check path:** leave default or unset — this service doesn't need
  to be reachable from outside Render, but a Render Web Service always gets
  a public HTTPS URL. That's a known simplification: it means the Ollama
  HTTP API is technically internet-reachable rather than locked to
  Render's private network. Tightening that (Render's private networking
  between services in the same project) is a reasonable next step this
  build didn't get to.
- No environment variables needed.

Note the service's `.onrender.com` URL once it deploys.

## 3. Backend

Render dashboard → **New → Web Service** → same repo, this time:

- **Root Directory:** `backend`
- **Runtime:** Docker
- **Plan:** standard tier is plenty (this service itself is lightweight;
  the model is what needs RAM).
- **Environment variables:**
  - `DATABASE_URL` — the Postgres connection string from step 1
  - `JWT_SECRET` — any long random string (e.g. `openssl rand -hex 32`
    locally, or let Render generate one)
  - `OLLAMA_URL` — `https://<the ollama service's .onrender.com URL>`
  - `OLLAMA_CHAT_MODEL` — `llama3.2:1b`
  - `OLLAMA_EMBED_MODEL` — `nomic-embed-text`
  - `CLIENT_ORIGIN` — the frontend's URL (set this after step 4, then
    redeploy — or just leave it permissive for the review; see note in
    `backend/src/index.ts`)
  - `NODE_ENV` — `production`
  - `PORT` — `4000` (Render respects `PORT`, or sets its own — the app reads
    `process.env.PORT` either way)

Note this service's URL too.

## 4. Frontend

Render dashboard → **New → Web Service** → same repo:

- **Root Directory:** `frontend`
- **Runtime:** Docker
- **Plan:** starter tier is fine.
- **Environment variables:**
  - `BACKEND_URL` — `https://<the backend service's .onrender.com URL>`
    (read by `next.config.mjs`'s `rewrites()` at container start)

This is the URL you give reviewers.

## Sanity check after all four pieces are up

1. Open the frontend URL, sign up.
2. Upload a small PDF.
3. Ask it a question; confirm you get an answer with a citation chip.
4. Check the backend service's logs for the first request — if `OLLAMA_URL`
   or `DATABASE_URL` is wrong, this is where it'll show up as a connection
   error.
