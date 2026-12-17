import { useEffect, useState } from 'react'
import QRCode from 'qrcode'
import { pixCopiaECola } from '../lib/pix'
import { fmtReais } from '../lib/formato'

export interface DadosPix {
  pix_chave: string | null
  pix_nome: string | null
  pix_cidade: string | null
}

export default function PagarPix({ pix, valor, identificador }: { pix: DadosPix; valor: number; identificador: string }) {
  const [aberto, setAberto] = useState(false)
  const [qr, setQr] = useState('')
  const [copiado, setCopiado] = useState(false)
  const codigo = pix.pix_chave
    ? pixCopiaECola({ chave: pix.pix_chave, nome: pix.pix_nome ?? '', cidade: pix.pix_cidade ?? '', valor, identificador })
    : ''

  useEffect(() => {
    if (!aberto || !codigo) return
    QRCode.toDataURL(codigo, { margin: 1, width: 240 }).then(setQr)
  }, [aberto, codigo])

  if (!codigo || valor <= 0) return null

  async function copiar() {
    try {
      await navigator.clipboard.writeText(codigo)
      setCopiado(true)
      setTimeout(() => setCopiado(false), 2500)
    } catch {
      window.prompt('Copie o código Pix:', codigo)
    }
  }

  return (
    <div className="pix">
      {!aberto ? (
        <button onClick={() => setAberto(true)}>Pagar {fmtReais(valor)} com Pix</button>
      ) : (
        <div className="pix-aberto">
          {qr && <img src={qr} alt="QR code Pix" width={200} height={200} />}
          <div>
            <p className="nota">Abra o app do banco, escolha Pix e leia o QR code, ou use o Pix copia e cola. O valor já vem preenchido.</p>
            <div className="acoes">
              <button onClick={copiar}>{copiado ? 'Copiado ✓' : 'Copiar código Pix'}</button>
              <button className="secundario" onClick={() => setAberto(false)}>Fechar</button>
            </div>
            <p className="nota">Recebedor: {pix.pix_nome}. Depois de pagar, o organizador confirma e o mês aparece como pago.</p>
          </div>
        </div>
      )}
    </div>
  )
}
