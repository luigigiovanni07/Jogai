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
