import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Providers } from "../../app/Providers.jsx";
import { HomePage } from "./HomePage.jsx";

function renderHomePage() {
  return render(
    <Providers>
      <HomePage />
    </Providers>,
  );
}

describe("HomePage", () => {
  afterEach(() => {
    cleanup();
  });

  it("shows the API ok state", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ status: "ok" }),
      }),
    );

    renderHomePage();

    expect(await screen.findByText("API: ok")).toBeInTheDocument();
    expect(fetch).toHaveBeenCalledWith("/api/health", {
      method: "GET",
      credentials: "include",
      headers: { Accept: "application/json" },
    });
  });

  it("shows a friendly error state", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockRejectedValue(new Error("network detail")),
    );

    renderHomePage();

    await waitFor(() => {
      expect(screen.getByRole("status")).toHaveTextContent(
        "We couldn’t reach the API. Please try again in a moment.",
      );
    });
    expect(screen.getByRole("status")).not.toHaveTextContent("network detail");
  });
});
