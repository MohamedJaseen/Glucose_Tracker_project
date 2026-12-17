# Roles and access control

Newly registered accounts always receive the `patient` role. The registration API discards any client-supplied role; role is constrained in PostgreSQL to `patient` or `doctor`.

Protected routes use `requireAuth`, which reads the session user ID and reloads that user from PostgreSQL on each request. It attaches only `{ id, role }` to `req.user`; missing sessions and deleted users receive `401`. Doctor-specific permissions are not implemented yet.
