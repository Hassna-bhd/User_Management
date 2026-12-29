import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { createClient } from '@supabase/supabase-js'
import type { User } from '@supabase/supabase-js'
import type { Profile, UserRole, AccountStatus } from '../types/profile'

const supabaseAdmin = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_ANON_KEY,
  { auth: { storageKey: 'secondary-auth', persistSession: false, autoRefreshToken: false } }
)

export default function Admin() {
  const [users, setUsers] = useState<Profile[]>([])
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const navigate = useNavigate()

  const [me, setMe] = useState<User | null>(null)
  const [search, setSearch] = useState('')

  const [filterRole, setFilterRole] = useState<'ALL' | UserRole>('ALL')
  const [filterStatus, setFilterStatus] = useState<'ALL' | AccountStatus>('ALL')

  const checks = {
    length: password.length >= 8,
    upper: /[A-Z]/.test(password),
    lower: /[a-z]/.test(password),
    number: /[0-9]/.test(password),
    special: /[!@#$%^&*(),.?":{}|<>]/.test(password),
  }
  const score = Object.values(checks).filter(Boolean).length
  const isStrong = score === 5
  const getStrengthText = () => {
    if (!password) return ""
    if (score <= 2) return "Faible"
    if (score <= 4) return "Moyen"
    return "Fort"
  }
  const getStrengthColor = () => {
    if (score <= 2) return "#ef4444"
    if (score <= 4) return "#f59e0b"
    return "#16a34a"
  }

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
      setMe(user)
      loadUsers()
    }
    checkAdmin()
  }, [navigate])

  const filteredUsers = users.filter((u) => {
    const q = search.toLowerCase().trim()
    const matchSearch = !q ||
      u.full_name?.toLowerCase().includes(q) ||
      u.email?.toLowerCase().includes(q)
    const matchRole = filterRole === 'ALL' || u.role === filterRole
    const matchStatus = filterStatus === 'ALL' || u.status === filterStatus
    return matchSearch && matchRole && matchStatus
  })

  async function addUser(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setError('')
    if (!isStrong) {
      setError("Votre mot de passe doit être Fort : 8 caractères, majuscule, minuscule, chiffre et caractère spécial.")
      return
    }
    if (password !== confirmPassword) {
      setError("Les deux mots de passe ne correspondent pas.")
      return
    }
    const { data: authData, error: authError } = await supabaseAdmin.auth.signUp({
      email: email,
      password: password,
      options: { data: { full_name: name } }
    })
    if (authError) {
      if (authError.message.includes("already registered")) {
        setError("Cet email existe déjà dans Auth. Va dans Supabase > Authentication > Users et supprime-le d'abord, puis réessaie.")
      } else {
        setError("Erreur Auth : " + authError.message)
      }
      return
    }
    if (!authData.user) {
      setError("Erreur : compte non créé")
      return
    }
    const newUser: Profile = {
      id: authData.user.id,
      full_name: name,
      email: email,
      role: 'USER',
      status: 'ACTIVE',
      created_at: new Date().toISOString(),
    }
    const { error: profileError } = await supabase.from('Profiles').upsert([newUser])
    if (profileError) {
      setError("Erreur Profil : " + profileError.message)
      return
    }
    setUsers(prev => [newUser, ...prev])
    alert("Utilisateur créé ! Il peut se connecter avec son email + mot de passe.")
    setName(''); setEmail(''); setPassword(''); setConfirmPassword('')
  }

  async function deleteUser(id: string, email: string | null) {
    if (!confirm(`Supprimer ${email} ? Il ne pourra plus se connecter.`)) return

    const { data, error } = await supabase.functions.invoke('delete-user', {
      body: { user_id: id }
    })

    if (error || data?.error) {
      alert("Erreur : " + (data?.error || error.message))
      return
    }

    setUsers(prev => prev.filter(u => u.id !== id))
    alert("Utilisateur supprimé partout ✅")
  }

  async function toggleRole(u: Profile) {
    if (me && u.id === me.id) {
      alert("Vous ne pouvez pas changer votre propre rôle.")
      return
    }
    const newRole: UserRole = u.role === 'ADMIN' ? 'USER' : 'ADMIN'
    const { error } = await supabase.from('Profiles').update({ role: newRole }).eq('id', u.id)
    if (error) return alert("Erreur : " + error.message)
    setUsers(prev => prev.map(x => x.id === u.id ? { ...x, role: newRole } : x))
  }

  async function toggleStatus(u: Profile) {
    if (me && u.id === me.id) {
      alert("Vous ne pouvez pas suspendre votre propre compte.")
      return
    }
    const newStatus: AccountStatus = u.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE'
    const { error } = await supabase.from('Profiles').update({ status: newStatus }).eq('id', u.id)
    if (error) return alert("Erreur : " + error.message)
    setUsers(prev => prev.map(x => x.id === u.id ? { ...x, status: newStatus } : x))
  }

  return (
    <div className="container">
      <Link to="/dashboard" className="link">← Retour Dashboard</Link>
      <div className="card-wide mt-15">
        <h1>Admin - Users</h1>
        <p className="card-subtitle">Gérer les utilisateurs</p>
        {error && <div className="error-box">{error}</div>}
        <form onSubmit={addUser} className="admin-form">
          <div className="input-group">
            <input className="input" placeholder="Nom" value={name} onChange={e => setName(e.target.value)} required />
            <input className="input" placeholder="Email" value={email} onChange={e => setEmail(e.target.value)} required />
          </div>
          <div className="input-group">
            <input className="input" type={showPassword ? "text" : "password"} placeholder="Mot de passe fort" value={password} onChange={e => setPassword(e.target.value)} required />
            <input className="input" type={showPassword ? "text" : "password"} placeholder="Confirmer le mot de passe" value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} required />
            <button type="button" onClick={() => setShowPassword(!showPassword)} className="btn-small" style={{ cursor: 'pointer' }}>{showPassword ? "🙈" : "👁️"}</button>
            <button type="submit" className="btn btn-primary" style={{ width: 'auto', padding: '13px 18px' }}>+ Ajouter</button>
          </div>
          {password && (
            <div style={{ marginBottom: 15 }}>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, marginBottom: 5 }}>
                <span>Force du mot de passe :</span>
                <b style={{ color: getStrengthColor() }}>{getStrengthText()}</b>
              </div>
              <div style={{ height: 8, background: "#e2e8f0", borderRadius: 10, overflow: "hidden" }}>
                <div style={{ width: `${(score / 5) * 100}%`, height: "100%", background: getStrengthColor(), transition: "0.3s" }}></div>
              </div>
              <ul style={{ listStyle: "none", fontSize: 13, marginTop: 10, color: "#64748b", display: "flex", gap: 15, flexWrap: "wrap", padding: 0 }}>
                <li>{checks.length ? "✅" : "❌"} 8 caractères</li>
                <li>{checks.upper ? "✅" : "❌"} 1 majuscule</li>
                <li>{checks.lower ? "✅" : "❌"} 1 minuscule</li>
                <li>{checks.number ? "✅" : "❌"} 1 chiffre</li>
                <li>{checks.special ? "✅" : "❌"} 1 spécial</li>
              </ul>
            </div>
          )}
        </form>

        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', margin: '20px 0 10px' }}>
          <input
            className="input"
            style={{ flex: 2, minWidth: 200 }}
            placeholder="🔍 Rechercher par nom ou email..."
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
          <select className="input" style={{ flex: 1, minWidth: 120 }} value={filterRole} onChange={e => setFilterRole(e.target.value as 'ALL' | UserRole)}>
            <option value="ALL">Tous les rôles</option>
            <option value="USER">USER</option>
            <option value="ADMIN">ADMIN</option>
          </select>
          <select className="input" style={{ flex: 1, minWidth: 120 }} value={filterStatus} onChange={e => setFilterStatus(e.target.value as 'ALL' | AccountStatus)}>
            <option value="ALL">Tous les statuts</option>
            <option value="ACTIVE">Actif</option>
            <option value="SUSPENDED">Suspendu</option>
          </select>
          {(search || filterRole !== 'ALL' || filterStatus !== 'ALL') && (
            <button className="btn-small" onClick={() => { setSearch(''); setFilterRole('ALL'); setFilterStatus('ALL') }}>✕ Effacer</button>
          )}
        </div>
        <p className="card-subtitle">{filteredUsers.length} utilisateur(s) trouvé(s) sur {users.length}</p>

        <div className="table-scroll">
        <table className="admin-table">
          <thead><tr><th>Nom</th><th>Email</th><th>Rôle</th><th>Statut</th><th>Action</th></tr></thead>
          <tbody>
            {filteredUsers.map(u => (
              <tr key={u.id}>
                <td>{u.full_name}</td>
                <td>{u.email}</td>
                <td>{u.role}</td>
                <td><span style={{ color: u.status === 'ACTIVE' ? 'green' : 'red', fontWeight: 'bold' }}>● {u.status}</span></td>
                <td>
                  <button onClick={() => toggleRole(u)} className="btn-small" style={{ marginRight: 8 }}>{u.role === 'ADMIN' ? 'Passer USER' : 'Passer ADMIN'}</button>
                  <button onClick={() => toggleStatus(u)} className="btn-small" style={{ marginRight: 8, color: u.status === 'ACTIVE' ? '#f59e0b' : 'green' }}>{u.status === 'ACTIVE' ? 'Suspendre' : 'Activer'}</button>
                  <button onClick={() => deleteUser(u.id, u.email)} className="btn-small" style={{ color: '#ef4444' }}>Supprimer</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        </div>
        {filteredUsers.length === 0 && <p className="card-subtitle mt-15">Aucun user trouvé pour cette recherche.</p>}
      </div>
    </div>
  )
}
