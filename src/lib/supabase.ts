import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string

if (!url || !key) {
  throw new Error('Defina VITE_SUPABASE_URL e VITE_SUPABASE_PUBLISHABLE_KEY (veja .env.example).')
}

export const supabase = createClient(url, key)

export type Papel = 'organizador' | 'jogador'

export interface Jogador {
  id: string
  user_id: string | null
  email: string
  nome: string
  apelido: string | null
  telefone: string | null
  papel: Papel
  ativo: boolean
}

export type StatusJogo = 'agendado' | 'aberto' | 'fechado' | 'realizado'

export interface Jogo {
  id: string
  data_hora: string
  local: string | null
  vagas: number
  prazo_confirmacao: string | null
  status: StatusJogo
  times_publicados: boolean
  placar_a: number | null
  placar_b: number | null
}

export interface Gol {
  jogo_id: string
  jogador_id: string
  quantidade: number
}

export interface VotoCraque {
  jogo_id: string
  eleitor_id: string
  votado_id: string
  votado_em: string
}

export type Resposta = 'vou' | 'nao_vou' | 'duvida'
export type Time = 'A' | 'B'

export interface Presenca {
  jogo_id: string
  jogador_id: string
  resposta: Resposta
  respondido_em: string
  time: Time | null
}

export interface Multa {
  id: string
  jogador_id: string
  jogo_id: string | null
  mes: string
  valor: number
  descricao: string
}

export interface Mensalidade {
  id: string
  jogador_id: string
  mes: string
  valor: number
  pago: boolean
  pago_em: string | null
}
