# Architecture

```mermaid
flowchart LR
  React[React client] -->|same-origin /api proxy| Routes[Express routes]
  Routes --> Controller[Controller]
  Controller --> Service[Service]
  Service --> Repository[Repository]
  Repository --> PostgreSQL[(PostgreSQL)]
```

The current Level 0 API has a health route and is intentionally small. As features are introduced, dependencies will follow the flow shown above.

**Dependency rule:** domain depends on nothing; services depend on ports; only `container.js` knows concrete classes.

The client uses the Vite `/api` proxy instead of CORS so API calls and cookies remain same-origin.
