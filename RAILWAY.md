# Deploy the API on Railway

Railway runs the backend in `backend/` and a Postgres database. The React app stays on Vercel. Do not commit `backend/.env`. Set the variables in the Railway dashboard.

## 1. Create the service

1. In Railway, create a project and choose **Deploy from GitHub repo**.
2. Select `harshitgupta2/Marketing-management-system`.
3. Set the service **root directory** to `backend`.
4. Set the **start command** to `npm start`.
5. Set the **release command** to:

```bash
npx prisma migrate deploy
```

The release command creates the tables before the new version starts. `npm start` runs `node server.js`. Railway sets `PORT`; the server already reads it.

## 2. Add Postgres

In the same Railway project, add a **PostgreSQL** database. Railway then provides `DATABASE_URL` to the API service. Use that variable. Do not paste the local Docker URL (`localhost:5432`).

## 3. Set the variables

Required. The API refuses to start when any of these is missing (`PORT` and `DATABASE_URL` are filled by Railway):

| Variable | Value |
| --- | --- |
| `DATABASE_URL` | Provided by the Railway Postgres plugin. Do not type this by hand. |
| `JWT_SECRET` | A long random string, different from the local `.env` value. |
| `DEMO_MARKETING_PASSWORD` | Password for `maya@connected.example.edu`. |
| `DEMO_ADVISOR_PASSWORD` | Password for `sam@connected.example.edu`. |

Set these as well:

| Variable | Value |
| --- | --- |
| `NODE_ENV` | `production` |
| `JWT_EXPIRES_IN` | `8h` |
| `FRONTEND_URL` | The Vercel site origin, for example `https://your-app.vercel.app`. No slash at the end. |
| `GROQ_API_KEY` | Your Groq key from [console.groq.com](https://console.groq.com). Leave blank to use the built-in channel costs. |

Leave these blank unless you also want an external model for ad copy. Channel costs use `GROQ_API_KEY` only.

| Variable | Value |
| --- | --- |
| `LLM_API_KEY` | Empty, or a key for an OpenAI-compatible chat API. |
| `LLM_API_URL` | Empty, or that API's chat completions URL. |
| `LLM_MODEL` | Empty, or the model name. |

Do not set `DATABASE_URL_TEST` on Railway. That variable is only for local tests.

## 4. Seed the demo users

After the first deploy succeeds, open a shell in the `backend` service and run:

```bash
npx prisma db seed
```

Run that once. It creates Maya and Sam from `DEMO_MARKETING_PASSWORD` and `DEMO_ADVISOR_PASSWORD`.

## 5. Check the API

Open:

```text
https://your-api.up.railway.app/api/health
```

A working service returns `{"status":"ok"}`.

## 6. Point the frontend at this API

Keep `VITE_API_URL` as `/api` on Vercel. Add `frontend/vercel.json` so the browser calls your Vercel site and Vercel forwards `/api` to Railway:

```json
{
  "rewrites": [
    {
      "source": "/api/:path*",
      "destination": "https://your-api.up.railway.app/api/:path*"
    }
  ]
}
```

Replace the destination with the public Railway URL. The sign-in cookie is stored for the site the browser is on, so the React app must not call the Railway host directly.

After the Vercel URL exists, set Railway `FRONTEND_URL` to that exact origin and redeploy the API.
