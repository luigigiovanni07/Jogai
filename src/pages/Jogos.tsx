import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { supabase, type Jogo } from '../lib/supabase'
import { fmtDataHora } from '../lib/formato'

const rotulo = { aberto: 'Aberto', fechado: 'Fechado', realizado: 'Realizado' }

export default function Jogos() {
  const [jogos, setJogos] = useState<Jogo[]>([])
  const [form, setForm] = useState({ data_hora: '', local: '', vagas: '14', prazo: '' })
  const [erro, setErro] = useState('')
  const [salvando, setSalvando] = useState(false)

  async function carregar() {
    const { data, error } = await supabase.from('jogos').select('*').order('data_hora', { ascending: false }).limit(30)
    if (error) setErro(error.message)
    else setJogos(data as Jogo[])
  }

  useEffect(() => {
    carregar()
  }, [])

  async function criar(e: FormEvent) {
    e.preventDefault()
    setErro('')
    setSalvando(true)
    const { error } = await supabase.from('jogos').insert({
      data_hora: new Date(form.data_hora).toISOString(),
      local: form.local.trim() || null,
      vagas: Number(form.vagas),
      prazo_confirmacao: form.prazo ? new Date(form.prazo).toISOString() : null,
    })
    setSalvando(false)
    if (error) return setErro(error.message)
    setForm({ ...form, data_hora: '', prazo: '' })
    carregar()
  }

  return (
    <>
      <section className="cartao">
        <h2>Novo jogo</h2>
        <form className="grade" onSubmit={criar}>
          <label>Dia e horário<input type="datetime-local" required value={form.data_hora} onChange={(e) => setForm({ ...form, data_hora: e.target.value })} /></label>
          <label>Local<input value={form.local} onChange={(e) => setForm({ ...form, local: e.target.value })} placeholder="Ex.: Quadra do Zé" /></label>
          <label>Vagas<input type="number" min={2} required value={form.vagas} onChange={(e) => setForm({ ...form, vagas: e.target.value })} /></label>
          <label>Confirmar até (opcional)<input type="datetime-local" value={form.prazo} onChange={(e) => setForm({ ...form, prazo: e.target.value })} /></label>
          <button disabled={salvando}>{salvando ? 'Criando…' : 'Criar jogo'}</button>
        </form>
        {erro && <p className="erro">{erro}</p>}
      </section>

      <section className="cartao">
        <h2>Jogos</h2>
        {jogos.length === 0 ? (
          <p className="nota">Nenhum jogo criado ainda.</p>
        ) : (
          <table>
            <thead><tr><th>Quando</th><th>Local</th><th>Vagas</th><th>Situação</th><th></th></tr></thead>
            <tbody>
              {jogos.map((j) => (
                <tr key={j.id}>
                  <td>{fmtDataHora(j.data_hora)}</td>
                  <td>{j.local ?? '—'}</td>
                  <td>{j.vagas}</td>
                  <td>{rotulo[j.status]}{j.times_publicados ? ' · times publicados' : ''}</td>
                  <td><Link to={`/jogos/${j.id}`}>Abrir</Link></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </>
  )
}
