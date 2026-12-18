import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { createClient } from '@supabase/supabase-js'


const supabaseAdmin = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_ANON_KEY,
  { auth: { storageKey: 'secondary-auth', persistSession: false, autoRefreshToken: false } }
)

export default function Admin() {
  const [users, setUsers] = useState([])
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  // --- AJOUT 2 : state pour le mot de passe ---
  const [password, setPassword] = useState('')
  const navigate = useNavigate()

  async function loadUsers() {
    const { data } = await supabase.from('Profiles').select('*').order('created_at', { ascending: false })
    setUsers(data || [])
  }

  useEffect(() => {
    const checkAdmin = async () => {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return navigate("/login")
      const { data: prof } = await supabase.from('Profiles').select('*').eq('id', user.id).single()
      if (prof?.role !== 'ADMIN') return navigate("/dashboard")
      loadUsers()
    }
    checkAdmin()
  }, [navigate])

  // --- AJOUT 3 : addUser avec password ---
  async function addUser(e) {
    e.preventDefault()

    // 1. Créer le compte dans Auth (email + password)
    const { data: authData, error: authError } = await supabaseAdmin.auth.signUp({
      email: email,
      password: password,
      options: { data: { full_name: name } }
    })
    if (authError) return alert("Erreur Auth : " + authError.message)
    if (!authData.user) return alert("Erreur : compte non créé")

    // 2. Créer la ligne dans Profiles avec le même id
    const { error } = await supabase.from('Profiles').insert([{
      id: authData.user.id,
      full_name: name,
      email: email,
      role: 'USER',
      status: 'ACTIVE',
      created_at: new Date().toISOString(),
    }])
    if (error) return alert("Erreur Profil : " + error.message)

    alert("Utilisateur créé ! Il peut se connecter avec son email + mot de passe.")
    setName(''); setEmail(''); setPassword('')
    loadUsers()
  }

  async function deleteUser(id) {
    if (!confirm('Supprimer cet user ?')) return
    const { error } = await supabase.from('Profiles').delete().eq('id', id)
    if (error) return alert("Erreur : " + error.message)
    loadUsers()
  }

  async function toggleRole(u) {
    const newRole = u.role === 'ADMIN' ? 'USER' : 'ADMIN'
    const { error } = await supabase.from('Profiles').update({ role: newRole }).eq('id', u.id)
    if (error) return alert("Erreur : " + error.message)
    loadUsers()
  }

  async function toggleStatus(u) {
    const newStatus = u.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE'
    const { error } = await supabase.from('Profiles').update({ status: newStatus }).eq('id', u.id)
    if (error) return alert("Erreur : " + error.message)
    loadUsers()
  }

  return (
    <div className="container">
      <Link to="/dashboard" className="link">← Retour Dashboard</Link>
      <div className="card-wide mt-15">
        <h1>Admin - Users</h1>
        <p className="card-subtitle">Gérer les utilisateurs</p>

        <form onSubmit={addUser} className="input-group">
          <input className="input" placeholder="Nom" value={name} onChange={e => setName(e.target.value)} required />
          <input className="input" placeholder="Email" value={email} onChange={e => setEmail(e.target.value)} required />
          {/* --- AJOUT 4 : le champ mot de passe dans le formulaire --- */}
          <input className="input" type="password" placeholder="Mot de passe (min 6 caractères)" value={password} onChange={e => setPassword(e.target.value)} required minLength={6} />
          <button type="submit" className="btn btn-primary" style={{ width: 'auto', padding: '13px 18px' }}>+ Ajouter</button>
        </form>

        <table>
          <thead><tr><th>Nom</th><th>Email</th><th>Rôle</th><th>Statut</th><th>Action</th></tr></thead>
          <tbody>
            {users.map(u => (
              <tr key={u.id}>
                <td>{u.full_name}</td>
                <td>{u.email}</td>
                <td>{u.role}</td>
                <td>
                  <span style={{ color: u.status === 'ACTIVE' ? 'green' : 'red', fontWeight: 'bold' }}>
                    ● {u.status}
                  </span>
                </td>
                <td>
                  <button onClick={() => toggleRole(u)} className="btn-small" style={{ marginRight: 8 }}>
                    {u.role === 'ADMIN' ? 'Passer USER' : 'Passer ADMIN'}
                  </button>
                  <button onClick={() => toggleStatus(u)} className="btn-small" style={{ marginRight: 8, color: u.status === 'ACTIVE' ? '#f59e0b' : 'green' }}>
                    {u.status === 'ACTIVE' ? 'Suspendre' : 'Activer'}
                  </button>
                  <button onClick={() => deleteUser(u.id)} className="btn-small" style={{ color: '#ef4444' }}>Supprimer</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {users.length === 0 && <p className="card-subtitle mt-15">Aucun user.</p>}
      </div>
    </div>
  )
}
