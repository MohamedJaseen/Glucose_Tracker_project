# Decisions

- Use an npm-workspaces monorepo with a JavaScript React client and an Express 5 API.
- Use PostgreSQL directly through `pg`; migrations are managed by node-pg-migrate, with `citext` enabled in the baseline migration.
- Keep HTTP request/response concerns in Express and centralize error envelopes; unexpected failures return a generic message while details stay in server logs.
- Use same-origin development requests through the Vite `/api` proxy; no CORS middleware is configured.
- Apply a conservative in-memory API rate limit and return rate-limit failures using the standard error envelope.
- Keep dependencies wired through the single `src/container.js` composition root; avoid a dependency-injection framework.
- Run PostgreSQL 17 in Docker Compose and create separate `sweety` and `sweety_test` databases.
- "Today" is judged in `APP_TIMEZONE`.
- Report dates cannot be in the future.
- The 4-per-day check runs before the slot-duplicate check.
