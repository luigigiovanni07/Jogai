import { useState, type FormEvent } from 'react'
import { supabase } from '../lib/supabase'

export default function Login() {
  const [email, setEmail] = useState('')
  const [estado, setEstado] = useState<'livre' | 'enviando' | 'enviado' | 'erro'>('livre')
  const [erro, setErro] = useState('')

  async function entrarComGoogle() {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: window.location.origin },
    })
    if (error) {
      setErro(error.message)
      setEstado('erro')
    }
  }

  async function enviar(e: FormEvent) {
    e.preventDefault()
    setEstado('enviando')
    const { error } = await supabase.auth.signInWithOtp({
      email: email.trim(),
      options: { emailRedirectTo: window.location.origin },
    })
    if (error) {
      setErro(error.message)
      setEstado('erro')
    } else {
      setEstado('enviado')
    }
  }

  return (
    <main className="cartao estreito">
      <h1>Jogai</h1>
      {estado === 'enviado' ? (
        <p>Enviamos um link de acesso para <strong>{email}</strong>. Abra o e-mail neste aparelho para entrar.</p>
      ) : (
        <>
        <button type="button" className="google" onClick={entrarComGoogle}>
          Entrar com Google
        </button>
        <p className="divisor">ou receba um link por e-mail</p>
        <form onSubmit={enviar}>
          <label>
            Seu e-mail
            <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="voce@exemplo.com" />
          </label>
          <button disabled={estado === 'enviando'}>{estado === 'enviando' ? 'Enviando…' : 'Receber link de acesso'}</button>
          {estado === 'erro' && <p className="erro">Não foi possível enviar: {erro}</p>}
        </form>
        </>
      )}
    </main>
  )
}
