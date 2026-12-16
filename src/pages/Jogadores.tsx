import { useEffect, useState, type FormEvent } from 'react'
import { supabase, type Jogador, type Papel } from '../lib/supabase'
import { useSessao } from '../lib/sessao'

const vazio = { nome: '', apelido: '', email: '', telefone: '', papel: 'jogador' as Papel }

export default function Jogadores() {
  const { jogador: eu } = useSessao()
  const [lista, setLista] = useState<Jogador[]>([])
  const [form, setForm] = useState(vazio)
  const [erro, setErro] = useState('')
  const [salvando, setSalvando] = useState(false)
  const [notas, setNotas] = useState<Map<string, number>>(new Map())

  async function carregar() {
    const [j, n] = await Promise.all([
      supabase.from('jogadores').select('*').order('nome'),
      supabase.from('notas_jogadores').select('jogador_id, nota'),
    ])
    if (j.error || n.error) return setErro((j.error || n.error)!.message)
    setLista(j.data as Jogador[])
    setNotas(new Map((n.data as { jogador_id: string; nota: number }[]).map((x) => [x.jogador_id, x.nota])))
  }

  async function mudarNota(jid: string, nota: number) {
    const { error } = await supabase.from('notas_jogadores').upsert({ jogador_id: jid, nota }, { onConflict: 'jogador_id' })
    if (error) setErro(error.message)
    else setNotas(new Map(notas).set(jid, nota))
  }

  useEffect(() => {
    carregar()
  }, [])

  async function adicionar(e: FormEvent) {
    e.preventDefault()
    setSalvando(true)
    setErro('')
    const { error } = await supabase.from('jogadores').insert({
      nome: form.nome.trim(),
      apelido: form.apelido.trim() || null,
      email: form.email.trim().toLowerCase(),
      telefone: form.telefone.trim() || null,
      papel: form.papel,
    })
    setSalvando(false)
    if (error) {
      setErro(error.code === '23505' ? 'Já existe um jogador com este e-mail.' : error.message)
      return
    }
    setForm(vazio)
    carregar()
  }

  async function excluir(j: Jogador) {
    const ok = window.confirm(
      `Excluir ${j.nome} de vez?\n\nIsso apaga também as presenças, mensalidades e multas dele. Se ele só parou de jogar, prefira Desativar, que guarda o histórico.`,
    )
    if (!ok) return
    const { error } = await supabase.from('jogadores').delete().eq('id', j.id)
    if (error) setErro(error.message)
    else carregar()
  }

  async function alternarAtivo(j: Jogador) {
    const { error } = await supabase.from('jogadores').update({ ativo: !j.ativo }).eq('id', j.id)
    if (error) setErro(error.message)
    else carregar()
  }

  return (
    <section className="cartao">
      <h2>Jogadores</h2>
      <p className="nota">Cadastre cada amigo com o e-mail que ele vai usar para entrar no site. A nota (1 a 5) equilibra o sorteio e só você vê.</p>

      <form className="grade" onSubmit={adicionar}>
        <label>Nome<input required value={form.nome} onChange={(e) => setForm({ ...form, nome: e.target.value })} /></label>
        <label>Apelido<input value={form.apelido} onChange={(e) => setForm({ ...form, apelido: e.target.value })} /></label>
        <label>E-mail<input type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></label>
        <label>Telefone<input value={form.telefone} onChange={(e) => setForm({ ...form, telefone: e.target.value })} /></label>
        <label>
          Papel
          <select value={form.papel} onChange={(e) => setForm({ ...form, papel: e.target.value as Papel })}>
            <option value="jogador">Jogador</option>
            <option value="organizador">Organizador</option>
          </select>
        </label>
        <button disabled={salvando}>{salvando ? 'Salvando…' : 'Adicionar'}</button>
      </form>
      {erro && <p className="erro">{erro}</p>}

      <table>
        <thead>
          <tr><th>Nome</th><th>E-mail</th><th>Papel</th><th>Nota</th><th>Já entrou?</th><th></th></tr>
        </thead>
        <tbody>
          {lista.map((j) => (
            <tr key={j.id} className={j.ativo ? '' : 'inativo'}>
              <td>{j.nome}{j.apelido ? ` (${j.apelido})` : ''}</td>
              <td>{j.email}</td>
              <td>{j.papel === 'organizador' ? 'Organizador' : 'Jogador'}</td>
              <td>
                <select value={notas.get(j.id) ?? ''} onChange={(e) => mudarNota(j.id, Number(e.target.value))} aria-label={`Nota de ${j.nome}`}>
                  <option value="" disabled>—</option>
                  {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n}</option>)}
                </select>
              </td>
              <td className={j.user_id ? 'ok' : 'nota'}>{j.user_id ? 'Sim' : 'Ainda não'}</td>
              <td className="acoes-linha">
                <button className="secundario" onClick={() => alternarAtivo(j)}>{j.ativo ? 'Desativar' : 'Reativar'}</button>
                {j.id !== eu?.id && <button className="secundario excluir" onClick={() => excluir(j)}>Excluir</button>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  )
}
