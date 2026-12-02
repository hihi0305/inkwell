// client/src/components/__tests__/LoginForm.test.jsx

import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { vi, test, expect, beforeEach } from "vitest";
import { AuthProvider } from "../AuthProvider";
import { AppRoutes } from "../../AppRoutes";

function renderAt(path) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </MemoryRouter>
  );
}

async function fillAndSubmit() {
  await userEvent.type(screen.getByLabelText("Email"), "alice@example.com");
  await userEvent.type(screen.getByLabelText("Password"), "correcthorse");
  await userEvent.click(screen.getByRole("button", { name: "Log In" }));
}

beforeEach(() => {
  localStorage.clear();
  globalThis.fetch = vi.fn();
});

test("a successful login updates the shared session: the nav bar switches without a reload", async () => {
  globalThis.fetch
    .mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({
        user: { id: "u1", displayName: "Alice" },
        accessToken: "token-1",
        refreshToken: "refresh-1",
      }),
    })
    .mockResolvedValue({ ok: true, json: async () => ({ posts: [] }) });

  renderAt("/login");
  expect(screen.getByRole("link", { name: "Log in" })).toBeInTheDocument();

  await fillAndSubmit();

  expect(await screen.findByText("Signed in as Alice")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Write" })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Log out" })).toBeInTheDocument();
  expect(screen.queryByRole("link", { name: "Log in" })).not.toBeInTheDocument();
  expect(screen.getByRole("heading", { name: "Feed" })).toBeInTheDocument();
  expect(localStorage.getItem("inkwell_access_token")).toBe("token-1");
});

test("a failed login shows the server's message and stays signed out", async () => {
  globalThis.fetch.mockResolvedValueOnce({
    ok: false,
    status: 401,
    json: async () => ({ error: { code: "INVALID_CREDENTIALS", message: "Invalid email or password." } }),
  });

  renderAt("/login");
  await fillAndSubmit();

  expect(await screen.findByRole("alert")).toHaveTextContent("Invalid email or password.");
  expect(screen.getByRole("link", { name: "Log in" })).toBeInTheDocument();
  expect(localStorage.getItem("inkwell_access_token")).toBeNull();
});
