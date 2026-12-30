'use client'

import { useState } from 'react'
import { Lock, X } from 'lucide-react'
import { toast } from 'sonner'
import { ActionIcon, Alert, Button, Group, Select, Switch, Text } from '@mantine/core'
import { ApiError } from '@/lib/api-client'
import type { NumberAssistant, OpportunityAlerts } from '@/types/api/phone-numbers'
import { useUpdateNumberAssistant } from '../hooks/use-number-assistant'
import { usePlanFeature } from '../hooks/use-billing'

interface Draft {
  /** The mobiles loaded when these alerts went only by WhatsApp: they can be removed, no new ones added. */
  phones: string[]
  onCoverageChosen: boolean
  onQuoteIdle: boolean
  outsideHours: 'on_open' | 'now'
}

const toDraft = (alerts: OpportunityAlerts | null | undefined): Draft => ({
  phones: alerts?.phones.map(p => p.phone) ?? [],
  onCoverageChosen: alerts?.onCoverageChosen ?? true,
  onQuoteIdle: alerts?.onQuoteIdle ?? true,
  outsideHours: alerts?.outsideHours ?? 'on_open',
})

const sameDraft = (a: Draft, b: Draft): boolean => JSON.stringify(a) === JSON.stringify(b)

/**
 * What this number mails its office when one of its chats is worth a sale: a customer quoted and nobody followed, or a
 * request still has no answer. The request itself is already mailed as a matter (Asuntos pendientes). It saves on its
 * own, apart from the rest of the number's form.
 */
export function NumberOpportunityAlerts({ assistant, canEdit }: { assistant: NumberAssistant; canEdit: boolean }) {
  const update = useUpdateNumberAssistant(assistant.id)
  const plan = usePlanFeature('opportunity_alerts')
  const saved = toDraft(assistant.own.opportunityAlerts)
  const [draft, setDraft] = useState<Draft>(saved)
  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => setDraft(d => ({ ...d, [key]: value }))
  // Where there are mobiles, their WhatsApp also tells of a coverage as soon as it is chosen.
  const byWhatsApp = saved.phones.length > 0
  const locked = !canEdit || !plan.included

  const save = () =>
    update.mutate(
      { opportunityAlerts: draft },
      {
        onSuccess: next => {
          setDraft(toDraft(next.own.opportunityAlerts))
          toast.success('Avisos guardados')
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
          Llegan por mail a las cuentas de los Admin de este número; los de la casa central, también al SuperAdmin. El
          mail trae el enlace al chat y no gasta mensajes del plan. Las solicitudes nuevas ya llegan por mail con los
          asuntos pendientes.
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

      {byWhatsApp && (
        <div className="flex flex-col gap-1">
          <Text size="xs" c="dimmed">
            {draft.phones.length
              ? 'Además, este número avisa por WhatsApp a estos celulares. Si quitás uno, no se puede volver a cargar.'
              : 'Al guardar, este número deja de avisar por WhatsApp y sigue avisando por mail.'}
          </Text>
          {draft.phones.map(phone => (
            <Group key={phone} gap={6} wrap="nowrap">
              <Text size="sm">{phone}</Text>
              <ActionIcon
                variant="subtle"
                color="gray"
                aria-label={`Quitar el celular ${phone}`}
                disabled={locked}
                onClick={() =>
                  set(
                    'phones',
                    draft.phones.filter(p => p !== phone),
                  )
                }
              >
                <X className="size-4" />
              </ActionIcon>
            </Group>
          ))}
        </div>
      )}

      <Switch
        size="sm"
        label="Avisar cuando un pedido de contacto sigue sin respuesta"
        description={
          byWhatsApp
            ? 'A las dos horas de atención sin que nadie le escriba. A los celulares, también apenas llega el pedido.'
            : 'Una sola vez, a las dos horas de atención sin que nadie de la oficina le escriba.'
        }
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
          { value: 'on_open', label: 'Guardarlos y avisar todo junto al abrir' },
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
      </Group>
    </section>
  )
}
