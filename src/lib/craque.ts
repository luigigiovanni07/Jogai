/** Craque da partida: a votação abre quando o jogo começa e fecha 48 horas depois. */
export const JANELA_VOTO_MS = 48 * 60 * 60 * 1000

export interface VotoContado {
  jogo_id: string
  jogador_id: string
  votos: number
}

type JogoVotavel = { data_hora: string; times_publicados: boolean }

export const fimVotacao = (jogo: { data_hora: string }) => new Date(new Date(jogo.data_hora).getTime() + JANELA_VOTO_MS)

export function votacaoAberta(jogo: JogoVotavel, agora = Date.now()) {
  const inicio = new Date(jogo.data_hora).getTime()
  return jogo.times_publicados && agora >= inicio && agora <= inicio + JANELA_VOTO_MS
}

export const votacaoEncerrada = (jogo: { data_hora: string }, agora = Date.now()) => agora > fimVotacao(jogo).getTime()

/** Craques de cada jogo: quem teve mais votos (empate = todos os empatados). */
export function craquesPorJogo(votos: VotoContado[]) {
  const porJogo = new Map<string, VotoContado[]>()
  for (const v of votos) {
    if (v.votos <= 0) continue
    porJogo.set(v.jogo_id, [...(porJogo.get(v.jogo_id) ?? []), v])
  }
  const craques = new Map<string, { jogadores: string[]; votos: number }>()
  for (const [jogo, lista] of porJogo) {
    const max = Math.max(...lista.map((v) => v.votos))
    craques.set(jogo, { jogadores: lista.filter((v) => v.votos === max).map((v) => v.jogador_id).sort(), votos: max })
  }
  return craques
}

/** Ranking da temporada: quantas vezes cada jogador foi craque, desempatando pelo total de votos. */
export function rankingCraques(votos: VotoContado[]) {
  const linhas = new Map<string, { jogador_id: string; vezes: number; votos: number }>()
  const linha = (id: string) => {
    if (!linhas.has(id)) linhas.set(id, { jogador_id: id, vezes: 0, votos: 0 })
    return linhas.get(id)!
  }
  for (const v of votos) linha(v.jogador_id).votos += v.votos
  for (const { jogadores } of craquesPorJogo(votos).values()) for (const id of jogadores) linha(id).vezes++
  return [...linhas.values()]
    .filter((l) => l.vezes > 0)
    .sort((a, b) => b.vezes - a.vezes || b.votos - a.votos || a.jogador_id.localeCompare(b.jogador_id))
}
