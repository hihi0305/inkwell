// server/src/routes/__tests__/auth.public-user.integration.test.js
//
// CLAUDE.md Rule 2, end to end: real routes, services, repositories and
// the isolated test database. Kept in its own file because the auth rate
// limiter (5 requests per 10 minutes) is in-memory per app instance, and
// posts.integration.test.js already uses that file's whole budget.
// Auth calls in this file: register, login, wrong-password login = 3.

import request from "supertest";
import { app } from "../../app.js";
import { prisma } from "../../db/client.js";
import { resetDatabase, createTestUser, createTestPost } from "../../test-utils/fixtures.js";

const PUBLIC_USER_KEYS = ["displayName", "id"];

beforeEach(async () => {
  await resetDatabase();
});

afterAll(async () => {
  await prisma.$disconnect();
});

test("register and login return only the public user, and a wrong password is a clean 401", async () => {
  const credentials = { email: "public-user@example.com", password: "correcthorse" };

  const registerRes = await request(app)
    .post("/api/auth/register")
    .send({ ...credentials, displayName: "Public User" });

  expect(registerRes.status).toBe(201);
  expect(Object.keys(registerRes.body.user).sort()).toEqual(PUBLIC_USER_KEYS);
  expect(registerRes.body.user.displayName).toBe("Public User");

  const loginRes = await request(app).post("/api/auth/login").send(credentials);

  expect(loginRes.status).toBe(200);
  expect(Object.keys(loginRes.body.user).sort()).toEqual(PUBLIC_USER_KEYS);
  expect(loginRes.body.user.id).toBe(registerRes.body.user.id);

  // Defect 5, end to end: a wrong password must not crash the request.
  const wrongRes = await request(app)
    .post("/api/auth/login")
    .send({ ...credentials, password: "not-the-password" });

  expect(wrongRes.status).toBe(401);
  expect(wrongRes.body.error.code).toBe("INVALID_CREDENTIALS");
});

test("the feed gives each post a public author and a publishedAt date", async () => {
  const author = await createTestUser({ email: "feed-author@example.com" });
  await createTestPost({ authorId: author.id });

  const feedRes = await request(app).get("/api/posts?page=1");

  expect(feedRes.status).toBe(200);
  expect(feedRes.body.posts).toHaveLength(1);
  const [post] = feedRes.body.posts;
  expect(post.author).toEqual({ id: author.id, displayName: "Test User" });
  expect(Number.isNaN(Date.parse(post.publishedAt))).toBe(false);
});
