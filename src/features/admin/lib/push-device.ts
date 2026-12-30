import { pushService } from '@/services/push.service'
import { deviceName, isAppleMobile, isInstalledApp } from '@/lib/device'
import type { PushChoices, PushDevice, SavePushDeviceRequest } from '@/types/api/push'

/** The browser's side of the notices: its permission, its service worker (public/sw.js) and its subscription. */

const WORKER_URL = '/sw.js'
const PANEL_SCOPE = '/admin'

export type PushSupport =
  | 'ready'
  /** An iPhone only gives notices to a page added to its home screen. */
  | 'install-first'
  | 'unsupported'
  /** The person said no, or the browser did: only its settings turn it back on. */
  | 'blocked'

export const DEFAULT_CHOICES: PushChoices = {
  matters: true,
  chats: true,
  tasks: true,
  businessHoursOnly: true,
  phoneNumberId: null,
  numberChosen: false,
}

/**
 * The number this device is told about, as the API decides it (null = all of them): the one chosen, if it is still among
 * the person's (`numbers`), or where they start (`startingId`: a SuperAdmin's office line, null for an Admin).
 */
export function numberOfDevice(
  { phoneNumberId, numberChosen }: PushDevice,
  numbers: { id: number }[],
  startingId: number | null,
): number | null {
  const stands = phoneNumberId === null || numbers.some(number => number.id === phoneNumberId)
  return numberChosen && stands ? phoneNumberId : startingId
}

export function pushSupport(): PushSupport {
  const supported = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window
  if (!supported) return isAppleMobile() && !isInstalledApp() ? 'install-first' : 'unsupported'
  return Notification.permission === 'denied' ? 'blocked' : 'ready'
}

export async function currentSubscription(): Promise<PushSubscription | null> {
  if (!('serviceWorker' in navigator) || !('PushManager' in window)) return null
  const registration = await navigator.serviceWorker.getRegistration(PANEL_SCOPE)
  return (await registration?.pushManager.getSubscription()) ?? null
}

/** `applicationServerKey` takes bytes; the API gives them in base64url. */
function keyBytes(publicKey: string): Uint8Array<ArrayBuffer> {
  const base64 = publicKey.replace(/-/g, '+').replace(/_/g, '/')
  return Uint8Array.from(atob(base64), char => char.charCodeAt(0))
}

function madeWith(subscription: PushSubscription, key: Uint8Array): boolean {
  const used = subscription.options.applicationServerKey
  if (!used) return false
  const bytes = new Uint8Array(used)
  return bytes.length === key.length && bytes.every((byte, i) => byte === key[i])
}

/** The person has to allow it, from a tap: call it before anything else that waits. */
export async function askPermission(): Promise<boolean> {
  return (await Notification.requestPermission()) === 'granted'
}

export async function subscribeDevice(publicKey: string): Promise<PushSubscription> {
  await navigator.serviceWorker.register(WORKER_URL, { scope: PANEL_SCOPE, updateViaCache: 'none' })
  const registration = await navigator.serviceWorker.ready
  const key = keyBytes(publicKey)
  const current = await registration.pushManager.getSubscription()
  if (current && madeWith(current, key)) return current
  // Left from other keys of the platform: the browser refuses a second one.
  await current?.unsubscribe()
  return registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key })
}

export function saveRequest(subscription: PushSubscription, choices: PushChoices): SavePushDeviceRequest {
  const { keys } = subscription.toJSON()
  return {
    endpoint: subscription.endpoint,
    p256dh: keys?.p256dh ?? '',
    auth: keys?.auth ?? '',
    label: deviceName(),
    ...choices,
  }
}

/**
 * Turns the notices off here, in the API and in the browser. Signing out does not wait for it, and it never fails: with
 * the session already ended the API stops by itself, as soon as the browser says the subscription is gone.
 */
export async function forgetPushDevice(token: string): Promise<void> {
  try {
    const subscription = await currentSubscription()
    if (!subscription) return
    await pushService.remove(token, subscription.endpoint).catch(() => undefined)
    await subscription.unsubscribe()
  } catch {
    // The browser has nothing to turn off.
  }
}
