import { useEffect, useState } from 'react'
import { BrowserRouter, NavLink, Navigate, Route, Routes } from 'react-router-dom'
import { supabase } from './lib/supabase'
import { SessaoProvider, useSessao } from './lib/sessao'
import Login from './pages/Login'
import SemCadastro from './pages/SemCadastro'
import Inicio from './pages/Inicio'
import Jogadores from './pages/Jogadores'
import Jogos from './pages/Jogos'
import Jogo from './pages/Jogo'
import Mensalidades from './pages/Mensalidades'
import Regras from './pages/Regras'
import Artilharia from './pages/Artilharia'
import Caixa from './pages/Caixa'

function Rotas() {
  const { carregando, session, jogador, sair } = useSessao()
  const [nomeTime, setNomeTime] = useState('')

  useEffect(() => {
    if (!jogador) return
    supabase.from('configuracoes').select('nome_time').single().then(({ data }) => {
      if (data) setNomeTime((data as { nome_time: string }).nome_time)
    })
  }, [jogador])

  if (carregando) return <main className="cartao estreito"><p>Carregando…</p></main>
  if (!session) return <Login />
  if (!jogador || !jogador.ativo) return <SemCadastro />

  const organizador = jogador.papel === 'organizador'

  return (
    <>
      <header className="topo">
        <span className="marca"><img src="/escudo.png" alt="" /><strong>Jogai{nomeTime && <span className="nome-time"> - {nomeTime}</span>}</strong></span>
        <nav>
          <NavLink to="/" end>Início</NavLink>
          {organizador && <NavLink to="/jogos">Jogos</NavLink>}
          {organizador && <NavLink to="/jogadores">Jogadores</NavLink>}
          {organizador && <NavLink to="/mensalidades">Mensalidades</NavLink>}
          <NavLink to="/artilharia">Artilharia</NavLink>
          <NavLink to="/caixa">Caixa</NavLink>
          <NavLink to="/regras">Como funciona</NavLink>
        </nav>
        <button className="secundario" onClick={sair}>Sair</button>
      </header>
      <main>
        <Routes>
          <Route path="/" element={<Inicio />} />
          <Route path="/regras" element={<Regras />} />
          <Route path="/artilharia" element={<Artilharia />} />
          <Route path="/caixa" element={<Caixa />} />
          {organizador && <Route path="/jogos" element={<Jogos />} />}
          {organizador && <Route path="/jogos/:id" element={<Jogo />} />}
          {organizador && <Route path="/jogadores" element={<Jogadores />} />}
          {organizador && <Route path="/mensalidades" element={<Mensalidades />} />}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
    </>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <SessaoProvider>
        <Rotas />
      </SessaoProvider>
    </BrowserRouter>
  )
}
