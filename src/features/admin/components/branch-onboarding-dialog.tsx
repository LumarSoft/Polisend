'use client'

import { useState, type FormEvent } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Bot, Check, CheckCircle2, CreditCard, MessageSquare, UserPlus } from 'lucide-react'
import { toast } from 'sonner'
import { Button, Group, Loader, Paper, Text, TextInput, UnstyledButton } from '@mantine/core'
import { cn } from '@/lib/utils'
import { QUERY_KEYS } from '@/lib/query-keys'
import type { PrincipalCode } from '@/types/api/hierarchy'
import type { OnboardWhatsappResponse } from '@/types/api/whatsapp-onboarding'
import { useAssignPlan, useBillingOverview } from '../hooks/use-billing'
import { useNetworkUserActions, usePrincipalCodeActions } from '../hooks/use-hierarchy'
import { apiErrorMessage, restorableUserIdOf } from '../lib/api-error-message'
import { MIN_PASSWORD_LENGTH } from '../lib/network-users'
import { CODE_HINT, isValidCode } from '../lib/producer-code'
import { ROLES } from '../lib/roles'
import { ConectarWhatsapp } from './conectar-whatsapp'
import { Crossfade } from './crossfade'
import { NumberAssistantSheet } from './number-assistant-sheet'
import { UserDataFields } from './user-data-fields'
import { Modal } from './panel-modal'

type Step = 'code' | 'user' | 'number' | 'assistant' | 'plan' | 'done'

/** The principal the productor is created in. */
export interface OnboardingPrincipal {
  id: number
  name: string
}

const STEPS: { key: Step; label: string }[] = [
  { key: 'code', label: 'Productor' },
  { key: 'user', label: 'Usuario' },
  { key: 'number', label: 'WhatsApp' },
  { key: 'assistant', label: 'Asistente' },
  { key: 'plan', label: 'Plan' },
]

function failed(error: unknown, fallback: string) {
  toast.error(apiErrorMessage(error, fallback))
}

function Stepper({ current }: { current: Step }) {
  const index = STEPS.findIndex(s => s.key === current)
  return (
    <ol className="flex flex-wrap items-center gap-1.5 text-[11.5px]">
      {STEPS.map((step, i) => {
        const state = i < index || current === 'done' ? 'done' : i === index ? 'current' : 'todo'
        return (
          <li key={step.key} className="flex items-center gap-1.5">
            <span
              className={cn(
                'flex size-5 items-center justify-center rounded-full border font-mono text-[10.5px] font-semibold tabular-nums',
                state === 'done'
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-400'
                  : state === 'current'
                    ? 'border-ember bg-ember text-on-ember'
                    : 'border-line-2 text-muted-foreground',
              )}
            >
              {state === 'done' ? <Check className="size-3" /> : i + 1}
            </span>
            <span className={state === 'current' ? 'font-medium text-foreground' : 'text-muted-foreground'}>
              {step.label}
            </span>
            {i < STEPS.length - 1 && <span className="mx-0.5 h-px w-4 bg-line-2" />}
          </li>
        )
      })}
    </ol>
  )
}

// ─── Steps ───────────────────────────────────────────────────────────────────────

function CodeStep({
  principal,
  onCreated,
}: {
  principal: OnboardingPrincipal
  onCreated: (code: PrincipalCode) => void
}) {
  const [code, setCode] = useState('')
  const [holderName, setHolderName] = useState('')
  const { createCode } = usePrincipalCodeActions()
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!isValidCode(code)) {
      toast.error(CODE_HINT)
      return
    }
    createCode.mutate(
      {
        principalId: principal.id,
        data: { code: code.trim(), ...(holderName.trim() ? { holderName: holderName.trim() } : {}) },
      },
      { onSuccess: onCreated, onError: error => failed(error, 'No se pudo crear el productor') },
    )
  }
  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <Text size="sm" c="dimmed">
        Cada productor es un código de Triunfo de {principal.name}. Su cartera, su número y su Admin quedan atados a ese
        código y separados del resto. Si el código ya existía y estaba borrado, vuelve.
      </Text>
      <TextInput
        id="onboarding-code"
        label="Código de productor (Triunfo)"
        description={CODE_HINT}
        inputWrapperOrder={['label', 'input', 'description', 'error']}
        required
        withAsterisk={false}
        maxLength={20}
        placeholder="14831"
        classNames={{ input: 'font-mono tabular-nums' }}
        value={code}
        onChange={e => setCode(e.target.value)}
      />
      <TextInput
        id="onboarding-holder"
        label={
          <>
            Titular{' '}
            <Text span c="dimmed" inherit fw={400}>
              (como figura en Triunfo)
            </Text>
          </>
        }
        maxLength={120}
        placeholder="Productor Pueblo Esther"
        value={holderName}
        onChange={e => setHolderName(e.target.value)}
      />
      <Group justify="flex-end">
        <Button type="submit" disabled={!code.trim()} loading={createCode.isPending}>
          Crear productor
        </Button>
      </Group>
    </form>
  )
}

