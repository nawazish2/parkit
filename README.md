# ParkIt

Real-time urban parking reservation, bay-level occupancy tracking, and cryptographic gate check-in platform built with TypeScript, Node.js, Express, Sequelize, Socket.io, React 19, TanStack Query, and Leaflet.

Drivers discover approved garages on an interactive map, inspect multi-level floor plans with live WebSocket bay state, lock a specific bay for a bounded 5-minute checkout hold, pay via Razorpay (or local HMAC-signed sandbox mode), and scan an HMAC-SHA256 signed QR gate pass at the barrier. Lot operators verify passes at the gate, monitor live occupancy and revenue, and toggle bay maintenance. Platform admins review and approve submitted garages.

## Architecture overview

```mermaid
flowchart LR
    Browser["React 19 + Vite + Leaflet Client"]
    API["Express + TypeScript API"]
    WS["Socket.io Server"]
    Sweeper["Hold TTL Sweeper (15s)"]
    DB[("MySQL 8 / TiDB / SQLite")]
    Redis[("Redis Pub/Sub Adapter")]
    RZP["Razorpay Orders + Webhooks"]

    Browser -- "REST + Access JWT + Refresh Cookie" --> API
    Browser -- "WebSocket Rooms (lot_*, owner_*)" --> WS
    API --> DB
    API --> RZP
    RZP -- "Raw-Body HMAC Webhook" --> API
    API -- "Bay + Revenue Events" --> WS
    Sweeper -- "Expire Stale Holds" --> DB
    Sweeper -- "Release Bay Events" --> WS
    WS <--> Redis
```

## Booking finite state machine

ParkIt models bay availability through time-interval overlap queries (`existing.start < requested.end AND existing.end > requested.start`) rather than a mutable boolean flag. Multiple drivers can book the same bay for non-overlapping windows on the same day, while overlapping holds are serialized per bay inside a database transaction (`SELECT ... FOR UPDATE` on MySQL plus an in-process slot mutex for single-writer engines).

```mermaid
stateDiagram-v2
    [*] --> HELD: POST /api/bookings (5m TTL + Idempotency-Key)
    HELD --> CONFIRMED: Verified payment or Razorpay webhook
    HELD --> EXPIRED: Hold TTL sweeper (15s interval)
    HELD --> CANCELLED: Driver abandons or cancels checkout
    CONFIRMED --> CHECKED_IN: POST /api/gate/check-in (HMAC QR scan)
    CONFIRMED --> CANCELLED: Driver, owner, or admin cancel (policy refund)
    CHECKED_IN --> COMPLETED: POST /api/gate/check-out or PUT /complete
    COMPLETED --> [*]
    CANCELLED --> [*]
    EXPIRED --> [*]
```

## Core engineering decisions

| Problem | Implementation |
| --- | --- |
| Double-booking under burst concurrency | Per-slot serialization mutex combined with transactional row locking (`FOR UPDATE` on MySQL) and composite index `(slotId, status, startTime, endTime)`. Verified by a 20-way parallel Vitest race test (exactly 1 `201 Created`, 19 `409 Conflict`). |
| Abandoned checkout ghost locks | New bookings enter `HELD` with a `holdExpiresAt` deadline (`HOLD_TTL_MINUTES`, default 5). A background sweeper expires stale holds every 15 seconds and broadcasts bay release events over Socket.io. |
| Payment tampering and replay | Every payment order is stored in a `payments` ledger with unique `providerOrderId` and `providerPaymentId`. Verification enforces `crypto.timingSafeEqual` HMAC checks for both live Razorpay signatures and opt-in `ALLOW_MOCK_PAYMENTS` local mode, plus a raw-body `POST /api/payment/webhook` endpoint. |
| Forgeable QR tickets | Gate passes are compact signed tokens (`PKT.<base64url>.<hmac-sha256>`) verified with constant-time comparison at `POST /api/gate/verify`, `/check-in`, and `/check-out`. QR SVGs are rendered client-side rather than storing base64 PNGs in SQL. |
| Auth token lifecycle | Short-lived access JWTs (15m) paired with HTTP-only rotating refresh cookies stored as SHA-256 hashes in `refresh_tokens` with `familyId` reuse detection. Replaying an already-rotated token immediately revokes the entire token family. |
| Schema migrations | Versioned Umzug SQL migrations (`001_initial_schema`, `002_refresh_token_family`) tracked in `SequelizeMeta` with `db:migrate`, `db:migrate:status`, and `db:migrate:down` scripts. |
| Observability | Prometheus exposition metrics at `GET /api/metrics` (`parkit_http_requests_total`, `parkit_http_request_duration_seconds`, `parkit_booking_transitions_total`, `parkit_websocket_connections`) plus Pino structured JSON logs with request correlation IDs. |
| Real-time tenant isolation | Public `lot_<id>` rooms broadcast anonymous bay state (`AVAILABLE`, `HELD`, `BOOKED`, `MAINTENANCE`) without leaking driver identities. Private `owner_<id>` revenue and gate rooms require a valid JWT on the Socket.io handshake. |
| Horizontal WebSocket scaling | Optional `@socket.io/redis-adapter` activates automatically when `REDIS_URL` is configured, allowing multiple API replicas to fan out bay updates. |
| Revenue accounting accuracy | Completing a session transitions status to `COMPLETED` (never `CANCELLED`), and owner/admin dashboards aggregate revenue in SQL across `CONFIRMED`, `CHECKED_IN`, and `COMPLETED` bookings. |

## Repository layout

