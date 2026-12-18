# Roles and access control

## Account roles

Newly registered accounts always receive the `patient` role. Registration
rejects unknown fields, including a client-supplied role, and there is no
public doctor-registration or promotion endpoint. Create doctor accounts only from a trusted operator
terminal:

```sh
npm run create-doctor -- --email doctor@example.com --name "Dr Example"
```

The command refuses to overwrite an existing account, creates a doctor with a
cryptographically generated temporary password, and prints that password once
for the operator to deliver securely. An existing patient account cannot be
promoted by the command.

## Access rules

`accessPolicy.js` is the single role policy and denies unknown roles or actions
by default. It grants patients access to their own readings, reports, and
doctor-sharing controls. Doctors can list patients who have granted access and
read those patients' readings and reports. Doctors have no reading write
permission; patients cannot call doctor endpoints.

Patient sharing:

| Method   | Path              | Role    | Behavior                                                                                                  |
| -------- | ----------------- | ------- | --------------------------------------------------------------------------------------------------------- |
| `POST`   | `/api/access`     | Patient | Accepts `{ "doctorEmail" }`. Always returns the same generic message, even when no doctor account exists. |
| `GET`    | `/api/access`     | Patient | Lists the patient's active doctor grants.                                                                 |
| `DELETE` | `/api/access/:id` | Patient | Revokes only that patient's active grant by setting `revoked_at`; otherwise returns 404.                  |

Doctor reads:

| Method | Path                                                       | Role   | Behavior                                          |
| ------ | ---------------------------------------------------------- | ------ | ------------------------------------------------- |
| `GET`  | `/api/doctor/patients`                                     | Doctor | Lists active patient grants.                      |
| `GET`  | `/api/doctor/patients/:patientId/readings?date=YYYY-MM-DD` | Doctor | Reads the assigned patient's readings for a date. |
| `GET`  | `/api/doctor/patients/:patientId/reports?date=YYYY-MM-DD`  | Doctor | Reads the assigned patient's report.              |

Doctors must have an active grant for the requested patient. Missing, revoked,
or unassigned relationships return `404 Patient not found.` to avoid exposing
patient existence. Revoking a grant immediately removes the patient from the
doctor's list and blocks subsequent reads. Re-granting creates a new history
row; prior grants remain revoked.

`doctor_access` stores `granted_at` and `revoked_at`; a partial unique index
allows only one active grant for a patient/doctor pair while preserving
revocation history. User deletion cascades to associated grants.

## Authentication

Protected routes use `requireAuth`, which reads the session user ID and reloads
that user from PostgreSQL on each request. It attaches only `{ id, role }` to
`req.user`; missing sessions and deleted users receive `401`. Authorization
decisions are centralized in `accessPolicy.js`; denied role/action pairs return
`403`.
