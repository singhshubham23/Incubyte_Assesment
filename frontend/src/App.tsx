import { Navigate, Route, Routes } from "react-router-dom";
import { Navigation } from "./components/Navigation";
import { useAuth } from "./context/AuthContext";
import { AdminPage } from "./pages/AdminPage";
import { AuthPage } from "./pages/AuthPage";
import { BookingsPage } from "./pages/BookingsPage";
import { Dashboard } from "./pages/Dashboard";

export function App() {
  const { user, token, authenticate } = useAuth();
  if (!user || !token) return <AuthPage onAuthenticated={authenticate} />;

  return (
    <div className="app-shell">
      <Navigation />
      <main className="page-shell">
        <Routes>
          <Route path="/" element={<Dashboard token={token} />} />
          <Route path="/bookings" element={<BookingsPage token={token} />} />
          <Route
            path="/admin"
            element={user.role === "admin" ? <AdminPage token={token} /> : <Navigate to="/" replace />}
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      <footer className="site-footer">
        <span>Gather well.</span>
        <span>Find a moment worth keeping.</span>
      </footer>
    </div>
  );
}