function UserStep({
  principal,
  code,
  onCreated,
}: {
  principal: OnboardingPrincipal
  code: PrincipalCode
  onCreated: (user: { email: string; invited: boolean }) => void
}) {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const { createUser } = useNetworkUserActions()
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (password && password.length < MIN_PASSWORD_LENGTH) {
      toast.error(`La contraseña necesita al menos ${MIN_PASSWORD_LENGTH} caracteres.`)
      return
    }
    createUser.mutate(
      {
        email: email.trim(),
        ...(name.trim() ? { name: name.trim() } : {}),
        ...(password ? { password } : {}),
        role: ROLES.admin,
        producerId: principal.id,
        producerCodeIds: [code.id],
      },
      {
        onSuccess: created => onCreated({ email: created.email, invited: created.invitationSent }),
        onError: error =>
          toast.error(
            restorableUserIdOf(error) !== null
              ? 'Ese correo es de un usuario eliminado: usá otro, o restauralo desde "Nuevo usuario" en Usuarios.'
              : apiErrorMessage(error, 'No se pudo crear el usuario'),
          ),
      },
    )
  }
  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <Text size="sm" c="dimmed">
        El Admin de <span className="font-medium text-foreground">{code.holderName ?? code.code}</span>. Solo ve los
        asegurados, chats y números del código <span className="font-mono tabular-nums">{code.code}</span>.
      </Text>
      <UserDataFields
        idPrefix="onboarding-user"
        name={name}
        onNameChange={setName}
        email={email}
        onEmailChange={setEmail}
        password={password}
        onPasswordChange={setPassword}
        passwordMode="optional"
      />
      <Group justify="flex-end">
        <Button type="submit" loading={createUser.isPending}>
          Crear usuario
        </Button>
      </Group>
    </form>
  )
}

function NumberStep({
  code,
  onConnected,
  onLater,
}: {
  code: PrincipalCode
  onConnected: (result: OnboardWhatsappResponse) => void
  onLater: () => void
}) {
  return (
    <div className="flex flex-col gap-4">
      <Text size="sm" c="dimmed">
        El número de WhatsApp del productor, facturado al código{' '}
        <span className="font-mono tabular-nums">{code.code}</span>. Antes de conectarlo, completá el nombre con el que
        se va a ver en el panel y cómo atiende el bot: su nombre, de quién se presenta como asistente, el alias para
        transferencias, las personas de la oficina y el horario. Son obligatorios: sin ellos el número saluda como la
        casa central. El número tiene que estar activo en la app WhatsApp Business del celular; Meta pide confirmarlo
        desde ahí.
      </Text>
      <Paper withBorder radius="md" p="md" className="bg-secondary/40">
        <ConectarWhatsapp
          responsibleProducerCodeId={code.id}
          onConnected={onConnected}
          label="Conectar número de WhatsApp"
        />
      </Paper>
      <Group justify="space-between" gap="sm" wrap="nowrap">
        <Text size="xs" c="dimmed">
          Sin número, el productor queda creado igual: se conecta después desde Números.
        </Text>
        <Button type="button" variant="default" onClick={onLater} className="shrink-0">
          Conectar más tarde
        </Button>
      </Group>
    </div>
  )
}

