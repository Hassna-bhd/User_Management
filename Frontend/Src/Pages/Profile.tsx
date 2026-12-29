import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'

export default function Profile() {
  const [email, setEmail] = useState('')
  const [name, setName] = useState('')
  const [userId, setUserId] = useState<string | null>(null)
  const [hasProfile, setHasProfile] = useState(true)
  const navigate = useNavigate()

  useEffect(() => {
    async function loadProfile() {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return
      setEmail(user.email || '')
      setUserId(user.id)

      const { data } = await supabase
        .from('Profiles')
        .select('full_name')
        .eq('id', user.id)
        .maybeSingle()

      if (data) {
        setHasProfile(true)
        setName(data.full_name || '')
      } else {
        setHasProfile(false)
      }
    }
    loadProfile()
  }, [])

  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!userId) return

    if (!hasProfile) {
      const { error: insertError } = await supabase
        .from('Profiles')
        .insert({
          id: userId,
          full_name: name,
          email,
          role: 'USER',
          status: 'ACTIVE',
        })

      if (insertError) {
        alert("Erreur : " + insertError.message)
        return
      }
      navigate('/dashboard')
      return
    }

    const { error } = await supabase
      .from('Profiles')
      .update({ full_name: name })
      .eq('id', userId)

    if (error) {
      alert("Erreur : " + error.message)
      return
    }

    navigate('/dashboard')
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
