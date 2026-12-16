import type { ReactElement } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { useAuth } from "./auth";
import Calendar from "./pages/Calendar";
import Cash from "./pages/Cash";
import ClientDetail from "./pages/ClientDetail";
import Clients from "./pages/Clients";
import Finance from "./pages/Finance";
import Login from "./pages/Login";
import Settings from "./pages/Settings";
import SuperAdmin from "./pages/SuperAdmin";
import Visits from "./pages/Visits";

export default function App() {
  const { isAuthed, user } = useAuth();
  const guard = (page: ReactElement) =>
    isAuthed ? page : <Navigate to="/login" replace />;

  if (isAuthed && !user) {
    return (
      <div className="grid min-h-screen place-items-center text-sm text-ink-soft">
        Yuklanmoqda...
      </div>
    );
  }

  if (isAuthed && user?.role === "SUPERADMIN") {
    return (
      <Routes>
        <Route path="*" element={<SuperAdmin />} />
      </Routes>
    );
  }

  return (
    <Routes>
      <Route
        path="/login"
        element={isAuthed ? <Navigate to="/" replace /> : <Login />}
      />
      <Route path="/" element={guard(<Calendar />)} />
      <Route path="/kelganlar" element={guard(<Visits />)} />
      <Route path="/mijozlar" element={guard(<Clients />)} />
      <Route path="/mijozlar/:id" element={guard(<ClientDetail />)} />
      <Route path="/moliya" element={guard(<Finance />)} />
      <Route path="/kassa" element={guard(<Cash />)} />
      <Route path="/sozlamalar" element={guard(<Settings />)} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
