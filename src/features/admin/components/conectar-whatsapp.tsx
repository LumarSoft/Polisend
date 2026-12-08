'use client'

import { useCallback, useEffect, useRef, useState, type RefObject } from 'react'
import type { OnboardWhatsappResponse } from '@/types/api/whatsapp-onboarding'
import { Alert, Button, Code, Text } from '@mantine/core'
import { useEmbeddedSignupConfig, useOnboardWhatsapp } from '../hooks/use-whatsapp-onboarding'
import { BranchNameField } from './branch-name-field'
import {
  EMPTY_NUMBER_SETUP,
  NUMBER_SETUP_INPUT_IDS,
  NumberSetupFields,
  numberSetupErrors,
  numberSetupPayload,
  type NumberSetup,
  type NumberSetupField,
} from './number-setup-fields'

/**
 * Launches Meta's Embedded Signup and hands the result to the API.
 *
 * Two channels carry the result and BOTH are needed:
 *   · a postMessage event gives waba_id and phone_number_id
 *   · the FB.login callback gives the exchangeable `code`
 * The message usually lands first, so it is parked in a ref and combined when
 * the callback fires.
 *
 * The code expires 30 SECONDS after the popup closes, so the callback posts it
 * to the backend immediately — no confirmation step in between. That is why
 * the branch's name and the number's assistant (bot name, whose assistant it
 * is, people, hours) are asked BEFORE the popup opens, all of them required.
 */

const COEXISTENCE_FEATURE = 'whatsapp_business_app_onboarding'
const SDK_SRC = 'https://connect.facebook.net/en_US/sdk.js'

interface SessionInfo {
  wabaId?: string
  phoneNumberId?: string
  finishEvent?: string
  finished: boolean
}

const waitForSessionInfo = async (session: RefObject<SessionInfo>, timeoutMs = 5_000) => {
  const startedAt = Date.now()
  while (!session.current?.wabaId && Date.now() - startedAt < timeoutMs) {
    await new Promise(resolve => window.setTimeout(resolve, 50))
  }
  return session.current
}

interface FbLoginResponse {
  authResponse?: { code?: string } | null
  status?: string
}

interface FacebookSdk {
  init(options: { appId: string; autoLogAppEvents: boolean; xfbml: boolean; version: string }): void
  login(callback: (response: FbLoginResponse) => void, options: Record<string, unknown>): void
}

declare global {
  interface Window {
    FB?: FacebookSdk
    fbAsyncInit?: () => void
  }
}

interface Props {
  /** Coexistence keeps the number working in the WhatsApp Business app. */
  coexistence?: boolean
  /** Six digits. Ignored by Meta when the number is already registered. */
  pin?: string
  responsibleProducerCodeId?: number
  /** The number as the API created or revived it (its internal id, Meta id, Coexistence state). */
  onConnected?: (result: OnboardWhatsappResponse) => void
  /** Button text; "Reconectar número" when Meta dropped a number. */
  label?: string
  /** What the form starts with: the number being reconnected, as it answers today. */
  initial?: { branchName: string; setup: NumberSetup }
}

