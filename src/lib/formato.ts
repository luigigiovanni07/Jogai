const dataHora = new Intl.DateTimeFormat('pt-BR', {
  weekday: 'long', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit',
})
const mesAno = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric', timeZone: 'UTC' })
const reais = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })

export const fmtDataHora = (iso: string) => dataHora.format(new Date(iso))
export const fmtMes = (mes: string) => mesAno.format(new Date(mes + 'T00:00:00Z'))
export const fmtReais = (v: number) => reais.format(v)

/** "2027-01" -> "2027-01-01" */
export const mesParaData = (m: string) => `${m}-01`
/** Mês atual no formato "AAAA-MM" */
export const mesAtual = () => new Date().toISOString().slice(0, 7)

/** Prazo de resposta: 00:00 do dia do jogo, com 10 minutos de tolerância. */
export const TOLERANCIA_MS = 10 * 60 * 1000
export const prazoEncerrado = (prazo: string | null) => !!prazo && Date.now() > new Date(prazo).getTime() + TOLERANCIA_MS
/** Segundo prazo, só para quem estava em dúvida às 00:10: 12:00 do dia do jogo. */
export const PRAZO_DUVIDA_MS = 12 * 60 * 60 * 1000
export const prazoDuvidaEncerrado = (prazo: string | null) => !!prazo && Date.now() > new Date(prazo).getTime() + PRAZO_DUVIDA_MS
const diaMes = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit' })
export const fmtPrazo = (prazo: string) => `00:00 de ${diaMes.format(new Date(prazo))}`
export const fmtPrazoDuvida = (prazo: string) => `12:00 de ${diaMes.format(new Date(prazo))}`

export const nomeCurto = (j: { nome: string; apelido: string | null }) => j.apelido || j.nome

/** Quem confirmou primeiro fica com a vaga; o resto vai para a lista de excedentes. */
export function separarVagas<T extends { resposta: string; respondido_em: string }>(lista: T[], vagas: number) {
  const vou = lista.filter((p) => p.resposta === 'vou').sort((a, b) => a.respondido_em.localeCompare(b.respondido_em))
  return { dentro: vou.slice(0, vagas), fora: vou.slice(vagas) }
}
