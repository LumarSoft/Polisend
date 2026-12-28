'use client'

import { useState, type FormEvent } from 'react'
import { Bot, Power, PowerOff } from 'lucide-react'
import { toast } from 'sonner'
import { Alert, Badge, Button, Group, Paper, Select, Text, TextInput } from '@mantine/core'
import { ApiError } from '@/lib/api-client'
import { cn } from '@/lib/utils'
import { WEEKDAY_LABEL } from '@/types/api/business-hours'
import type { NumberAssistant } from '@/types/api/phone-numbers'
import { useSetNumberBotStatus, useUpdateNumberAssistant } from '../hooks/use-number-assistant'
import {
  ACCOUNT_FIELDS,
  EMPTY_COVERAGE_DRAFT,
  emptyNumberAssistantDraft,
  numberAssistantChanges,
  ownAccountMissing,
  splitNames,
  toNumberAssistantDraft,
  type Choice,
  type CoverageDraft,
  type NumberAssistantDraft,
} from '../lib/number-assistant-form'
import { numberLabel } from '../lib/number-label'
import { firstInvalidDay } from '../lib/weekly-schedule'
import { BOT_PROFILE_GROUPS } from './bot-profile-section'
import { BranchNameField } from './branch-name-field'
import { NumberClosures } from './number-closures'
import { NumberOpportunityAlerts } from './number-opportunity-alerts'
import { NumberTransferFields } from './number-transfer-fields'
import { WeeklyScheduleFields } from './weekly-schedule-fields'
import { Modal } from './panel-modal'

/**
 * Marks a confirmation opened over the number's drawer: Mantine sends Escape to every open overlay, so the drawer
 * (NumberAssistantSheet) stays open while one of these is in the page.
 */
export const OVER_DRAWER_ATTR = 'data-over-drawer'

function SectionTitle({ title, description }: { title: string; description: string }) {
  return (
    <div>
      <Text component="h3" fz={14} fw={600}>
        {title}
      </Text>
      <Text size="xs" c="dimmed" mt={2}>
        {description}
      </Text>
    </div>
  )
}

const isAccountField = (key: string): boolean => (ACCOUNT_FIELDS as ReadonlyArray<string>).includes(key)

/** The Select's value for «como la organización» (a Choice of ''). */
const INHERIT = 'inherit'
const toSelect = (choice: Choice): string => choice || INHERIT
const fromSelect = (value: string | null): Choice => (!value || value === INHERIT ? '' : (value as Choice))

