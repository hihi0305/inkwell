// client/src/lib/__tests__/auth.test.js
//
// Stored-session parsing must never throw, and only a complete,
// well-formed session counts as signed in.

import { beforeEach, describe, expect, test } from "vitest";
import { clearSession, getUser, readSession, saveToken, saveUser } from "../auth";

const TOKEN_KEY = "inkwell_access_token";
const USER_KEY = "inkwell_user";

beforeEach(() => {
  localStorage.clear();
});

describe("getUser()", () => {
  test("returns the stored public user", () => {
    saveUser({ id: "u1", displayName: "Alice" });
    expect(getUser()).toEqual({ id: "u1", displayName: "Alice" });
  });

  test("returns null when nothing is stored", () => {
    expect(getUser()).toBeNull();
  });

  test.each([
    ["malformed JSON", "{not json"],
    ["a JSON string", JSON.stringify("Alice")],
    ["JSON null", "null"],
    ["an array", JSON.stringify([{ id: "u1", displayName: "Alice" }])],
    ["a missing id", JSON.stringify({ displayName: "Alice" })],
    ["a missing displayName", JSON.stringify({ id: "u1" })],
    ["an empty displayName", JSON.stringify({ id: "u1", displayName: "" })],
    ["a numeric id", JSON.stringify({ id: 1, displayName: "Alice" })],
  ])("returns null, without throwing, for %s", (_label, raw) => {
    localStorage.setItem(USER_KEY, raw);
    expect(() => getUser()).not.toThrow();
    expect(getUser()).toBeNull();
  });

  test("keeps only id and displayName from a stored user", () => {
    localStorage.setItem(
      USER_KEY,
      JSON.stringify({ id: "u1", displayName: "Alice", email: "a@x.com" })
    );
    expect(getUser()).toEqual({ id: "u1", displayName: "Alice" });
  });
});

describe("readSession()", () => {
  test("returns the session when both a token and a valid user are stored", () => {
    saveToken("token-1");
    saveUser({ id: "u1", displayName: "Alice" });
    expect(readSession()).toEqual({ token: "token-1", user: { id: "u1", displayName: "Alice" } });
  });

  test("is null for a token without a user", () => {
    saveToken("token-1");
    expect(readSession()).toBeNull();
  });

  test("is null for a user without a token", () => {
    saveUser({ id: "u1", displayName: "Alice" });
    expect(readSession()).toBeNull();
  });

  test("is null for a token with a corrupted user", () => {
    saveToken("token-1");
    localStorage.setItem(USER_KEY, "{corrupted");
    expect(readSession()).toBeNull();
  });
});

test("clearSession() removes both the token and the user", () => {
  saveToken("token-1");
  saveUser({ id: "u1", displayName: "Alice" });
  clearSession();
  expect(localStorage.getItem(TOKEN_KEY)).toBeNull();
  expect(localStorage.getItem(USER_KEY)).toBeNull();
});
