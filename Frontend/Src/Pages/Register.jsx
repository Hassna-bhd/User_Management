import { useState } from "react";
import { supabase } from "../lib/supabase";
import { useNavigate, Link } from "react-router-dom";

export default function Register() {
  const navigate = useNavigate();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleRegister(e) {
    e.preventDefault();
    setError("");
    if (password.length < 6) return setError("Mot de passe : minimum 6 caractères");
    if (password !== confirm) return setError("Les mots de passe ne correspondent pas");
    setLoading(true);
    const { error } = await supabase.auth.signUp({
      email, password,
      options: { data: { full_name: fullName, role: "USER" } }
    });
    setLoading(false);
    if (error) {
      if (error.message.includes("already")) setError("Cet email existe déjà");
      else setError(error.message);
      return;
    }
    alert("Compte créé ! Connecte-toi");
    navigate("/login");
  }

  return (
    <div className="page-center">
      <div className="card">
        <h1>Inscription</h1>
        <p className="card-subtitle">Crée ton compte en 1 minute</p>
        <form onSubmit={handleRegister}>
          <input className="input" placeholder="Nom complet" value={fullName} onChange={e => setFullName(e.target.value)} required />
          <input className="input" type="email" placeholder="Email" value={email} onChange={e => setEmail(e.target.value)} required />
          <input className="input" type="password" placeholder="Mot de passe" value={password} onChange={e => setPassword(e.target.value)} required />
          <input className="input" type="password" placeholder="Confirmer le mot de passe" value={confirm} onChange={e => setConfirm(e.target.value)} required />
          {password && confirm && password !== confirm && <div className="error-box">Les mots de passe ne correspondent pas</div>}
          {error && <div className="error-box">{error}</div>}
          <button disabled={loading} className="btn btn-primary">{loading ? "Création..." : "Créer mon compte"}</button>
        </form>
        <p className="text-center mt-15">Déjà un compte ? <Link className="link" to="/login">Se connecter</Link></p>
      </div>
    </div>
  );
}
