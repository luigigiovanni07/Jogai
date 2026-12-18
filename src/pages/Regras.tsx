import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { fmtReais } from '../lib/formato'

export default function Regras() {
  const [multa, setMulta] = useState<number | null>(null)

  useEffect(() => {
    supabase.from('configuracoes').select('valor_multa').single().then(({ data }) => {
      if (data) setMulta(Number((data as { valor_multa: number }).valor_multa))
    })
  }, [])

  const valor = multa === null ? 'a multa' : `a multa de ${fmtReais(multa)}`

  return (
    <section className="cartao regras">
      <h2>Como funciona</h2>

      <h3>1. Entrar no site</h3>
      <p>Digite seu e-mail na tela inicial e toque em "Receber link de acesso". Abra o e-mail mais recente no mesmo aparelho. O organizador precisa ter cadastrado seu e-mail antes.</p>

      <h3>2. Responder a presença</h3>
      <p>Só o próximo jogo fica aberto. Responda <strong>Vou</strong>, <strong>Dúvida</strong> ou <strong>Não vou</strong>.</p>
      <ul>
        <li>O prazo é <strong>00:00 do dia do jogo</strong>, com tolerância até 00:10.</li>
        <li>Quem estiver em <strong>Dúvida</strong> às 00:10 ganha mais tempo: até <strong>12:00 do dia do jogo</strong> para escolher entre Vou e Não vou.</li>
        <li>Depois das 00:10, quem já respondeu Vou ou Não vou não consegue mais trocar pelo site. Fale com o organizador.</li>
      </ul>

      <h3>3. Vagas</h3>
      <p>As vagas vão para quem confirmou primeiro. Quem confirmar depois de lotar fica como excedente e entra se alguém desistir.</p>

      <h3>4. Times</h3>
      <p>O organizador sorteia dois times equilibrados entre os confirmados. Quando ele publicar, os times aparecem no Início.</p>

      <h3>5. Multas</h3>
      <ul>
        <li>Não respondeu até 00:10 do dia do jogo: {valor}.</li>
        <li>Ficou em Dúvida e não decidiu até 12:00: {valor}.</li>
      </ul>
      <p>A multa entra na mensalidade do mês seguinte ao jogo, com a descrição de cada uma.</p>

      <h3>6. Mensalidade</h3>
      <p>No Início você vê o valor de cada mês, as multas e o total. O organizador marca quando você paga.</p>
      <h3>7. Placar e artilharia</h3>
      <p>Depois do jogo, o organizador lança o placar e os gols de cada um. A página Artilharia mostra o ranking de gols da temporada e os resultados de todos os jogos.</p>
      <h3>8. Craque da partida</h3>
      <p>Quem jogou vota no melhor jogador da partida, no Início. A votação abre quando o jogo começa e fica aberta por 48 horas. O voto é secreto, não vale votar em si mesmo e dá para trocar o voto até o fim. Quem tiver mais votos é o craque (empate, todos os empatados). A página Artilharia mostra os craques de cada jogo e o ranking da temporada.</p>
      <h3>9. Caixa da quadra</h3>
      <p>A aba Caixa mostra o saldo do time: as mensalidades pagas entram sozinhas, e o organizador lança as outras entradas e as despesas, como o aluguel da quadra. Todos veem os totais, mas não quem pagou.</p>
    </section>
  )
}
