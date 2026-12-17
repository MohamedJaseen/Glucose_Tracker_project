# Decisions

- Use an npm-workspaces monorepo with a JavaScript React client and an Express 5 API.
- Use PostgreSQL directly through `pg`; migrations are managed by node-pg-migrate, with `citext` enabled in the baseline migration.
- Keep HTTP request/response concerns in Express and centralize error envelopes; unexpected failures return a generic message while details stay in server logs.
- Use same-origin development requests through the Vite `/api` proxy; no CORS middleware is configured.
- Apply a conservative in-memory API rate limit and return rate-limit failures using the standard error envelope.
- Use opaque PostgreSQL-backed sessions, patient-only registration, bcrypt password hashes, and an explicit application-origin allowlist for state-changing requests.
- In production, require `APP_ORIGIN` to be configured and mark session cookies secure; local development allows the Vite origin at `http://localhost:5173`.
- Serialize reading create/update validation by user and date with a PostgreSQL transaction advisory lock; retain unique and check constraints as race-safety backstops.
- Order daily readings using the product slot order, rather than lexical slot text order.
- Calculate report date ranges with string-only Gregorian calendar arithmetic and fetch all three period aggregates in one user-scoped SQL query.
- Keep dependencies wired through the single `src/container.js` composition root; avoid a dependency-injection framework.
- Run PostgreSQL 17 in Docker Compose and create separate `sweety` and `sweety_test` databases.
- "Today" is judged in `APP_TIMEZONE`.
- Report dates cannot be in the future.
- The 4-per-day check runs before the slot-duplicate check.
