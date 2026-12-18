import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'

export default function Admin() {
  const [users, setUsers] = useState([])
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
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

  async function addUser(e) {
    e.preventDefault()
    const { error } = await supabase.from('Profiles').insert([{
      id: crypto.randomUUID(),
      full_name: name,
      email: email,
      role: 'USER',
      status: 'ACTIVE',
      created_at: new Date().toISOString(),
    }])
    if (error) alert(error.message)
    else { setName(''); setEmail(''); loadUsers() }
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
