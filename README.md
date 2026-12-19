# EDMO 360 Campaign Planner

Campaign planning desk for Connected University. Marketing staff can brief an event, choose channels, draft assets, run safety checks, approve them, and simulate a launch. Admissions advisors can sign in, but campaign planning stays closed to them.

## What you need

- Node.js 20 or newer
- Docker Desktop

PostgreSQL runs in Docker. The React app and the API run on your machine.

## First-time setup

From the project folder:

```powershell
docker compose up -d
```

Backend:

```powershell
cd backend
Copy-Item .env.example .env
npm install
npx prisma migrate dev
npx prisma db seed
npm run dev
```

Frontend, in a second terminal:

```powershell
cd frontend
Copy-Item .env.example .env
npm install
npm run dev
```

Open http://localhost:5173.

The API listens on http://localhost:5000. During development the Vite server proxies `/api` to that port, so the browser keeps the sign-in cookie on the same origin.

## Demo accounts

Passwords come from `DEMO_MARKETING_PASSWORD` and `DEMO_ADVISOR_PASSWORD` in `backend/.env`. The example file uses:

| Email | Role | Password |
| --- | --- | --- |
| maya@connected.example.edu | Marketing user | 12345 |
| sam@connected.example.edu | Admissions advisor | 12345 |

Change those values in `.env`, then run `npx prisma db seed` again. The database stores bcrypt hashes, not the passwords.

## Tests

Tests use the separate `edmo_test` database. They refuse to run if that URL does not point at `edmo_test`.

```powershell
cd backend
npm test

cd ../frontend
npm test
```

Docker must already be running. The backend test setup creates `edmo_test` if it is missing and applies migrations there.

## Workflow

A campaign moves in order: Brief, Recommendations, Drafts, Safety checks, Launch. The API rejects any attempt to skip a stage. Launch is a simulation: it checks the latest assets inside a transaction, stores the timestamp, and rejects a second launch.

## Channel costs

Saving a brief asks Groq to search for a current cost per registration for each of the six channels. The paid budget on the form stays the spending cap. Groq's suggested channel costs are scaled so the paid total matches that budget. Organic Social stays free, with an estimate of 15 registrations.

Create a free key at [console.groq.com](https://console.groq.com) and set `GROQ_API_KEY` in `backend/.env`. Restart the API after saving the file. The key stays on the server.

If the key is missing, or Groq cannot return six usable costs, the app uses the built-in costs: Google Search $45, LinkedIn $55, Meta $28, Retargeting $18, Email $2, and Organic Social $0.

## Optional AI drafts

Leave `LLM_API_KEY` and `LLM_API_URL` empty to use the built-in templates. Templates do not call the network. Channel costs use `GROQ_API_KEY` and do not use these values.

To try an external model for ad copy, set:

- `LLM_API_URL` to an OpenAI-compatible chat completions URL
- `LLM_API_KEY`
- `LLM_MODEL` (optional)

If the request fails, the API falls back to the template and says so in the response. The key stays on the server.

## Notes for this environment

- Password hashing uses `bcryptjs`. It implements bcrypt. The native `bcrypt` package does not ship a Windows ARM build and needs Visual Studio to compile.
- Prisma uses the binary query engine (`engineType = "binary"`). The library engine is an x64 Node addon, which the ARM64 Node process on this PC cannot load. The binary engine is a normal executable and works under Windows.

## Environment variables

Backend (`backend/.env.example`):

- `DATABASE_URL`
- `DATABASE_URL_TEST`
- `JWT_SECRET`
- `JWT_EXPIRES_IN`
- `PORT`
- `NODE_ENV`
- `FRONTEND_URL`
- `DEMO_MARKETING_PASSWORD`
- `DEMO_ADVISOR_PASSWORD`
- `LLM_API_KEY`, `LLM_API_URL`, `LLM_MODEL` (optional ad copy)
- `GROQ_API_KEY` (optional channel costs)

Frontend (`frontend/.env.example`):

- `VITE_API_URL`

Do not commit real `.env` files.
