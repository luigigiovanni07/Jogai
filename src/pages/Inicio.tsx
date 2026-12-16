import { useSessao } from '../lib/sessao'

export default function Inicio() {
  const { jogador } = useSessao()
  return (
    <section className="cartao">
      <h2>Olá, {jogador?.apelido || jogador?.nome}!</h2>
      <p>Aqui você vai confirmar presença no jogo da semana, ver os times sorteados e acompanhar sua mensalidade.</p>
      <p className="nota">Essas funções chegam na próxima etapa.</p>
    </section>
  )
}
