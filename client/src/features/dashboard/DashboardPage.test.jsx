import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router";
import { DashboardPage } from "./DashboardPage.jsx";
import { todayInAppTimezone } from "../../lib/date.js";

vi.mock("../reports/TrendChart.jsx", () => ({
  TrendChart: () => null,
}));

const user = { id: "user-1", name: "Patient", role: "patient" };
const range = { from: "2026-10-15", to: "2026-10-15" };

function period({
  count = 0,
  highest = null,
  lowest = null,
  average = null,
} = {}) {
  return { range, count, highest, lowest, average };
}

function report(overrides = {}) {
  return {
    date: todayInAppTimezone(),
    daily: { ...period(), readings: [] },
    monthToDate: period(),
    previousMonth: period(),
    ...overrides,
  };
}

function trend() {
  return { month: todayInAppTimezone().slice(0, 7), readings: [] };
}

function jsonResponse(status, payload) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => payload,
  };
}

function renderDashboard() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <DashboardPage user={user} />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("DashboardPage", () => {
  it("shows day count, used slots, empty report states, and a max-today date picker", async () => {
    const readings = [
      {
        id: "reading-1",
        reading_date: todayInAppTimezone(),
        slot: "morning_fasting",
        value: 104,
      },
    ];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (path) => {
        if (path === "/api/access") {
          return jsonResponse(200, { access: [] });
        }
        if (path.startsWith("/api/readings")) {
          return jsonResponse(200, { readings });
        }
        if (path.startsWith("/api/reports/trend")) {
          return jsonResponse(200, trend());
        }
        if (path.startsWith("/api/reports")) {
          return jsonResponse(200, report());
        }
        throw new Error(`Unexpected request: ${path}`);
      }),
    );

    renderDashboard();

    expect(
      await screen.findByText("Morning fasting", {
        selector: ".reading-row__slot",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByText("1", { selector: ".reading-count__number" }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Choose a day")).toHaveAttribute(
      "max",
      todayInAppTimezone(),
    );
    expect(
      screen.getByRole("option", {
        name: "Morning fasting — already recorded",
      }),
    ).toBeDisabled();
    expect(screen.getAllByText("No readings yet")).toHaveLength(3);
  });

  it("TC-026 saves a reading and invalidates the day and report queries", async () => {
    let readings = [];
    let reportCalls = 0;
    const created = {
      id: "reading-new",
      reading_date: todayInAppTimezone(),
      slot: "after_lunch",
      value: 145,
    };
    const fetchMock = vi.fn(async (path, options = {}) => {
      if (path === "/api/access") {
        return jsonResponse(200, { access: [] });
      }
      if (path === "/api/readings" && options.method === "POST") {
        expect(JSON.parse(options.body)).toEqual({
          reading_date: todayInAppTimezone(),
          slot: "after_lunch",
          value: 145,
        });
        readings = [created];
        return jsonResponse(201, { reading: created });
      }
      if (path.startsWith("/api/readings")) {
        return jsonResponse(200, { readings });
      }
      if (path.startsWith("/api/reports/trend")) {
        return jsonResponse(200, trend());
      }
      if (path.startsWith("/api/reports")) {
        reportCalls += 1;
        return jsonResponse(
          200,
          report(
            readings.length
              ? {
                  daily: {
                    ...period({
                      count: 1,
                      highest: 145,
                      lowest: 145,
                      average: 145,
                    }),
                    readings: [],
                  },
                  monthToDate: period({
                    count: 1,
                    highest: 145,
                    lowest: 145,
                    average: 145,
                  }),
                }
              : {},
          ),
        );
      }
      throw new Error(`Unexpected request: ${path}`);
    });
    vi.stubGlobal("fetch", fetchMock);

    renderDashboard();
    await screen.findByRole("heading", { name: "A fresh start" });

    fireEvent.change(screen.getByLabelText("Time of day"), {
      target: { value: "after_lunch" },
    });
    fireEvent.change(screen.getByLabelText("Glucose value"), {
      target: { value: "145" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Add reading" }));

    expect(await screen.findByText("After lunch")).toBeInTheDocument();
    await waitFor(() => {
      expect(
        screen
          .getByText((_, element) =>
            element?.classList.contains("reading-count"),
          )
          .textContent.replace(/\s+/g, " ")
          .trim(),
      ).toBe("1 of 4 readings recorded");
      expect(
        screen.getAllByText("145", { selector: ".stat__value" }),
      ).toHaveLength(6);
    });
    expect(screen.getAllByRole("region", { name: /report$/i })).toHaveLength(3);
    expect(reportCalls).toBeGreaterThan(1);
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/readings",
      expect.objectContaining({ method: "POST" }),
    );
  });

  it("shows server field errors inline on the matching input", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (path, options = {}) => {
        if (path === "/api/access") {
          return jsonResponse(200, { access: [] });
        }
        if (path.startsWith("/api/readings") && options.method === "POST") {
          return jsonResponse(400, {
            error: {
              code: "VALIDATION_ERROR",
              message: "Value must be between 40 and 600 mg/dl.",
              field: "value",
            },
          });
        }
        if (path.startsWith("/api/readings")) {
          return jsonResponse(200, { readings: [] });
        }
        if (path.startsWith("/api/reports/trend")) {
          return jsonResponse(200, trend());
        }
        if (path.startsWith("/api/reports")) {
          return jsonResponse(200, report());
        }
        throw new Error(`Unexpected request: ${path}`);
      }),
    );

    renderDashboard();
    await screen.findByRole("heading", { name: "A fresh start" });
    fireEvent.change(screen.getByLabelText("Time of day"), {
      target: { value: "after_lunch" },
    });
    fireEvent.change(screen.getByLabelText("Glucose value"), {
      target: { value: "145" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Add reading" }));

    const field = screen.getByLabelText("Glucose value");
    expect(
      await screen.findByText("Value must be between 40 and 600 mg/dl."),
    ).toBeInTheDocument();
    expect(field).toHaveAttribute("aria-invalid", "true");
    expect(field).toHaveAccessibleDescription(
      "Value must be between 40 and 600 mg/dl.",
    );
  });

  it("edits and confirms deletion of a selected day's reading", async () => {
    let readings = [
      {
        id: "reading-edit",
        reading_date: todayInAppTimezone(),
        slot: "morning_fasting",
        value: 104,
      },
    ];
    const fetchMock = vi.fn(async (path, options = {}) => {
      if (path === "/api/access") {
        return jsonResponse(200, { access: [] });
      }
      if (path === "/api/readings/reading-edit" && options.method === "PUT") {
        readings = [{ ...readings[0], ...JSON.parse(options.body) }];
        return jsonResponse(200, { reading: readings[0] });
      }
      if (
        path === "/api/readings/reading-edit" &&
        options.method === "DELETE"
      ) {
        readings = [];
        return { ok: true, status: 204 };
      }
      if (path.startsWith("/api/readings")) {
        return jsonResponse(200, { readings });
      }
      if (path.startsWith("/api/reports/trend")) {
        return jsonResponse(200, trend());
      }
      if (path.startsWith("/api/reports")) {
        return jsonResponse(200, report());
      }
      throw new Error(`Unexpected request: ${path}`);
    });
    vi.stubGlobal("fetch", fetchMock);
    vi.spyOn(window, "confirm").mockReturnValue(true);

    renderDashboard();
    expect(
      await screen.findByRole("button", {
        name: "Edit Morning fasting reading",
      }),
    ).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", { name: "Edit Morning fasting reading" }),
    );
    expect(
      screen.getByRole("heading", { name: "Edit reading" }),
    ).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Glucose value"), {
      target: { value: "130" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));

    expect(await screen.findByText("130")).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/readings/reading-edit",
      expect.objectContaining({ method: "PUT" }),
    );

    fireEvent.click(
      screen.getByRole("button", { name: "Delete Morning fasting reading" }),
    );
    expect(window.confirm).toHaveBeenCalledOnce();
    expect(
      await screen.findByRole("heading", { name: "A fresh start" }),
    ).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/readings/reading-edit",
      expect.objectContaining({ method: "DELETE" }),
    );
  });
});
