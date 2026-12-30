import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { goToNotice } from '../lib/open-chat'
import { usePushDevice } from './use-push-device'

/** `data` of the message public/sw.js sends when somebody taps a notice with the panel already open. */
interface OpenMessage {
  type: 'panel:open'
  url: string
}

function isOpenMessage(data: unknown): data is OpenMessage {
  const message = data as Partial<OpenMessage> | null
  return message?.type === 'panel:open' && typeof message.url === 'string' && message.url.startsWith('/admin')
}

/** For the whole panel: keeps this device's notices going, and goes to the screen of the one that was tapped. */
export function usePushNotices(): void {
  const router = useRouter()
  usePushDevice()

  useEffect(() => {
    if (!('serviceWorker' in navigator)) return
    const open = (event: MessageEvent<unknown>) => {
      if (isOpenMessage(event.data)) goToNotice(event.data.url, href => router.push(href))
    }
    navigator.serviceWorker.addEventListener('message', open)
    return () => navigator.serviceWorker.removeEventListener('message', open)
  }, [router])
}