function AssistantStep({
  numberId,
  onNext,
  onSheetChange,
}: {
  numberId: number
  onNext: () => void
  /** The assistant's drawer opens over the dialog: while it is open, Esc closes only the drawer. */
  onSheetChange: (open: boolean) => void
}) {
  const [open, setOpen] = useState(false)
  const [configured, setConfigured] = useState(false)
  const changeOpen = (next: boolean) => {
    setOpen(next)
    onSheetChange(next)
  }
  return (
    <div className="flex flex-col gap-4">
      <Text size="sm" c="dimmed">
        El nombre del bot, de quién es asistente, el alias, las personas y el horario ya quedaron guardados con el
        número. Acá podés completar el resto: los feriados, el CBU, titular y banco de la cuenta, los datos que da
        (grúa, denuncias, dónde pagar) y qué coberturas ofrece. Lo que no completes toma lo de la organización.
      </Text>
      <Group gap="sm">
        <Button
          type="button"
          onClick={() => changeOpen(true)}
          variant={configured ? 'default' : 'filled'}
          leftSection={<Bot className="size-4" />}
        >
          {configured ? 'Volver a editar' : 'Configurar el asistente'}
        </Button>
        {configured && (
          <span className="inline-flex items-center gap-1 text-[12.5px] text-emerald-700 dark:text-emerald-400">
            <CheckCircle2 className="size-4" /> Asistente configurado
          </span>
        )}
      </Group>
      <Group justify="flex-end">
        <Button type="button" onClick={onNext} variant={configured ? 'filled' : 'default'}>
          {configured ? 'Continuar' : 'Continuar sin más cambios'}
        </Button>
      </Group>
      <NumberAssistantSheet
        numberId={open ? numberId : null}
        ownStep
        onClose={() => {
          changeOpen(false)
          setConfigured(true)
        }}
      />
    </div>
  )
}

function PlanStep({ numberId, onDone }: { numberId: number; onDone: (planName: string | null) => void }) {
  const { data, isLoading } = useBillingOverview()
  const assign = useAssignPlan()
  const plans = (data?.plans ?? []).filter(plan => !plan.isTrial)
  const hasTrial = (data?.plans ?? []).some(plan => plan.isTrial)
  const [selected, setSelected] = useState<number | null>(null)
  const chosen = plans.find(plan => plan.id === selected) ?? null

  const save = () => {
    if (!chosen) return
    assign.mutate(
      { numberId, planId: chosen.id },
      {
        onSuccess: () => onDone(chosen.name),
        onError: error => failed(error, 'No se pudo asignar el plan'),
      },
    )
  }

  return (
    <div className="flex flex-col gap-4">
      <Text size="sm" c="dimmed">
        Cuántos tokens por mes incluye el número: cada mensaje que envía cuenta 1 token, cada mensaje de campaña 2 y
        cada respuesta del asistente del panel 1. Al llegar a ese límite, el bot y el asistente se pausan y te avisamos
        para que elijas si pasa al plan siguiente.
        {hasTrial &&
          ' Una cuenta nueva arranca con el plan de prueba su primer mes; si elegís un plan ahora, cuenta desde ya.'}
      </Text>
      <div className="flex flex-col gap-2" role="radiogroup" aria-label="Plan del número">
        {isLoading && <Loader size="xs" />}
        {plans.map(plan => (
          <UnstyledButton
            key={plan.id}
            type="button"
            role="radio"
            aria-checked={selected === plan.id}
            onClick={() => setSelected(plan.id)}
            className={cn(
              'flex items-center justify-between rounded-md border px-3 py-2.5 text-left transition-colors',
              selected === plan.id ? 'border-ember-ring bg-ember-soft' : 'border-line-2 bg-card hover:bg-secondary/60',
            )}
          >
            <span>
              <Text component="span" size="sm" fw={500} display="block">
                {plan.name}
              </Text>
              <Text component="span" size="xs" c="dimmed">
                <span className="font-mono tabular-nums">{plan.messages.toLocaleString('es-AR')}</span> tokens por mes
              </Text>
            </span>
          </UnstyledButton>
        ))}
      </div>
      <Group justify="flex-end" gap="xs">
        <Button type="button" variant="default" onClick={() => onDone(null)}>
          Elegir después
        </Button>
        <Button type="button" onClick={save} disabled={!chosen} loading={assign.isPending}>
          Asignar plan
        </Button>
      </Group>
    </div>
  )
}

// ─── Dialog ──────────────────────────────────────────────────────────────────────

interface Summary {
  code: PrincipalCode | null
  user: { email: string; invited: boolean } | null
  number: OnboardWhatsappResponse | null
  plan: string | null
}

const EMPTY_SUMMARY: Summary = { code: null, user: null, number: null, plan: null }

/**
 * "Alta guiada de productor en <principal>": a new productor of a principal given explicitly (its code, its Admin, its
 * WhatsApp number and how the bot attends on it), one step at a time. The code goes through the single code endpoint
 * and the Admin through POST /hierarchy/users; number, assistant and plan act on the active principal, so an Owner's
 * caller makes `principal` the active one before opening it. Every step is saved as it goes, so closing early leaves
 * what was done. The last step puts the number on a plan of the catalog (or leaves it on the smallest one).
 */
