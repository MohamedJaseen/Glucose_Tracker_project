# Sweety

Sweety is a blood-glucose tracking application. This repository currently contains the Level 0 project foundation; readings, reports, and authentication are not implemented.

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

## Test

- `npm test` runs server and client tests.
- `npm run lint` checks JavaScript.
- `npm run build` creates the client production bundle.

## Environment

| Variable            | Required   | Default        | Description                                                  |
| ------------------- | ---------- | -------------- | ------------------------------------------------------------ |
| `NODE_ENV`          | No         | `development`  | Runtime environment                                          |
| `PORT`              | No         | `5000`         | API listening port                                           |
| `DATABASE_URL`      | Yes        | —              | PostgreSQL application database URL                          |
| `TEST_DATABASE_URL` | Yes        | —              | PostgreSQL test database URL                                 |
| `SESSION_SECRET`    | Production | —              | Session signing secret; at least 32 characters in production |
| `APP_TIMEZONE`      | No         | `Asia/Kolkata` | Application timezone                                         |
| `LOG_LEVEL`         | No         | `info`         | Pino log level                                               |
| `BCRYPT_COST`       | No         | `12`           | Password hashing cost reserved for a later level             |

## Notes

Assumptions and future improvements will be recorded here as the project grows.
