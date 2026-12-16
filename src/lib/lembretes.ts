import { supabase } from './supabase'

// Chave pública VAPID (pode ficar no código; a privada fica só no Vault do Supabase).
const VAPID_PUBLICA = 'BEjFPiS3Ii4zvFVA3of8R103RRFM_H0aPcCVnNEUEouTZeQasZUSjGQiZgC_pocWzHjexb6qXImi0a0_9l116sM'

export type EstadoLembrete = 'sem-suporte' | 'precisa-instalar' | 'bloqueado' | 'desativado' | 'ativado'

const ehIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent)
const instalado = () =>
  window.matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true

function chaveParaBytes(base64: string) {
  const pad = '='.repeat((4 - (base64.length % 4)) % 4)
  const raw = atob((base64 + pad).replace(/-/g, '+').replace(/_/g, '/'))
  return Uint8Array.from(raw, (c) => c.charCodeAt(0))
}

export async function registrarSW() {
  if (!('serviceWorker' in navigator)) return null
  return navigator.serviceWorker.register('/sw.js')
}

export async function estadoLembrete(): Promise<EstadoLembrete> {
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) {
    return ehIOS() && !instalado() ? 'precisa-instalar' : 'sem-suporte'
  }
  if (Notification.permission === 'denied') return 'bloqueado'
  const reg = await navigator.serviceWorker.getRegistration('/sw.js')
  const sub = await reg?.pushManager.getSubscription()
  return sub && Notification.permission === 'granted' ? 'ativado' : 'desativado'
}

export async function ativarLembretes(jogadorId: string) {
  const reg = (await registrarSW())!
  await navigator.serviceWorker.ready
  const perm = await Notification.requestPermission()
  if (perm !== 'granted') throw new Error('Permissão de notificação negada.')
  const sub =
    (await reg.pushManager.getSubscription()) ??
    (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: chaveParaBytes(VAPID_PUBLICA) }))
  const j = sub.toJSON()
  const { error } = await supabase.from('push_inscricoes').upsert(
    { jogador_id: jogadorId, endpoint: sub.endpoint, p256dh: j.keys!.p256dh, auth: j.keys!.auth },
    { onConflict: 'endpoint' },
  )
  if (error) throw error
  await supabase.functions.invoke('lembretes', { body: { teste: true } })
}

export async function desativarLembretes() {
  const reg = await navigator.serviceWorker.getRegistration('/sw.js')
  const sub = await reg?.pushManager.getSubscription()
  if (sub) {
    await supabase.from('push_inscricoes').delete().eq('endpoint', sub.endpoint)
    await sub.unsubscribe()
  }
}
