// client/src/components/__tests__/NavBar.test.jsx

import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { vi, test, expect, beforeEach } from "vitest";
import { AuthProvider } from "../AuthProvider";
import { NavBar } from "../NavBar";

const TOKEN_KEY = "inkwell_access_token";
const USER_KEY = "inkwell_user";

function renderNavBar() {
  return render(
    <MemoryRouter>
      <AuthProvider>
        <NavBar />
      </AuthProvider>
    </MemoryRouter>
  );
}

function storeSession() {
  localStorage.setItem(TOKEN_KEY, "token-1");
  localStorage.setItem(USER_KEY, JSON.stringify({ id: "u1", displayName: "Alice" }));
}

beforeEach(() => {
  localStorage.clear();
  globalThis.fetch = vi.fn();
});

test("signed out: shows Log in and Register, not Write or Log out", () => {
  renderNavBar();

  expect(screen.getByRole("link", { name: "Log in" })).toHaveAttribute("href", "/login");
  expect(screen.getByRole("link", { name: "Register" })).toHaveAttribute("href", "/register");
  expect(screen.queryByRole("link", { name: "Write" })).not.toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Log out" })).not.toBeInTheDocument();
});

test("signed in: shows Write, the user's name and Log out", () => {
  storeSession();
  renderNavBar();

  expect(screen.getByRole("link", { name: "Write" })).toHaveAttribute("href", "/write");
  expect(screen.getByText("Signed in as Alice")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Log out" })).toBeInTheDocument();
  expect(screen.queryByRole("link", { name: "Log in" })).not.toBeInTheDocument();
  expect(screen.queryByRole("link", { name: "Register" })).not.toBeInTheDocument();
});

test("Log out clears both the stored token and user and shows the signed-out links", async () => {
  storeSession();
  renderNavBar();

  await userEvent.click(screen.getByRole("button", { name: "Log out" }));

  expect(localStorage.getItem(TOKEN_KEY)).toBeNull();
  expect(localStorage.getItem(USER_KEY)).toBeNull();
  expect(screen.getByRole("link", { name: "Log in" })).toBeInTheDocument();
  expect(screen.queryByText(/Signed in as/)).not.toBeInTheDocument();
});
