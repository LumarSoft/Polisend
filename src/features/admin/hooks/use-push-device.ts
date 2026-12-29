import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { QUERY_KEYS } from '@/lib/query-keys'
import { pushService } from '@/services/push.service'
import type { PushChoices, PushDevice } from '@/types/api/push'
import { useAuth } from '../context/auth-context'
import {
  askPermission,
  currentSubscription,
  DEFAULT_CHOICES,
  forgetPushDevice,
  saveRequest,
  subscribeDevice,
} from '../lib/push-device'
import { useProfile } from './use-profile'
import { useRole } from './use-role'

/** The notices are for the office, in its own session: an Owner works in many principals, and support is not the account. */
export function usePushAccount(): { ready: boolean; allowed: boolean } {
  const { data: profile } = useProfile()
  const { isSuperAdmin, isAdmin } = useRole()
  return { ready: !!profile, allowed: (isSuperAdmin || isAdmin) && !profile?.supportedBy }
}

export function usePushConfig(enabled: boolean) {
  const { token } = useAuth()
  return useQuery({
    queryKey: QUERY_KEYS.admin.pushConfig,
    queryFn: () => pushService.config(token as string),
    enabled: !!token && enabled,
    staleTime: Infinity,
  })
}

/**
 * What this device chose, or null with the notices off. Reading it is also telling the API that the panel was opened here
 * (a device nobody opens stops getting them), and lets go of what another account left on in this browser.
 */
export function usePushDevice() {
  const { token } = useAuth()
  const { ready, allowed } = usePushAccount()
  return useQuery({
    queryKey: QUERY_KEYS.admin.pushDevice,
    queryFn: async (): Promise<PushDevice | null> => {
      const subscription = await currentSubscription()
      if (!subscription) return null
      const device = allowed ? (await pushService.visit(token as string, subscription.endpoint)).device : null
      if (!device) await subscription.unsubscribe()
      return device
    },
    enabled: !!token && ready,
  })
}

/** Raised when the browser's question was answered no, or closed. */
export class PushPermissionError extends Error {}

/** Raised when the browser has no subscription any more: they have to be turned on again. */
export class PushGoneError extends Error {}

export function usePushDeviceMutations() {
  const { token } = useAuth()
  const queryClient = useQueryClient()
  const key = QUERY_KEYS.admin.pushDevice
  const setDevice = (device: PushDevice | null) => queryClient.setQueryData<PushDevice | null>(key, device)

  const turnOn = useMutation({
    mutationFn: async (publicKey: string) => {
      if (!(await askPermission())) throw new PushPermissionError()
      const subscription = await subscribeDevice(publicKey)
      try {
        return await pushService.save(token as string, saveRequest(subscription, DEFAULT_CHOICES))
      } catch (error) {
        // Without the API's half it would be a subscription nobody writes to.
        await subscription.unsubscribe()
        throw error
      }
    },
    onSuccess: setDevice,
  })

  const change = useMutation({
    mutationFn: async (choices: PushChoices) => {
      const subscription = await currentSubscription()
      if (!subscription) throw new PushGoneError()
      return pushService.save(token as string, saveRequest(subscription, choices))
    },
    // Shown at once, and back to what it was if it could not be saved.
    onMutate: async choices => {
      await queryClient.cancelQueries({ queryKey: key })
      const before = queryClient.getQueryData<PushDevice | null>(key)
      if (before) setDevice({ ...before, ...choices })
      return { before }
    },
    onSuccess: setDevice,
    onError: (error, _choices, context) => setDevice(error instanceof PushGoneError ? null : (context?.before ?? null)),
  })

  const turnOff = useMutation({
    mutationFn: () => forgetPushDevice(token as string),
    onSuccess: () => setDevice(null),
  })

  const test = useMutation({
    mutationFn: async () => {
      const subscription = await currentSubscription()
      const outcome = subscription ? (await pushService.test(token as string, subscription.endpoint)).outcome : 'gone'
      if (outcome === 'failed') throw new Error('The push service did not take it')
      if (outcome === 'gone') {
        await subscription?.unsubscribe()
        throw new PushGoneError()
      }
    },
    onError: error => {
      if (error instanceof PushGoneError) setDevice(null)
    },
  })

  return { turnOn, change, turnOff, test }
}
