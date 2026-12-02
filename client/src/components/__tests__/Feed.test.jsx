// client/src/components/__tests__/Feed.test.jsx

import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { vi, test, expect, beforeEach } from "vitest";
import { Feed } from "../Feed";

function renderFeed() {
  return render(<Feed />, { wrapper: MemoryRouter });
}

beforeEach(() => {
  globalThis.fetch = vi.fn();
});

test("renders the posts it receives, with author", async () => {
  globalThis.fetch.mockResolvedValue({
    ok: true,
    json: async () => ({
      posts: [
        {
          id: "p1",
          title: "First post",
          body: "Hello",
          publishedAt: "2026-01-15T12:00:00.000Z",
          author: { id: "u1", displayName: "Alice" },
        },
      ],
      page: 1,
      hasMore: false,
    }),
  });

  renderFeed();

  expect(await screen.findByRole("heading", { name: "First post" })).toBeInTheDocument();
  expect(screen.getByText(/By Alice/)).toBeInTheDocument();
  expect(screen.queryByText("Loading posts...")).not.toBeInTheDocument();
  expect(globalThis.fetch).toHaveBeenCalledWith("/api/posts?page=1");
});

test("shows the empty state for an empty feed", async () => {
  globalThis.fetch.mockResolvedValue({ ok: true, json: async () => ({ posts: [], page: 1, hasMore: false }) });

  renderFeed();

  expect(await screen.findByText("No posts yet.")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Write the first one" })).toBeInTheDocument();
});

test("shows an error, not endless loading, when the server responds with an error", async () => {
  globalThis.fetch.mockResolvedValue({
    ok: false,
    status: 500,
    json: async () => ({ error: { code: "INTERNAL_ERROR", message: "boom" } }),
  });

  renderFeed();

  expect(await screen.findByRole("alert")).toHaveTextContent("Couldn't load posts. Please try again.");
  expect(screen.queryByText("Loading posts...")).not.toBeInTheDocument();
});

test("shows an error, not endless loading, when the network request fails", async () => {
  globalThis.fetch.mockRejectedValue(new TypeError("Failed to fetch"));

  renderFeed();

  expect(await screen.findByRole("alert")).toHaveTextContent("Couldn't load posts. Please try again.");
  expect(screen.queryByText("Loading posts...")).not.toBeInTheDocument();
});
