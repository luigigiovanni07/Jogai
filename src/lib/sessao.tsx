import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase, type Jogador } from './supabase'

interface Sessao {
  carregando: boolean
  session: Session | null
  jogador: Jogador | null
  sair: () => Promise<void>
}

const Ctx = createContext<Sessao | null>(null)

export function SessaoProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [jogador, setJogador] = useState<Jogador | null>(null)
  const [carregando, setCarregando] = useState(true)

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s))
    return () => data.subscription.unsubscribe()
  }, [])

  useEffect(() => {
    let ativo = true
    async function carregar() {
      setCarregando(true)
      if (!session) {
        setJogador(null)
      } else {
        const { data } = await supabase
          .from('jogadores')
          .select('*')
          .eq('user_id', session.user.id)
          .maybeSingle()
        if (ativo) setJogador(data as Jogador | null)
      }
      if (ativo) setCarregando(false)
    }
    carregar()
    return () => {
      ativo = false
    }
  }, [session])

  const sair = async () => {
    await supabase.auth.signOut()
  }

  return <Ctx.Provider value={{ carregando, session, jogador, sair }}>{children}</Ctx.Provider>
}

export function useSessao() {
  const v = useContext(Ctx)
  if (!v) throw new Error('useSessao fora do SessaoProvider')
  return v
}
