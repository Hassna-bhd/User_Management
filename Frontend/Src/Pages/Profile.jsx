import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'

export default function Profile() {
  const [email, setEmail] = useState('')
  const [name, setName] = useState('')

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => setEmail(data.user?.email || ''))
  }, [])

  function save(e) {
    e.preventDefault()
    alert('Profil sauvegardé : ' + name)
  }

  return (
    <div className="page-center">
      <div className="card">
        <Link to="/dashboard" className="link">← Retour Dashboard</Link>
        <h1 className="mt-15">Mon Profil</h1>
        <p className="card-subtitle">Email : <b>{email}</b></p>
        <form onSubmit={save}>
          <label className="label">Ton nom</label>
          <input className="input" placeholder="Ton nom" value={name} onChange={e => setName(e.target.value)} />
          <button type="submit" className="btn btn-primary">Sauvegarder</button>
        </form>
      </div>
    </div>
  )
}
