import { useCallback, useEffect, useState } from 'react'
import { supabase, type Jogo, type Presenca, type Time, type VotoCraque } from '../lib/supabase'
import { craquesPorJogo, fimVotacao, votacaoAberta, type VotoContado } from '../lib/craque'
import { nomeCurto } from '../lib/formato'

const quando = new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })

/** Cartão do Início: vota no craque do último jogo que você jogou e mostra o craque da última votação encerrada. */
export default function CraqueDaPartida({ jogadorId }: { jogadorId: string }) {
  const [jogo, setJogo] = useState<Jogo | null>(null)
  const [escalados, setEscalados] = useState<Presenca[]>([])
  const [nomes, setNomes] = useState<Map<string, string>>(new Map())
  const [meuVoto, setMeuVoto] = useState<string | null>(null)
  const [total, setTotal] = useState(0)
  const [ultimo, setUltimo] = useState<{ jogo: Jogo; craques: string[]; votos: number } | null>(null)
  const [erro, setErro] = useState('')
  const [salvando, setSalvando] = useState(false)

  const carregar = useCallback(async () => {
    const agora = new Date()
    const desde = new Date(agora.getTime() - 30 * 24 * 60 * 60 * 1000).toISOString()
    const [js, ns] = await Promise.all([
      supabase.from('jogos').select('*').eq('times_publicados', true).gte('data_hora', desde).lte('data_hora', agora.toISOString()).order('data_hora', { ascending: false }),
      supabase.from('jogadores').select('id, nome, apelido'),
    ])
    if (js.error || ns.error) return setErro((js.error || ns.error)!.message)
    setNomes(new Map((ns.data as { id: string; nome: string; apelido: string | null }[]).map((x) => [x.id, nomeCurto(x)])))
    const jogos = js.data as Jogo[]

    // Votação aberta: o jogo mais recente em que eu estava escalado.
    const abertos = jogos.filter((j) => votacaoAberta(j))
    let aberto: Jogo | null = null
    let lista: Presenca[] = []
    if (abertos.length > 0) {
      const ps = await supabase.from('presencas').select('*').in('jogo_id', abertos.map((j) => j.id)).not('time', 'is', null)
      if (ps.error) return setErro(ps.error.message)
      const todas = ps.data as Presenca[]
      aberto = abertos.find((j) => todas.some((p) => p.jogo_id === j.id && p.jogador_id === jogadorId)) ?? null
      if (aberto) lista = todas.filter((p) => p.jogo_id === aberto!.id)
    }
    setJogo(aberto)
    setEscalados(lista)
    if (aberto) {
      const [v, t] = await Promise.all([
        supabase.from('votos_craque').select('*').eq('jogo_id', aberto.id).maybeSingle(),
        supabase.rpc('total_votos_craque', { jogo: aberto.id }),
      ])
      if (v.error || t.error) return setErro((v.error || t.error)!.message)
      setMeuVoto((v.data as VotoCraque | null)?.votado_id ?? null)
      setTotal((t.data as number) ?? 0)
    }

    // Craque da última votação encerrada.
    const r = await supabase.rpc('craques', { inicio: desde, fim: agora.toISOString() })
    if (r.error) return setErro(r.error.message)
    const craques = craquesPorJogo(r.data as VotoContado[])
    const encerrado = jogos.find((j) => craques.has(j.id))
    const c = encerrado ? craques.get(encerrado.id)! : null
    setUltimo(encerrado && c ? { jogo: encerrado, craques: c.jogadores, votos: c.votos } : null)
  }, [jogadorId])

  useEffect(() => {
    carregar()
  }, [carregar])

  async function votar(votadoId: string) {
    if (!jogo) return
    setErro('')
    setSalvando(true)
    const { error } = await supabase
      .from('votos_craque')
      .upsert({ jogo_id: jogo.id, eleitor_id: jogadorId, votado_id: votadoId }, { onConflict: 'jogo_id,eleitor_id' })
    setSalvando(false)
    if (error) return setErro(error.message)
    carregar()
  }

  if (!jogo && !ultimo) return null

  const doTime = (t: Time) => escalados.filter((p) => p.time === t)
  const nomesCraques = ultimo?.craques.map((id) => nomes.get(id) ?? '?').join(' e ')

  return (
    <section className="cartao craque">
      <h2>⭐ Craque da partida</h2>
      {jogo && (
        <>
          <p className="nota">
            Jogo de {quando.format(new Date(jogo.data_hora))}. Voto secreto, até {quando.format(fimVotacao(jogo))}. Você pode trocar o voto até lá.
            {total > 0 && ` ${total} ${total === 1 ? 'pessoa já votou' : 'pessoas já votaram'}.`}
          </p>
          <div className="colunas times">
            {(['A', 'B'] as Time[]).map((t) => (
              <div key={t} className={`time time-${t}`}>
                <h3>Time {t}</h3>
                <ul className="opcoes-craque">
                  {doTime(t).map((p) => (
                    <li key={p.jogador_id}>
                      {p.jogador_id === jogadorId ? (
                        <span className="nota">{nomes.get(p.jogador_id)} (você)</span>
                      ) : (
                        <button className={meuVoto === p.jogador_id ? '' : 'secundario'} disabled={salvando} onClick={() => votar(p.jogador_id)}>
                          {meuVoto === p.jogador_id ? '★ ' : ''}{nomes.get(p.jogador_id)}
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          {meuVoto ? <p className="ok">Seu voto: {nomes.get(meuVoto)}.</p> : <p className="aviso">Você ainda não votou.</p>}
        </>
      )}
      {ultimo && (
        <p className="resultado-craque">
          Craque {ultimo.craques.length > 1 ? 'empatados' : 'do jogo'} de {quando.format(new Date(ultimo.jogo.data_hora))}: <strong>{nomesCraques}</strong> <span className="nota">({ultimo.votos} {ultimo.votos === 1 ? 'voto' : 'votos'})</span>
        </p>
      )}
      {erro && <p className="erro">{erro}</p>}
    </section>
  )
}
