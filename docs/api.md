# Authentication API

All responses use the standard `{ "error": { "code", "message", "field"? } }` envelope for errors. Authentication uses an opaque, PostgreSQL-backed session cookie; the session identifier is never returned in a JSON body.

| Method | Path                 | Behavior                                                                                                                       |
| ------ | -------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `POST` | `/api/auth/register` | Creates a patient account and returns `201 { "user": { "id", "name", "email", "role", "createdAt" } }`. Role input is ignored. |
| `POST` | `/api/auth/login`    | Authenticates credentials, regenerates the session, sets an HTTP-only cookie, and returns the user.                            |
| `POST` | `/api/auth/logout`   | Destroys the current session, clears its cookie, and returns `204`.                                                            |
| `GET`  | `/api/auth/me`       | Returns the current authenticated user or `401`.                                                                               |

Registration and login require an email and password. Passwords must be between 8 and 72 UTF-8 bytes. Registration also requires a name. Unknown email and incorrect password both return `401` with `Invalid email or password.`. Login and registration have a per-process limit of 10 requests per 15 minutes. State-changing requests must include an `Origin` matching `APP_ORIGIN`.
