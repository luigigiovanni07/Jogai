import type { Time } from './supabase'

export interface Sorteavel {
  jogador_id: string
  nota: number
}

function embaralhar<T>(lista: T[]): T[] {
  const a = [...lista]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

/**
 * Divide em dois times com somas de nota parecidas.
 * Ordena pela nota (com sorteio entre notas iguais) e distribui em "cobrinha": A, B, B, A, A, B...
 * Depois tenta trocas de um jogador por outro enquanto a diferença diminuir.
 */
export function sortearTimes(jogadores: Sorteavel[]): Map<string, Time> {
  const ordenados = embaralhar(jogadores).sort((a, b) => b.nota - a.nota)
  const A: Sorteavel[] = []
  const B: Sorteavel[] = []
  ordenados.forEach((j, i) => {
    const r = i % 4
    ;(r === 0 || r === 3 ? A : B).push(j)
  })

  const soma = (t: Sorteavel[]) => t.reduce((s, j) => s + j.nota, 0)
  let melhorou = true
  while (melhorou) {
    melhorou = false
    const dif = Math.abs(soma(A) - soma(B))
    for (let i = 0; i < A.length && !melhorou; i++) {
      for (let k = 0; k < B.length && !melhorou; k++) {
        const nova = Math.abs(soma(A) - A[i].nota + B[k].nota - (soma(B) - B[k].nota + A[i].nota))
        if (nova < dif) {
          ;[A[i], B[k]] = [B[k], A[i]]
          melhorou = true
        }
      }
    }
  }

  const res = new Map<string, Time>()
  A.forEach((j) => res.set(j.jogador_id, 'A'))
  B.forEach((j) => res.set(j.jogador_id, 'B'))
  return res
}
