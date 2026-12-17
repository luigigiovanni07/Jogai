import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { supabase, type Jogador, type Mensalidade, type Multa } from '../lib/supabase'
import { fmtMes, fmtReais, mesAtual, mesParaData, nomeCurto } from '../lib/formato'

export default function Mensalidades() {
  const [mes, setMes] = useState(mesAtual())
  const [valor, setValor] = useState('')
  const [linhas, setLinhas] = useState<Mensalidade[]>([])
  const [jogadores, setJogadores] = useState<Map<string, Jogador>>(new Map())
  const [erro, setErro] = useState('')
  const [multas, setMultas] = useState<Multa[]>([])
  const [valorMulta, setValorMulta] = useState('')
  const [avisoMulta, setAvisoMulta] = useState('')
  const [nomeTime, setNomeTime] = useState('')
  const [pix, setPix] = useState({ chave: '', nome: '', cidade: '' })

  const carregar = useCallback(async () => {
    const [m, j, mu, cfg] = await Promise.all([
      supabase.from('mensalidades').select('*').eq('mes', mesParaData(mes)),
      supabase.from('jogadores').select('*'),
      supabase.from('multas').select('*').eq('mes', mesParaData(mes)).order('criado_em'),
      supabase.from('configuracoes').select('valor_multa, nome_time, pix_chave, pix_nome, pix_cidade').single(),
    ])
    const e = m.error || j.error || mu.error || cfg.error
    if (e) return setErro(e.message)
    const mapa = new Map((j.data as Jogador[]).map((x) => [x.id, x]))
    setJogadores(mapa)
    const ls = (m.data as Mensalidade[]).sort((a, b) => (mapa.get(a.jogador_id)?.nome ?? '').localeCompare(mapa.get(b.jogador_id)?.nome ?? ''))
    setLinhas(ls)
    setMultas(mu.data as Multa[])
    setValorMulta(String((cfg.data as { valor_multa: number }).valor_multa))
    setNomeTime((cfg.data as { nome_time: string }).nome_time)
    const c = cfg.data as { pix_chave: string | null; pix_nome: string | null; pix_cidade: string | null }
    setPix({ chave: c.pix_chave ?? '', nome: c.pix_nome ?? '', cidade: c.pix_cidade ?? '' })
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

  async function salvarMulta(e: FormEvent) {
    e.preventDefault()
    setAvisoMulta('')
    const v = Number(valorMulta.replace(',', '.'))
    if (!(v >= 0)) return setErro('Informe um valor de multa válido.')
    if (!nomeTime.trim()) return setErro('Informe o nome do time.')
    const { error } = await supabase.from('configuracoes').update({
      valor_multa: v,
      nome_time: nomeTime.trim(),
      pix_chave: pix.chave.trim() || null,
      pix_nome: pix.nome.trim() || null,
      pix_cidade: pix.cidade.trim() || null,
    }).eq('id', true)
    if (error) setErro(error.message)
    else setAvisoMulta(pix.chave.trim() ? 'Configurações salvas. Quem tem mensalidade em aberto já vê o botão de pagar com Pix no Início.' : 'Configurações salvas. O nome do time aparece no topo ao recarregar a página.')
  }

  async function cancelarMulta(m: Multa) {
    if (!window.confirm(`Cancelar a multa "${m.descricao}"?`)) return
    const { error } = await supabase.from('multas').delete().eq('id', m.id)
    if (error) setErro(error.message)
    carregar()
  }

  const multasDe = (jid: string) => multas.filter((m) => m.jogador_id === jid)
  const totalDe = (l: Mensalidade) => Number(l.valor) + multasDe(l.jogador_id).reduce((s, m) => s + Number(m.valor), 0)
  const pagos = linhas.filter((l) => l.pago)
  const arrecadado = pagos.reduce((s, l) => s + totalDe(l), 0)
  const previsto = linhas.reduce((s, l) => s + totalDe(l), 0)
  const multasSemMensalidade = multas.filter((m) => !linhas.some((l) => l.jogador_id === m.jogador_id))

  return (
    <>
    <section className="cartao">
      <h2>Configurações</h2>
      <p className="nota">Quem não responder até 00:10 do dia do jogo, ou estiver em Dúvida e não decidir até 12:00, recebe esta multa na mensalidade do mês seguinte.</p>
      <form className="grade" onSubmit={salvarMulta}>
        <label>Nome do time<input required value={nomeTime} onChange={(e) => setNomeTime(e.target.value)} /></label>
        <label>Valor da multa (R$)<input inputMode="decimal" required value={valorMulta} onChange={(e) => setValorMulta(e.target.value)} /></label>
        <label>Chave Pix<input value={pix.chave} onChange={(e) => setPix({ ...pix, chave: e.target.value })} placeholder="E-mail, CPF, +55 celular ou aleatória" /></label>
        <label>Nome de quem recebe<input value={pix.nome} onChange={(e) => setPix({ ...pix, nome: e.target.value })} placeholder="Como aparece no banco" /></label>
        <label>Cidade<input value={pix.cidade} onChange={(e) => setPix({ ...pix, cidade: e.target.value })} placeholder="Ex.: São Paulo" /></label>
        <button>Salvar</button>
      </form>
      {avisoMulta && <p className="ok">{avisoMulta}</p>}
    </section>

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
            <thead><tr><th>Jogador</th><th>Descritivo</th><th>Total</th><th>Situação</th><th></th></tr></thead>
            <tbody>
              {linhas.map((m) => {
                const j = jogadores.get(m.jogador_id)
                return (
                  <tr key={m.id}>
                    <td>{j ? nomeCurto(j) : '?'}</td>
                    <td>
                      <div>Mensalidade {fmtReais(Number(m.valor))}</div>
                      {multasDe(m.jogador_id).map((x) => (
                        <div key={x.id} className="nota">
                          + Multa {fmtReais(Number(x.valor))}: {x.descricao.toLowerCase()}{' '}
                          <button className="link cancelar" onClick={() => cancelarMulta(x)}>cancelar</button>
                        </div>
                      ))}
                    </td>
                    <td className="valor">{fmtReais(totalDe(m))}</td>
                    <td className={m.pago ? 'ok' : 'aviso'}>{m.pago ? 'Pago' : 'Em aberto'}</td>
                    <td><button className="secundario" onClick={() => alternar(m)}>{m.pago ? 'Desmarcar' : 'Marcar pago'}</button></td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </>
      )}
      {multasSemMensalidade.length > 0 && (
        <>
          <h3>Multas deste mês sem mensalidade lançada</h3>
          <ul>{multasSemMensalidade.map((x) => {
            const j = jogadores.get(x.jogador_id)
            return <li key={x.id}>{j ? nomeCurto(j) : '?'}: {fmtReais(Number(x.valor))}, {x.descricao.toLowerCase()} <button className="link cancelar" onClick={() => cancelarMulta(x)}>cancelar</button></li>
          })}</ul>
        </>
      )}
    </section>
    </>
  )
}