export function BranchOnboardingDialog({
  principal,
  open,
  onOpenChange,
}: {
  principal: OnboardingPrincipal | null
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const queryClient = useQueryClient()
  const [step, setStep] = useState<Step>('code')
  const [summary, setSummary] = useState<Summary>(EMPTY_SUMMARY)
  const [wasOpen, setWasOpen] = useState(open)
  // The assistant's drawer (NumberAssistantSheet, a Mantine Drawer) opens over this dialog and on top of it (same
  // z-index, mounted later): while it is open, Esc and a click outside close only the drawer.
  const [sheetOpen, setSheetOpen] = useState(false)

  // Starts over each time it opens (not when it closes, so the last step stays while the dialog fades out).
  if (open !== wasOpen) {
    setWasOpen(open)
    if (open) {
      setStep('code')
      setSummary(EMPTY_SUMMARY)
      setSheetOpen(false)
    }
  }

  const close = () => {
    void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.admin.phoneNumbers })
    void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.admin.billingAll })
    onOpenChange(false)
  }

  const titles: Record<Step, string> = {
    code: `Alta guiada de productor en ${principal?.name ?? ''}`,
    user: 'Su Admin',
    number: 'Su número de WhatsApp',
    assistant: 'Cómo atiende el bot',
    plan: 'Su plan de tokens',
    done: 'Productor listo',
  }

  return (
    <Modal
      opened={open}
      onClose={close}
      closeOnEscape={!sheetOpen}
      closeOnClickOutside={!sheetOpen}
      centered
      size={560}
      title={
        <Crossfade swapKey={step}>
          <Text fw={600}>{titles[step]}</Text>
        </Crossfade>
      }
    >
      <div className="mb-4">
        <Stepper current={step} />
      </div>

      <Crossfade swapKey={step}>
        {principal && step === 'code' && (
          <CodeStep
            principal={principal}
            onCreated={code => {
              setSummary(s => ({ ...s, code }))
              setStep('user')
            }}
          />
        )}
        {principal && step === 'user' && summary.code && (
          <UserStep
            principal={principal}
            code={summary.code}
            onCreated={user => {
              setSummary(s => ({ ...s, user }))
              setStep('number')
            }}
          />
        )}
        {step === 'number' && summary.code && (
          <NumberStep
            code={summary.code}
            onConnected={number => {
              setSummary(s => ({ ...s, number }))
              setStep('assistant')
            }}
            onLater={() => setStep('done')}
          />
        )}
        {step === 'assistant' && summary.number && (
          <AssistantStep
            numberId={summary.number.phoneNumberId}
            onNext={() => setStep('plan')}
            onSheetChange={setSheetOpen}
          />
        )}
        {step === 'plan' && summary.number && (
          <PlanStep
            numberId={summary.number.phoneNumberId}
            onDone={plan => {
              setSummary(s => ({ ...s, plan }))
              setStep('done')
            }}
          />
        )}
        {step === 'done' && (
          <div className="flex flex-col gap-4">
            <ul className="flex flex-col gap-2 text-[13px]">
              <li className="flex items-center gap-2">
                <CheckCircle2 className="size-4 shrink-0 text-emerald-700 dark:text-emerald-400" />
                <span>
                  Productor <span className="font-medium">{summary.code?.holderName ?? summary.code?.code}</span>{' '}
                  (código <span className="font-mono tabular-nums">{summary.code?.code}</span>) en {principal?.name}
                </span>
              </li>
              <li className="flex items-center gap-2">
                <UserPlus className="size-4 shrink-0 text-emerald-700 dark:text-emerald-400" />
                <span>
                  Admin <span className="font-medium">{summary.user?.email}</span>
                  {summary.user?.invited && <span className="text-muted-foreground"> (le llegó el enlace)</span>}
                </span>
              </li>
              <li className="flex items-center gap-2">
                <MessageSquare
                  className={cn(
                    'size-4 shrink-0',
                    summary.number ? 'text-emerald-700 dark:text-emerald-400' : 'text-muted-foreground',
                  )}
                />
                {summary.number ? 'Número de WhatsApp conectado' : 'Número de WhatsApp: pendiente (Números → Conectar)'}
              </li>
              {summary.number && (
                <li className="flex items-center gap-2">
                  <CreditCard className="size-4 shrink-0 text-muted-foreground" />
                  {summary.plan ? `Plan ${summary.plan}` : 'Plan: el más chico (se cambia en Facturación)'}
                </li>
              )}
            </ul>
            <Text size="xs" c="dimmed">
              Todo se puede ajustar después desde Usuarios, Números y Facturación.
            </Text>
            <Group justify="flex-end">
              <Button type="button" onClick={close}>
                Listo
              </Button>
            </Group>
          </div>
        )}
      </Crossfade>
    </Modal>
  )
}
