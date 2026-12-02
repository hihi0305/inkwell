// client/src/lib/auth.js
//
// localStorage persistence for the signed-in session: the access token and
// the public user ({ id, displayName }) the server returns on register and
// login. The server derives identity from the token (requireAuth), so the
// stored user is only for display - it is never sent back as authorId.
//
// Components should not call these helpers directly: they read and change
// the session through useAuth() (lib/auth-context.js), so the nav bar, the
// /write guard and the editor always agree.

const TOKEN_KEY = "inkwell_access_token";
const USER_KEY = "inkwell_user";

export function saveToken(token) {
  localStorage.setItem(TOKEN_KEY, token);
}

export function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function clearToken() {
  localStorage.removeItem(TOKEN_KEY);
}

export function saveUser(user) {
  localStorage.setItem(USER_KEY, JSON.stringify(user));
}

function isPublicUser(value) {
  return (
    typeof value === "object" &&
    value !== null &&
    typeof value.id === "string" &&
    value.id.length > 0 &&
    typeof value.displayName === "string" &&
    value.displayName.length > 0
  );
}

// Returns the stored public user, or null when it is missing, not valid
// JSON, or not shaped like { id, displayName } - never throws.
export function getUser() {
  const raw = localStorage.getItem(USER_KEY);
  if (raw === null) return null;
  try {
    const parsed = JSON.parse(raw);
    return isPublicUser(parsed) ? { id: parsed.id, displayName: parsed.displayName } : null;
  } catch {
    return null;
  }
}

export function clearUser() {
  localStorage.removeItem(USER_KEY);
}

// A session exists only when BOTH a token and a valid public user are
// stored; anything less counts as signed out.
export function readSession() {
  const token = getToken();
  const user = getUser();
  return token && user ? { token, user } : null;
}

export function clearSession() {
  clearToken();
  clearUser();
}
