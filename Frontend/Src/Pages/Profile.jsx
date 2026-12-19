import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { Link, useNavigate } from 'react-router-dom'

export default function Profile() {
  const [email, setEmail] = useState('')
  const [name, setName] = useState('')
  const [userId, setUserId] = useState(null)
  const navigate = useNavigate() ;
  useEffect(() => {
    async function loadProfile() {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return
      setEmail(user.email || '')
      setUserId(user.id)

      // Charger le nom déjà enregistré dans profiles
      const { data } = await supabase
        .from('Profiles')
        .select('full_name')
        .eq('id', user.id)
        .single()

      if (data) setName(data.full_name || '')
    }
    loadProfile()
  }, [])

  async function save(e) {
  e.preventDefault()

  const { error } = await supabase
    .from('profiles')
    .update({ full_name: name })
    .eq('id', userId)

  if (error) {
    alert("Erreur : " + error.message)
  } else {
    alert('Profil sauvegardé : ' + name)
    navigate('/dashboard') // <-- Retour au dashboard après OK
  }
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
