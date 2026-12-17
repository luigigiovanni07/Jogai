import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { supabase } from '../lib/supabase'
import { fmtMes, fmtReais } from '../lib/formato'
import { useSessao } from '../lib/sessao'

interface Lancamento {
  id: string
  data: string
  tipo: 'entrada' | 'saida'
  descricao: string
  valor: number
}

interface Movimento {
  chave: string
  data: string
  tipo: 'entrada' | 'saida'
  descricao: string
  valor: number
  lancamento?: Lancamento
}

const hoje = () => new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString().slice(0, 10)
const fmtData = (d: string) => new Intl.DateTimeFormat('pt-BR', { timeZone: 'UTC' }).format(new Date(d + 'T00:00:00Z'))

export default function Caixa() {
  const { jogador } = useSessao()
  const organizador = jogador?.papel === 'organizador'
  const [movimentos, setMovimentos] = useState<Movimento[]>([])
  const [erro, setErro] = useState('')
  const [form, setForm] = useState({ tipo: 'saida' as 'entrada' | 'saida', data: hoje(), descricao: '', valor: '' })

  const carregar = useCallback(async () => {
    const [l, m] = await Promise.all([
      supabase.from('caixa_lancamentos').select('*').order('data', { ascending: false }).order('criado_em', { ascending: false }),
      supabase.rpc('caixa_mensalidades'),
    ])
    const e = l.error || m.error
    if (e) return setErro(e.message)
    const manuais: Movimento[] = (l.data as Lancamento[]).map((x) => ({
      chave: x.id, data: x.data, tipo: x.tipo, descricao: x.descricao, valor: Number(x.valor), lancamento: x,
    }))
    const mensais: Movimento[] = (m.data as { mes: string; pagas: number; recebido: number }[]).map((x) => ({
      chave: 'mens-' + x.mes,
      data: x.mes,
      tipo: 'entrada',
      descricao: `Mensalidades de ${fmtMes(x.mes)} (${x.pagas} paga${x.pagas === 1 ? '' : 's'}, com multas)`,
      valor: Number(x.recebido),
    }))
    setMovimentos([...manuais, ...mensais].sort((a, b) => b.data.localeCompare(a.data)))
  }, [])

  useEffect(() => {
    carregar()
  }, [carregar])

  async function lancar(e: FormEvent) {
    e.preventDefault()
    setErro('')
    const valor = Number(form.valor.replace(',', '.'))
    if (!(valor > 0)) return setErro('Informe um valor maior que zero.')
    const { error } = await supabase.from('caixa_lancamentos').insert({ tipo: form.tipo, data: form.data, descricao: form.descricao.trim(), valor })
    if (error) return setErro(error.message)
    setForm({ ...form, descricao: '', valor: '' })
    carregar()
  }

  async function excluir(l: Lancamento) {
    if (!window.confirm(`Excluir "${l.descricao}" (${fmtReais(Number(l.valor))})?`)) return
    const { error } = await supabase.from('caixa_lancamentos').delete().eq('id', l.id)
    if (error) setErro(error.message)
    carregar()
  }

  const soma = (f: (m: Movimento) => boolean) => movimentos.filter(f).reduce((s, m) => s + m.valor, 0)
  const mensalidades = soma((m) => !m.lancamento)
  const outrasEntradas = soma((m) => !!m.lancamento && m.tipo === 'entrada')
  const saidas = soma((m) => m.tipo === 'saida')
  const saldo = mensalidades + outrasEntradas - saidas

  return (
    <>
      <section className="cartao hero">
        <h2>Caixa da quadra</h2>
        <p className={`saldo ${saldo < 0 ? 'negativo' : ''}`}>{fmtReais(saldo)}</p>
        <div className="resumo-caixa">
          <div><span className="nota">Mensalidades recebidas</span><strong>{fmtReais(mensalidades)}</strong></div>
          <div><span className="nota">Outras entradas</span><strong>{fmtReais(outrasEntradas)}</strong></div>
          <div><span className="nota">Saídas</span><strong className="saida">{fmtReais(saidas)}</strong></div>
        </div>
        <p className="nota">Mensalidades entram aqui quando são marcadas como pagas. Todos os jogadores veem o caixa, mas não quem pagou.</p>
      </section>

      {organizador && (
        <section className="cartao">
          <h2>Novo lançamento</h2>
          <form className="grade" onSubmit={lancar}>
            <label>Tipo
              <select value={form.tipo} onChange={(e) => setForm({ ...form, tipo: e.target.value as 'entrada' | 'saida' })}>
                <option value="saida">Saída (aluguel, bola…)</option>
                <option value="entrada">Entrada (saldo inicial, avulso…)</option>
              </select>
            </label>
            <label>Data<input type="date" required value={form.data} onChange={(e) => setForm({ ...form, data: e.target.value })} /></label>
            <label>Descrição<input required value={form.descricao} onChange={(e) => setForm({ ...form, descricao: e.target.value })} placeholder="Ex.: Aluguel da quadra de janeiro" /></label>
            <label>Valor (R$)<input inputMode="decimal" required value={form.valor} onChange={(e) => setForm({ ...form, valor: e.target.value })} placeholder="Ex.: 400" /></label>
            <button>Lançar</button>
          </form>
        </section>
      )}

      <section className="cartao">
        <h2>Movimentações</h2>
        {erro && <p className="erro">{erro}</p>}
        {movimentos.length === 0 ? <p className="nota">Nada no caixa ainda.</p> : (
          <table>
            <thead><tr><th>Data</th><th>Descrição</th><th className="num">Valor</th>{organizador && <th></th>}</tr></thead>
            <tbody>
              {movimentos.map((m) => (
                <tr key={m.chave}>
                  <td>{m.lancamento ? fmtData(m.data) : fmtMes(m.data)}</td>
                  <td>{m.descricao}</td>
                  <td className={`valor ${m.tipo === 'saida' ? 'saida' : 'entrada'}`}>{m.tipo === 'saida' ? '− ' : '+ '}{fmtReais(m.valor)}</td>
                  {organizador && <td>{m.lancamento && <button className="link" onClick={() => excluir(m.lancamento!)}>Excluir</button>}</td>}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </>
  )
}
