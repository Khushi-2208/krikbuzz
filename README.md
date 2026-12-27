# Krikbuzz

**Follow a match, simulate your own, and compete with other cricket fans.** Krikbuzz combines a live score feed with a configurable cricket simulator, match discussions, and a shared prediction game. You can run the simulations locally without external API keys.

[Features](#features) · [Quick start](#quick-start) · [Architecture](#architecture) · [User flow](#user-flow) · [Technology](#technology) · [Configuration](#configuration) · [Testing](#testing)

![Krikbuzz landing page with a night stadium, batter and score ticker](public/Screenshot%202026-12-27%20134041.png)

## Features

### Follow cricket from the dashboard

Sign in to see the match overview, search for players and teams, filter fixtures, and open a match for scores, overs, recent balls, run rates, chase requirements, and commentary. The mobile layout includes bottom navigation.

![Signed-in overview with fixture counts, navigation and the live cricket feed](public/Screenshot%202026-12-27%20134059.png)

| Experience | What you can do | Data source |
| --- | --- | --- |
| Live cricket | Check current innings, scores, match status and update time | Optional CricketData feed |
| Featured matches | Follow a chase, review recent deliveries and compare win estimates | Sample fixtures and simulated updates |
| Statistics | Switch between run and wicket leaders and compare two players | Sample tournament records |
| Predictions | Explore win chances, score ranges, standout players and head-to-head records | Run-rate estimates and sample data, with optional Gemini analysis of the opening snapshot |
| Community | Switch rooms, post messages, react, vote, and see online counts and trending fixtures | User activity stored in PostgreSQL, with recent presence tracked in memory |
| Profile and settings | View your account, sign out, pause or reset demo scores | Current session and browser state |

The ticker and demo fixtures are simulations. The separate **Live cricket** panel shows provider data when available. Forecast accuracy has not been measured.

### Run a private simulation

Choose two teams, select the playing XI, rearrange the batting order, and set the format, pitch and weather. Flip the coin, choose whether the toss winner bats or bowls, then start, pause, resume, speed up or restart the game.

The arena tracks partnerships, wickets, commentary and a win-probability graph. T20 and ODI use 20 and 50 overs per side. The simplified Test mode uses four innings with a 90-over declaration limit per innings. This simulation runs in the browser and resets when you leave the arena.

![Simulation arena with India and Australia, format, pitch, weather and toss controls](public/Screenshot%202026-12-27%20134119.png)

### Play along in the shared match room

Everyone follows the same simulated India–Australia T20. Predict whether the next over will yield **0–5**, **6–10** or **11+** runs. An exact bucket earns 10 points, an adjacent bucket earns 3, and the remaining bucket earns 0. The leaderboard accumulates points across games. Chat with other fans or ask a question about the current match.

![Shared India versus Australia match with ball-by-ball updates, prediction choices, chat and leaderboard](public/Screenshot.png)

## Quick start

Use Node.js 22.18+ and npm. From the repository root, install the dependencies and start the custom server.

```sh
npm ci --legacy-peer-deps
npm run dev
```

1. Open [localhost:3000](http://localhost:3000).
2. Select **Dashboard**, then **New fan? Sign up**. Enter a display name, email address and password.
3. Open **Simulation** for a private match or **Shared match room** to play against other fans.

The default database is embedded PostgreSQL through PGlite. If you want external services, copy [.env.example](.env.example) to `.env.local` only if the latter does not already exist. Restart the server after changing configuration.

## Architecture

```mermaid
flowchart TB
    subgraph Browser
        UI["React views and hash navigation"]
        Arena["Private simulation and charts"]
        UI <--> Arena
    end
    subgraph Node["Single Node.js process · server.mjs"]
        Next["Next.js App Router"]
        API["REST route handlers"]
        Auth["Session and role checks"]
        Engine["Shared match engine and delivery queue"]
        Hub["WebSocket hub · /ws"]
        Providers["Provider adapters and cache"]
        Next --> API
        API --> Auth
        API --> Engine
        API --> Providers
        Engine --> Providers
        Engine -->|Committed events| Hub
    end
    UI <-->|HTTP and JSON| Next
    Hub -->|Replay and live events| UI
    API <-->|Rooms, polls and picks| DB[("PostgreSQL or PGlite")]
    Auth <--> DB
    Engine <-->|Deliveries and rankings| DB
    Providers --> Scores["CricketData · optional"]
    Providers --> AI["Google Gemini · optional"]
```

The npm scripts start [server.mjs](server.mjs), which initializes the database, Next.js, the simulator and WebSocket upgrades together. Running `next dev` or `next start` directly skips this setup.

| Location | Responsibility |
| --- | --- |
| [src/app/page.tsx](src/app/page.tsx) | Navigation, session checks, account forms and shared match room |
| [src/components](src/components) | Navigation, dashboard, match cards, arena, analytics, live scores and chat |
| [src/app/api](src/app/api) | Authentication, scores, forecasts, match history, predictions, chat and admin routes |
| [src/lib](src/lib) | Browser requests, server authentication, authorization and runtime access |
| [game.mjs](game.mjs) and [server.mjs](server.mjs) | Shared cricket rules, scoring, event ordering and WebSocket replay |
| [database.mjs](database.mjs) | Database selection, schema initialization and transactions |
| [providers.mjs](providers.mjs) | CricketData caching and Gemini requests |
| [public](public) | Stadium imagery, flags, license and screenshots |

## User flow

```mermaid
flowchart LR
    Home["Public landing page"] --> Check{"Valid server session?"}
    Direct["Dashboard or section link"] --> Check
    Check -->|No| Login["Sign in or create account"]
    Login -->|Success| Check
    Check -->|Yes| View["Requested section"]
    View --> Follow["Follow scores and compare players"]
    View --> Sim["Set up a private match"]
    View --> Fans["Chat, vote or predict an over"]
    View -->|Sign out| Home
    View -->|Session expires| Login
```

The landing page includes public previews. Dashboard sections use URL fragments such as `/#dashboard` and `/#arena`. The browser checks the bearer token with `GET /api/auth/session` before opening a section. New accounts have the fan role. Sessions last 24 hours. Sign-out clears the tab's token and requests server-side revocation.

Public score and demo read endpoints remain accessible. Protected actions check authorization on the server. Admin-only simulation requests return HTTP 401 for missing or invalid sessions and HTTP 403 for fans.

### How the shared match updates

```mermaid
sequenceDiagram
    participant Fan as Browser
    participant API as Next.js API
    participant Game as Shared engine
    participant DB as PostgreSQL
    participant WS as WebSocket hub
    Fan->>API: Submit next-over prediction
    API->>DB: Validate session and store one pick per over
    loop Every 2.5 seconds
        Game->>DB: Commit delivery and settle completed over
        Game->>WS: Publish committed event
        WS-->>Fan: Update scoreboard and rankings
    end
    Fan->>WS: Reconnect with last sequence number
    WS->>DB: Read missed deliveries
    WS-->>Fan: Replay history, then queued events
```

Shared deliveries use increasing sequence numbers across games. Fetch history with `GET /api/matches/demo/balls?since=0` or connect to `/ws?matchId=demo&since=0`. The fixture-specific fan rooms separately poll for updates every 2.5 seconds.

## Technology

| Layer | Tools and purpose |
| --- | --- |
| Application | Next.js 16 App Router, React 19, React DOM, TypeScript and JavaScript ES modules |
| Build and styling | Turbopack, Tailwind CSS 4, custom CSS, Inter Variable and Barlow Condensed through Fontsource |
| UI and icons | Radix Dialog, reusable button variants, Class Variance Authority, clsx, tailwind-merge, Lucide React and flag-icons |
| Motion and charts | Framer Motion, CSS animations, Recharts and react-is |
| Server | Node.js HTTP, Next.js route handlers, native fetch and ws for WebSockets |
| Storage | PostgreSQL with pg, or embedded PostgreSQL with PGlite. SQLite is used for legacy import only |
| Accounts | Node.js crypto with salted scrypt password hashes, random session tokens and SHA-256 token digests |
| Integrations | CricketData current matches and Google Gemini |
| Quality | TypeScript compiler, ESLint with Next.js rules, Prettier, Node.js test runner and Playwright for browser checks |

## Configuration

Keep `.env.local` private. The following settings are optional.

| Variable | Default | Purpose |
| --- | --- | --- |
| `PORT` | `3000` | HTTP and WebSocket port |
| `DATABASE_URL` | Empty | PostgreSQL connection string, including TLS options if required |
| `PGLITE_PATH` | `./.postgres` | Local data directory when no PostgreSQL URL is set |
| `CRICKET_API_KEY` | Empty | [CricketData](https://cricketdata.org/signup.aspx) key for the first page of in-progress matches |
| `CRICKET_REFRESH_SECONDS` | `900` | Minimum time between provider refreshes on demand, with a 15-second floor |
| `GEMINI_API_KEY` | Empty | [Google AI Studio](https://aistudio.google.com/apikey) key for analysis, commentary, moderation and match questions |
| `GEMINI_MODEL` | `gemini-3.1-flash-lite` | Model requested by the provider adapter |

Without a cricket key, the live feed is disabled. Without Gemini, local commentary, basic filtering and supported match questions remain available. When Gemini is enabled, chat text, questions, fixture snapshots and delivery information may be sent to Google. Avoid entering sensitive information.

### Storage and administration

Tables are created on startup. Changing `DATABASE_URL` switches databases. Stop the application before opening the same PGlite directory from another process.

- **Grant admin access** — Verify account ownership, stop the server if using PGlite, and run `npm run admin -- fan@example.com` with the account email. Restart and sign in again. **Simulate next ball** advances the shared game for everyone.
- **Import a legacy snapshot** — Before the first launch against an empty target, stop the server and run `node --env-file=.env.local migrate.mjs`. This copies the original `match.sqlite` data, including accounts and sessions. It leaves the source intact and excludes subsequent PGlite changes.

## Testing

```sh
npm run lint
npm run build
npm test
```

Build before running the tests. The integration suite starts the production server on port `39187` with an isolated in-memory PGlite database. It exercises account access, room isolation, reactions, polls, prediction scoring, permissions, replay and 50 simultaneous WebSocket clients. Provider tests use mock responses.

For a browser check, open `/#dashboard` in a fresh tab, sign in, refresh, sign out from **Profile**, and revisit the dashboard. The signed-out visit should show the login form.

## Production

Run `npm run build` followed by `npm start`. Use one long-lived Node.js process with WebSocket upgrades enabled and persistent storage. The simulation queue, socket hub, presence and provider caches are process-local. Multiple replicas require coordination for scoring, rate limits and event distribution. Plan for TLS, authentication throttling, provider budgets and data retention before public deployment.

---

## 15. License

This project is licensed under the **MIT License**.

---

<p align="center"><strong>Made with ❤️ by Khushi</strong></p>
