import { useState, type ChangeEvent, type FormEvent } from "react";
import { supabase } from "../lib/supabase";
import { Link } from "react-router-dom";

export default function ForgotPassword() {
  const [email, setEmail] = useState<string>("");
  const [sent, setSent] = useState<boolean>(false);

  async function handleReset(e: FormEvent<HTMLFormElement>): Promise<void> {
    e.preventDefault();
    await supabase.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin + "/reset-password" });
    setSent(true);
  }

  if (sent) {
    return (
      <div className="page-center">
        <div className="card">
          <h1>Vérifie ta boîte mail</h1>
          <p className="card-subtitle">Si cet email existe, tu as reçu un lien de réinitialisation.</p>
          <Link className="link" to="/login">Retour à la connexion</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="page-center">
      <div className="card">
        <h1>Mot de passe oublié</h1>
        <p className="card-subtitle">On t'envoie un lien de réinitialisation</p>
        <form onSubmit={handleReset}>
          <input className="input" type="email" placeholder="Ton email" value={email} onChange={(e: ChangeEvent<HTMLInputElement>) => setEmail(e.target.value)} required />
          <button className="btn btn-primary">Envoyer le lien</button>
        </form>
        <p className="text-center mt-15"><Link className="link" to="/login">Retour à la connexion</Link></p>
      </div>
    </div>
  );
}
