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

    // Validations exigées par le cahier
    if (password.length < 6) return setError("Mot de passe : minimum 6 caractères");
    if (password !== confirm) return setError("Les mots de passe ne correspondent pas");
    if (!email.includes("@")) return setError("Email invalide");

    setLoading(true);
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { full_name: fullName, role: "USER" } }
    });
    setLoading(false);

    if (error) {
      if (error.message.includes("already")) setError("Cet email existe déjà");
      else setError(error.message);
      return;
    }
    alert("Compte créé ! Vérifie ton email");
    navigate("/login");
  }

  return (
    <div style={{ maxWidth: 400, margin: "50px auto", padding: 20 }}>
      <h1>Inscription</h1>
      <form onSubmit={handleRegister}>
        <input placeholder="Nom complet" value={fullName} onChange={e => setFullName(e.target.value)} required style={{ width: "100%", padding: 10, marginBottom: 10 }} />
        <input type="email" placeholder="Email" value={email} onChange={e => setEmail(e.target.value)} required style={{ width: "100%", padding: 10, marginBottom: 10 }} />
        <input type="password" placeholder="Mot de passe" value={password} onChange={e => setPassword(e.target.value)} required style={{ width: "100%", padding: 10, marginBottom: 10 }} />
        <input type="password" placeholder="Confirmer le mot de passe" value={confirm} onChange={e => setConfirm(e.target.value)} required style={{ width: "100%", padding: 10, marginBottom: 10 }} />
        {password && confirm && password !== confirm && <p style={{ color: "red" }}>Les mots de passe ne correspondent pas</p>}
        {error && <p style={{ color: "red" }}>{error}</p>}
        <button disabled={loading} style={{ width: "100%", padding: 10, background: "black", color: "white" }}>
          {loading ? "Création..." : "Créer mon compte"}
        </button>
      </form>
      <p>Déjà un compte ? <Link to="/login">Se connecter</Link></p>
    </div>
  );
}
