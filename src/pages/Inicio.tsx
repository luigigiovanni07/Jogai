import { useCallback, useEffect, useState } from 'react'
import { useSessao } from '../lib/sessao'
import { supabase, type Jogador, type Jogo, type Mensalidade, type Presenca, type Resposta, type Time } from '../lib/supabase'
import { fmtDataHora, fmtMes, fmtReais, nomeCurto, separarVagas } from '../lib/formato'

export default function Inicio() {
  const { jogador } = useSessao()
  const [jogo, setJogo] = useState<Jogo | null>(null)
  const [presencas, setPresencas] = useState<Presenca[]>([])
  const [nomes, setNomes] = useState<Map<string, string>>(new Map())
  const [mensalidades, setMensalidades] = useState<Mensalidade[]>([])
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState('')

  const carregar = useCallback(async () => {
    if (!jogador) return
    const desde = new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString()
    const [j, js, ms] = await Promise.all([
      supabase.from('jogos').select('*').neq('status', 'realizado').gte('data_hora', desde).order('data_hora').limit(1).maybeSingle(),
      supabase.from('jogadores').select('id, nome, apelido'),
      supabase.from('mensalidades').select('*').eq('jogador_id', jogador.id).order('mes', { ascending: false }).limit(6),
    ])
    const e = j.error || js.error || ms.error
    if (e) setErro(e.message)
    setJogo((j.data as Jogo) ?? null)
    setNomes(new Map(((js.data ?? []) as Pick<Jogador, 'id' | 'nome' | 'apelido'>[]).map((x) => [x.id, nomeCurto(x)])))
    setMensalidades((ms.data ?? []) as Mensalidade[])
    if (j.data) {
      const p = await supabase.from('presencas').select('*').eq('jogo_id', (j.data as Jogo).id)
      setPresencas((p.data ?? []) as Presenca[])
    } else {
      setPresencas([])
    }
    setCarregando(false)
  }, [jogador])

  useEffect(() => {
    carregar()
  }, [carregar])

  async function responder(resposta: Resposta) {
    if (!jogo || !jogador) return
    setErro('')
    const { error } = await supabase
      .from('presencas')
      .upsert({ jogo_id: jogo.id, jogador_id: jogador.id, resposta }, { onConflict: 'jogo_id,jogador_id' })
    if (error) setErro(error.message)
    carregar()
  }

  if (carregando) return <section className="cartao"><p>Carregando…</p></section>

  const minha = presencas.find((p) => p.jogador_id === jogador?.id)
  const { dentro, fora } = separarVagas(presencas, jogo?.vagas ?? 0)
  const estouDentro = dentro.some((p) => p.jogador_id === jogador?.id)
  const estouFora = fora.some((p) => p.jogador_id === jogador?.id)
  const prazoPassou = !!jogo?.prazo_confirmacao && new Date(jogo.prazo_confirmacao) < new Date()
  const podeResponder = jogo?.status === 'aberto' && !prazoPassou
  const time = (t: Time) => presencas.filter((p) => p.time === t)

  return (
    <>
      <section className="cartao">
        <h2>Próximo jogo</h2>
        {!jogo ? (
          <p className="nota">Nenhum jogo marcado ainda. Assim que o organizador criar, ele aparece aqui.</p>
        ) : (
          <>
            <p className="destaque">{fmtDataHora(jogo.data_hora)}</p>
            <p className="nota">{jogo.local ?? 'Local a definir'} · {dentro.length} de {jogo.vagas} vagas preenchidas{jogo.prazo_confirmacao ? ` · confirme até ${fmtDataHora(jogo.prazo_confirmacao)}` : ''}</p>

            {podeResponder ? (
              <div className="acoes">
                <button className={minha?.resposta === 'vou' ? '' : 'secundario'} onClick={() => responder('vou')}>Vou</button>
                <button className={minha?.resposta === 'nao_vou' ? 'perigo' : 'secundario'} onClick={() => responder('nao_vou')}>Não vou</button>
              </div>
            ) : (
              <p className="nota">Confirmações encerradas.</p>
            )}
            {estouDentro && <p className="ok">Você está confirmado.</p>}
            {estouFora && <p className="aviso">O jogo lotou. Você está na lista de excedentes e entra se alguém desistir.</p>}
            {minha?.resposta === 'nao_vou' && <p className="nota">Você avisou que não vai.</p>}
            {erro && <p className="erro">{erro}</p>}
          </>
        )}
      </section>

      {jogo && jogo.times_publicados && (
        <section className="cartao">
          <h2>Times</h2>
          <div className="colunas times">
            {(['A', 'B'] as Time[]).map((t) => (
              <div key={t} className={`time time-${t}`}>
                <h3>Time {t}</h3>
                <ul>{time(t).map((p) => <li key={p.jogador_id} className={p.jogador_id === jogador?.id ? 'eu' : ''}>{nomes.get(p.jogador_id)}</li>)}</ul>
              </div>
            ))}
          </div>
        </section>
      )}

      {jogo && !jogo.times_publicados && dentro.length > 0 && (
        <section className="cartao">
          <h2>Confirmados</h2>
          <ol>{dentro.map((p) => <li key={p.jogador_id}>{nomes.get(p.jogador_id)}</li>)}</ol>
          {fora.length > 0 && (<><h3>Excedentes</h3><ol>{fora.map((p) => <li key={p.jogador_id}>{nomes.get(p.jogador_id)}</li>)}</ol></>)}
        </section>
      )}

      <section className="cartao">
        <h2>Minha mensalidade</h2>
        {mensalidades.length === 0 ? (
          <p className="nota">Nenhuma mensalidade lançada ainda.</p>
        ) : (
          <table>
            <thead><tr><th>Mês</th><th>Valor</th><th>Situação</th></tr></thead>
            <tbody>
              {mensalidades.map((m) => (
                <tr key={m.id}>
                  <td>{fmtMes(m.mes)}</td>
                  <td>{fmtReais(Number(m.valor))}</td>
                  <td className={m.pago ? 'ok' : 'aviso'}>{m.pago ? 'Pago' : 'Em aberto'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </>
  )
}
