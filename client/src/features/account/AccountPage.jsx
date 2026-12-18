import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { Alert } from "../../components/ui/Alert.jsx";
import { Button } from "../../components/ui/Button.jsx";
import { Input } from "../../components/ui/Input.jsx";
import { useDeleteAccount, useExportAccount } from "./accountHooks.js";

function downloadExport(data) {
  const blob = new Blob([JSON.stringify(data, null, 2)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "sweety-data.json";
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

export function AccountPage({ user }) {
  const [confirmation, setConfirmation] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [deleteError, setDeleteError] = useState(null);
  const [exportReady, setExportReady] = useState(false);
  const navigate = useNavigate();
  const exportData = useExportAccount();
  const deletion = useDeleteAccount();

  function exportUserData() {
    setExportReady(false);
    exportData.mutate(undefined, {
      onSuccess: (data) => {
        downloadExport(data);
        setExportReady(true);
      },
    });
  }

  function removeAccount(event) {
    event.preventDefault();
    setDeleteError(null);
    deletion.mutate(
      { currentPassword },
      {
        onSuccess: () =>
          navigate("/login", {
            replace: true,
            state: { notice: "Your account has been deleted." },
          }),
        onError: setDeleteError,
      },
    );
  }

  return (
    <div className="dashboard">
      <header className="topbar">
        <Link className="brand" to="/dashboard">
          <span className="brand__icon" aria-hidden="true">
            s
          </span>
          Sweety
        </Link>
        <Link to={user.role === "doctor" ? "/doctor" : "/dashboard"}>
          Back to {user.role === "doctor" ? "patients" : "dashboard"}
        </Link>
      </header>
      <main className="dashboard__main">
        <section className="dashboard-hero">
          <div>
            <p className="eyebrow">Your data</p>
            <h1>Account</h1>
            <p className="intro">
              Export a copy of your profile and glucose readings, or permanently
              delete your account.
            </p>
          </div>
        </section>

        <section className="content-card" aria-labelledby="export-heading">
          <h2 id="export-heading">Export your data</h2>
          <p>Download your profile and readings as a JSON file.</p>
          {exportData.isError && <Alert>{exportData.error.message}</Alert>}
          {exportReady && (
            <Alert variant="success">Your data export is ready.</Alert>
          )}
          <Button
            variant="secondary"
            disabled={exportData.isPending}
            onClick={exportUserData}
          >
            {exportData.isPending ? "Preparing export…" : "Export my data"}
          </Button>
        </section>

        <section className="content-card" aria-labelledby="delete-heading">
          <h2 id="delete-heading">Delete your account</h2>
          <p>
            This permanently deletes your account and readings. Type DELETE and
            confirm your password to continue.
          </p>
          {deleteError && !deleteError.field && (
            <Alert>{deleteError.message}</Alert>
          )}
          <form className="form-stack" onSubmit={removeAccount}>
            <Input
              id="delete-confirmation"
              label="Type DELETE to confirm"
              autoComplete="off"
              value={confirmation}
              onChange={(event) => setConfirmation(event.target.value)}
            />
            <Input
              id="delete-current-password"
              label="Current password"
              type="password"
              autoComplete="current-password"
              value={currentPassword}
              error={
                deleteError?.field === "currentPassword"
                  ? deleteError.message
                  : undefined
              }
              onChange={(event) => setCurrentPassword(event.target.value)}
            />
            <Button
              type="submit"
              disabled={
                confirmation !== "DELETE" ||
                !currentPassword ||
                deletion.isPending
              }
            >
              {deletion.isPending ? "Deleting account…" : "Delete account"}
            </Button>
          </form>
        </section>
      </main>
    </div>
  );
}
