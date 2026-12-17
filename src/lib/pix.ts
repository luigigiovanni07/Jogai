// Gera o "Pix copia e cola" (BR Code estático do Banco Central) com valor.

const campo = (id: string, valor: string) => id + valor.length.toString().padStart(2, '0') + valor

// Nome e cidade no BR Code: sem acentos, maiúsculas, tamanho limitado
const limpar = (s: string, max: number) =>
  s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9 ]/g, '').trim().toUpperCase().slice(0, max)

function crc16(texto: string) {
  let crc = 0xffff
  for (const c of new TextEncoder().encode(texto)) {
    crc ^= c << 8
    for (let i = 0; i < 8; i++) crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff
  }
  return crc.toString(16).toUpperCase().padStart(4, '0')
}

// Telefone precisa ir com +55; CPF/CNPJ só com números; e-mail e chave aleatória como estão
export function normalizarChave(chave: string) {
  const c = chave.trim()
  if (c.includes('@') || /^[0-9a-f]{8}-[0-9a-f]{4}-/i.test(c)) return c.toLowerCase()
  const digitos = c.replace(/\D/g, '')
  if (c.startsWith('+')) return '+' + digitos
  if (/^\(?\d{2}\)?\s?9?\d{4}-?\d{4}$/.test(c) && (digitos.length === 10 || digitos.length === 11) && /[()\s-]/.test(c)) return '+55' + digitos
  return digitos || c
}

export function pixCopiaECola(opts: { chave: string; nome: string; cidade: string; valor: number; identificador?: string }) {
  const conta = campo('00', 'br.gov.bcb.pix') + campo('01', normalizarChave(opts.chave))
  const txid = (opts.identificador ?? '***').replace(/[^A-Za-z0-9]/g, '').slice(0, 25) || '***'
  const semCrc =
    campo('00', '01') +
    campo('26', conta) +
    campo('52', '0000') +
    campo('53', '986') +
    (opts.valor > 0 ? campo('54', opts.valor.toFixed(2)) : '') +
    campo('58', 'BR') +
    campo('59', limpar(opts.nome, 25) || 'RECEBEDOR') +
    campo('60', limpar(opts.cidade, 15) || 'BRASIL') +
    campo('62', campo('05', txid)) +
    '6304'
  return semCrc + crc16(semCrc)
}
