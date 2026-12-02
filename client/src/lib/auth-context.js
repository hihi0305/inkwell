// client/src/lib/auth-context.js
//
// The shared session state. AuthProvider (components/AuthProvider.jsx)
// supplies the value; every component reads it through useAuth().

import { createContext, useContext } from "react";

export const AuthContext = createContext(null);

export function useAuth() {
  const value = useContext(AuthContext);
  if (value === null) {
    throw new Error("useAuth() must be used inside <AuthProvider>.");
  }
  return value;
}
