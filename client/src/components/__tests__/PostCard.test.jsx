// client/src/components/__tests__/PostCard.test.jsx
//
// Author and publish date, including missing data. The XSS regression
// test lives unchanged in PostCard.security.test.jsx.

import { render, screen } from "@testing-library/react";
import { test, expect } from "vitest";
import { PostCard } from "../PostCard";

// Midday UTC, so no time zone can move it to another calendar day.
const PUBLISHED_AT = "2026-01-15T12:00:00.000Z";

function renderCard(post) {
  return render(
    <ul>
      <PostCard post={{ id: "p1", title: "Hello", body: "World", ...post }} />
    </ul>
  );
}

test("shows the author's name and the publish date", () => {
  const { container } = renderCard({
    author: { id: "u1", displayName: "Alice" },
    publishedAt: PUBLISHED_AT,
  });

  expect(screen.getByText(/By Alice/)).toBeInTheDocument();
  const time = container.querySelector("time");
  expect(time).toHaveAttribute("dateTime", PUBLISHED_AT);
  expect(time).toHaveTextContent("Jan 15, 2026");
});

test.each([
  ["no author", { author: undefined }],
  ["a null author", { author: null }],
  ["an author without a displayName", { author: { id: "u1" } }],
])("shows 'Unknown author' for %s", (_label, post) => {
  renderCard({ ...post, publishedAt: PUBLISHED_AT });
  expect(screen.getByText(/By Unknown author/)).toBeInTheDocument();
});

test.each([
  ["missing", undefined],
  ["null", null],
  ["not a date", "not-a-date"],
])("omits the date when publishedAt is %s", (_label, publishedAt) => {
  const { container } = renderCard({
    author: { id: "u1", displayName: "Alice" },
    publishedAt,
  });

  expect(container.querySelector("time")).toBeNull();
  expect(screen.getByText("By Alice")).toBeInTheDocument();
});
