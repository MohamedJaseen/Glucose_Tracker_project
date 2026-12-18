# Security notes

## Threats and controls

| Threat                                | Controls in this project                                                                                                                                                                 |
| ------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Unauthorized account access           | bcrypt password hashes, opaque PostgreSQL sessions, session regeneration on login, database-backed user reload on protected requests, and secure/HttpOnly/SameSite=Lax cookies.          |
| Cross-site request forgery            | Same-origin deployment, `Origin` allowlisting for state-changing API requests, and no CORS configuration.                                                                                |
| Mass assignment and malformed input   | Strict Zod request objects reject unknown fields; all mutation requests require `application/json`; domain validation remains authoritative.                                             |
| Brute-force requests                  | Configurable API, login/register, and account rate limits with standard `429` envelopes.                                                                                                 |
| Cross-user data access                | User IDs come from the authenticated principal; repository queries are user-scoped; missing and non-owned resources return the same `404`.                                               |
| Reading-cap races and SQL injection   | Parameterized SQL; transaction-scoped per-user/day advisory locks; unique and check constraints as backstops.                                                                            |
| Sensitive error disclosure            | Unexpected failures return a generic `500`; detailed errors remain in server logs; logger redaction covers cookies, authorization headers, passwords, and tokens.                        |
| Script injection and referrer leakage | Explicit same-origin CSP, `Referrer-Policy: no-referrer`, and an ESLint prohibition on `dangerouslySetInnerHTML`.                                                                        |
| Audit event tampering                 | Audit records are append-only and a database trigger rejects row updates and deletes. Failed-login email identifiers are stored as keyed HMAC-SHA-256 hashes, never raw email addresses. |
| Loss of user control over data        | Authenticated JSON export and password-confirmed account deletion remove the user's readings and sessions.                                                                               |

Audit records contain only event/action identifiers, resource identifiers,
network metadata, timestamps, and an email hash for failed login events. They
never contain passwords, tokens, request bodies, or glucose values. Audit write
failures are logged as warnings and do not fail the user's request.

## Retention

Readings are retained until the account owner deletes them. The audit retention
policy is 12 months. The application does not expose audit deletion; privileged
off-application retention/archival operations must enforce the 12-month period.
The append-only trigger is an application control, not a substitute for an
approved retention and archival process.

## Not implemented

- Password reset
- Email verification
- Multi-factor authentication (MFA)
- Device/session management UI
- Refresh-token rotation (the application uses server-side sessions instead)

## Production deployment

- Terminate traffic over HTTPS/TLS and enable HSTS only for production HTTPS
  origins.
- Set `TRUST_PROXY_HOPS` to the exact number of trusted reverse proxies (Compose
  uses one Nginx hop) so per-IP limits use the client address rather than
  treating every proxied request as one IP.
- Use database-host or encrypted-volume encryption at rest and encrypted
  backups; protect database connection strings and session secrets with a
  production secret manager.
- Run dependency scanning (`npm audit`) in CI and resolve material findings
  before release.
- Configure and monitor privileged access to database backups, audit retention,
  and operational logs.

These are technical controls and operational recommendations; they do not
constitute regulatory compliance or a compliance certification.
