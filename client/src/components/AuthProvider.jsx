// client/src/components/AuthProvider.jsx
//
// Owns the signed-in session for the whole app. It starts from whatever
// localStorage holds, but only trusts a complete, well-formed session:
// a token without a valid user (or the reverse, or corrupted JSON) is
// treated as signed out and the leftovers are cleared.

import { useCallback, useEffect, useMemo, useState } from "react";
import { AuthContext } from "../lib/auth-context";
import { clearSession, readSession, saveToken, saveUser } from "../lib/auth";

export function AuthProvider({ children }) {
  const [session, setSession] = useState(() => readSession());

  // Clear partial or corrupted leftovers once, so they cannot resurface.
  useEffect(() => {
    if (readSession() === null) clearSession();
  }, []);

  const signIn = useCallback(({ accessToken, user }) => {
    saveToken(accessToken);
    saveUser(user);
    setSession(readSession());
  }, []);

  const signOut = useCallback(() => {
    clearSession();
    setSession(null);
  }, []);

  const value = useMemo(() => ({ session, signIn, signOut }), [session, signIn, signOut]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