```text
parkit/
├── client/                  # React 19, TypeScript, Vite, Tailwind CSS, Leaflet, TanStack Query
│   ├── public/images/       # Architectural photography assets
│   ├── src/
│   │   ├── api/             # Axios instance with single-flight 401 refresh interceptor
│   │   ├── components/      # SignageNavbar, ParkingMap, FloorPlanGrid, StatusPill, ProtectedRoute
│   │   ├── context/         # AuthContext with synchronous hydration
│   │   ├── hooks/           # useLotSocket (ref-stabilized Socket.io hook)
│   │   ├── pages/           # Landing, Search, LotDetail, MyBookings, Profile, OwnerDashboard, AdminDashboard
│   │   └── utils/           # UTC ISO time helpers and API error extractor
│   ├── Dockerfile           # Multi-stage Nginx SPA + reverse proxy container
│   └── nginx.conf
├── server/                  # Node.js, Express, TypeScript, Sequelize, Socket.io, Zod, Pino
│   ├── src/
│   │   ├── config/          # Zod env validation, MySQL/SQLite DB setup, deterministic demo seed
│   │   ├── controllers/     # Thin HTTP handlers for auth, lots, slots, bookings, payments, gate, owner, admin
│   │   ├── errors/          # Typed AppError classes and sanitized errorHandler
│   │   ├── lib/             # Pino logger, HMAC QR signer, hold TTL sweeper
│   │   ├── middleware/      # verifyToken (401), requireRole, Zod validate
│   │   ├── models/          # User, RefreshToken, ParkingLot, Slot, Booking, Payment
│   │   ├── routes/          # Modular Express routers with rate limits
│   │   ├── services/        # Auth, lot geospatial search, booking concurrency engine, payments, gate
│   │   ├── socket/          # Authenticated Socket.io server with optional Redis adapter
│   │   └── __tests__/       # Vitest + Supertest integration and 20-way concurrency test suite
│   └── Dockerfile
├── .github/workflows/ci.yml # Automated server tests + client lint/build CI
├── docker-compose.yml       # Local MySQL 8 + Redis 7 + Server + Client stack
└── render.yaml              # Render deployment blueprint
```

## Quickstart (local development)

ParkIt runs locally with zero external database setup by defaulting to a local SQLite database (`sqlite:./parkit.dev.sqlite`) and auto-seeding 12 approved Indian metro hubs, 2 pending review lots, and realistic bookings when `AUTO_SEED_DEMO=true`.

### 1. Start the backend

```bash
cd server
cp .env.example .env
npm install
npm run dev
```

The API listens on `http://localhost:5001` with a health check at `GET /api/health`.

### 2. Start the frontend

```bash
cd client
cp .env.example .env
npm install
npm run dev
```

Open `http://localhost:5173`.

### Demo credentials

| Role | Email | Password | Route |
| --- | --- | --- | --- |
| Driver | `driver@demo.com` | `demo1234` | `/search`, `/bookings`, `/profile` |
| Lot Owner | `owner@demo.com` | `demo1234` | `/owner` |
| Platform Admin | `admin@demo.com` | `demo1234` | `/admin` |

## Running with Docker Compose (MySQL 8 + Redis 7)

To test the full production topology with MySQL 8 row-level locking and the Socket.io Redis adapter:

```bash
docker compose up --build
```

The app is served at `http://localhost:8080` through Nginx, proxying `/api` and `/socket.io` to the API container.

## Verification, tests, and load benchmarks

Run the backend typecheck, migrations, 14-test integration suite, and 50-way load benchmark:

```bash
cd server
npm run typecheck
npm run db:migrate
npm test
npm run bench
npm run build
```

Run against a live server with [k6](https://k6.io/):

```bash
k6 run k6/booking-concurrency.js
```

Run frontend linting, TypeScript checks, and production bundling:

```bash
cd client
npm run lint
npm run build
```

### Measured local benchmark (`npm run bench`, SQLite in-memory, Node 26)

| Scenario | Requests | Result | Throughput | p50 | p95 | p99 |
| --- | --- | --- | --- | --- | --- | --- |
| 50-way single-bay contention burst | 50 parallel | 1 `201`, 49 `409`, 0 double bookings | 72.8 ms wall | 44.9 ms | 67.9 ms | 70.4 ms |
| Geospatial search + floor-plan reads | 200 (10 workers) | 200 `200 OK`, 0 failures | 1,074 req/s | 9.1 ms | 12.3 ms | 15.4 ms |
| HMAC-SHA256 QR gate verifications | 100 (10 workers) | 100 `200 OK`, 0 failures | 1,603 req/s | 6.0 ms | 8.3 ms | 9.3 ms |

### What the integration suite verifies (14 tests, CI runs on both SQLite and MySQL 8.4)

1. Public signup blocks `admin` role elevation.
2. Prefix-spoofed CORS origins are rejected against the exact `Set` allowlist.
3. Expired or malformed JWTs return `401 Unauthorized` (never `403`).
4. Refresh token rotation issues a new token and revokes the previous token on logout.
5. Replaying a rotated refresh token triggers family reuse detection and revokes the entire token family.
6. Bookings enforce lot-to-slot ownership and block unapproved pending lots.
7. Non-overlapping time windows on the same bay succeed on the same day.
8. 20 concurrent overlapping booking requests against one bay yield exactly 1 `201` and 19 `409` responses.
9. `Idempotency-Key` replays return the original hold safely, and `sweepExpiredHolds()` transitions expired holds to `EXPIRED`.
10. Forged `order_demo_` payment payloads fail, while valid HMAC signatures and raw-body Razorpay webhooks confirm holds atomically.
11. Tampered QR tokens fail constant-time verification; valid passes transition `CONFIRMED -> CHECKED_IN -> COMPLETED` while preserving revenue.
12. Lot owners can cancel bookings with refund accounting intact.
13. Umzug schema migrations execute with zero pending migrations in `SequelizeMeta`.
14. `/api/health` confirms DB connectivity and `/api/metrics` serves Prometheus exposition metrics.
