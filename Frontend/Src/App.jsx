import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import ProtectedRoute from "./components/ProtectedRoute";
import Login from "./Pages/Login";
import Register from "./Pages/Register";
import ForgotPassword from "./Pages/ForgotPassword";
import ResetPassword from "./Pages/ResetPassword";
import Dashboard from "./Pages/Dashboard";
import Profile from "./Pages/Profile";
import Admin from "./Pages/Admin";
import { supabaseConfigured } from "./lib/supabase";

export default function App() {
  if (!supabaseConfigured) {
    return (
      <div className="page-center">
        <div className="card">
          <h1>Configuration requise</h1>
          <p className="card-subtitle">
            Les identifiants Supabase ne sont pas configurés. Crée un fichier{" "}
            <b>Frontend/.env</b> avec ces deux lignes :
          </p>
          <p style={{ fontFamily: "monospace", fontSize: 13, background: "#f8fafc", padding: 12, borderRadius: 8 }}>
            VITE_SUPABASE_URL=...<br />
            VITE_SUPABASE_ANON_KEY=...
          </p>
          <p className="card-subtitle">
            (valeurs disponibles dans ton projet Supabase, section API), puis relance l'application.
          </p>
        </div>
      </div>
    );
  }

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Navigate to="/login" replace />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/reset-password" element={<ResetPassword />} />
        <Route path="/profile" element={ <ProtectedRoute> <Profile /> </ProtectedRoute> } />
        <Route path="/dashboard" element={ <ProtectedRoute> <Dashboard /> </ProtectedRoute> } />
        <Route path="/admin" element={ <ProtectedRoute needAdmin={true}>  <Admin />  </ProtectedRoute> } />
      </Routes>
    </BrowserRouter>
  );
}
