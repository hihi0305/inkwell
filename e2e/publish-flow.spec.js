// e2e/publish-flow.spec.js
//
// Section 4.1's device-diversity principle, and Section 4.2's chosen
// headless-browser testing strategy, applied directly: the same user
// journey is run once per viewport, not just once at an arbitrary
// default size.
//
// Accounts are now created through the real /register page (no API
// shortcut). The tests run in order (serial): the desktop test registers,
// publishes, logs out and logs back in; mobile and tablet then log in as
// that same user and publish.
//
// Auth rate-limit budget: the server allows 5 requests to /api/auth/* per
// IP per 10 minutes (Lecture 15) - deliberately NOT relaxed for tests.
// This file makes 4 per run (1 register + 3 logins); no other spec calls
// /api/auth. Consequences:
// - Playwright retries a serial group as a whole, so a CI retry within the
//   same 10 minutes would need 4 more requests and hits 429. A retry cannot
//   hide a real failure; it fails too, with the explicit message below.
// - Locally, playwright.config.js reuses an already-running dev server,
//   which keeps its count: restart the server (or wait 10 minutes) before
//   re-running this file.

import { test, expect, devices } from "@playwright/test";

const BASE = "http://localhost:5173";
const PASSWORD = "correcthorse";
const DISPLAY_NAME = "E2E Tester";
const RATE_LIMIT_MESSAGE = "auth rate limit reached: restart the dev server or wait 10 minutes";

test.describe.configure({ mode: "serial" });

// One account per run, created by the first (desktop) test. A per-run
// suffix avoids collisions with earlier runs against the same dev database.
const email = `e2e-${Date.now()}-${Math.floor(Math.random() * 1e6)}@example.com`;

// Submits an auth form and fails clearly if the rate limiter answered.
async function submitAuthForm(page, path, buttonName) {
  const [response] = await Promise.all([
    page.waitForResponse((res) => res.url().endsWith(path) && res.request().method() === "POST"),
    page.getByRole("button", { name: buttonName }).click(),
  ]);
  expect(response.status(), RATE_LIMIT_MESSAGE).not.toBe(429);
  return response;
}

async function logIn(page) {
  await page.goto(`${BASE}/login`);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(PASSWORD);
  const response = await submitAuthForm(page, "/api/auth/login", "Log In");
  expect(response.status()).toBe(200);
  await expect(page).toHaveURL(`${BASE}/`);
  await expect(page.getByText(`Signed in as ${DISPLAY_NAME}`)).toBeVisible();
}

async function publishAndCheckFeed(page, title) {
  await page.getByRole("link", { name: "Write", exact: true }).click();
  await expect(page).toHaveURL(`${BASE}/write`);
  await page.getByLabel("Title").fill(title);
  await page.getByLabel("Body").fill("Published end to end.");
  await page.getByRole("button", { name: "Publish" }).click();

  // Back on the feed FIRST: on a failed publish the page stays on /write
  // with the typed title still in the input, so checking text alone could
  // pass against the leftover input value.
  await expect(page).toHaveURL(`${BASE}/`);
  await expect(page.getByRole("heading", { name: "Feed" })).toBeVisible();

  // Then the real, user-visible outcome: the post and its author.
  const post = page.getByRole("listitem").filter({
    has: page.getByRole("heading", { name: title }),
  });
  await expect(post).toBeVisible();
  await expect(post.getByText(`By ${DISPLAY_NAME}`)).toBeVisible();
}

const desktop = { width: 1280, height: 800 };
const otherViewports = [
  { name: "mobile", viewport: devices["iPhone 13"].viewport },
  { name: "tablet", viewport: { width: 768, height: 1024 } },
];

test.describe("account journey — desktop", () => {
  test.use({ viewport: desktop });

  test("register through the UI, publish, log out and log back in", async ({ page }) => {
    // Register through the real form.
    await page.goto(`${BASE}/register`);
    await page.getByLabel("Display name").fill(DISPLAY_NAME);
    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Password").fill(PASSWORD);
    const registerRes = await submitAuthForm(page, "/api/auth/register", "Register");
    expect(registerRes.status()).toBe(201);

    // Signed in and on the feed.
    await expect(page).toHaveURL(`${BASE}/`);
    await expect(page.getByText(`Signed in as ${DISPLAY_NAME}`)).toBeVisible();

    await publishAndCheckFeed(page, `Hello from desktop (${Date.now()})`);

    // Log out: the session is gone and /write is no longer reachable.
    await page.getByRole("button", { name: "Log out" }).click();
    await expect(page.getByRole("link", { name: "Log in" })).toBeVisible();
    await expect(page.getByText(/Signed in as/)).toHaveCount(0);
    await page.goto(`${BASE}/write`);
    await expect(page).toHaveURL(`${BASE}/login`);

    // Log back in with the same account.
    await logIn(page);
  });
});

for (const { name, viewport } of otherViewports) {
  test.describe(`publish flow — ${name}`, () => {
    test.use({ viewport });

    test("a registered user can log in and publish a post", async ({ page }) => {
      await logIn(page);
      await publishAndCheckFeed(page, `Hello from ${name} (${Date.now()})`);
    });
  });
}
