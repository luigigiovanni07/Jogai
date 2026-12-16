import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { supabase, type Jogo } from '../lib/supabase'
import { fmtDataHora } from '../lib/formato'

const rotulo = { agendado: 'Agendado', aberto: 'Aberto para confirmação', fechado: 'Confirmações encerradas', realizado: 'Realizado' }
const diasSemana = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado']

/** Datas (no fuso do navegador) do dia da semana escolhido, a partir de `inicio`, por `semanas` semanas. */
function datasDoLote(inicio: string, diaSemana: number, hora: string, semanas: number): Date[] {
  const [h, m] = hora.split(':').map(Number)
  const d = new Date(inicio + 'T00:00:00')
  d.setDate(d.getDate() + ((diaSemana - d.getDay() + 7) % 7))
  const res: Date[] = []
  for (let i = 0; i < semanas; i++) {
    const x = new Date(d)
    x.setDate(d.getDate() + i * 7)
    x.setHours(h, m, 0, 0)
    if (x > new Date()) res.push(x)
  }
  return res
}

const hoje = () => new Date().toISOString().slice(0, 10)

export default function Jogos() {
  const [jogos, setJogos] = useState<Jogo[]>([])
  const [form, setForm] = useState({ data_hora: '', local: '', vagas: '14', prazo: '' })
  const [erro, setErro] = useState('')
  const [salvando, setSalvando] = useState(false)
  const [lote, setLote] = useState({ dia: '3', hora: '20:00', inicio: hoje(), semanas: '8', local: '', vagas: '14', horasAntes: '2' })
  const [avisoLote, setAvisoLote] = useState('')

  const previa = datasDoLote(lote.inicio, Number(lote.dia), lote.hora, Number(lote.semanas) || 0)

  async function lancarLote(e: FormEvent) {
    e.preventDefault()
    setErro('')
    setAvisoLote('')
    if (previa.length === 0) return setErro('Nenhuma data futura nesse período.')
    setSalvando(true)
    const horas = Number(lote.horasAntes) || 0
    const { error } = await supabase.from('jogos').insert(
      previa.map((d) => ({
        data_hora: d.toISOString(),
        local: lote.local.trim() || null,
        vagas: Number(lote.vagas),
        prazo_confirmacao: horas > 0 ? new Date(d.getTime() - horas * 3600 * 1000).toISOString() : null,
      })),
    )
    setSalvando(false)
    if (error) return setErro(error.message)
    setAvisoLote(`${previa.length} jogos lançados. Só o mais próximo fica aberto para confirmação; o seguinte abre quando você marcar o anterior como realizado.`)
    carregar()
  }

  async function excluir(j: Jogo) {
    if (!window.confirm(`Excluir o jogo de ${fmtDataHora(j.data_hora)}? As confirmações dele também serão apagadas.`)) return
    const { error } = await supabase.from('jogos').delete().eq('id', j.id)
    if (error) setErro(error.message)
    else carregar()
  }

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
        <h2>Lançar jogos em lote</h2>
        <p className="nota">Para o jogo fixo da semana. Todos ficam agendados, e só o mais próximo abre para confirmação.</p>
        <form className="grade" onSubmit={lancarLote}>
          <label>Dia da semana
            <select value={lote.dia} onChange={(e) => setLote({ ...lote, dia: e.target.value })}>
              {diasSemana.map((d, i) => <option key={i} value={i}>{d}</option>)}
            </select>
          </label>
          <label>Horário<input type="time" required value={lote.hora} onChange={(e) => setLote({ ...lote, hora: e.target.value })} /></label>
          <label>A partir de<input type="date" required value={lote.inicio} onChange={(e) => setLote({ ...lote, inicio: e.target.value })} /></label>
          <label>Semanas<input type="number" min={1} max={52} required value={lote.semanas} onChange={(e) => setLote({ ...lote, semanas: e.target.value })} /></label>
          <label>Local<input value={lote.local} onChange={(e) => setLote({ ...lote, local: e.target.value })} placeholder="Ex.: Quadra do Zé" /></label>
          <label>Vagas<input type="number" min={2} required value={lote.vagas} onChange={(e) => setLote({ ...lote, vagas: e.target.value })} /></label>
          <label>Fechar confirmação (horas antes)<input type="number" min={0} value={lote.horasAntes} onChange={(e) => setLote({ ...lote, horasAntes: e.target.value })} /></label>
          <button disabled={salvando || previa.length === 0}>{salvando ? 'Lançando…' : `Lançar ${previa.length} jogos`}</button>
        </form>
        {previa.length > 0 && <p className="nota">De {fmtDataHora(previa[0].toISOString())} até {fmtDataHora(previa[previa.length - 1].toISOString())}.</p>}
        {avisoLote && <p className="ok">{avisoLote}</p>}
      </section>

      <section className="cartao">
        <h2>Jogo avulso</h2>
        <p className="nota">Para um jogo fora do dia fixo. Entra na fila pela data, como os outros.</p>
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
                  <td className="acoes-linha">
                    <Link to={`/jogos/${j.id}`}>Abrir</Link>
                    {j.status === 'agendado' && <button className="link" onClick={() => excluir(j)}>Excluir</button>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </>
  )
}