const formatWhen = (iso: string): string =>
  new Date(iso).toLocaleString('es-AR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })

/** The number's own bot switch: off, the office answers this number's chats itself. */
function NumberBotSwitch({ assistant, canEdit }: { assistant: NumberAssistant; canEdit: boolean }) {
  const setStatus = useSetNumberBotStatus(assistant.id)
  const [confirmOff, setConfirmOff] = useState(false)
  const on = assistant.own.botEnabled !== false
  const last = assistant.lastBotStatusChange

  const flip = (botEnabled: boolean) =>
    setStatus.mutate(botEnabled, {
      onSuccess: () =>
        toast.success(botEnabled ? 'El bot volvió a responder en este número' : 'El bot quedó apagado en este número'),
      onError: () => toast.error('No se pudo cambiar el bot de este número. Intentá de nuevo.'),
    })

  return (
    <section className="flex flex-col gap-3">
      <SectionTitle
        title="El bot en este número"
        description="Apagado, los mensajes de este número entran a Whatsapp y los responde la oficina sin tomar cada chat. Los demás números siguen igual."
      />
      <Paper
        withBorder
        radius="md"
        p="sm"
        data-help="numero-bot"
        className={cn('flex flex-col gap-2', !on && 'border-destructive/40 bg-destructive/5')}
      >
        <Group justify="space-between" gap="sm">
          <Badge
            variant="light"
            color={on ? 'green' : 'red'}
            size="lg"
            radius="sm"
            tt="none"
            leftSection={on ? <Power className="size-3.5" /> : <PowerOff className="size-3.5" />}
          >
            {on ? 'Activo' : 'Apagado'}
          </Badge>
          {canEdit &&
            (on ? (
              <Button
                type="button"
                color="red"
                size="xs"
                disabled={setStatus.isPending}
                leftSection={<PowerOff className="size-3.5" />}
                onClick={() => setConfirmOff(true)}
              >
                Apagar en este número
              </Button>
            ) : (
              <Button
                type="button"
                size="xs"
                disabled={setStatus.isPending}
                leftSection={<Power className="size-3.5" />}
                onClick={() => flip(true)}
              >
                Encender
              </Button>
            ))}
        </Group>
        {last && (
          <Text size="xs" c="dimmed">
            {last.botEnabled ? 'Encendido' : 'Apagado'} por {last.by ?? 'alguien del equipo'} el{' '}
            <span className="font-mono tabular-nums">{formatWhen(last.at)}</span>.
          </Text>
        )}
      </Paper>

      <Modal
        opened={confirmOff}
        onClose={() => setConfirmOff(false)}
        withCloseButton={false}
        centered
        title={<Text fw={600}>¿Apagar el bot en {numberLabel(assistant)}?</Text>}
      >
        <div {...{ [OVER_DRAWER_ATTR]: '' }}>
          <Text size="sm" c="dimmed">
            El corte es inmediato. El bot deja de responder en los chats de este número y la oficina contesta desde
            Whatsapp sin tomar cada chat. Los demás números siguen igual.
          </Text>
          <Group justify="flex-end" gap="xs" mt="lg">
            <Button variant="default" onClick={() => setConfirmOff(false)}>
              Cancelar
            </Button>
            <Button
              color="red"
              onClick={() => {
                setConfirmOff(false)
                flip(false)
              }}
            >
              Apagar
            </Button>
          </Group>
        </div>
      </Modal>
    </section>
  )
}

/**
 * A number's own name, office people, bot switch, hours, closures, data and
 * coverages over the organization's: Números → Asistente (a sheet) and, for a
 * branch's admin, Configuración → Asistente (inline, on the page).
 */
export function NumberAssistantEditor({
  assistant,
  onSaved,
  inline = false,
}: {
  assistant: NumberAssistant
  onSaved?: () => void
  inline?: boolean
}) {
  const update = useUpdateNumberAssistant(assistant.id)
  const initial = toNumberAssistantDraft(assistant)
  const [draft, setDraft] = useState<NumberAssistantDraft>(initial)
  const { organization, canEdit } = assistant

  const changes = numberAssistantChanges(initial, draft)
  const hasChanges = Object.keys(changes).length > 0
  const set = <K extends keyof NumberAssistantDraft>(key: K, value: NumberAssistantDraft[K]) =>
    setDraft(prev => ({ ...prev, [key]: value }))

  const name = draft.botName.trim() || organization.botName
  const orgName = draft.profile.orgName.trim() || organization.botProfile.orgName || organization.name
  const preview = name ? `Soy ${name}, el asistente de ${orgName}` : `Soy el asistente de ${orgName}`

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    if (!hasChanges) return
    const invalid = draft.ownHours ? firstInvalidDay(draft.weekly) : null
    if (invalid) {
      toast.error(`Revisá ${WEEKDAY_LABEL[invalid]}: el inicio debe ser anterior al fin.`)
      return
    }
    if (ownAccountMissing(draft)) {
      toast.error('Para una cuenta propia, cargá al menos el alias o el CBU.')
      return
    }
    update.mutate(changes, {
      onSuccess: () => {
        toast.success('Asistente del número actualizado')
        onSaved?.()
      },
      onError: error =>
        toast.error(
          error instanceof ApiError && error.status === 400
            ? `Revisá los datos: ${error.message}`
            : 'No se pudo guardar. Intentá de nuevo.',
        ),
    })
  }

  const choiceButton = (selected: boolean, label: string, onClick: () => void) => (
    <Button
      type="button"
      variant={selected ? 'light' : 'default'}
      aria-pressed={selected}
      fw={selected ? 600 : 400}
      className="flex-1"
      onClick={onClick}
    >
      {label}
    </Button>
  )

  return (
    <form onSubmit={handleSubmit} className={cn('flex flex-col', !inline && 'min-h-0 flex-1')}>
      <div className={cn('px-5 py-5', !inline && 'min-h-0 flex-1 overflow-y-auto')}>
        {!canEdit && (
          <Alert variant="light" color="gray" radius="md" mb="lg" p="xs">
            <Text size="xs" c="dimmed">
              Solo un SuperAdmin o un Admin del código de este número puede cambiarlo.
            </Text>
          </Alert>
        )}
        <fieldset disabled={!canEdit} className="flex flex-col gap-7">
          <BranchNameField
            id="number-branch"
            required
            number={assistant.number}
            value={draft.branchName}
            onChange={value => set('branchName', value)}
          />

          <section data-help="numero-datos" className="flex flex-col gap-4">
            <SectionTitle
              title="El asistente"
              description="Lo que dejes vacío usa lo de la organización, que se ve en gris."
            />
            <TextInput
              id="number-bot-name"
              label="Nombre del asistente"
              maxLength={60}
              placeholder={organization.botName ?? 'Sin nombre'}
              leftSection={<Bot className="size-4" />}
              value={draft.botName}
              onChange={e => set('botName', e.target.value)}
              inputWrapperOrder={['label', 'input', 'description', 'error']}
              description={
                <>
                  Vista previa: <span className="text-ink">{preview}</span>
                </>
              }
            />
            <TextInput
              id="number-staff"
              label="Personas de la oficina"
              maxLength={200}
              placeholder={organization.staffNames.join(', ') || 'Ej: Caro, Carolina'}
              value={draft.staff}
              onChange={e => set('staff', e.target.value)}
              inputWrapperOrder={['label', 'input', 'description', 'error']}
              description={
                <>
                  Separados por coma. Si un cliente de este número le escribe a alguien por su nombre, el bot le avisa
                  en Asuntos pendientes.
                  {splitNames(draft.staff).length === 0 && organization.staffNames.length > 0 && (
                    <> Hoy usa las de la organización.</>
                  )}
                </>
              }
            />
          </section>

          <NumberBotSwitch assistant={assistant} canEdit={canEdit} />

          <NumberOpportunityAlerts assistant={assistant} canEdit={canEdit} />

          <section data-help="numero-horario" className="flex flex-col gap-4">
            <SectionTitle title="Horario de atención" description="Con el que el bot dice si están atendiendo." />
            <div className="flex gap-2">
              {choiceButton(!draft.ownHours, 'El de la organización', () => set('ownHours', false))}
              {choiceButton(draft.ownHours, 'Horario propio', () => set('ownHours', true))}
            </div>
            {draft.ownHours && <WeeklyScheduleFields value={draft.weekly} onChange={weekly => set('weekly', weekly)} />}
          </section>

          <section data-help="numero-feriados" className="flex flex-col gap-4">
            <SectionTitle
              title="Feriados y pausas"
              description="Solo de este número: cerrarlo no cierra los demás. Los feriados nacionales se cargan solos; si este número atiende uno, quitalo. Se guardan al agregarlos o quitarlos."
            />
            <NumberClosures numberId={assistant.id} closures={assistant.own.closures ?? []} canEdit={canEdit} />
          </section>

          {BOT_PROFILE_GROUPS.map(group => (
            <section key={group.title} data-help={group.help && `numero-${group.help}`} className="flex flex-col gap-4">
              <SectionTitle title={group.title} description={group.description} />
              {group.fields
                .filter(field => !isAccountField(field.key))
                .map(field => (
                  <TextInput
                    key={field.key}
                    id={`number-${field.key}`}
                    label={field.label}
                    type={field.type ?? 'text'}
                    maxLength={field.maxLength}
                    placeholder={organization.botProfile[field.key] ?? field.placeholder}
                    value={draft.profile[field.key]}
                    onChange={e => set('profile', { ...draft.profile, [field.key]: e.target.value })}
                  />
                ))}
              {group.fields.some(field => isAccountField(field.key)) && (
                <NumberTransferFields
                  choice={draft.transfer}
                  account={draft.profile}
                  organization={organization.botProfile}
                  onChoice={transfer => set('transfer', transfer)}
                  onAccount={(field, value) => set('profile', { ...draft.profile, [field]: value })}
                />
              )}
            </section>
          ))}

          {organization.coverages && organization.coverages.length > 0 && (
            <section data-help="numero-coberturas" className="flex flex-col gap-4">
              <SectionTitle
                title="Coberturas que ofrece este número"
                description="Las coberturas y sus textos son los de la organización (Configuración → Coberturas). Acá elegís cuáles ofrece este número, cuál recomienda y en qué orden; lo que dejes «como la organización» sigue sus cambios."
              />
              <div className="flex flex-col gap-2">
                {organization.coverages.map(coverage => {
                  const row = draft.coverages[coverage.code] ?? EMPTY_COVERAGE_DRAFT
                  const setRow = (patch: Partial<CoverageDraft>) =>
                    set('coverages', { ...draft.coverages, [coverage.code]: { ...row, ...patch } })
                  return (
                    <Paper key={coverage.code} withBorder radius="md" p="sm" className="flex flex-col gap-2">
                      <Group gap="xs">
                        <Text fz={13.5} fw={600}>
                          {coverage.name}
                        </Text>
                        <Text fz={11.5} c="dimmed" ff="monospace">
                          {coverage.code}
                        </Text>
                        {coverage.needsReview && (
                          <Badge variant="light" color="yellow" size="sm" radius="sm" tt="none">
                            sin descripción: no se ofrece
                          </Badge>
                        )}
                      </Group>
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                        <Select
                          label="Ofrecer"
                          size="xs"
                          allowDeselect={false}
                          value={toSelect(row.isActive)}
                          onChange={value => setRow({ isActive: fromSelect(value) })}
                          data={[
                            { value: INHERIT, label: `Como la organización (${coverage.isActive ? 'sí' : 'no'})` },
                            { value: 'yes', label: 'Sí' },
                            { value: 'no', label: 'No' },
                          ]}
                        />
                        <Select
                          label="Recomendada"
                          size="xs"
                          allowDeselect={false}
                          value={toSelect(row.highlighted)}
                          onChange={value => setRow({ highlighted: fromSelect(value) })}
                          data={[
                            { value: INHERIT, label: `Como la organización (${coverage.highlighted ? 'sí' : 'no'})` },
                            { value: 'yes', label: 'Sí, «La más elegida»' },
                            { value: 'no', label: 'No' },
                          ]}
                        />
                        <TextInput
                          label="Orden"
                          size="xs"
                          type="number"
                          min={0}
                          max={999}
                          placeholder={`${coverage.sortOrder} (organización)`}
                          value={row.sortOrder}
                          onChange={e => setRow({ sortOrder: e.target.value })}
                          classNames={{ input: 'font-mono tabular-nums' }}
                        />
                      </div>
                    </Paper>
                  )
                })}
              </div>
              <Text size="xs" c="dimmed">
                Menor orden va primero y la recomendada siempre encabeza la lista. Las de motos se eligen aparte, acá
                abajo.
              </Text>
            </section>
          )}

          {organization.motoCoverages && organization.motoCoverages.length > 0 && (
            <section className="flex flex-col gap-4">
              <SectionTitle
                title="Coberturas de motos que ofrece este número"
                description="Las motos se cotizan con estas coberturas, con los nombres y textos de Triunfo. Acá elegís cuáles ofrece este número en una moto, aparte de las de auto; lo que dejes «como la organización» sigue sus cambios."
              />
              <div className="flex flex-col gap-2">
                {organization.motoCoverages.map(coverage => (
                  <Paper
                    key={coverage.code}
                    withBorder
                    radius="md"
                    p="sm"
                    className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <Group gap="xs">
                      <Text fz={13.5} fw={600}>
                        {coverage.name}
                      </Text>
                      <Text fz={11.5} c="dimmed" ff="monospace">
                        {coverage.code}
                      </Text>
                    </Group>
                    <Select
                      label="Ofrecer en motos"
                      size="xs"
                      className="sm:w-64"
                      allowDeselect={false}
                      value={toSelect(draft.motoCoverages[coverage.code] ?? '')}
                      onChange={value =>
                        set('motoCoverages', { ...draft.motoCoverages, [coverage.code]: fromSelect(value) })
                      }
                      data={[
                        { value: INHERIT, label: `Como la organización (${coverage.isActive ? 'sí' : 'no'})` },
                        { value: 'yes', label: 'Sí' },
                        { value: 'no', label: 'No' },
                      ]}
                    />
                  </Paper>
                ))}
              </div>
            </section>
          )}

          {organization.documents && organization.documents.length > 0 && (
            <section data-help="numero-documentos" className="flex flex-col gap-4">
              <SectionTitle
                title="Documentos que manda este número"
                description="El bot manda por el chat estos PDF de Triunfo. Si uno no lo manda, al cliente que lo pide le ofrece los otros y le dice que escriba «asesor» para que la oficina se lo mande; sin la cuponera, el cupón de pago lo manda siempre la oficina. Lo que dejes «como la organización» sigue sus cambios."
              />
              <div className="flex flex-col gap-2">
                {organization.documents.map(document => (
                  <Paper
                    key={document.code}
                    withBorder
                    radius="md"
                    p="sm"
                    className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <Group gap="xs">
                      <Text fz={13.5} fw={600}>
                        {document.name}
                      </Text>
                      <Text fz={11.5} c="dimmed" ff="monospace">
                        {document.code}
                      </Text>
                    </Group>
                    <Select
                      label="Lo manda el bot"
                      size="xs"
                      className="sm:w-64"
                      allowDeselect={false}
                      value={toSelect(draft.documents[document.code] ?? '')}
                      onChange={value => set('documents', { ...draft.documents, [document.code]: fromSelect(value) })}
                      data={[
                        { value: INHERIT, label: `Como la organización (${document.isActive ? 'sí' : 'no'})` },
                        { value: 'yes', label: 'Sí' },
                        { value: 'no', label: 'No' },
                      ]}
                    />
                  </Paper>
                ))}
              </div>
            </section>
          )}
        </fieldset>
      </div>

      {canEdit && (
        <Group
          justify="space-between"
          gap="xs"
          className={cn(
            'border-t border-line-2 px-5 py-3',
            inline ? 'sticky bottom-0 rounded-b-xl bg-card' : 'mt-auto',
          )}
        >
          <Button
            type="button"
            variant="subtle"
            color="gray"
            onClick={() => setDraft(prev => emptyNumberAssistantDraft(assistant, prev.branchName))}
          >
            Usar todo lo de la organización
          </Button>
          <Button type="submit" disabled={!hasChanges} loading={update.isPending}>
            Guardar cambios
          </Button>
        </Group>
      )}
    </form>
  )
}
