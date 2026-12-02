// client/src/components/__tests__/PostEditor.test.jsx
//
// A component integration test: renders PostEditor for real, simulates
// real user interaction, and mocks only the network boundary (fetch) -
// everything else (React state, event handlers, rendering) is real.

import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { vi, test, expect, beforeEach } from "vitest";
import { PostEditor } from "../PostEditor";
import { AuthProvider } from "../AuthProvider";
import { AppRoutes } from "../../AppRoutes";

const TOKEN_KEY = "inkwell_access_token";
const USER_KEY = "inkwell_user";

// PostEditor now reads the session through useAuth(), so it needs the
// AuthProvider around it as well as a router.
function Providers({ children }) {
  return (
    <MemoryRouter>
      <AuthProvider>{children}</AuthProvider>
    </MemoryRouter>
  );
}

function renderAppAtWrite() {
  return render(
    <MemoryRouter initialEntries={["/write"]}>
      <AuthProvider>
        <AppRoutes />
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

test("shows an error message anchored to the form when publish fails", async () => {
    globalThis.fetch.mockResolvedValue({
      ok: false,
      json: async () => ({ error: { message: "Title is required." } })
    });

    render(<PostEditor />, { wrapper: Providers });

    await userEvent.type(screen.getByLabelText(/body/i), "Some content");
    await userEvent.click(screen.getByRole("button", { name: /publish/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Title is required.");
  }
);

test("sends the session token and only { title, body }, never authorId", async () => {
  storeSession();
  globalThis.fetch
    .mockResolvedValueOnce({ ok: true, status: 201, json: async () => ({ id: "p1" }) })
    .mockResolvedValue({ ok: true, json: async () => ({ posts: [] }) });

  renderAppAtWrite();
  await userEvent.type(screen.getByLabelText("Title"), "Hello");
  await userEvent.type(screen.getByLabelText("Body"), "World");
  await userEvent.click(screen.getByRole("button", { name: "Publish" }));

  expect(await screen.findByRole("heading", { name: "Feed" })).toBeInTheDocument();
  const [url, options] = globalThis.fetch.mock.calls[0];
  expect(url).toBe("/api/posts");
  expect(options.headers.Authorization).toBe("Bearer token-1");
  const sentBody = JSON.parse(options.body);
  expect(sentBody).toEqual({ title: "Hello", body: "World" });
  expect(sentBody).not.toHaveProperty("authorId");
});

test("a 401 (expired token) clears the stored token and user and goes to /login", async () => {
  storeSession();
  globalThis.fetch.mockResolvedValueOnce({
    ok: false,
    status: 401,
    json: async () => ({ error: { code: "UNAUTHENTICATED", message: "Invalid or expired token." } }),
  });

  renderAppAtWrite();
  await userEvent.type(screen.getByLabelText("Title"), "Hello");
  await userEvent.type(screen.getByLabelText("Body"), "World");
  await userEvent.click(screen.getByRole("button", { name: "Publish" }));

  expect(await screen.findByRole("heading", { name: "Log In" })).toBeInTheDocument();
  expect(localStorage.getItem(TOKEN_KEY)).toBeNull();
  expect(localStorage.getItem(USER_KEY)).toBeNull();
  expect(screen.getByRole("link", { name: "Log in" })).toBeInTheDocument();
});
