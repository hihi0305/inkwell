// client/src/App.jsx
//
// Defines Inkwell's information architecture (Section 5.1) as routes.
// This file's only job is routing + layout - no business logic here,
// the same "thin top layer" discipline we applied to server\src\index.js
// in Lecture 5.

import { BrowserRouter } from "react-router-dom";
import { AuthProvider } from "./components/AuthProvider";
import { AppRoutes } from "./AppRoutes";

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </BrowserRouter>
  );
}
