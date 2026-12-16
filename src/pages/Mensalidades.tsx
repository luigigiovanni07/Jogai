import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { supabase, type Jogador, type Mensalidade } from '../lib/supabase'
import { fmtMes, fmtReais, mesAtual, mesParaData, nomeCurto } from '../lib/formato'

export default function Mensalidades() {
  const [mes, setMes] = useState(mesAtual())
  const [valor, setValor] = useState('')
  const [linhas, setLinhas] = useState<Mensalidade[]>([])
  const [jogadores, setJogadores] = useState<Map<string, Jogador>>(new Map())
  const [erro, setErro] = useState('')

  const carregar = useCallback(async () => {
    const [m, j] = await Promise.all([
      supabase.from('mensalidades').select('*').eq('mes', mesParaData(mes)),
      supabase.from('jogadores').select('*'),
    ])
    const e = m.error || j.error
    if (e) return setErro(e.message)
    const mapa = new Map((j.data as Jogador[]).map((x) => [x.id, x]))
    setJogadores(mapa)
    const ls = (m.data as Mensalidade[]).sort((a, b) => (mapa.get(a.jogador_id)?.nome ?? '').localeCompare(mapa.get(b.jogador_id)?.nome ?? ''))
    setLinhas(ls)
    if (ls.length > 0) setValor(String(ls[0].valor))
  }, [mes])

  useEffect(() => {
    carregar()
  }, [carregar])

  async function lancar(e: FormEvent) {
    e.preventDefault()
    setErro('')
    const ativos = [...jogadores.values()].filter((j) => j.ativo)
    const v = Number(valor.replace(',', '.'))
    if (!(v >= 0)) return setErro('Informe um valor válido.')
    const { error } = await supabase
      .from('mensalidades')
      .upsert(ativos.map((j) => ({ jogador_id: j.id, mes: mesParaData(mes), valor: v })), { onConflict: 'jogador_id,mes' })
    if (error) setErro(error.message)
    carregar()
  }

  async function alternar(m: Mensalidade) {
    const pago = !m.pago
    const { error } = await supabase.from('mensalidades').update({ pago, pago_em: pago ? new Date().toISOString() : null }).eq('id', m.id)
    if (error) setErro(error.message)
    carregar()
  }

  const pagos = linhas.filter((l) => l.pago)
  const arrecadado = pagos.reduce((s, l) => s + Number(l.valor), 0)
  const previsto = linhas.reduce((s, l) => s + Number(l.valor), 0)

  return (
    <section className="cartao">
      <h2>Mensalidades</h2>
      <form className="grade" onSubmit={lancar}>
        <label>Mês<input type="month" required value={mes} onChange={(e) => setMes(e.target.value)} /></label>
        <label>Valor (R$)<input inputMode="decimal" required value={valor} onChange={(e) => setValor(e.target.value)} placeholder="Ex.: 50" /></label>
        <button>{linhas.length ? 'Atualizar valor para todos' : 'Lançar para todos os ativos'}</button>
      </form>
      <p className="nota">Lançar de novo só muda o valor e inclui jogadores novos; quem já pagou continua marcado.</p>
      {erro && <p className="erro">{erro}</p>}

      {linhas.length === 0 ? (
        <p className="nota">Nada lançado em {fmtMes(mesParaData(mes))}.</p>
      ) : (
        <>
          <p className="destaque">{pagos.length} de {linhas.length} pagaram · {fmtReais(arrecadado)} de {fmtReais(previsto)}</p>
          <table>
            <thead><tr><th>Jogador</th><th>Valor</th><th>Situação</th><th></th></tr></thead>
            <tbody>
              {linhas.map((m) => {
                const j = jogadores.get(m.jogador_id)
                return (
                  <tr key={m.id}>
                    <td>{j ? nomeCurto(j) : '?'}</td>
                    <td>{fmtReais(Number(m.valor))}</td>
                    <td className={m.pago ? 'ok' : 'aviso'}>{m.pago ? 'Pago' : 'Em aberto'}</td>
                    <td><button className="secundario" onClick={() => alternar(m)}>{m.pago ? 'Desmarcar' : 'Marcar pago'}</button></td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </>
      )}
    </section>
  )
}
