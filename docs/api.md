# Authentication API

All responses use the standard `{ "error": { "code", "message", "field"? } }` envelope for errors. Authentication uses an opaque, PostgreSQL-backed session cookie; the session identifier is never returned in a JSON body.

| Method | Path                 | Behavior                                                                                                                       |
| ------ | -------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `POST` | `/api/auth/register` | Creates a patient account and returns `201 { "user": { "id", "name", "email", "role", "createdAt" } }`. Role input is ignored. |
| `POST` | `/api/auth/login`    | Authenticates credentials, regenerates the session, sets an HTTP-only cookie, and returns the user.                            |
| `POST` | `/api/auth/logout`   | Destroys the current session, clears its cookie, and returns `204`.                                                            |
| `GET`  | `/api/auth/me`       | Returns the current authenticated user or `401`.                                                                               |

Registration and login require an email and password. Passwords must be between 8 and 72 UTF-8 bytes. Registration also requires a name. Unknown email and incorrect password both return `401` with `Invalid email or password.`. Login and registration have a per-process limit of 10 requests per 15 minutes. State-changing requests must include an `Origin` matching `APP_ORIGIN`.

## Readings

Every reading endpoint requires an authenticated session. The server always takes the owner ID from the authenticated user; any client-provided `user_id` is ignored.

| Method   | Path                            | Behavior                                                                                                                                                                                                   |
| -------- | ------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `POST`   | `/api/readings`                 | Creates `{ "reading_date", "slot", "value" }`; returns `201 { "reading": ... }`.                                                                                                                           |
| `PUT`    | `/api/readings/:id`             | Replaces the date, slot, and value of an owned reading; returns `200 { "reading": ... }`.                                                                                                                  |
| `DELETE` | `/api/readings/:id`             | Deletes an owned reading; returns `204`.                                                                                                                                                                   |
| `GET`    | `/api/readings?date=YYYY-MM-DD` | Lists that user's readings for the date, ordered morning fasting, after breakfast, after lunch, after dinner.                                                                                              |
| `GET`    | `/api/readings?page=1&limit=20` | When `date` is omitted, returns a user-scoped page newest-first as `{ "data": [], "page": 1, "limit": 20, "total": 0, "totalPages": 0 }`. `page` starts at 1; `limit` defaults to 20 and is capped at 100. |

Dates must be real `YYYY-MM-DD` calendar dates and cannot be in the future in `APP_TIMEZONE`. Values must be whole numbers from 40 to 600 mg/dl inclusive. Each user may record at most one reading per slot and four readings per date. Updates exclude their own reading from the count and duplicate-slot checks. An ID that is missing or owned by another user returns `404 Reading not found.`.

## Reports

`GET /api/reports?date=YYYY-MM-DD` requires authentication. The date is optional and defaults to `Clock.today()`; invalid dates return `400`, and future dates return `400` with `Date cannot be in the future.`. The response includes daily, month-to-date, and complete previous-month ranges and aggregates, plus daily readings with human-readable slot labels. Empty periods have `count: 0` and `null` highest, lowest, and average values.

`GET /api/reports/trend?month=YYYY-MM` requires authentication and returns
the selected month's readings for the current user as
`{ "month": "YYYY-MM", "readings": [{ "date", "slot", "value" }] }`.
The month defaults to the current application month; invalid month values
return `400`.

## Doctor access

Doctor accounts are created only with the operator command
`npm run create-doctor -- --email <email> --name <name>`. Public
registration always creates a patient and ignores role input.

Patient sharing endpoints require the patient role:

| Method   | Path              | Behavior                                                                                       |
| -------- | ----------------- | ---------------------------------------------------------------------------------------------- |
| `POST`   | `/api/access`     | Accepts `{ "doctorEmail" }`; returns the same generic response whether or not a doctor exists. |
| `GET`    | `/api/access`     | Lists active doctors with access to the current patient.                                       |
| `DELETE` | `/api/access/:id` | Revokes the current patient's grant; returns `204` or `404`.                                   |

Doctor endpoints require the doctor role:

| Method | Path                                                       | Behavior                             |
| ------ | ---------------------------------------------------------- | ------------------------------------ |
| `GET`  | `/api/doctor/patients`                                     | Lists patients with an active grant. |
| `GET`  | `/api/doctor/patients/:patientId/readings?date=YYYY-MM-DD` | Reads that patient's readings.       |
| `GET`  | `/api/doctor/patients/:patientId/reports?date=YYYY-MM-DD`  | Reads that patient's report.         |

Patients receive `403` for doctor endpoints; doctors receive `403` for patient
access-management, reading, and report endpoints. A doctor without an active
grant receives `404 Patient not found.` for patient-specific reads. Doctors
cannot create, update, or delete readings.
