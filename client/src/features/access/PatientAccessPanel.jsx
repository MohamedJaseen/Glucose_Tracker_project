import { useState } from "react";
import { Alert } from "../../components/ui/Alert.jsx";
import { Button } from "../../components/ui/Button.jsx";
import { Input } from "../../components/ui/Input.jsx";
import { Spinner } from "../../components/ui/Spinner.jsx";
import {
  useGrantDoctorAccess,
  usePatientAccess,
  useRevokeDoctorAccess,
} from "./accessHooks.js";

export function PatientAccessPanel() {
  const [doctorEmail, setDoctorEmail] = useState("");
  const access = usePatientAccess();
  const grant = useGrantDoctorAccess();
  const revoke = useRevokeDoctorAccess();

  function submit(event) {
    event.preventDefault();
    grant.mutate(doctorEmail, {
      onSuccess: () => setDoctorEmail(""),
    });
  }

  return (
    <section
      className="content-card access-panel"
      aria-labelledby="access-title"
    >
      <div className="section-heading">
        <div>
          <p className="eyebrow">Shared care</p>
          <h2 id="access-title">Doctor access</h2>
        </div>
      </div>
      <p className="intro">
        Share read-only access to your readings and reports with a Sweety
        doctor. You can revoke access at any time.
      </p>
      <form className="access-panel__form" onSubmit={submit}>
        <Input
          id="doctor-email"
          label="Doctor’s email"
          type="email"
          autoComplete="email"
          required
          value={doctorEmail}
          onChange={(event) => {
            setDoctorEmail(event.target.value);
            grant.reset();
          }}
        />
        <Button type="submit" disabled={grant.isPending}>
          {grant.isPending ? "Sharing…" : "Share access"}
        </Button>
      </form>
      {grant.isSuccess && <Alert variant="success">{grant.data.message}</Alert>}
      {grant.isError && <Alert>{grant.error.message}</Alert>}
      {access.isPending ? (
        <Spinner label="Loading doctor access" />
      ) : access.isError ? (
        <Alert>We couldn’t load your doctor access.</Alert>
      ) : access.data.length === 0 ? (
        <p className="access-panel__empty">No doctors currently have access.</p>
      ) : (
        <ul className="access-list">
          {access.data.map((entry) => (
            <li className="access-list__item" key={entry.id}>
              <span>
                <strong>{entry.doctor_name}</strong>
                <span className="access-list__email">{entry.doctor_email}</span>
              </span>
              <Button
                variant="secondary"
                disabled={revoke.isPending}
                onClick={() => {
                  if (
                    window.confirm(`Revoke access for ${entry.doctor_name}?`)
                  ) {
                    revoke.mutate(entry.id);
                  }
                }}
              >
                Revoke
              </Button>
            </li>
          ))}
        </ul>
      )}
      {revoke.isError && <Alert>{revoke.error.message}</Alert>}
    </section>
  );
}