export function ConectarWhatsapp({
  coexistence = true,
  pin,
  responsibleProducerCodeId,
  onConnected,
  label = 'Conectar número de WhatsApp',
  initial,
}: Props) {
  const { data: config, isLoading: loadingConfig } = useEmbeddedSignupConfig()
  const onboard = useOnboardWhatsapp()

  const [sdkReady, setSdkReady] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [branchName, setBranchName] = useState(initial?.branchName ?? '')
  const [branchError, setBranchError] = useState<string | null>(null)
  const branchInput = useRef<HTMLInputElement>(null)
  const [setup, setSetup] = useState<NumberSetup>(initial?.setup ?? EMPTY_NUMBER_SETUP)
  const [setupErrors, setSetupErrors] = useState<Partial<Record<NumberSetupField, string>>>({})
  const session = useRef<SessionInfo>({ finished: false })

  // ── SDK ──
  useEffect(() => {
    if (!config?.ready || !config.appId) return
    let cancelled = false
    const markReady = () => {
      if (!cancelled) setSdkReady(true)
    }

    // Ya cargado por otra pantalla del panel: no hay que reinyectar el script.
    // El aviso se difiere un microtask para no setear estado durante el efecto.
    if (window.FB) {
      void Promise.resolve().then(markReady)
      return () => {
        cancelled = true
      }
    }

    const init = () => {
      window.FB?.init({
        appId: config.appId as string,
        autoLogAppEvents: true,
        xfbml: true,
        version: config.graphVersion,
      })
      markReady()
    }
    window.fbAsyncInit = init

    // Otro montaje ya inyectó el script y su fbAsyncInit todavía no disparó.
    if (document.querySelector<HTMLScriptElement>(`script[src="${SDK_SRC}"]`)) {
      return () => {
        cancelled = true
      }
    }

    const script = document.createElement('script')
    script.src = SDK_SRC
    script.async = true
    script.defer = true
    script.crossOrigin = 'anonymous'
    script.onerror = () => {
      if (!cancelled) setError('No se pudo cargar el SDK de Meta. Revisá si un bloqueador lo está frenando.')
    }
    document.body.appendChild(script)

    return () => {
      cancelled = true
    }
  }, [config])

  // ── postMessage con waba_id / phone_number_id ──
  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (!/^https:\/\/(www|web)\.facebook\.com$/.test(event.origin)) return
      let payload: { type?: string; event?: string; data?: Record<string, string> }
      try {
        payload = JSON.parse(event.data as string)
      } catch {
        return // Meta also emits non-JSON chatter on this channel
      }
      if (payload.type !== 'WA_EMBEDDED_SIGNUP') return

      if (payload.event === 'CANCEL') {
        setError('Cancelaste el proceso antes de terminar. El número no se conectó.')
        return
      }
      if (payload.event === 'ERROR') {
        setError('Meta reportó un error durante el alta. Volvé a intentarlo.')
        return
      }

      session.current = {
        wabaId: payload.data?.waba_id,
        phoneNumberId: payload.data?.phone_number_id,
        finishEvent: payload.event,
        // Coexistence closes with its own event name instead of the usual FINISH.
        finished:
          payload.event === 'FINISH' ||
          payload.event === 'FINISH_ONLY_WABA' ||
          payload.event === 'FINISH_WHATSAPP_BUSINESS_APP_ONBOARDING',
      }
    }

    window.addEventListener('message', onMessage)
    return () => window.removeEventListener('message', onMessage)
  }, [])

  const launch = useCallback(() => {
    if (!window.FB || !config?.configId) return
    const name = branchName.trim()
    if (!name) {
      setBranchError('Escribí el nombre de la sucursal antes de conectar el número.')
      branchInput.current?.focus()
      return
    }
    // Everything about the assistant is required before Meta opens: a number
    // that starts without it greets as the head office.
    const errors = numberSetupErrors(setup)
    setSetupErrors(errors)
    if (Object.keys(errors).length) {
      const first = (Object.keys(errors) as NumberSetupField[])[0]
      if (first !== 'weekly') document.getElementById(NUMBER_SETUP_INPUT_IDS[first])?.focus()
      setError('Completá los datos del asistente antes de conectar el número.')
      return
    }
    setError(null)
    session.current = { finished: false }

    window.FB.login(
      response => {
        const code = response?.authResponse?.code
        if (!code) {
          setError('No recibimos el código de Meta. Puede que hayas cerrado la ventana antes de terminar.')
          return
        }

        // The SDK callback and the WA_EMBEDDED_SIGNUP postMessage are separate
        // browser events and either one can arrive first. Wait briefly for the
        // session event so a harmless race does not strand an already-connected
        // number. Coexistence may omit phone_number_id; the API resolves it.
        void waitForSessionInfo(session).then(({ wabaId, phoneNumberId, finishEvent, finished }) => {
          if (!finished || !wabaId || (!coexistence && !phoneNumberId)) {
            setError('Meta no devolvió los datos completos del alta. Repetí el proceso.')
            return
          }

          // Meta can silently fall back to the ordinary Cloud API signup even
          // when we requested the Business-app feature. Never send that result
          // to our API as Coexistence: it would register a Cloud-only number and
          // misleadingly show it as connected in the panel.
          if (coexistence && finishEvent !== 'FINISH_WHATSAPP_BUSINESS_APP_ONBOARDING') {
            setError(
              'Meta finalizó el alta como Cloud API convencional, no como Coexistence. No guardamos el número. ' +
                'Volvé a intentarlo con un número activo en WhatsApp Business y elegí conectar la app existente.',
            )
            return
          }

          onboard.mutate(
            {
              code,
              wabaId,
              phoneNumberId,
              isCoexistence: coexistence,
              pin,
              responsibleProducerCodeId,
              branchName: name,
              ...numberSetupPayload(setup),
            },
            {
              onSuccess: result => onConnected?.(result),
              onError: (err: Error) => setError(err.message),
            },
          )
        })
      },
      {
        config_id: config.configId,
        response_type: 'code',
        override_default_response_type: true,
        // Embedded Signup v4: the configuration picks the version. The v2
        // `sessionInfoVersion` made Meta drop the Business-app option after
        // v2/v3 were retired on 15/10/2026 (straight to the SMS signup).
        extras: {
          setup: {},
          ...(coexistence ? { featureType: COEXISTENCE_FEATURE } : {}),
        },
      },
    )
  }, [config, branchName, setup, coexistence, pin, responsibleProducerCodeId, onboard, onConnected])

  if (loadingConfig) return null

  const onboardingNeedsAttention =
    coexistence && onboard.isSuccess && (!onboard.data.coexistenceVerified || !onboard.data.historySyncRequested)

  if (!config?.ready) {
    return (
      <Text size="sm" c="dimmed">
        Falta configurar <Code>META_APP_ID</Code> y <Code>META_ES_CONFIG_ID</Code> en el servidor para poder conectar
        números de WhatsApp.
      </Text>
    )
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="mb-2 flex max-w-xl flex-col gap-6">
        {initial && (
          <Text size="sm" c="dimmed">
            Los datos vienen cargados con lo que el número usa hoy. Cambiá solo lo que haga falta: lo demás queda como
            estaba (CBU, titular, banco, líneas y feriados incluidos).
          </Text>
        )}
        <BranchNameField
          id="connect-branch-name"
          inputRef={branchInput}
          value={branchName}
          error={branchError}
          onChange={value => {
            setBranchName(value)
            if (value.trim()) setBranchError(null)
          }}
        />
        <NumberSetupFields
          value={setup}
          errors={setupErrors}
          onChange={value => {
            setSetup(value)
            if (Object.keys(setupErrors).length) setSetupErrors(numberSetupErrors(value))
          }}
        />
      </div>
      <Button onClick={launch} disabled={!sdkReady || onboard.isPending} className="w-fit">
        {onboard.isPending ? 'Conectando…' : label}
      </Button>

      {coexistence && (
        <Text size="xs" c="dimmed" maw="65ch">
          El número sigue funcionando en la app de WhatsApp Business del celular. Meta pide confirmar la conexión desde
          esa app (escaneando un código QR o con un código de verificación), así que tené el celular a mano.
        </Text>
      )}

      {error && (
        <Alert variant="light" color="red" radius="md" maw="65ch" p="xs">
          <Text size="sm">{error}</Text>
        </Alert>
      )}

      {onboard.isSuccess && !error && (
        <Alert variant="light" color={onboardingNeedsAttention ? 'yellow' : 'green'} radius="md" maw="65ch" p="xs">
          <Text size="sm">
            {onboard.data.reconnected
              ? 'Número reconectado: se conservaron el consumo del mes, los chats y los códigos.'
              : 'Número conectado y suscripto a los webhooks.'}
            {coexistence &&
              onboard.data.coexistenceVerified &&
              ' Coexistencia verificada con la app de WhatsApp Business.'}
            {!onboard.data.pinSet && ' El PIN de dos pasos no se pudo fijar desde acá — normal en Coexistence.'}
            {coexistence &&
              !onboard.data.historySyncRequested &&
              ' Atención: Meta no aceptó la solicitud de historial; no cierres esta pantalla y revisá los logs.'}
            {coexistence &&
              !onboard.data.coexistenceVerified &&
              ' Atención: Meta no confirmó is_on_biz_app=true. No habilites el bot hasta revisar el estado del número.'}
          </Text>
        </Alert>
      )}
    </div>
  )
}
