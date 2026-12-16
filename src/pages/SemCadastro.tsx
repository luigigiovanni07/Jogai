import { useSessao } from '../lib/sessao'

export default function SemCadastro() {
  const { session, sair } = useSessao()
  return (
    <main className="cartao estreito">
      <h1>Quase lá</h1>
      <p>
        O e-mail <strong>{session?.user.email}</strong> ainda não está na lista da turma. Peça ao organizador para
        cadastrar você com este e-mail e depois entre de novo.
      </p>
      <button className="secundario" onClick={sair}>Sair</button>
    </main>
  )
}
