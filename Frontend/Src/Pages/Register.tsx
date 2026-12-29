import { useState, type ChangeEvent, type FormEvent } from "react";
import { useNavigate, Link } from "react-router-dom";
import { supabase } from "../lib/supabase";

interface PasswordChecks {
  length: boolean;
  upper: boolean;
  lower: boolean;
  number: boolean;
  special: boolean;
}

export default function Register() {
  const [fullName, setFullName] = useState<string>("");
  const [email, setEmail] = useState<string>("");
  const [password, setPassword] = useState<string>("");
  const [confirmPassword, setConfirmPassword] = useState<string>("");
  const [error, setError] = useState<string>("");
  const [success, setSuccess] = useState<string>("");
  const [loading, setLoading] = useState<boolean>(false);
  const [accept, setAccept] = useState<boolean>(false);
  const [show, setShow] = useState<boolean>(false);
  const [showConfirm, setShowConfirm] = useState<boolean>(false);
  const navigate = useNavigate();

  const checks: PasswordChecks = {
    length: password.length >= 8,
    upper: /[A-Z]/.test(password),
    lower: /[a-z]/.test(password),
    number: /[0-9]/.test(password),
    special: /[!@#$%^&*(),.?":{}|<>]/.test(password),
  };

  const score: number = Object.values(checks).filter(Boolean).length;
  const isStrong: boolean = score === 5;

  const getStrengthText = (): string => {
    if (!password) return "";
    if (score <= 2) return "Faible";
    if (score <= 4) return "Moyen";
    return "Fort";
  };

  const getStrengthColor = (): string => {
    if (score <= 2) return "#ef4444";
    if (score <= 4) return "#f59e0b";
    return "#16a34a";
  };

  const handleRegister = async (e: FormEvent<HTMLFormElement>): Promise<void> => {
    e.preventDefault();
    setError("");
    setSuccess("");

    if (!isStrong) {
      setError("Votre mot de passe doit être Fort : 8 caractères, majuscule, minuscule, chiffre et caractère spécial.");
      return;
    }

    if (password !== confirmPassword) {
      setError("Les deux mots de passe ne correspondent pas.");
      return;
    }

    if (!accept) {
      setError("Tu dois cocher la case pour accepter les conditions.");
      return;
    }

    setLoading(true);
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { full_name: fullName } },
    });
    setLoading(false);

    if (error) {
      if (error.message.includes("already registered") || error.message.includes("already exists")) {
        setError("Cet adresse email existe déjà. Veuillez vous connecter.");
        setTimeout(() => navigate("/login"), 2000);
        return;
      }
      setError(error.message);
      return;
    }

    if (data.user && data.user.identities && data.user.identities.length === 0) {
      setError("Cet adresse email existe déjà. Veuillez vous connecter.");
      setTimeout(() => navigate("/login"), 2000);
      return;
    }
    setSuccess("Compte créé avec succès ! Vous pouvez maintenant vous connecter.");
    setTimeout(() => navigate("/login"), 1500);
  };

  return (
    <div className="page-center">
      <div className="card">
        <h1>Créer un compte</h1>
        <p className="card-subtitle">Rejoignez W&C.</p>

        {error && <div className="error-box">{error}</div>}
        {success && <div className="success-box">{success}</div>}

        <form onSubmit={handleRegister}>
          <label className="label">Nom complet</label>
          <input className="input" type="text" placeholder="Nom Prénom" value={fullName} onChange={(e: ChangeEvent<HTMLInputElement>) => setFullName(e.target.value)} required />

          <label className="label">Email</label>
          <input className="input" type="email" placeholder="exemple@gmail.com" value={email} onChange={(e: ChangeEvent<HTMLInputElement>) => setEmail(e.target.value)} required />

          <label className="label">Mot de passe</label>
          
          <div className="password-wrap">
            <input className="input" type={show ? "text" : "password"} placeholder="Mot de passe fort" value={password} onChange={(e: ChangeEvent<HTMLInputElement>) => setPassword(e.target.value)} required />
            <button type="button" className="eye-btn" onClick={() => setShow(!show)}>{show ? "🙈" : "👁️"}</button>
          </div>

          {password && (
            <div style={{ marginBottom: 12 }}>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, marginBottom: 5 }}>
                <span>Force du mot de passe :</span>
                <b style={{ color: getStrengthColor() }}>{getStrengthText()}</b>
              </div>
              <div style={{ height: 8, background: "#e2e8f0", borderRadius: 10, overflow: "hidden" }}>
                <div style={{ width: `${(score / 5) * 100}%`, height: "100%", background: getStrengthColor(), transition: "0.3s" }}></div>
              </div>
              <ul style={{ listStyle: "none", fontSize: 13, marginTop: 10, color: "#64748b" }}>
                <li>{checks.length ? "✅" : "❌"} 8 caractères minimum</li>
                <li>{checks.upper ? "✅" : "❌"} 1 majuscule (A-Z)</li>
                <li>{checks.lower ? "✅" : "❌"} 1 minuscule (a-z)</li>
                <li>{checks.number ? "✅" : "❌"} 1 chiffre (0-9)</li>
                <li>{checks.special ? "✅" : "❌"} 1 caractère spécial (!@#...)</li>
              </ul>
            </div>
          )}

          <label className="label">Confirmer le mot de passe</label>
          <div className="password-wrap">
            <input className="input" type={showConfirm ? "text" : "password"} placeholder="Retapez le mot de passe" value={confirmPassword} onChange={(e: ChangeEvent<HTMLInputElement>) => setConfirmPassword(e.target.value)} required />
            <button type="button" className="eye-btn" onClick={() => setShowConfirm(!showConfirm)}>{showConfirm ? "🙈" : "👁️"}</button>
          </div>

          <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 14, marginBottom: 15, cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={accept}
              onChange={(e: ChangeEvent<HTMLInputElement>) => setAccept(e.target.checked)}
            />
            J'accepte les conditions d'utilisation
          </label>
          <button className="btn btn-primary" type="submit" disabled={loading || !accept}>
            {loading ? "Création..." : "S'inscrire"}
          </button>
        </form>

        <p className="text-center mt-15">
          Déjà un compte ? <Link className="link" to="/login">Se connecter</Link>
        </p>
      </div>
    </div>
  );
}
