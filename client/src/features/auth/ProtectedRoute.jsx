import { Navigate, useLocation } from "react-router";
import { Alert } from "../../components/ui/Alert.jsx";
import { Button } from "../../components/ui/Button.jsx";
import { Spinner } from "../../components/ui/Spinner.jsx";
import { ApiError } from "../../api/httpClient.js";
import { useCurrentUser } from "./authHooks.js";

export function ProtectedRoute({ children }) {
  const currentUser = useCurrentUser();
  const location = useLocation();

  if (currentUser.isPending) return <Spinner label="Checking your session" />;

  if (
    currentUser.isError &&
    currentUser.error instanceof ApiError &&
    currentUser.error.code === "UNAUTHORIZED"
  ) {
    return (
      <Navigate
        to="/login"
        replace
        state={{
          from: location,
          notice: "Your session has expired.",
        }}
      />
    );
  }

  if (currentUser.isError) {
    return (
      <main className="page-shell">
        <section className="content-card">
          <Alert>We couldn’t verify your session. Please try again.</Alert>
          <Button onClick={() => currentUser.refetch()}>Try again</Button>
        </section>
      </main>
    );
  }

  return typeof children === "function"
    ? children(currentUser.data.user)
    : children;
}
