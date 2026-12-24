'use client'

import { useState } from 'react'
import { BellRing, Lock, Plus, X } from 'lucide-react'
import { toast } from 'sonner'
import { ActionIcon, Alert, Button, Group, Select, Switch, Text, TextInput } from '@mantine/core'
import { ApiError } from '@/lib/api-client'
import type { NumberAssistant, OpportunityAlerts } from '@/types/api/phone-numbers'
import { useUpdateNumberAssistant } from '../hooks/use-number-assistant'
import { usePlanFeature } from '../hooks/use-billing'

const MAX_PHONES = 3

interface Draft {
  phones: string[]
  onCoverageChosen: boolean
  onQuoteIdle: boolean
  outsideHours: 'on_open' | 'now'
}

const toDraft = (alerts: OpportunityAlerts | null | undefined): Draft => ({
  phones: alerts?.phones.length ? alerts.phones.map(p => p.phone) : [''],
  onCoverageChosen: alerts?.onCoverageChosen ?? true,
  onQuoteIdle: alerts?.onQuoteIdle ?? true,
  outsideHours: alerts?.outsideHours ?? 'on_open',
})

const sameDraft = (a: Draft, b: Draft): boolean => JSON.stringify(a) === JSON.stringify(b)

/**
 * Whom this number tells, on their own WhatsApp, when one of its chats is worth a sale: a customer chose a coverage,
 * or quoted and nobody followed. It saves on its own, apart from the rest of the number's form.
 */
export function NumberOpportunityAlerts({ assistant, canEdit }: { assistant: NumberAssistant; canEdit: boolean }) {
  const update = useUpdateNumberAssistant(assistant.id)
  const plan = usePlanFeature('opportunity_alerts')
  const saved = toDraft(assistant.own.opportunityAlerts)
  const [draft, setDraft] = useState<Draft>(saved)
  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => setDraft(d => ({ ...d, [key]: value }))
  const typed = draft.phones.map(p => p.trim()).filter(Boolean)
  const locked = !canEdit || !plan.included

  const save = () =>
    update.mutate(
      { opportunityAlerts: typed.length ? { ...draft, phones: typed } : null },
      {
        onSuccess: next => {
          setDraft(toDraft(next.own.opportunityAlerts))
          toast.success(typed.length ? 'Avisos guardados' : 'Este número ya no avisa a nadie')
        },
        onError: error =>
          toast.error(
            error instanceof ApiError && error.status < 500
              ? error.message
              : 'No se pudieron guardar los avisos. Intentá de nuevo.',
          ),
      },
    )

  return (
    <section data-help="numero-avisos" className="flex flex-col gap-3">
      <div>
        <Text component="h3" fz={14} fw={600}>
          Avisos de oportunidades
        </Text>
        <Text size="xs" c="dimmed" mt={2}>
          Cuando alguien elige una cobertura, o cotiza y nadie lo sigue, este número le avisa por WhatsApp a quien
          cargues acá, con el nombre y el celular del cliente. No hace falta responder el aviso: se le contesta al
          cliente desde el panel o desde el WhatsApp de la oficina.
        </Text>
      </div>

      {!plan.included && (
        <Alert variant="light" color="gray" radius="md" p="xs" icon={<Lock className="size-4" />}>
          <Text size="xs">
            {plan.byRole
              ? 'Los avisos de oportunidades no están habilitados para tu usuario.'
              : plan.availableIn
                ? `Los avisos de oportunidades están disponibles en el plan ${plan.availableIn}.`
                : 'El plan de este número no incluye los avisos de oportunidades.'}
          </Text>
        </Alert>
      )}

      <div className="flex flex-col gap-2">
        {draft.phones.map((phone, index) => (
          <Group key={index} gap={6} wrap="nowrap">
            <TextInput
              className="flex-1"
              aria-label={`Celular ${index + 1} a avisar`}
              placeholder="341 555-0101"
              maxLength={30}
              inputMode="tel"
              leftSection={<BellRing className="size-4" />}
              disabled={locked}
              value={phone}
              onChange={e =>
                set(
                  'phones',
                  draft.phones.map((p, i) => (i === index ? e.target.value : p)),
                )
              }
            />
            {draft.phones.length > 1 && (
              <ActionIcon
                variant="subtle"
                color="gray"
                aria-label={`Quitar el celular ${index + 1}`}
                disabled={locked}
                onClick={() =>
                  set(
                    'phones',
                    draft.phones.filter((_, i) => i !== index),
                  )
                }
              >
                <X className="size-4" />
              </ActionIcon>
            )}
          </Group>
        ))}
        {draft.phones.length < MAX_PHONES && (
          <Button
            type="button"
            variant="subtle"
            size="compact-xs"
            className="self-start"
            leftSection={<Plus className="size-3.5" />}
            disabled={locked}
            onClick={() => set('phones', [...draft.phones, ''])}
          >
            Agregar otro celular
          </Button>
        )}
      </div>

      <Switch
        size="sm"
        label="Avisar cuando un cliente elige una cobertura o pide que lo contacten"
        description="Y otra vez si pasan dos horas de atención sin que nadie le responda."
        disabled={locked}
        checked={draft.onCoverageChosen}
        onChange={e => set('onCoverageChosen', e.currentTarget.checked)}
      />
      <Switch
        size="sm"
        label="Avisar cuando un cliente cotiza y no elige"
        description="A la media hora, si nadie de la oficina le escribió."
        disabled={locked}
        checked={draft.onQuoteIdle}
        onChange={e => set('onQuoteIdle', e.currentTarget.checked)}
      />
      <Select
        label="Fuera del horario de atención"
        allowDeselect={false}
        disabled={locked}
        data={[
          { value: 'on_open', label: 'Guardarlos y avisar al abrir' },
          { value: 'now', label: 'Avisar en el momento' },
        ]}
        value={draft.outsideHours}
        onChange={value => set('outsideHours', value === 'now' ? 'now' : 'on_open')}
      />

      <Group gap="sm">
        <Button
          type="button"
          size="xs"
          variant="light"
          loading={update.isPending}
          disabled={locked || sameDraft(draft, saved)}
          onClick={save}
        >
          Guardar avisos
        </Button>
        {!typed.length && assistant.own.opportunityAlerts && (
          <Text size="xs" c="dimmed">
            Sin celulares, este número deja de avisar.
          </Text>
        )}
      </Group>
    </section>
  )
}
