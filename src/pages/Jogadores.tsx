import { useEffect, useState, type FormEvent } from 'react'
import { supabase, type Jogador, type Papel } from '../lib/supabase'

const vazio = { nome: '', apelido: '', email: '', telefone: '', papel: 'jogador' as Papel }

export default function Jogadores() {
  const [lista, setLista] = useState<Jogador[]>([])
  const [form, setForm] = useState(vazio)
  const [erro, setErro] = useState('')
  const [salvando, setSalvando] = useState(false)

  async function carregar() {
    const { data, error } = await supabase.from('jogadores').select('*').order('nome')
    if (error) setErro(error.message)
    else setLista(data as Jogador[])
  }

  useEffect(() => {
    carregar()
  }, [])

  async function adicionar(e: FormEvent) {
    e.preventDefault()
    setSalvando(true)
    setErro('')
    const { error } = await supabase.from('jogadores').insert({
      nome: form.nome.trim(),
      apelido: form.apelido.trim() || null,
      email: form.email.trim().toLowerCase(),
      telefone: form.telefone.trim() || null,
      papel: form.papel,
    })
    setSalvando(false)
    if (error) {
      setErro(error.code === '23505' ? 'Já existe um jogador com este e-mail.' : error.message)
      return
    }
    setForm(vazio)
    carregar()
  }

  async function alternarAtivo(j: Jogador) {
    const { error } = await supabase.from('jogadores').update({ ativo: !j.ativo }).eq('id', j.id)
    if (error) setErro(error.message)
    else carregar()
  }

  return (
    <section className="cartao">
      <h2>Jogadores</h2>
      <p className="nota">Cadastre cada amigo com o e-mail que ele vai usar para entrar no site.</p>

      <form className="grade" onSubmit={adicionar}>
        <label>Nome<input required value={form.nome} onChange={(e) => setForm({ ...form, nome: e.target.value })} /></label>
        <label>Apelido<input value={form.apelido} onChange={(e) => setForm({ ...form, apelido: e.target.value })} /></label>
        <label>E-mail<input type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></label>
        <label>Telefone<input value={form.telefone} onChange={(e) => setForm({ ...form, telefone: e.target.value })} /></label>
        <label>
          Papel
          <select value={form.papel} onChange={(e) => setForm({ ...form, papel: e.target.value as Papel })}>
            <option value="jogador">Jogador</option>
            <option value="organizador">Organizador</option>
          </select>
        </label>
        <button disabled={salvando}>{salvando ? 'Salvando…' : 'Adicionar'}</button>
      </form>
      {erro && <p className="erro">{erro}</p>}

      <table>
        <thead>
          <tr><th>Nome</th><th>E-mail</th><th>Papel</th><th>Já entrou?</th><th></th></tr>
        </thead>
        <tbody>
          {lista.map((j) => (
            <tr key={j.id} className={j.ativo ? '' : 'inativo'}>
              <td>{j.nome}{j.apelido ? ` (${j.apelido})` : ''}</td>
              <td>{j.email}</td>
              <td>{j.papel === 'organizador' ? 'Organizador' : 'Jogador'}</td>
              <td className={j.user_id ? 'ok' : 'nota'}>{j.user_id ? 'Sim' : 'Ainda não'}</td>
              <td><button className="secundario" onClick={() => alternarAtivo(j)}>{j.ativo ? 'Desativar' : 'Reativar'}</button></td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  )
}
