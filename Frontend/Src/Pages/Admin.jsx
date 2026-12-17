import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import { useNavigate } from "react-router-dom";

export default function Admin() {
  const navigate = useNavigate();
  const [users, setUsers] = useState([]);
  const [search, setSearch] = useState("");
  const [toDelete, setToDelete] = useState(null);

  useEffect(() => {
    async function load() {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user || user.user_metadata?.role !== "ADMIN") {
        navigate("/dashboard"); // Protection : USER ne peut pas aller sur /admin
        return;
      }
      const { data } = await supabase.from("profiles").select("*").order("created_at", { ascending: false });
      setUsers(data || []);
    }
    load();
  }, [navigate]);

  async function changeRole(id, newRole) {
    await supabase.from("profiles").update({ role: newRole }).eq("id", id);
    setUsers(users.map(u => u.id === id ? { ...u, role: newRole } : u));
  }

  async function changeStatus(id, newStatus) {
    await supabase.from("profiles").update({ status: newStatus }).eq("id", id);
    setUsers(users.map(u => u.id === id ? { ...u, status: newStatus } : u));
  }

  async function confirmDelete() {
    await supabase.from("profiles").delete().eq("id", toDelete.id);
    setUsers(users.filter(u => u.id !== toDelete.id));
    setToDelete(null);
  }

  const filtered = users.filter(u => u.full_name?.toLowerCase().includes(search.toLowerCase()) || u.email?.toLowerCase().includes(search.toLowerCase()));

  return (
    <div style={{ maxWidth: 800, margin: "30px auto", padding: 20 }}>
      <h1>Console Admin</h1>
      <input placeholder="Rechercher..." value={search} onChange={e => setSearch(e.target.value)} style={{ width: "100%", padding: 10, marginBottom: 15 }} />
      {filtered.length === 0 && <p>Aucun utilisateur trouvé.</p>}
      <table style={{ width: "100%", borderCollapse: "collapse" }}>
        <thead><tr style={{ background: "#eee" }}><th style={{ padding: 8, textAlign: "left" }}>Nom</th><th>Email</th><th>Rôle</th><th>Statut</th><th>Date</th><th>Action</th></tr></thead>
        <tbody>
          {filtered.map(u => (
            <tr key={u.id} style={{ borderBottom: "1px solid #ddd" }}>
              <td style={{ padding: 8 }}>{u.full_name}</td>
              <td style={{ padding: 8 }}>{u.email}</td>
              <td><select value={u.role} onChange={e => changeRole(u.id, e.target.value)}><option value="USER">USER</option><option value="ADMIN">ADMIN</option></select></td>
              <td><select value={u.status || "ACTIVE"} onChange={e => changeStatus(u.id, e.target.value)}><option value="ACTIVE">ACTIVE</option><option value="SUSPENDED">SUSPENDED</option></select></td>
              <td>{new Date(u.created_at).toLocaleDateString()}</td>
              <td><button onClick={() => setToDelete(u)} style={{ background: "red", color: "white" }}>Supprimer</button></td>
            </tr>
          ))}
        </tbody>
      </table>

      {toDelete && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.5)", display: "flex", alignItems: "center", justifyContent: "center" }}>
          <div style={{ background: "white", padding: 20, borderRadius: 8, maxWidth: 400 }}>
            <h3>Supprimer {toDelete.full_name} ?</h3>
            <p>Cette action est irréversible.</p>
            <button onClick={confirmDelete} style={{ background: "red", color: "white", padding: 10, marginRight: 10 }}>Oui, supprimer</button>
            <button onClick={() => setToDelete(null)} style={{ padding: 10 }}>Annuler</button>
          </div>
        </div>
      )}
    </div>
  );
    }
