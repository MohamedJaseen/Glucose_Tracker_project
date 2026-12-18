import { useEffect, useState } from "react";
import { Link, Navigate, useNavigate } from "react-router";
import { ApiError } from "../../api/httpClient.js";
import { Alert } from "../../components/ui/Alert.jsx";
import { Button } from "../../components/ui/Button.jsx";
import { Input } from "../../components/ui/Input.jsx";
import { Spinner } from "../../components/ui/Spinner.jsx";
import { todayInAppTimezone } from "../../lib/date.js";
import { useLogout } from "../auth/authHooks.js";
import { ReportCards } from "../reports/ReportCards.jsx";
import {
  useDoctorPatients,
  useDoctorPatientReadings,
  useDoctorPatientReport,
} from "./accessHooks.js";

export function DoctorPage({ user }) {
  const navigate = useNavigate();
  const [selectedPatientId, setSelectedPatientId] = useState("");
  const [date, setDate] = useState(todayInAppTimezone);
  const patients = useDoctorPatients();
  const selectedPatient = patients.data?.find(
    (patient) => patient.id === selectedPatientId,
  );
  const patientId = selectedPatient?.id ?? patients.data?.[0]?.id ?? "";
  const readings = useDoctorPatientReadings(patientId, date);
  const report = useDoctorPatientReport(patientId, date);
  const logout = useLogout();

  useEffect(() => {
    if (logout.isSuccess) navigate("/login", { replace: true });
  }, [logout.isSuccess, navigate]);

  if (
    [patients.error, readings.error, report.error].some(
      (error) => error instanceof ApiError && error.code === "UNAUTHORIZED",
    )
  ) {
    return (
      <Navigate
        to="/login"
        replace
        state={{ notice: "Your session has expired." }}
      />
    );
  }

  return (
    <div className="dashboard">
      <header className="topbar">
        <span className="brand">
          <span className="brand__icon" aria-hidden="true">
            s
          </span>
          Sweety
        </span>
        <div className="topbar__account">
          <span className="topbar__greeting">
            Doctor <strong>{user.name}</strong>
          </span>
          <Link to="/account">Account</Link>
          <Button
            variant="quiet"
            disabled={logout.isPending}
            onClick={() => logout.mutate()}
          >
            Sign out
          </Button>
        </div>
      </header>
      <main className="dashboard__main">
        <section className="dashboard-hero">
          <div>
            <p className="eyebrow">Read-only care view</p>
            <h1>Your patients</h1>
            <p className="intro">
              Review readings and reports shared with you by patients.
            </p>
          </div>
          <div className="date-picker">
            <Input
              id="doctor-selected-date"
              label="Choose a day"
              type="date"
              max={todayInAppTimezone()}
              value={date}
              onChange={(event) => {
                if (event.target.value) setDate(event.target.value);
              }}
            />
          </div>
        </section>

        {patients.isPending ? (
          <Spinner label="Loading your patients" />
        ) : patients.isError ? (
          <Alert>We couldn’t load your patients.</Alert>
        ) : patients.data.length === 0 ? (
          <section className="content-card">
            <h2>No patients have shared access</h2>
            <p className="intro">
              Patients will appear here after they share access with your
              account.
            </p>
          </section>
        ) : (
          <>
            <section className="content-card doctor-patient-picker">
              <label className="field__label" htmlFor="doctor-patient">
                Patient
              </label>
              <select
                className="field__input"
                id="doctor-patient"
                value={patientId}
                onChange={(event) => setSelectedPatientId(event.target.value)}
              >
                {patients.data.map((patient) => (
                  <option value={patient.id} key={patient.id}>
                    {patient.name} ({patient.email})
                  </option>
                ))}
              </select>
            </section>
            <div className="dashboard-columns">
              <section className="content-card">
                <div className="section-heading">
                  <div>
                    <p className="eyebrow">Patient readings</p>
                    <h2>{selectedPatient?.name ?? "Selected patient"}</h2>
                  </div>
                </div>
                {readings.isPending ? (
                  <Spinner label="Loading patient readings" />
                ) : readings.isError ? (
                  <Alert>We couldn’t load these readings.</Alert>
                ) : readings.data.length === 0 ? (
                  <p>No readings for this day.</p>
                ) : (
                  <ul className="doctor-reading-list">
                    {readings.data.map((reading) => (
                      <li key={reading.id}>
                        <span>{reading.slot}</span>
                        <strong>{reading.value} mg/dl</strong>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
              <section aria-labelledby="doctor-reports-title">
                <div className="section-heading">
                  <div>
                    <p className="eyebrow">Shared trends</p>
                    <h2 id="doctor-reports-title">Patient reports</h2>
                  </div>
                </div>
                <ReportCards query={report} />
              </section>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
