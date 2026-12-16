import { BrowserRouter, NavLink, Navigate, Route, Routes } from 'react-router-dom'
import { SessaoProvider, useSessao } from './lib/sessao'
import Login from './pages/Login'
import SemCadastro from './pages/SemCadastro'
import Inicio from './pages/Inicio'
import Jogadores from './pages/Jogadores'

function Rotas() {
  const { carregando, session, jogador, sair } = useSessao()

  if (carregando) return <main className="cartao estreito"><p>Carregando…</p></main>
  if (!session) return <Login />
  if (!jogador || !jogador.ativo) return <SemCadastro />

  const organizador = jogador.papel === 'organizador'

  return (
    <>
      <header className="topo">
        <span className="marca"><img src="/escudo.png" alt="" /><strong>Jogai</strong></span>
        <nav>
          <NavLink to="/" end>Início</NavLink>
          {organizador && <NavLink to="/jogadores">Jogadores</NavLink>}
        </nav>
        <button className="secundario" onClick={sair}>Sair</button>
      </header>
      <main>
        <Routes>
          <Route path="/" element={<Inicio />} />
          {organizador && <Route path="/jogadores" element={<Jogadores />} />}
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
