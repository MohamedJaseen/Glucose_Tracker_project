import { lazy, Suspense, useState } from "react";
import { Link, Navigate, useNavigate } from "react-router";
import { ApiError } from "../../api/httpClient.js";
import { Alert } from "../../components/ui/Alert.jsx";
import { Button } from "../../components/ui/Button.jsx";
import { Input } from "../../components/ui/Input.jsx";
import { Spinner } from "../../components/ui/Spinner.jsx";
import { todayInAppTimezone } from "../../lib/date.js";
import { useLogout } from "../auth/authHooks.js";
import {
  useCreateReading,
  useDeleteReading,
  useReadings,
  useUpdateReading,
} from "../readings/readingsHooks.js";
import { ReadingForm } from "../readings/ReadingForm.jsx";
import { ReadingList } from "../readings/ReadingList.jsx";
import { ReportCards } from "../reports/ReportCards.jsx";
import { useReport, useTrend } from "../reports/reportsHooks.js";
import { PatientAccessPanel } from "../access/PatientAccessPanel.jsx";

const TrendChart = lazy(() =>
  import("../reports/TrendChart.jsx").then((module) => ({
    default: module.TrendChart,
  })),
);

function isUnauthorized(error) {
  return error instanceof ApiError && error.code === "UNAUTHORIZED";
}

function PageHeader({ user, logout, onLogout }) {
  return (
    <header className="topbar">
      <Link className="brand" to="/dashboard">
        <span className="brand__icon" aria-hidden="true">
          s
        </span>
        Sweety
      </Link>
      <div className="topbar__account">
        <span className="topbar__greeting">
          Hello, <strong>{user.name}</strong>
        </span>
        <Link to="/account">Account</Link>
        <Button variant="quiet" disabled={logout.isPending} onClick={onLogout}>
          {logout.isPending ? "Signing out…" : "Sign out"}
        </Button>
      </div>
    </header>
  );
}

export function DashboardPage({ user }) {
  const navigate = useNavigate();
  const [date, setDate] = useState(todayInAppTimezone);
  const [editingReading, setEditingReading] = useState(null);
  const [mutationError, setMutationError] = useState(null);
  const [logoutError, setLogoutError] = useState(null);
  const readings = useReadings(date);
  const report = useReport(date);
  const trend = useTrend(date.slice(0, 7));
  const create = useCreateReading();
  const update = useUpdateReading();
  const deletion = useDeleteReading();
  const logout = useLogout();
  const today = todayInAppTimezone();
  const items = readings.data ?? [];
  const pending = create.isPending || update.isPending || readings.isPending;

  if (
    isUnauthorized(readings.error) ||
    isUnauthorized(report.error) ||
    isUnauthorized(trend.error)
  ) {
    return (
      <Navigate
        to="/login"
        replace
        state={{ notice: "Your session has expired." }}
      />
    );
  }

  function saveReading(values) {
    setMutationError(null);
    const mutation = editingReading ? update : create;
    mutation.mutate(values, {
      onSuccess: () => setEditingReading(null),
      onError: setMutationError,
    });
  }

  function removeReading(reading) {
    const label = reading.slot.replaceAll("_", " ");
    if (
      !window.confirm(`Delete your ${label} reading? This cannot be undone.`)
    ) {
      return;
    }

    setMutationError(null);
    deletion.mutate(reading.id, { onError: setMutationError });
  }

  function signOut() {
    setLogoutError(null);
    logout.mutate(undefined, {
      onSuccess: () => {
        navigate("/login", { replace: true });
      },
      onError: setLogoutError,
    });
  }

  function changeDate(event) {
    if (!event.target.value) return;
    setDate(event.target.value);
    setEditingReading(null);
    setMutationError(null);
  }

  return (
    <div className="dashboard">
      <PageHeader user={user} logout={logout} onLogout={signOut} />
      <main className="dashboard__main">
        <section className="dashboard-hero">
          <div>
            <p className="eyebrow">Your health, one day at a time</p>
            <h1>Your glucose journal</h1>
            <p className="intro">
              A calm place to notice patterns and keep track of how you feel.
            </p>
          </div>
          <div className="date-picker">
            <Input
              id="selected-date"
              label="Choose a day"
              type="date"
              required
              value={date}
              max={today}
              error={
                mutationError?.field === "reading_date"
                  ? mutationError.message
                  : undefined
              }
              onChange={changeDate}
            />
          </div>
        </section>

        <p className="reading-count" aria-live="polite">
          {readings.isPending ? (
            <span>Loading today’s readings…</span>
          ) : (
            <>
              <span className="reading-count__number">{items.length}</span> of 4
              readings recorded
            </>
          )}
        </p>
        {logoutError && <Alert>{logoutError.message}</Alert>}

        <div className="dashboard-columns">
          <div className="dashboard-column">
            {readings.isPending ? (
              <Spinner label="Loading readings" />
            ) : readings.isError ? (
              <div className="query-error">
                <Alert>We couldn’t load your readings.</Alert>
                <Button variant="secondary" onClick={() => readings.refetch()}>
                  Try again
                </Button>
              </div>
            ) : (
              <ReadingList
                date={date}
                readings={items}
                onEdit={(reading) => {
                  setMutationError(null);
                  setEditingReading(reading);
                }}
                onDelete={removeReading}
                deletingId={deletion.isPending ? deletion.variables : null}
              />
            )}
            <ReadingForm
              date={date}
              readings={items}
              editingReading={editingReading}
              mutationError={mutationError}
              isPending={pending}
              onSubmit={saveReading}
              onCancel={() => {
                setEditingReading(null);
                setMutationError(null);
              }}
              onClearError={() => setMutationError(null)}
            />
          </div>

          <section className="reports-section" aria-labelledby="reports-title">
            <div className="section-heading">
              <div>
                <p className="eyebrow">The bigger picture</p>
                <h2 id="reports-title">Your reports</h2>
              </div>
            </div>
            <ReportCards query={report} />
            <Suspense fallback={<Spinner label="Loading reading trend" />}>
              <TrendChart month={date.slice(0, 7)} query={trend} />
            </Suspense>
          </section>
        </div>
        <PatientAccessPanel />
      </main>
    </div>
  );
}
