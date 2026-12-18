import { cleanup, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router";
import { DoctorPage } from "./DoctorPage.jsx";
import { PatientAccessPanel } from "./PatientAccessPanel.jsx";

const patient = {
  id: "patient-1",
  name: "Patient One",
  email: "patient@example.com",
};

function jsonResponse(status, payload) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => payload,
  };
}

function renderWithProviders(element) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>{element}</MemoryRouter>
    </QueryClientProvider>,
  );
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("role access pages", () => {
  it("shows assigned readings and reports without doctor write controls", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (path) => {
        if (path === "/api/doctor/patients") {
          return jsonResponse(200, { patients: [patient] });
        }
        if (path.includes("/readings?date=")) {
          return jsonResponse(200, {
            readings: [
              { id: "reading-1", slot: "Morning fasting", value: 110 },
            ],
          });
        }
        if (path.includes("/reports?date=")) {
          const period = {
            range: { from: "2026-10-15", to: "2026-10-15" },
            count: 1,
            highest: 110,
            lowest: 110,
            average: 110,
          };
          return jsonResponse(200, {
            date: "2026-10-15",
            daily: { ...period, readings: [] },
            monthToDate: period,
            previousMonth: period,
          });
        }
        throw new Error(`Unexpected request: ${path}`);
      }),
    );

    renderWithProviders(<DoctorPage user={{ name: "Doctor One" }} />);

    expect(await screen.findByText("110 mg/dl")).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Patient reports" }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /add reading/i })).toBeNull();
    expect(screen.queryByRole("button", { name: /edit/i })).toBeNull();
    expect(screen.queryByRole("button", { name: /delete/i })).toBeNull();
  });

  it("uses the patient-sharing API and shows current grants", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        jsonResponse(200, {
          access: [
            {
              id: "grant-1",
              doctor_id: "doctor-1",
              doctor_name: "Dr Example",
              doctor_email: "doctor@example.com",
              granted_at: "2026-10-15T00:00:00.000Z",
            },
          ],
        }),
      ),
    );

    renderWithProviders(<PatientAccessPanel />);

    expect(await screen.findByText("Dr Example")).toBeInTheDocument();
    expect(screen.getByText("doctor@example.com")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Revoke" })).toBeInTheDocument();
  });
});
