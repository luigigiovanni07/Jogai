import { useEffect, useMemo, useState } from 'react'
import { supabase, type Gol, type Jogador, type Jogo, type Presenca } from '../lib/supabase'
import { fmtDataHora, nomeCurto } from '../lib/formato'
import { useSessao } from '../lib/sessao'
import { craquesPorJogo, rankingCraques, votacaoAberta, type VotoContado } from '../lib/craque'

interface Linha {
  jogador: Jogador
  gols: number
  jogos: number
}

export default function Artilharia() {
  const { jogador: eu } = useSessao()
  const [ano, setAno] = useState(new Date().getFullYear())
  const [jogos, setJogos] = useState<Jogo[]>([])
  const [gols, setGols] = useState<Gol[]>([])
  const [escalacoes, setEscalacoes] = useState<Presenca[]>([])
  const [votos, setVotos] = useState<VotoContado[]>([])
  const [jogadores, setJogadores] = useState<Map<string, Jogador>>(new Map())
  const [erro, setErro] = useState('')
  const [carregando, setCarregando] = useState(true)

  useEffect(() => {
    setCarregando(true)
    const inicio = new Date(ano, 0, 1).toISOString()
    const fim = new Date(ano + 1, 0, 1).toISOString()
    ;(async () => {
      const j = await supabase.from('jogos').select('*').gte('data_hora', inicio).lt('data_hora', fim).order('data_hora', { ascending: false })
      if (j.error) return setErro(j.error.message)
      // Conta só jogos já realizados ou com placar lançado
      const lista = (j.data as Jogo[]).filter((x) => x.status === 'realizado' || x.placar_a !== null || x.placar_b !== null)
      const ids = lista.map((x) => x.id)
      const [g, p, js, v] = await Promise.all([
        supabase.from('gols').select('*').in('jogo_id', ids),
        supabase.from('presencas').select('*').in('jogo_id', ids).not('time', 'is', null),
        supabase.from('jogadores').select('*'),
        supabase.rpc('craques', { inicio, fim }),
      ])
      const e = g.error || p.error || js.error || v.error
      if (e) return setErro(e.message)
      setJogos(lista)
      setGols(g.data as Gol[])
      setEscalacoes(p.data as Presenca[])
      setVotos(v.data as VotoContado[])
      setJogadores(new Map((js.data as Jogador[]).map((x) => [x.id, x])))
      setCarregando(false)
    })()
  }, [ano])

  const ranking = useMemo(() => {
    const m = new Map<string, Linha>()
    const linha = (id: string) => {
      const jogador = jogadores.get(id)
      if (!jogador) return null
      if (!m.has(id)) m.set(id, { jogador, gols: 0, jogos: 0 })
      return m.get(id)!
    }
    for (const p of escalacoes) { const l = linha(p.jogador_id); if (l) l.jogos++ }
    for (const g of gols) { const l = linha(g.jogador_id); if (l) l.gols += g.quantidade }
    return [...m.values()]
      .filter((l) => l.gols > 0)
      .sort((a, b) => b.gols - a.gols || a.jogos - b.jogos || nomeCurto(a.jogador).localeCompare(nomeCurto(b.jogador)))
  }, [escalacoes, gols, jogadores])

  const craques = useMemo(() => craquesPorJogo(votos), [votos])
  const rankCraques = useMemo(() => rankingCraques(votos), [votos])

  const nome = (id: string) => { const j = jogadores.get(id); return j ? nomeCurto(j) : '?' }
  const autores = (jogoId: string) => gols
    .filter((g) => g.jogo_id === jogoId)
    .sort((a, b) => b.quantidade - a.quantidade)
    .map((g) => `${nome(g.jogador_id)}${g.quantidade > 1 ? ` (${g.quantidade})` : ''}`)
    .join(', ')

  // posição com empate: mesmo número de gols = mesma posição
  const posicoes = ranking.map((l, i) => (i > 0 && ranking[i - 1].gols === l.gols ? null : i + 1))
  let ultima = 0
  const pos = posicoes.map((p) => (p === null ? ultima : (ultima = p)))

  const anos = [new Date().getFullYear() + 1, new Date().getFullYear(), new Date().getFullYear() - 1]

  return (
    <>
      <section className="cartao">
        <h2>Artilharia</h2>
        <label className="linha">Temporada{' '}
          <select value={ano} onChange={(e) => setAno(Number(e.target.value))}>
            {anos.map((a) => <option key={a} value={a}>{a}</option>)}
          </select>
        </label>
        {erro && <p className="erro">{erro}</p>}
        {carregando && !erro && <p className="nota">Carregando…</p>}
        {!carregando && ranking.length === 0 && <p className="nota">Nenhum gol lançado em {ano} ainda.</p>}
        {ranking.length > 0 && (
          <table className="podio">
            <thead><tr><th>#</th><th>Jogador</th><th className="num">Gols</th><th className="num">Jogos</th><th className="num">Média</th></tr></thead>
            <tbody>
              {ranking.map((l, i) => (
                <tr key={l.jogador.id} className={`${pos[i] === 1 ? 'p1' : ''}`}>
                  <td>{pos[i] === 1 ? '👑' : `${pos[i]}º`}</td>
                  <td>{l.jogador.id === eu?.id ? <strong>{nomeCurto(l.jogador)} (você)</strong> : nomeCurto(l.jogador)}</td>
                  <td className="num"><strong>{l.gols}</strong></td>
                  <td className="num">{l.jogos}</td>
                  <td className="num">{l.jogos ? (l.gols / l.jogos).toFixed(2).replace('.', ',') : '–'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <section className="cartao">
        <h2>Craques da temporada</h2>
        {!carregando && rankCraques.length === 0 && <p className="nota">Nenhuma votação de craque encerrada em {ano} ainda.</p>}
        {rankCraques.length > 0 && (
          <table className="podio">
            <thead><tr><th>#</th><th>Jogador</th><th className="num">Vezes craque</th><th className="num">Votos</th></tr></thead>
            <tbody>
              {rankCraques.map((l, i) => (
                <tr key={l.jogador_id} className={i === 0 ? 'p1' : ''}>
                  <td>{i === 0 ? '⭐' : `${i + 1}º`}</td>
                  <td>{l.jogador_id === eu?.id ? <strong>{nome(l.jogador_id)} (você)</strong> : nome(l.jogador_id)}</td>
                  <td className="num"><strong>{l.vezes}</strong></td>
                  <td className="num">{l.votos}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <section className="cartao">
        <h2>Resultados</h2>
        {!carregando && jogos.length === 0 && <p className="nota">Nenhum jogo realizado em {ano}.</p>}
        <ul className="resultados">
          {jogos.map((j) => (
            <li key={j.id}>
              <div>
                <div>{fmtDataHora(j.data_hora)}</div>
                <div className="nota artilheiros">{autores(j.id) ? `⚽ ${autores(j.id)}` : 'Gols não lançados'}</div>
                {craques.has(j.id) && <div className="nota craque-jogo">⭐ Craque: {craques.get(j.id)!.jogadores.map(nome).join(' e ')}</div>}
                {!craques.has(j.id) && votacaoAberta(j) && <div className="nota">⭐ Votação do craque aberta</div>}
              </div>
              {j.placar_a !== null || j.placar_b !== null ? (
                <span className="placar"><span className="a">A {j.placar_a ?? '–'}</span><span className="x">×</span><span className="b">{j.placar_b ?? '–'} B</span></span>
              ) : <span className="nota">sem placar</span>}
            </li>
          ))}
        </ul>
      </section>
    </>
  )
}
