import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter, Route, Routes } from "react-router";
import { AccountPage } from "./AccountPage.jsx";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("AccountPage", () => {
  it("requires type-to-confirm and a password before deleting the account", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 204,
    });
    vi.stubGlobal("fetch", fetchMock);
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={["/account"]}>
          <Routes>
            <Route
              path="/account"
              element={
                <AccountPage
                  user={{ id: "user-1", name: "Patient", role: "patient" }}
                />
              }
            />
            <Route path="/login" element={<h1>Login after deletion</h1>} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );

    const deleteButton = screen.getByRole("button", { name: "Delete account" });
    expect(deleteButton).toBeDisabled();
    fireEvent.change(screen.getByLabelText("Type DELETE to confirm"), {
      target: { value: "DELETE" },
    });
    expect(deleteButton).toBeDisabled();
    fireEvent.change(screen.getByLabelText("Current password"), {
      target: { value: "correct password" },
    });
    expect(deleteButton).toBeEnabled();
    fireEvent.click(deleteButton);

    expect(
      await screen.findByRole("heading", { name: "Login after deletion" }),
    ).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/account",
      expect.objectContaining({
        method: "DELETE",
        headers: expect.objectContaining({
          "Content-Type": "application/json",
        }),
        body: JSON.stringify({ currentPassword: "correct password" }),
      }),
    );
    expect(queryClient.getQueryCache().getAll()).toHaveLength(0);
  });
});
