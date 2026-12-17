import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter, Route, Routes } from "react-router";
import { LoginPage } from "./LoginPage.jsx";
import { RegisterPage } from "./RegisterPage.jsx";
import { ProtectedRoute } from "./ProtectedRoute.jsx";

function renderRoutes(routes, initialEntry) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[initialEntry]}>
        <Routes>{routes}</Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

function jsonResponse(status, payload) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => payload,
  };
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("authentication pages", () => {
  it("submits login through the API client and navigates to the dashboard", async () => {
    const user = { id: "user-1", name: "Patient", role: "patient" };
    vi.stubGlobal(
      "fetch",
      vi.fn(async (path, options) => {
        if (path === "/api/auth/login") {
          expect(options.credentials).toBe("include");
          expect(JSON.parse(options.body)).toEqual({
            email: "patient@example.com",
            password: "passphrase",
          });
          return jsonResponse(200, { user });
        }
        if (path === "/api/auth/me") return jsonResponse(200, { user });
        throw new Error(`Unexpected request: ${path}`);
      }),
    );

    renderRoutes(
      <>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/dashboard" element={<h1>Dashboard route</h1>} />
      </>,
      "/login",
    );

    fireEvent.change(screen.getByLabelText("Email address"), {
      target: { value: "patient@example.com" },
    });
    fireEvent.change(screen.getByLabelText("Password"), {
      target: { value: "passphrase" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));

    expect(
      await screen.findByRole("heading", { name: "Dashboard route" }),
    ).toBeInTheDocument();
    expect(fetch).toHaveBeenCalledWith(
      "/api/auth/login",
      expect.objectContaining({ method: "POST" }),
    );
  });

  it("shows a registration field error accessibly", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        jsonResponse(400, {
          error: {
            code: "VALIDATION_ERROR",
            message: "Password must be at least 8 bytes.",
            field: "password",
          },
        }),
      ),
    );
    renderRoutes(
      <Route path="/register" element={<RegisterPage />} />,
      "/register",
    );

    fireEvent.change(screen.getByLabelText("Your name"), {
      target: { value: "Patient" },
    });
    fireEvent.change(screen.getByLabelText("Email address"), {
      target: { value: "patient@example.com" },
    });
    fireEvent.change(screen.getByLabelText("Password"), {
      target: { value: "short" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Create account" }));

    const message = await screen.findByRole("alert");
    expect(message).toHaveTextContent("Password must be at least 8 bytes.");
    expect(screen.getByLabelText("Password")).toHaveAttribute(
      "aria-invalid",
      "true",
    );
  });

  it("redirects protected routes to login on a 401", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        jsonResponse(401, {
          error: { code: "UNAUTHORIZED", message: "Authentication required." },
        }),
      ),
    );
    renderRoutes(
      <>
        <Route
          path="/dashboard"
          element={
            <ProtectedRoute>
              <h1>Private dashboard</h1>
            </ProtectedRoute>
          }
        />
        <Route path="/login" element={<h1>Sign in page</h1>} />
      </>,
      "/dashboard",
    );

    await waitFor(() => {
      expect(
        screen.getByRole("heading", { name: "Sign in page" }),
      ).toBeInTheDocument();
    });
    expect(screen.queryByText("Private dashboard")).not.toBeInTheDocument();
  });
});
