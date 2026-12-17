import { useState } from "react";
import { supabase } from "../lib/supabase";
import { useNavigate, Link } from "react-router-dom";

export default function Login() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleLogin(e) {
    e.preventDefault();
    setError("");
    setLoading(true);

    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    setLoading(false);

    if (error) {
      // Message sécurisé : on ne dit pas si l'email existe, comme exige le cahier
      setError("Email ou mot de passe incorrect");
      return;
    }

    // Redirection selon le rôle
    const role = data.user.user_metadata?.role || "USER";
    if (role === "ADMIN") navigate("/admin");
    else navigate("/dashboard");
  }

  return (
    <div style={{ maxWidth: 400, margin: "50px auto", padding: 20 }}>
      <h1>Connexion</h1>
      <form onSubmit={handleLogin}>
        <input type="email" placeholder="Email" value={email} onChange={e => setEmail(e.target.value)} required style={{ width: "100%", padding: 10, marginBottom: 10 }} />
        <div style={{ display: "flex", gap: 5 }}>
          <input type={show ? "text" : "password"} placeholder="Mot de passe" value={password} onChange={e => setPassword(e.target.value)} required style={{ flex: 1, padding: 10, marginBottom: 10 }} />
          <button type="button" onClick={() => setShow(!show)}>{show ? "Masquer" : "Afficher"}</button>
        </div>
        {error && <p style={{ color: "red" }}>{error}</p>}
        <button disabled={loading} style={{ width: "100%", padding: 10, background: "black", color: "white" }}>
          {loading ? "Connexion..." : "Se connecter"}
        </button>
      </form>
      <p><Link to="/forgot-password">Mot de passe oublié ?</Link></p>
      <p>Pas de compte ? <Link to="/register">S'inscrire</Link></p>
    </div>
  );
}
