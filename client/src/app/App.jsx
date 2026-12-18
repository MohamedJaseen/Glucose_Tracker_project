import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
  useNavigate,
} from "react-router";
import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Providers } from "./Providers.jsx";
import { LoginPage } from "../features/auth/LoginPage.jsx";
import { ProtectedRoute } from "../features/auth/ProtectedRoute.jsx";
import { RegisterPage } from "../features/auth/RegisterPage.jsx";
import { DashboardPage } from "../features/dashboard/DashboardPage.jsx";
import { DoctorPage } from "../features/access/DoctorPage.jsx";
import { AccountPage } from "../features/account/AccountPage.jsx";

function SessionExpiryHandler() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  useEffect(() => {
    function handleExpiredSession() {
      queryClient.clear();
      navigate("/login", {
        replace: true,
        state: { notice: "Your session has expired." },
      });
    }

    window.addEventListener("sweety:session-expired", handleExpiredSession);
    return () =>
      window.removeEventListener(
        "sweety:session-expired",
        handleExpiredSession,
      );
  }, [navigate, queryClient]);

  return null;
}

export function App() {
  return (
    <Providers>
      <BrowserRouter>
        <SessionExpiryHandler />
        <Routes>
          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route
            path="/dashboard"
            element={
              <ProtectedRoute>
                {(user) =>
                  user.role === "doctor" ? (
                    <Navigate to="/doctor" replace />
                  ) : (
                    <DashboardPage user={user} />
                  )
                }
              </ProtectedRoute>
            }
          />
          <Route
            path="/doctor"
            element={
              <ProtectedRoute>
                {(user) =>
                  user.role === "doctor" ? (
                    <DoctorPage user={user} />
                  ) : (
                    <Navigate to="/dashboard" replace />
                  )
                }
              </ProtectedRoute>
            }
          />
          <Route
            path="/account"
            element={
              <ProtectedRoute>
                {(user) => <AccountPage user={user} />}
              </ProtectedRoute>
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </Providers>
  );
}
