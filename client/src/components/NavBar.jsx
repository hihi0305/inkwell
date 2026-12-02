// client/src/components/NavBar.jsx
//
// Base (unprefixed) classes target mobile first (Section 4.5).
// md: and lg: prefixes layer on enhancements for larger view ports -
// never the reverse.
//
// The links depend on the shared session (useAuth): signed out shows
// Log in / Register, signed in shows Write, the user's name and Log out.

import { NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../lib/auth-context";

const linkClass = ({ isActive }) =>
  `text-sm ${isActive ? "font-semibold text-indigo-600" : "text-gray-600"}`;

export function NavBar() {
  const { session, signOut } = useAuth();
  const navigate = useNavigate();

  function handleLogout() {
    signOut();
    navigate("/");
  }

  return (
    <nav className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b border-gray-200">
      <div className="flex items-center gap-2">
        <img
          src="/quill.png"
          alt="Inkwell logo"
          className="h-8 w-8 object-contain"
        />
        <span className="font-bold text-lg">Inkwell</span>
      </div>
      <div className="flex flex-wrap items-center gap-4">
        <NavLink to="/" className={linkClass}>
          Feed
        </NavLink>
        {session ? (
          <>
            <NavLink to="/write" className={linkClass}>
              Write
            </NavLink>
            <span className="text-sm text-gray-700">
              Signed in as {session.user.displayName}
            </span>
            <button
              type="button"
              onClick={handleLogout}
              className="min-h-[44px] text-sm text-gray-600 underline"
            >
              Log out
            </button>
          </>
        ) : (
          <>
            <NavLink to="/login" className={linkClass}>
              Log in
            </NavLink>
            <NavLink to="/register" className={linkClass}>
              Register
            </NavLink>
          </>
        )}
      </div>
    </nav>
  );
}
