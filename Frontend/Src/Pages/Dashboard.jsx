import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "../lib/supabase";

export default function Dashboard() {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [allUsers, setAllUsers] = useState([]);
  const navigate = useNavigate();

  useEffect(() => {
    const load = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return navigate("/login");
      setUser(user);

      
      const { data: prof } = await supabase
        .from("Profiles")
        .select("*")
        .eq("id", user.id)
        .maybeSingle();

      let finalProfile = prof;

      if (!prof) {
        const { data: newProf } = await supabase
          .from("Profiles")
          .insert({
            id: user.id,
            full_name: user.user_metadata?.full_name || "",
            email: user.email,
            role: "USER",
            status: "ACTIVE",
          })
          .select()
          .single();
        finalProfile = newProf;
      }

      setProfile(finalProfile);

      
      if (finalProfile?.role === "ADMIN") {
        const { data: users } = await supabase
          .from("Profiles")
          .select("*")
          .order("created_at", { ascending: false });
        setAllUsers(users || []);
      }
    };
    load();
  }, [navigate]);

  const handleLogout = async () => {
    await supabase.auth.signOut();
    navigate("/login");
  };


  const handleDelete = async (id) => {
  if (!window.confirm("Supprimer définitivement cet utilisateur ?")) return;

  const { data, error } = await supabase.functions.invoke("delete-user", {
    body: { userId: id },
  });

  if (error) {
    alert("Erreur : " + error.message);
    return;
  }
  setAllUsers(allUsers.filter((u) => u.id !== id));
  alert("Utilisateur supprimé de la base de données !");
};


  const handleToggleRole = async (u) => {
    const newRole = u.role === "ADMIN" ? "USER" : "ADMIN";
    await supabase.from("Profiles").update({ role: newRole }).eq("id", u.id);
    setAllUsers(allUsers.map((x) => x.id === u.id ? { ...x, role: newRole } : x));
  };

  if (!user) return <p style={{ padding: 20 }}>Chargement...</p>;
  if (!profile) return <p style={{ padding: 20 }}>Création de ton profil...</p>;
  
  const nom = profile.full_name || user.email.split("@")[0];
  const dateInscription = new Date(user.created_at).toLocaleDateString("fr-FR", {
    day: "2-digit", month: "short", year: "numeric",
  });
  const isAdmin = profile.role === "ADMIN";

  return (
    <div className="dash-layout">
      <div className="dash-sidebar">
        <div>
          <div className="dash-logo-box">
            <div className="dash-logo-circle">W</div>
            <div><b>W&C.</b><br /><small className="dash-logo-sub">User Management System</small></div>
          </div>
          <p className="dash-menu-label">MENU</p>
          <div className="dash-menu-item active">⊞ &nbsp; Tableau de bord</div>
          <div className="dash-menu-item" onClick={() => navigate("/profile")}>👤 &nbsp; Mon Profil</div>
          {isAdmin && <div className="dash-menu-item">👥 &nbsp; Gestion Utilisateurs</div>}
        </div>
        <div>
          <div className="dash-help-box"><b>❓ Besoin d'aide ?</b><br /><small>Contactez l'administrateur.</small><br /><u style={{ cursor: "pointer" }}>Contacter →</u></div>
          <p className="dash-footer">© 2026 W&C.<br />Version 1.0 - Wireframe</p>
        </div>
      </div>

      <div className="dash-content">
        <div className="dash-topbar">
          <div className="dash-avatar">👤</div>
          <div><b className="dash-capitalize">{nom}</b><br /><small style={{ color: "#888" }}>{user.email}</small></div>
          <button className="dash-btn-logout" onClick={handleLogout}>Déconnexion ⤴</button>
        </div>

        <div className="dash-main">
          <small className="dash-breadcrumb">Accueil &nbsp;/&nbsp; <b>Tableau de bord</b></small>
          <h1 className="dash-title">Bienvenue {nom}</h1>
          <p className="dash-subtitle">Voici un aperçu de vos informations personnelles.</p>

          <div className="dash-cards">
            <div className="dash-card">
              <div className="dash-card-top"><span className="dash-card-icon">👤</span><div><small className="dash-card-label">Mon Rôle</small><h2 className="dash-card-value">{profile.role}</h2></div></div>
              <p className="dash-card-footer">Type de compte</p>
            </div>
            <div className="dash-card">
              <div className="dash-card-top"><span className="dash-card-icon">✓</span><div><small className="dash-card-label">Mon Statut</small><h2 className="dash-card-value">● {profile.status}</h2></div></div>
              <p className="dash-card-footer">Compte actif</p>
            </div>
            <div className="dash-card">
              <div className="dash-card-top"><span className="dash-card-icon">📅</span><div><small className="dash-card-label">Membre depuis</small><h2 className="dash-card-value">{dateInscription}</h2></div></div>
              <p className="dash-card-footer">Date d'inscription</p>
            </div>
          </div>

          <div className="dash-info-box">
            <div className="dash-info-header"><h3>Mes informations</h3><button className="dash-btn-edit" onClick={() => navigate("/profile")}>✎ Modifier</button></div>
            <table className="dash-info-table">
              <thead><tr><th>Champ</th><th>Détail</th></tr></thead>
              <tbody>
                <tr><td>Nom complet</td><td className="dash-capitalize">{nom}</td></tr>
                <tr><td>Adresse e-mail</td><td>{user.email}</td></tr>
                <tr><td>Rôle</td><td><span className="dash-badge">{profile.role}</span></td></tr>
                <tr><td>Statut</td><td><span className="dash-badge">● {profile.status}</span></td></tr>
                <tr><td>Membre depuis</td><td>{dateInscription}</td></tr>
              </tbody>
            </table>
            <div className="dash-info-footer">5 informations affichées</div>
          </div>

          
          {isAdmin && (
            <div className="dash-info-box" style={{ marginTop: 20 }}>
              <div className="dash-info-header"><h3>Liste des Utilisateurs ({allUsers.length})</h3></div>
              <table className="dash-info-table">
                <thead><tr><th>Nom</th><th>Email</th><th>Rôle</th><th>Statut</th><th>Actions</th></tr></thead>
                <tbody>
                  {allUsers.map((u) => (
                    <tr key={u.id}>
                      <td>{u.full_name}</td>
                      <td>{u.email}</td>
                      <td><span className="dash-badge">{u.role}</span></td>
                      <td>{u.status}</td>
                      <td>
                        <button onClick={() => handleToggleRole(u)} style={{ marginRight: 8, cursor: "pointer" }}>
                          {u.role === "ADMIN" ? "Passer USER" : "Passer ADMIN"}
                        </button>
                        <button onClick={() => handleDelete(u.id)} style={{ cursor: "pointer", color: "red" }}>Supprimer</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          

        </div>
      </div>
    </div>
  );
}
