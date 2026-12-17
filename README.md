# Sweety

Sweety is a blood-glucose tracking application. The project currently includes its foundation, patient account authentication, daily glucose-reading management, and date-based reports.

## Prerequisites

- Node.js 22 or newer and npm
- Docker Compose

## Setup

1. Copy `server/.env.example` to `server/.env` and adjust local values if needed.
2. Start PostgreSQL with `docker compose up -d`.
3. Install dependencies with `npm ci`.
4. Apply migrations with `npm run migrate -w server`.

## Run

Run the API and web client together with `npm run dev`. The API listens on port 5000 and the client on port 5173. The web client proxies `/api` requests to the API, keeping browser requests same-origin.

Open `/register` to create a patient account, then `/login` to sign in. The authenticated dashboard at `/dashboard` lets patients manage readings for a selected day and view daily, month-to-date, and previous-month summaries.

## Test

- `npm test` prepares the test database when `TEST_DATABASE_URL` is configured, then runs server and client tests. PostgreSQL-backed integration tests are skipped if it is not configured.
- `npm run lint` checks JavaScript.
- `npm run build` creates the client production bundle.

## Environment

| Variable            | Required   | Default                 | Description                                                   |
| ------------------- | ---------- | ----------------------- | ------------------------------------------------------------- |
| `NODE_ENV`          | No         | `development`           | Runtime environment                                           |
| `PORT`              | No         | `5000`                  | API listening port                                            |
| `DATABASE_URL`      | Yes        | —                       | PostgreSQL application database URL                           |
| `TEST_DATABASE_URL` | Yes        | —                       | PostgreSQL test database URL                                  |
| `SESSION_SECRET`    | Yes        | —                       | Session signing secret; at least 32 characters in production  |
| `APP_ORIGIN`        | Production | `http://localhost:5173` | Allowed origin for state-changing API requests                |
| `APP_TIMEZONE`      | No         | `Asia/Kolkata`          | Application timezone                                          |
| `VITE_APP_TIMEZONE` | No         | `Asia/Kolkata`          | Client date-picker timezone; keep aligned with `APP_TIMEZONE` |
| `LOG_LEVEL`         | No         | `info`                  | Pino log level                                                |
| `BCRYPT_COST`       | No         | `12`                    | bcrypt password-hashing cost                                  |

## Notes

Business rule identifiers and their test case mapping are documented in [docs/business-rules.md](./docs/business-rules.md).
