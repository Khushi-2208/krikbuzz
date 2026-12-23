# Krikbuzz Live

Next.js App Router, React, TypeScript, ws and PostgreSQL. REST handlers live in `src/app/api`, shared server helpers in `src/lib` and reusable views in `src/components`. Run one long-lived Node process with WebSocket upgrades enabled. The npm scripts launch `server.mjs` so the routes share the database connection, simulator queue and WebSocket hub. Direct `next dev` and `next start` commands skip this initialization.

## Run

Use Node 22.18+ and npm ci --legacy-peer-deps. Copy .env.example to .env.local if absent. Run npm run dev and open http://localhost:3000. For production run npm run build then npm start. Run npm test after building and npm run lint for static checks. Tests use an isolated PostgreSQL instance and port 39187.

## Credentials

Keep .env.local private. Restart after changes.

- DATABASE_URL is a PostgreSQL connection string. In [Neon](https://console.neon.tech/) create a project, click Connect and copy the complete URL including TLS parameters. Leave blank to use embedded PostgreSQL via PGlite in .postgres. Stop the server before using other local database tools. Use a persistent disk for local storage.
- CRICKET_API_KEY comes from the [CricketData dashboard](https://cricketdata.org/signup.aspx). GET /api/scores uses currentMatches and displays the first page of in-progress matches. The shared cache refreshes on demand every 900 seconds, about 96 requests per continuous day on one server. Restarts can increase this. The free quota is [100 daily calls](https://cricketdata.org/pricing/). Adjust CRICKET_REFRESH_SECONDS for your plan. Provider delays can apply.
- GEMINI_API_KEY comes from [Google AI Studio](https://aistudio.google.com/apikey). Create a key for a free-tier project. GEMINI_MODEL defaults to gemini-3.1-flash-lite. Check [pricing and data use](https://ai.google.dev/gemini-api/docs/pricing). Delivery outcomes, chat and questions are sent to Google when configured. Avoid sensitive data. Commentary is reused by outcome to conserve quota. Missing keys or request failures activate local commentary, a basic abuse filter and simple questions like “score” and “who is the top scorer?”. Model classification selects from server-computed statistics.

## Storage and roles

Tables are initialized on startup. Changing DATABASE_URL selects a separate database. To import the original match.sqlite snapshot into an empty target, stop the server and run node --env-file=.env.local migrate.mjs before first launch. This preserves the source and includes accounts and sessions. It does not transfer subsequent PGlite changes.

Sign up in the browser. New accounts are fans. To grant admin access, verify account ownership and run `npm run admin -- fan@example.com` with the account email from the project directory. Stop the server first if using local PGlite, then restart it. Sign out and back in to see **Admin controls**. **Simulate next ball** adds one delivery to the running demo for everyone. Automatic deliveries continue.

The simulation endpoint checks the database role on every request. Missing or invalid tokens receive HTTP 401 and fans receive HTTP 403. Tokens expire after 24 hours. Browser sign-out clears the local token.

## Demo

Real scores appear separately above the India vs Australia simulation. The interactive features run on demo deliveries every 2.5 seconds. GET /api/matches/demo/balls?since=0 returns deliveries. Connect to /ws?matchId=demo&since=0 using the last received sequence on reconnect. Each delivery commits before broadcast. New events queue during replay. Sequences continue across games. Predictions use one-based overs and a unique user, game, innings and over. Rankings aggregate across games.

For multiple servers use a single authoritative scorer, shared rate limits and a broker for socket fan-out. Configure TLS, authentication throttling, spending limits and data retention before public use.
