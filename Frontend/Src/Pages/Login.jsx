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
    if (error) return setError("Email ou mot de passe incorrect");
    const role = data.user.user_metadata?.role || "USER";
    navigate(role === "ADMIN" ? "/admin" : "/dashboard");
  }

  return (
    <div className="page-center">
      <div className="card">
        <h1>Connexion 👋</h1>
        <p className="card-subtitle">Ravi de te revoir, connecte-toi</p>
        <form onSubmit={handleLogin}>
          <input className="input" type="email" placeholder="Email" value={email} onChange={e => setEmail(e.target.value)} required />
          <div className="input-group">
            <input className="input" type={show ? "text" : "password"} placeholder="Mot de passe" value={password} onChange={e => setPassword(e.target.value)} required />
            <button type="button" className="btn-small" onClick={() => setShow(!show)}>{show ? "Masquer" : "Afficher"}</button>
          </div>
          {error && <div className="error-box">{error}</div>}
          <button disabled={loading} className="btn btn-primary">{loading ? "Connexion..." : "Se connecter"}</button>
        </form>
        <p className="text-center mt-15"><Link className="link" to="/forgot-password">Mot de passe oublié ?</Link></p>
        <p className="text-center mt-15">Pas de compte ? <Link className="link" to="/register">S'inscrire</Link></p>
      </div>
    </div>
  );
}
