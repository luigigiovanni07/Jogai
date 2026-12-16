import { useEffect, useState } from 'react'
import { ativarLembretes, desativarLembretes, estadoLembrete, type EstadoLembrete } from '../lib/lembretes'

export default function Lembretes({ jogadorId }: { jogadorId: string }) {
  const [estado, setEstado] = useState<EstadoLembrete | null>(null)
  const [ocupado, setOcupado] = useState(false)
  const [erro, setErro] = useState('')

  useEffect(() => {
    estadoLembrete().then(setEstado)
  }, [])

  async function ativar() {
    setErro('')
    setOcupado(true)
    try {
      await ativarLembretes(jogadorId)
      setEstado('ativado')
    } catch (e) {
      setErro((e as Error).message)
      setEstado(await estadoLembrete())
    }
    setOcupado(false)
  }

  async function desativar() {
    setOcupado(true)
    await desativarLembretes()
    setEstado('desativado')
    setOcupado(false)
  }

  if (!estado) return null

  return (
    <section className="cartao lembretes">
      <h2>Lembretes no celular</h2>
      {estado === 'ativado' && (
        <>
          <p className="ok">🔔 Lembretes ativados neste aparelho.</p>
          <p className="nota">Nos 3 dias antes do jogo, se você ainda não tiver respondido, chega um aviso por dia ao meio-dia.</p>
          <button className="secundario" disabled={ocupado} onClick={desativar}>Desativar neste aparelho</button>
        </>
      )}
      {estado === 'desativado' && (
        <>
          <p>Receba um aviso por dia nos 3 dias antes do jogo, se ainda não tiver respondido. Evita a multa.</p>
          <button disabled={ocupado} onClick={ativar}>{ocupado ? 'Ativando…' : '🔔 Ativar lembretes'}</button>
        </>
      )}
      {estado === 'precisa-instalar' && (
        <p>
          No iPhone, os lembretes só funcionam com o Jogai na tela inicial: toque em <strong>Compartilhar</strong> e depois em{' '}
          <strong>Adicionar à Tela de Início</strong>. Abra o Jogai pelo ícone e volte aqui para ativar.
        </p>
      )}
      {estado === 'bloqueado' && (
        <p className="aviso">As notificações estão bloqueadas para este site. Libere nas configurações do navegador e recarregue a página.</p>
      )}
      {estado === 'sem-suporte' && <p className="nota">Este navegador não aceita notificações. No Android, use o Chrome.</p>}
      {erro && <p className="erro">{erro}</p>}
    </section>
  )
}
