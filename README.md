# Sweety

Sweety is a blood-glucose tracker built with React, Express, and PostgreSQL.
Patients can securely manage daily readings and view daily, month-to-date, and
previous-month summaries.

## Prerequisites

- Node.js 22 or newer and npm
- Docker with Docker Compose

## Run with Docker Compose

The Compose stack is the recommended way to run the complete application:

```sh
docker compose up --build
```

Open [http://localhost:8080](http://localhost:8080). PostgreSQL starts first,
the one-shot migration service waits for its health check, and the API and
Nginx client wait for their dependencies. Redis is used for report caching;
when it is unavailable, the API logs a warning and reads reports from
PostgreSQL. Nginx serves React and proxies `/api` to the API so session cookies
remain same-origin.

The separate BullMQ worker shares Redis with report caching and schedules the
daily reminder at 20:00 in `APP_TIMEZONE`. It logs one `reminder.due` event for
each patient with fewer than four readings today; it sends no email and logs no
reading data. Compose starts the worker automatically.

Compose reads its default settings from `server/.env.example`; an optional
`server/.env` overrides application settings. Compose keeps `NODE_ENV` in
development mode and overrides the database URLs, API port, and allowed origin
for its internal network and `localhost:8080`. To load the documented demo
account after startup:

```sh
docker compose exec server npm run seed
```

Use the demo credentials documented below, or register a new patient account.
Stop the stack with `docker compose down`; the PostgreSQL named volume remains.

Doctor accounts are created only by an operator command; registration never
creates or promotes a doctor. From the repository root, run:

```sh
npm run create-doctor -- --email doctor@example.com --name "Dr Example"
```

The command creates a random temporary password and prints it once. Share it
securely with the doctor. Patients can grant and revoke read-only access from
the dashboard; doctors sign in at the same login page and see their assigned
patients at `/doctor`.

## Run locally with Node.js

For Vite hot reload and a host-run API:

1. Copy `server/.env.example` to `server/.env` and adjust local values if
   needed. In PowerShell:

   ```powershell
   Copy-Item server\.env.example server\.env
   ```

2. Install workspace dependencies:

   ```sh
   npm ci
   ```

3. Start only PostgreSQL and wait for its health check:

   ```sh
   docker compose up -d postgres
   ```

   Compose initializes both `sweety` and `sweety_test` databases.

4. Apply migrations and load repeatable demo data:

   ```sh
   npm run migrate -w server
   npm run seed -w server
   ```

   The seed script creates or refreshes `demo@sweety.test` and ensures readings
   exist for every day of the previous month, plus a varied recent period.

## Development server

Start the API and client together:

```sh
npm run dev
```

The API listens on `http://localhost:5000`; the Vite client listens on
`http://localhost:5173` and proxies `/api` requests to the API, keeping browser
requests same-origin.

To run them separately, start each command in its own terminal:

```sh
# Terminal 1: API
npm run dev -w server
```

```sh
# Terminal 2: React client
npm run dev -w client
```

Optionally, run `npm run worker` in another terminal to start the reminder
worker.

After running the seed command above, sign in with these local demo credentials:

- Email: `demo@sweety.test`
- Password: `SweetyDemo2026!`

These are public local-development credentials; do not use them in production.
You can also register a patient account at `/register`.

## Tests and checks

```sh
npm test
npm run lint
npm run format:check
npm run build
```

Server integration tests use `TEST_DATABASE_URL`; when configured, the test
preparation step migrates the test database and PostgreSQL-backed cases run.
Without it, those integration cases are skipped while unit tests still run.

## Environment

| Variable                   | Required   | Default                 | Description                                                             |
| -------------------------- | ---------- | ----------------------- | ----------------------------------------------------------------------- |
| `NODE_ENV`                 | No         | `development`           | Runtime environment (`development`, `test`, or `production`).           |
| `PORT`                     | No         | `5000`                  | API listening port.                                                     |
| `DATABASE_URL`             | Yes        | —                       | PostgreSQL application database URL.                                    |
| `TEST_DATABASE_URL`        | Yes        | —                       | PostgreSQL test database URL.                                           |
| `SESSION_SECRET`           | Yes        | —                       | Session signing secret; at least 32 characters in production.           |
| `REDIS_URL`                | No         | unset                   | Redis cache connection URL.                                             |
| `REPORT_CACHE_TTL_SECONDS` | No         | `300`                   | Report cache entry lifetime; version counters do not expire.            |
| `RATE_LIMIT_ENABLED`       | No         | `true`                  | Enables API, authentication, and account rate limits.                   |
| `RATE_LIMIT_WINDOW_MS`     | No         | `900000`                | Rate-limit window in milliseconds.                                      |
| `API_RATE_LIMIT_MAX`       | No         | `300`                   | Maximum API requests per IP in the configured window.                   |
| `AUTH_RATE_LIMIT_MAX`      | No         | `10`                    | Maximum login or registration requests per IP in the window.            |
| `ACCOUNT_RATE_LIMIT_MAX`   | No         | `20`                    | Maximum account export/deletion requests per IP in the window.          |
| `TRUST_PROXY_HOPS`         | No         | `0`                     | Trusted proxy hops; set to one for the Compose Nginx reverse proxy.     |
| `APP_ORIGIN`               | Production | `http://localhost:5173` | Allowed Origin for state-changing API requests; required in production. |
| `APP_TIMEZONE`             | No         | `Asia/Kolkata`          | Timezone used to determine today and report dates.                      |
| `VITE_APP_TIMEZONE`        | No         | `Asia/Kolkata`          | Client date-picker timezone; keep aligned with `APP_TIMEZONE`.          |
| `LOG_LEVEL`                | No         | `info`                  | Pino log level.                                                         |
| `BCRYPT_COST`              | No         | `12`                    | bcrypt work factor (use `4` for tests).                                 |

`server/.env.example` contains every application and client environment variable
with local-only placeholder values. Compose reads it directly and optionally
overlays `server/.env`. The client build defaults `VITE_APP_TIMEZONE` to
`Asia/Kolkata`; set that variable in the shell when building if you use a
different timezone. Never commit `server/.env`.

## API summary

- `GET /api/health` — database-backed health check.
- `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`,
  `GET /api/auth/me` — session-based authentication.
- `GET /api/readings?date=YYYY-MM-DD` and paginated `GET /api/readings?page=1&limit=20`,
  `POST /api/readings`,
  `PUT /api/readings/:id`, `DELETE /api/readings/:id` — authenticated,
  owner-scoped reading management.
- `GET /api/reports?date=YYYY-MM-DD` — authenticated daily, month-to-date, and
  previous-month statistics.
- `GET /api/reports/trend?month=YYYY-MM` — authenticated slot-level readings
  used by the monthly trend chart.
- `GET /api/account/export`, `DELETE /api/account` — authenticated data export
  and password-confirmed account deletion.

See [docs/api.md](./docs/api.md) for request/response details,
[docs/rbac.md](./docs/rbac.md) for access rules, and
[docs/business-rules.md](./docs/business-rules.md) for the TC-001–TC-020 test
audit. See [docs/security.md](./docs/security.md) for security controls and
production deployment notes.

## Screenshots

These screenshots show the main patient and doctor screens. They use
representative synthetic fixture responses for visual preview and contain no
real patient data.

### Authentication

![Sweety sign-in page](./docs/screenshots/login.png)

![Sweety registration page](./docs/screenshots/register.png)

### Patient dashboard

![Sweety dashboard with readings, report cards, and monthly trend](./docs/screenshots/dashboard.png)

![Sweety dashboard with empty readings and report states](./docs/screenshots/empty-state.png)

### Account

![Sweety account export and deletion page](./docs/screenshots/account.png)

### Doctor view

![Sweety doctor view with a shared patient's readings and reports](./docs/screenshots/doctor.png)

## Notes

### Assumptions

- “Today” is evaluated in `APP_TIMEZONE`.
- The four-per-day reading limit is checked before the duplicate-slot check.
- Report dates cannot be in the future.
- Authentication uses an HttpOnly, SameSite=Lax session cookie. State-changing
  requests are protected with an Origin check; no cross-origin API is enabled.

### Potential improvements

- Add session refresh and additional session hardening.
- Support a per-user timezone.
- Add CSV export.
- Add abnormal-value warnings that are informational and clearly non-diagnostic.
