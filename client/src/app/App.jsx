import { BrowserRouter, Navigate, Route, Routes } from "react-router";
import { Providers } from "./Providers.jsx";
import { LoginPage } from "../features/auth/LoginPage.jsx";
import { ProtectedRoute } from "../features/auth/ProtectedRoute.jsx";
import { RegisterPage } from "../features/auth/RegisterPage.jsx";
import { DashboardPage } from "../features/dashboard/DashboardPage.jsx";
import { DoctorPage } from "../features/access/DoctorPage.jsx";

export function App() {
  return (
    <Providers>
      <BrowserRouter>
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
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </Providers>
  );
}
