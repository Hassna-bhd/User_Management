import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import { Link, useNavigate } from "react-router-dom";

export default function ResetPassword() {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) setReady(true);
    });
    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY" || session) setReady(true);
    });
    return () => listener.subscription.unsubscribe();
  }, []);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    if (password.length < 8) { setError("8 caractères minimum."); return; }
    if (password !== confirm) { setError("Les deux mots de passe ne correspondent pas."); return; }
    const { error } = await supabase.auth.updateUser({ password });
    if (error) { setError(error.message); return; }
    await supabase.auth.signOut();
    setDone(true);
    setTimeout(() => navigate("/login"), 2000);
  }

  if (done) {
    return (
      <div className="page-center"><div className="card">
        <h1>Mot de passe modifié</h1>
        <p className="card-subtitle">Redirection vers la connexion...</p>
      </div></div>
    );
  }

  if (!ready) {
    return (
      <div className="page-center"><div className="card">
        <h1>Lien invalide ou expiré</h1>
        <p className="card-subtitle">Demande un nouveau lien de réinitialisation.</p>
        <Link className="link" to="/forgot-password">Mot de passe oublié</Link>
      </div></div>
    );
  }

  return (
    <div className="page-center"><div className="card">
      <h1>Nouveau mot de passe</h1>
      <p className="card-subtitle">Choisis ton nouveau mot de passe</p>
      <form onSubmit={handleSubmit}>
        <input className="input" type="password" placeholder="Nouveau mot de passe (8 min.)" value={password} onChange={e => setPassword(e.target.value)} required />
        <input className="input" type="password" placeholder="Confirme le mot de passe" value={confirm} onChange={e => setConfirm(e.target.value)} required />
        {error && <p className="card-subtitle">{error}</p>}
        <button className="btn btn-primary">Enregistrer</button>
      </form>
    </div></div>
  );
}
