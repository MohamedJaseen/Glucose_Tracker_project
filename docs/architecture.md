# Architecture

```mermaid
flowchart LR
  React[React client] -->|same-origin /api proxy| Routes[Express routes]
  Routes --> Controller[Controller]
  Controller --> Service[Service]
  Service --> Repository[Repository]
  Repository --> PostgreSQL[(PostgreSQL)]
  ReportDecorator[Cached report service] -->|cache miss| ReportService[Report service]
  ReportDecorator --> ReportCache[ReportCache port]
  ReportCache --> Redis[(Redis)]
  ReportCache -. unavailable .-> ReportService
  Worker[Reminder worker] --> ReminderQueue[BullMQ queue]
  ReminderQueue --> Redis
  Worker --> ReminderRepository[Reminder repository]
  ReminderRepository --> PostgreSQL
```

Feature APIs follow the layered flow shown above.

**Dependency rule:** domain depends on nothing; services depend on ports; only `container.js` knows concrete classes.

Development uses the Vite `/api` proxy; the Compose stack uses Nginx. Both
proxy `/api` without enabling CORS so API calls and cookies remain same-origin.

## Docker Compose deployment

```mermaid
flowchart LR
  Browser -->|http://localhost:8080| Nginx[Nginx + React static build]
  Nginx -->|same-origin /api proxy| API[Express server, non-root]
  API --> PostgreSQL[(PostgreSQL)]
  Migration[One-shot migrations] --> PostgreSQL
  API -. starts after successful migration .-> Migration
  Nginx -. starts after API is healthy .-> API
```

Compose waits for PostgreSQL health before migrations, for migration success
before starting the API, and for API health before starting Nginx. The local
Compose stack runs in development mode so session cookies work over HTTP on
localhost.

The reports decorator caches report responses per user and report date using
versioned Redis keys with a TTL. Successful reading mutations increment the
user's report version. Redis failures are logged and bypassed in favor of the
report service/database; local deployments without `REDIS_URL` use the null
cache implementation.

The separate BullMQ worker schedules reminders for 20:00 in `APP_TIMEZONE`.
It queries patients with fewer than four readings for the clock's current date
in one aggregate query and logs only a structured reminder event with the
patient ID and date.
