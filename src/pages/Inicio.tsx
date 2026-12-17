import { useCallback, useEffect, useState } from 'react'
import { useSessao } from '../lib/sessao'
import Lembretes from '../components/Lembretes'
import PagarPix, { type DadosPix } from '../components/PagarPix'
import { supabase, type Jogador, type Jogo, type Mensalidade, type Multa, type Presenca, type Resposta, type Time } from '../lib/supabase'
import { fmtMes, fmtPrazo, fmtPrazoDuvida, fmtReais, nomeCurto, prazoDuvidaEncerrado, prazoEncerrado, separarVagas } from '../lib/formato'

const diaSemana = new Intl.DateTimeFormat('pt-BR', { weekday: 'long' })
const diaNumero = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short' })
const hora = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' })

export default function Inicio() {
  const { jogador } = useSessao()
  const [jogo, setJogo] = useState<Jogo | null>(null)
  const [presencas, setPresencas] = useState<Presenca[]>([])
  const [nomes, setNomes] = useState<Map<string, string>>(new Map())
  const [mensalidades, setMensalidades] = useState<Mensalidade[]>([])
  const [multas, setMultas] = useState<Multa[]>([])
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState('')
  const [pix, setPix] = useState<DadosPix | null>(null)

  const carregar = useCallback(async () => {
    if (!jogador) return
    const [j, js, ms, mu, cfg] = await Promise.all([
      supabase.from('jogos').select('*').in('status', ['aberto', 'fechado']).order('data_hora').limit(1).maybeSingle(),
      supabase.from('jogadores').select('id, nome, apelido'),
      supabase.from('mensalidades').select('*').eq('jogador_id', jogador.id).order('mes', { ascending: false }).limit(6),
      supabase.from('multas').select('*').eq('jogador_id', jogador.id).order('criado_em'),
      supabase.from('configuracoes').select('pix_chave, pix_nome, pix_cidade').single(),
    ])
    setPix((cfg.data as DadosPix) ?? null)
    const e = j.error || js.error || ms.error || mu.error
    if (e) setErro(e.message)
    setJogo((j.data as Jogo) ?? null)
    setNomes(new Map(((js.data ?? []) as Pick<Jogador, 'id' | 'nome' | 'apelido'>[]).map((x) => [x.id, nomeCurto(x)])))
    setMensalidades((ms.data ?? []) as Mensalidade[])
    setMultas((mu.data ?? []) as Multa[])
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
  const prazoPassou = prazoEncerrado(jogo?.prazo_confirmacao ?? null)
  const duvidas = presencas.filter((p) => p.resposta === 'duvida')
  const prazo = jogo?.prazo_confirmacao ?? null
  // Depois das 00:10, só quem está em dúvida pode decidir (vou / não vou), até 12:00.
  const segundaChance = prazoPassou && minha?.resposta === 'duvida' && !prazoDuvidaEncerrado(prazo)
  const podeResponder = jogo?.status === 'aberto' && (!prazoPassou || segundaChance)
  const meses = [...new Set([...mensalidades.map((m) => m.mes), ...multas.map((m) => m.mes)])].sort().reverse().slice(0, 6)
  const time = (t: Time) => presencas.filter((p) => p.time === t)

  return (
    <>
      <section className="cartao hero">
        <span className="selo">Próximo jogo</span>
        {!jogo ? (
          <p className="nota">Nenhum jogo marcado ainda. Assim que o organizador criar, ele aparece aqui.</p>
        ) : (
          <>
            <div className="placar">
              <div className="dia">
                <span className="dia-semana">{diaSemana.format(new Date(jogo.data_hora))}</span>
                <span className="dia-numero">{diaNumero.format(new Date(jogo.data_hora))}</span>
              </div>
              <div className="info">
                <span className="hora">{hora.format(new Date(jogo.data_hora))}</span>
                <span className="local">📍 {jogo.local ?? 'Local a definir'}</span>
              </div>
            </div>

            <div className="vagas">
              <div className="vagas-texto"><strong>{dentro.length}</strong> de {jogo.vagas} vagas{duvidas.length > 0 && <span className="nota"> · {duvidas.length} em dúvida</span>}</div>
              <div className="barra"><div style={{ width: `${Math.min(100, (dentro.length / jogo.vagas) * 100)}%` }} /></div>
            </div>

            {podeResponder ? (
              <div className="respostas">
                <button className={minha?.resposta === 'vou' ? 'vou' : 'secundario'} onClick={() => responder('vou')}>✓ Vou</button>
                {!segundaChance && <button className={minha?.resposta === 'duvida' ? 'duvida' : 'secundario'} onClick={() => responder('duvida')}>? Dúvida</button>}
                <button className={minha?.resposta === 'nao_vou' ? 'perigo' : 'secundario'} onClick={() => responder('nao_vou')}>✕ Não vou</button>
              </div>
            ) : (
              <p className="nota">Confirmações encerradas.</p>
            )}
            {estouDentro && <p className="ok">Você está confirmado.</p>}
            {estouFora && <p className="aviso">O jogo lotou. Você está na lista de excedentes e entra se alguém desistir.</p>}
            {minha?.resposta === 'nao_vou' && <p className="erro">Você avisou que não vai.</p>}
            {minha?.resposta === 'duvida' && !segundaChance && podeResponder && <p className="aviso">Você está em dúvida. Se continuar assim às 00:10, terá até {fmtPrazoDuvida(prazo!)} para decidir.</p>}
            {segundaChance && <p className="aviso">Você está em dúvida: decida entre Vou e Não vou até {fmtPrazoDuvida(prazo!)}, ou leva multa.</p>}
            {minha?.resposta === 'duvida' && prazoDuvidaEncerrado(prazo) && <p className="erro">Você não decidiu até {fmtPrazoDuvida(prazo!)}. A multa entra na próxima mensalidade.</p>}
            {!minha && podeResponder && <p className="aviso">Você ainda não respondeu.</p>}
            {jogo.prazo_confirmacao && <p className="prazo">⏱ Responda até {fmtPrazo(jogo.prazo_confirmacao)}. Em dúvida, decida até {fmtPrazoDuvida(jogo.prazo_confirmacao)}.</p>}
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
                <h3>Time {t} <span className="contagem">{time(t).length}</span></h3>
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
          {duvidas.length > 0 && (<><h3>Em dúvida</h3><ul>{duvidas.map((p) => <li key={p.jogador_id}>{nomes.get(p.jogador_id)}</li>)}</ul></>)}
        </section>
      )}

      {jogador && <Lembretes jogadorId={jogador.id} />}

      <section className="cartao">
        <h2>Minha mensalidade</h2>
        {meses.length === 0 ? (
          <p className="nota">Nenhuma mensalidade lançada ainda.</p>
        ) : (
          meses.map((mes) => {
            const m = mensalidades.find((x) => x.mes === mes)
            const ms = multas.filter((x) => x.mes === mes)
            const total = (m ? Number(m.valor) : 0) + ms.reduce((s, x) => s + Number(x.valor), 0)
            return (
              <div key={mes} className="extrato">
                <h3>{fmtMes(mes)} {m && <span className={m.pago ? 'ok' : 'aviso'}>· {m.pago ? 'Pago' : 'Em aberto'}</span>}</h3>
                <table>
                  <tbody>
                    <tr><td>Mensalidade</td><td className="valor">{m ? fmtReais(Number(m.valor)) : 'ainda não lançada'}</td></tr>
                    {ms.map((x) => <tr key={x.id}><td>Multa: {x.descricao.toLowerCase()}</td><td className="valor">{fmtReais(Number(x.valor))}</td></tr>)}
                    <tr className="total"><td>Total</td><td className="valor">{fmtReais(total)}</td></tr>
                  </tbody>
                </table>
                {m && !m.pago && pix && <PagarPix pix={pix} valor={total} identificador={'JOGAI' + mes.slice(0, 7).replace('-', '')} />}
              </div>
            )
          })
        )}
      </section>
    </>
  )
}
