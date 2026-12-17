import { useState } from "react";
import { supabase } from "../lib/supabase";
import { Link } from "react-router-dom";

export default function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);

  async function handleReset(e) {
    e.preventDefault();
    await supabase.auth.resetPasswordForEmail(email);
    setSent(true);
  }

  if (sent) return <div style={{ maxWidth: 400, margin: "50px auto" }}><h1>Vérifie ta boîte mail</h1><p>Si cet email existe, tu as reçu un lien de réinitialisation.</p><Link to="/login">Retour</Link></div>;

  return (
    <div style={{ maxWidth: 400, margin: "50px auto", padding: 20 }}>
      <h1>Mot de passe oublié</h1>
      <form onSubmit={handleReset}>
        <input type="email" placeholder="Ton email" value={email} onChange={e => setEmail(e.target.value)} required style={{ width: "100%", padding: 10, marginBottom: 10 }} />
        <button style={{ width: "100%", padding: 10, background: "black", color: "white" }}>Envoyer le lien</button>
      </form>
      <p><Link to="/login">Retour à la connexion</Link></p>
    </div>
  );
}
