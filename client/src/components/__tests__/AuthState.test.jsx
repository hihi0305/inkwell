// client/src/components/__tests__/AuthState.test.jsx
//
// The nav bar, the /write guard and the editor read one shared session.
// Corrupted or half-stored sessions must not crash the app: they count
// as signed out and are cleared.

import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { vi, test, expect, beforeEach, describe } from "vitest";
import { AuthProvider } from "../AuthProvider";
import { AppRoutes } from "../../AppRoutes";

const TOKEN_KEY = "inkwell_access_token";
const USER_KEY = "inkwell_user";

function renderAppAt(path) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </MemoryRouter>
  );
}

beforeEach(() => {
  localStorage.clear();
  // The feed route may load in the background; it is not under test here.
  globalThis.fetch = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ posts: [] }) });
});

describe("/write guard (RequireAuth)", () => {
  test("redirects to /login when signed out", async () => {
    renderAppAt("/write");
    expect(await screen.findByRole("heading", { name: "Log In" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: /write a new post/i })).not.toBeInTheDocument();
  });

  test("shows the editor for a valid session", async () => {
    localStorage.setItem(TOKEN_KEY, "token-1");
    localStorage.setItem(USER_KEY, JSON.stringify({ id: "u1", displayName: "Alice" }));

    renderAppAt("/write");

    expect(await screen.findByRole("heading", { name: /write a new post/i })).toBeInTheDocument();
    expect(screen.getByText("Signed in as Alice")).toBeInTheDocument();
  });
});

describe("corrupted or inconsistent stored session", () => {
  test.each([
    ["a token with corrupted user JSON", { [TOKEN_KEY]: "token-1", [USER_KEY]: "{corrupted" }],
    ["a token with a user missing displayName", { [TOKEN_KEY]: "token-1", [USER_KEY]: JSON.stringify({ id: "u1" }) }],
    ["a token with no user", { [TOKEN_KEY]: "token-1" }],
    ["a valid user with no token", { [USER_KEY]: JSON.stringify({ id: "u1", displayName: "Alice" }) }],
  ])("%s: no crash, treated as signed out, and both keys cleared", async (_label, stored) => {
    for (const [key, value] of Object.entries(stored)) localStorage.setItem(key, value);

    renderAppAt("/write");

    expect(await screen.findByRole("heading", { name: "Log In" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Log in" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Log out" })).not.toBeInTheDocument();
    expect(localStorage.getItem(TOKEN_KEY)).toBeNull();
    expect(localStorage.getItem(USER_KEY)).toBeNull();
  });
});
