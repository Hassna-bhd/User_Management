import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'

export default function Admin() {
  const [users, setUsers] = useState([])
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')

  async function loadUsers() {
    const { data } = await supabase.from('Profiles').select('*').order('created_at', { ascending: false })
    setUsers(data || [])
  }
  useEffect(() => { loadUsers() }, [])

  async function addUser(e) {
    e.preventDefault()
    const { error } = await supabase.from('Profiles').insert([{ name, email, role: 'user' }])
    if (error) alert(error.message)
    else { setName(''); setEmail(''); loadUsers() }
  }

  async function deleteUser(id) {
    if (!confirm('Supprimer cet user ?')) return
    await supabase.from('Profiles').delete().eq('id', id)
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
          <thead><tr><th>Nom</th><th>Email</th><th>Rôle</th><th>Action</th></tr></thead>
          <tbody>
            {users.map(u => (
              <tr key={u.id}>
                <td>{u.name}</td><td>{u.email}</td><td>{u.role}</td>
                <td><button onClick={() => deleteUser(u.id)} className="btn-small" style={{ color: '#ef4444' }}>Supprimer</button></td>
              </tr>
            ))}
          </tbody>
        </table>
        {users.length === 0 && <p className="card-subtitle mt-15">Aucun user. Crée ta table `users` dans Supabase.</p>}
      </div>
    </div>
  )
}
