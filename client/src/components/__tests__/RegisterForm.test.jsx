// client/src/components/__tests__/RegisterForm.test.jsx

import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { vi, test, expect, beforeEach } from "vitest";
import { AuthProvider } from "../AuthProvider";
import { AppRoutes } from "../../AppRoutes";

const TOKEN_KEY = "inkwell_access_token";
const USER_KEY = "inkwell_user";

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
  await userEvent.type(screen.getByLabelText("Display name"), "Alice");
  await userEvent.type(screen.getByLabelText("Email"), "alice@example.com");
  await userEvent.type(screen.getByLabelText("Password"), "correcthorse");
  await userEvent.click(screen.getByRole("button", { name: "Register" }));
}

beforeEach(() => {
  localStorage.clear();
  globalThis.fetch = vi.fn();
});

test("shows the duplicate-email error from the server and stays signed out", async () => {
  globalThis.fetch.mockResolvedValueOnce({
    ok: false,
    status: 400,
    json: async () => ({
      error: { code: "EMAIL_ALREADY_REGISTERED", message: "This email is already registered." },
    }),
  });

  renderAt("/register");
  await fillAndSubmit();

  expect(await screen.findByRole("alert")).toHaveTextContent("This email is already registered.");
  expect(screen.getByRole("heading", { name: "Register" })).toBeInTheDocument();
  expect(localStorage.getItem(TOKEN_KEY)).toBeNull();
  expect(localStorage.getItem(USER_KEY)).toBeNull();
  expect(screen.getByRole("link", { name: "Log in" })).toBeInTheDocument();
});

test("sends the form fields to POST /api/auth/register", async () => {
  globalThis.fetch.mockResolvedValueOnce({
    ok: false,
    status: 400,
    json: async () => ({ error: { message: "x" } }),
  });

  renderAt("/register");
  await fillAndSubmit();
  await screen.findByRole("alert");

  const [url, options] = globalThis.fetch.mock.calls[0];
  expect(url).toBe("/api/auth/register");
  expect(options.method).toBe("POST");
  expect(JSON.parse(options.body)).toEqual({
    displayName: "Alice",
    email: "alice@example.com",
    password: "correcthorse",
  });
});

test("a successful registration signs the user in and goes to the feed", async () => {
  globalThis.fetch
    .mockResolvedValueOnce({
      ok: true,
      status: 201,
      json: async () => ({
        user: { id: "u1", displayName: "Alice" },
        accessToken: "token-1",
        refreshToken: "refresh-1",
      }),
    })
    // The feed loads after navigation.
    .mockResolvedValue({ ok: true, json: async () => ({ posts: [] }) });

  renderAt("/register");
  await fillAndSubmit();

  expect(await screen.findByRole("heading", { name: "Feed" })).toBeInTheDocument();
  expect(screen.getByText("Signed in as Alice")).toBeInTheDocument();
  expect(localStorage.getItem(TOKEN_KEY)).toBe("token-1");
  expect(JSON.parse(localStorage.getItem(USER_KEY))).toEqual({ id: "u1", displayName: "Alice" });
});

test("the password field requires at least 8 characters", () => {
  renderAt("/register");
  expect(screen.getByLabelText("Password")).toHaveAttribute("minLength", "8");
  expect(screen.getByText("At least 8 characters.")).toBeInTheDocument();
});
