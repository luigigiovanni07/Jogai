import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { supabase, type Gol, type Jogador, type Jogo as TJogo, type Presenca, type StatusJogo, type Time } from '../lib/supabase'
import { fmtDataHora, fmtPrazo, fmtPrazoDuvida, nomeCurto, separarVagas } from '../lib/formato'
import { sortearTimes } from '../lib/sorteio'
import { craquesPorJogo, fimVotacao, votacaoAberta, votacaoEncerrada, type VotoContado } from '../lib/craque'

export default function Jogo() {
  const { id } = useParams()
  const [jogo, setJogo] = useState<TJogo | null>(null)
  const [presencas, setPresencas] = useState<Presenca[]>([])
  const [jogadores, setJogadores] = useState<Map<string, Jogador>>(new Map())
  const [notas, setNotas] = useState<Map<string, number>>(new Map())
  const [times, setTimes] = useState<Map<string, Time>>(new Map())
  const [erro, setErro] = useState('')
  const [aviso, setAviso] = useState('')
  const [placar, setPlacar] = useState<{ A: string; B: string }>({ A: '', B: '' })
  const [gols, setGols] = useState<Map<string, number>>(new Map())
  const [avisoPlacar, setAvisoPlacar] = useState('')
  const [craque, setCraque] = useState<{ total: number; craques: string[]; votos: number }>({ total: 0, craques: [], votos: 0 })

  const carregar = useCallback(async () => {
    const [j, p, js, ns, gs] = await Promise.all([
      supabase.from('jogos').select('*').eq('id', id).single(),
      supabase.from('presencas').select('*').eq('jogo_id', id),
      supabase.from('jogadores').select('*'),
      supabase.from('notas_jogadores').select('jogador_id, nota'),
      supabase.from('gols').select('*').eq('jogo_id', id),
    ])
    const e = j.error || p.error || js.error || ns.error || gs.error
    if (e) return setErro(e.message)
    const jg = j.data as TJogo
    setJogo(jg)
    setPlacar({ A: jg.placar_a?.toString() ?? '', B: jg.placar_b?.toString() ?? '' })
    setGols(new Map((gs.data as Gol[]).map((g) => [g.jogador_id, g.quantidade])))
    const ps = p.data as Presenca[]
    setPresencas(ps)
    setJogadores(new Map((js.data as Jogador[]).map((x) => [x.id, x])))
    setNotas(new Map((ns.data as { jogador_id: string; nota: number }[]).map((x) => [x.jogador_id, x.nota])))
    setTimes(new Map(ps.filter((x) => x.time).map((x) => [x.jogador_id, x.time as Time])))
    if (jg.times_publicados) {
      const fim = new Date(new Date(jg.data_hora).getTime() + 1).toISOString()
      const [t, r] = await Promise.all([
        supabase.rpc('total_votos_craque', { jogo: id }),
        supabase.rpc('craques', { inicio: jg.data_hora, fim }),
      ])
      if (t.error || r.error) return setErro((t.error || r.error)!.message)
      const c = craquesPorJogo((r.data as VotoContado[]).filter((v) => v.jogo_id === id)).get(id!)
      setCraque({ total: (t.data as number) ?? 0, craques: c?.jogadores ?? [], votos: c?.votos ?? 0 })
    }
  }, [id])

  useEffect(() => {
    carregar()
  }, [carregar])

  const { dentro, fora } = useMemo(() => separarVagas(presencas, jogo?.vagas ?? 0), [presencas, jogo])
  const naoVao = presencas.filter((p) => p.resposta === 'nao_vou')
  const duvidas = presencas.filter((p) => p.resposta === 'duvida')
  const semResposta = [...jogadores.values()].filter((j) => j.ativo && !presencas.some((p) => p.jogador_id === j.id))
  const nota = (jid: string) => notas.get(jid) ?? 3
  const nome = (jid: string) => { const j = jogadores.get(jid); return j ? nomeCurto(j) : '?' }

  async function mudarStatus(status: StatusJogo) {
    const { error } = await supabase.from('jogos').update({ status }).eq('id', id)
    if (error) setErro(error.message)
    else carregar()
  }

  function sortear() {
    setAviso('')
    setTimes(sortearTimes(dentro.map((p) => ({ jogador_id: p.jogador_id, nota: nota(p.jogador_id) }))))
  }

  function trocar(jid: string) {
    const novo = new Map(times)
    novo.set(jid, novo.get(jid) === 'A' ? 'B' : 'A')
    setTimes(novo)
  }

  async function publicar() {
    setErro('')
    const ids = dentro.map((p) => p.jogador_id)
    const r1 = await supabase.from('presencas').update({ time: null }).eq('jogo_id', id)
    if (r1.error) return setErro(r1.error.message)
    for (const t of ['A', 'B'] as Time[]) {
      const doTime = ids.filter((x) => times.get(x) === t)
      if (doTime.length === 0) continue
      const r = await supabase.from('presencas').update({ time: t }).eq('jogo_id', id).in('jogador_id', doTime)
      if (r.error) return setErro(r.error.message)
    }
    const r2 = await supabase.from('jogos').update({ times_publicados: true, status: 'fechado' }).eq('id', id)
    if (r2.error) return setErro(r2.error.message)
    setAviso('Times publicados. Os jogadores já conseguem ver.')
    carregar()
  }

  function mudarGol(jid: string, delta: number) {
    const novo = new Map(gols)
    const q = Math.max(0, (novo.get(jid) ?? 0) + delta)
    if (q === 0) novo.delete(jid)
    else novo.set(jid, q)
    setGols(novo)
  }

  async function salvarPlacar() {
    setErro('')
    setAvisoPlacar('')
    const num = (v: string) => (v.trim() === '' ? null : Math.max(0, Math.floor(Number(v))))
    const a = num(placar.A)
    const b = num(placar.B)
    if ((a !== null && Number.isNaN(a)) || (b !== null && Number.isNaN(b))) return setErro('Placar inválido.')
    const r1 = await supabase.from('jogos').update({ placar_a: a, placar_b: b }).eq('id', id)
    if (r1.error) return setErro(r1.error.message)
    const r2 = await supabase.from('gols').delete().eq('jogo_id', id)
    if (r2.error) return setErro(r2.error.message)
    const linhas = [...gols].map(([jogador_id, quantidade]) => ({ jogo_id: id, jogador_id, quantidade }))
    if (linhas.length > 0) {
      const r3 = await supabase.from('gols').insert(linhas)
      if (r3.error) return setErro(r3.error.message)
    }
    setAvisoPlacar('Placar e gols salvos. Já aparecem na artilharia.')
    carregar()
  }

  if (!jogo) return <section className="cartao"><p>{erro || 'Carregando…'}</p></section>

  const doTime = (t: Time) => dentro.filter((p) => times.get(p.jogador_id) === t)
  const soma = (t: Time) => doTime(t).reduce((s, p) => s + nota(p.jogador_id), 0)
  const temSorteio = dentro.some((p) => times.has(p.jogador_id))
  const escalados = presencas.filter((p) => p.time)
  const golsDoTime = (t: Time) => escalados.filter((p) => p.time === t).reduce((s, p) => s + (gols.get(p.jogador_id) ?? 0), 0)
  const podePlacar = jogo.times_publicados || jogo.status === 'realizado'

  return (
    <>
      <section className="cartao">
        <p><Link to="/jogos">← Jogos</Link></p>
        <h2>{fmtDataHora(jogo.data_hora)}</h2>
        <p className="nota">{jogo.local ?? 'Local a definir'} · {jogo.vagas} vagas{jogo.prazo_confirmacao ? ` · respostas até ${fmtPrazo(jogo.prazo_confirmacao)} (+10 min); quem está em dúvida decide até ${fmtPrazoDuvida(jogo.prazo_confirmacao)}` : ''}</p>
        {jogo.status === 'agendado' && <p className="aviso">Agendado: abre para confirmação quando o jogo anterior for marcado como realizado.</p>}
        <div className="acoes">
          {(jogo.status === 'fechado' || jogo.status === 'realizado') && <button className="secundario" onClick={() => mudarStatus('aberto')}>Reabrir confirmações</button>}
          {jogo.status === 'aberto' && <button className="secundario" onClick={() => mudarStatus('fechado')}>Encerrar confirmações</button>}
          {(jogo.status === 'aberto' || jogo.status === 'fechado') && <button className="secundario" onClick={() => mudarStatus('realizado')}>Marcar como realizado (abre o próximo)</button>}
        </div>
      </section>

      <section className="cartao">
        <h2>Presença ({dentro.length}/{jogo.vagas})</h2>
        <div className="colunas">
          <div>
            <h3>Vão</h3>
            <ol>{dentro.map((p) => <li key={p.jogador_id}>{nome(p.jogador_id)}</li>)}</ol>
            {fora.length > 0 && (<><h3>Excedentes</h3><ol>{fora.map((p) => <li key={p.jogador_id}>{nome(p.jogador_id)}</li>)}</ol></>)}
          </div>
          <div>
            <h3>Dúvida {duvidas.length > 0 && <span className="nota">(multa se não decidir até 12:00 do dia do jogo)</span>}</h3>
            <ul>{duvidas.map((p) => <li key={p.jogador_id}>{nome(p.jogador_id)}</li>)}</ul>
            <h3>Não vão</h3>
            <ul>{naoVao.map((p) => <li key={p.jogador_id}>{nome(p.jogador_id)}</li>)}</ul>
            <h3>Sem resposta {semResposta.length > 0 && <span className="nota">(multa se não responder até o prazo)</span>}</h3>
            <ul>{semResposta.map((j) => <li key={j.id}>{nomeCurto(j)}</li>)}</ul>
          </div>
        </div>
      </section>

      <section className="cartao">
        <h2>Sorteio dos times</h2>
        <p className="nota">Usa a nota de cada jogador (1 a 5, na tela Jogadores; sem nota conta 3). Clique num nome para trocá-lo de time.</p>
        <div className="acoes">
          <button onClick={sortear} disabled={dentro.length < 2}>{temSorteio ? 'Sortear de novo' : 'Sortear times'}</button>
          {temSorteio && <button onClick={publicar}>Salvar e publicar</button>}
        </div>
        {temSorteio && (
          <div className="colunas times">
            {(['A', 'B'] as Time[]).map((t) => (
              <div key={t} className={`time time-${t}`}>
                <h3>Time {t} <span className="nota">força {soma(t)}</span></h3>
                <ul>{doTime(t).map((p) => (
                  <li key={p.jogador_id}><button className="link" onClick={() => trocar(p.jogador_id)}>{nome(p.jogador_id)} <span className="nota">({nota(p.jogador_id)})</span></button></li>
                ))}</ul>
              </div>
            ))}
          </div>
        )}
        {aviso && <p className="ok">{aviso}</p>}
        {erro && <p className="erro">{erro}</p>}
      </section>

      {podePlacar && (
        <section className="cartao">
          <h2>Placar e gols</h2>
          <p className="nota">Lance o placar final e os gols de cada jogador. Os gols contam na artilharia que todos veem.</p>
          <div className="placar-edicao">
            <label className="time-A">Time A<input type="number" min={0} inputMode="numeric" value={placar.A} onChange={(e) => setPlacar({ ...placar, A: e.target.value })} /></label>
            <span className="x">×</span>
            <label className="time-B">Time B<input type="number" min={0} inputMode="numeric" value={placar.B} onChange={(e) => setPlacar({ ...placar, B: e.target.value })} /></label>
          </div>
          {escalados.length === 0 && <p className="aviso">Publique os times para lançar os gols por jogador.</p>}
          <div className="colunas times">
            {(['A', 'B'] as Time[]).filter((t) => escalados.some((p) => p.time === t)).map((t) => (
              <div key={t} className={`time time-${t}`}>
                <h3>Time {t} <span className="nota">{golsDoTime(t)} gol(s) lançados</span></h3>
                <ul className="lista-gols">{escalados.filter((p) => p.time === t).map((p) => (
                  <li key={p.jogador_id}>
                    <span>{nome(p.jogador_id)}</span>
                    <span className="contador">
                      <button className="secundario" aria-label="Tirar gol" onClick={() => mudarGol(p.jogador_id, -1)} disabled={!gols.get(p.jogador_id)}>−</button>
                      <strong>{gols.get(p.jogador_id) ?? 0}</strong>
                      <button className="secundario" aria-label="Somar gol" onClick={() => mudarGol(p.jogador_id, 1)}>+</button>
                    </span>
                  </li>
                ))}</ul>
              </div>
            ))}
          </div>
          <div className="acoes"><button onClick={salvarPlacar}>Salvar placar e gols</button></div>
          {avisoPlacar && <p className="ok">{avisoPlacar}</p>}
        </section>
      )}

      {jogo.times_publicados && (
        <section className="cartao">
          <h2>⭐ Craque da partida</h2>
          {votacaoAberta(jogo) && <p className="nota">Votação aberta até {fmtDataHora(fimVotacao(jogo).toISOString())}. {craque.total} de {escalados.length} já votaram. O voto é secreto, nem o organizador vê quem votou em quem.</p>}
          {!votacaoAberta(jogo) && !votacaoEncerrada(jogo) && <p className="nota">A votação abre quando o jogo começa, para quem estiver escalado.</p>}
          {votacaoEncerrada(jogo) && (craque.craques.length > 0
            ? <p>Craque: <strong className="craque-jogo">{craque.craques.map(nome).join(' e ')}</strong> <span className="nota">({craque.votos} {craque.votos === 1 ? 'voto' : 'votos'}, {craque.total} votantes)</span></p>
            : <p className="nota">Votação encerrada sem votos.</p>)}
        </section>
      )}
    </>
  )
}
