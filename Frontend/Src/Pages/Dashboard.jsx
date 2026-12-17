import { useEffect, useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'

export default function Dashboard() {
  const [user, setUser] = useState(null)
  const navigate = useNavigate()

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (!data.session) navigate('/login')
      else setUser(data.session.user)
    })
  }, [navigate])

  async function logout() {
    await supabase.auth.signOut()
    navigate('/login')
  }

  return (
    <div className="container">
      <div className="card-wide">
        <h1>Dashboard</h1>
        <p className="card-subtitle">Bienvenue : <b>{user?.email}</b></p>

        <div className="flex-gap">
          <Link to="/profile"><button className="btn-small">Mon Profil</button></Link>
          <Link to="/admin"><button className="btn-small">Admin - Gérer Users</button></Link>
          <button onClick={logout} className="btn-small" style={{ color: '#ef4444', borderColor: '#fecaca' }}>Déconnexion</button>
        </div>

        <p className="mt-15">Tu es connecté ✅</p>
        <p className="card-subtitle">Jour 2 : Ici on affichera les statistiques.</p>
      </div>
    </div>
  )
}
