import { useState, type ChangeEvent, type FormEvent } from "react";
import { supabase } from "../lib/supabase";
import { useNavigate, Link } from "react-router-dom";
import type { Profile } from "../types/profile";

export default function Login() {
  const navigate = useNavigate();
  const [email, setEmail] = useState<string>("");
  const [password, setPassword] = useState<string>("");
  const [show, setShow] = useState<boolean>(false);
  const [error, setError] = useState<string>("");
  const [loading, setLoading] = useState<boolean>(false);

  const handleLogin = async (e: FormEvent<HTMLFormElement>): Promise<void> => {
    e.preventDefault();
    setError("");
    setLoading(true);

    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      setLoading(false);
      setError("Email ou mot de passe incorrect.");
      return;
    }

    const { data: profile } = await supabase
      .from("Profiles")
      .select("status, role")
      .eq("id", data.user.id)
      .maybeSingle<Pick<Profile, "role" | "status">>();

    if (profile?.status === "SUSPENDED") {
      await supabase.auth.signOut();
      setLoading(false);
      setError("Votre compte est SUSPENDED. Veuillez contacter l'administrateur.");
      return;
    }

    if (!profile) {
      setLoading(false);
      navigate("/dashboard");
      return;
    }

    setLoading(false);
    if (profile.role === "ADMIN") navigate("/admin");
    else navigate("/dashboard");
  };

  return (
    <div className="page-center">
      <div className="card">
        <h1>Connexion</h1>
        <p className="card-subtitle">Ravi de te revoir, connecte-toi</p>
        <form onSubmit={handleLogin}>
          <input className="input" type="email" placeholder="Email" value={email} onChange={(e: ChangeEvent<HTMLInputElement>) => setEmail(e.target.value)} required />
          
          <div className="password-wrap">
            <input className="input" type={show ? "text" : "password"} placeholder="Mot de passe" value={password} onChange={(e: ChangeEvent<HTMLInputElement>) => setPassword(e.target.value)} required />
            <button type="button" className="eye-btn" onClick={() => setShow(!show)}>{show ? "🙈" : "👁️"}</button>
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
