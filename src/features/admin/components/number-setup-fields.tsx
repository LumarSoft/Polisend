'use client'

import { Bot, Clock, Landmark, Users } from 'lucide-react'
import { Checkbox, Input, Text, TextInput } from '@mantine/core'
import { WEEKDAY_LABEL, WEEKDAYS, type WeeklySchedule } from '@/types/api/business-hours'
import { TRANSFER_BY_OFFICE } from '@/types/api/config'
import type { OnboardWhatsappRequest } from '@/types/api/whatsapp-onboarding'
import type { NumberAssistant } from '@/types/api/phone-numbers'
import { splitNames, transferChoiceOf } from '../lib/number-assistant-form'
import { firstInvalidDay } from '../lib/weekly-schedule'
import { WeeklyScheduleFields } from './weekly-schedule-fields'

/** What the office fills in before a number is connected. */
export interface NumberSetup {
  botName: string
  /** Whose assistant the bot says it is ("Vanesa Aguilar"). */
  presentationName: string
  /** The alias customers transfer to. */
  transferAlias: string
  /** The branch gives no alias: the bot says the office passes the data in the chat. */
  transferByOffice: boolean
  /** Comma-separated names of the people of this office. */
  staff: string
  weekly: WeeklySchedule
}

export type NumberSetupField = keyof NumberSetup

export const EMPTY_WEEK: WeeklySchedule = { mon: [], tue: [], wed: [], thu: [], fri: [], sat: [], sun: [] }

export const EMPTY_NUMBER_SETUP: NumberSetup = {
  botName: '',
  presentationName: '',
  transferAlias: '',
  transferByOffice: false,
  staff: '',
  weekly: EMPTY_WEEK,
}

/** The inputs' ids, so the form that embeds the fields can focus the first one in error. */
export const NUMBER_SETUP_INPUT_IDS: Record<Exclude<NumberSetupField, 'weekly'>, string> = {
  botName: 'setup-bot-name',
  presentationName: 'setup-presentation',
  transferAlias: 'setup-transfer-alias',
  transferByOffice: 'setup-transfer-by-office',
  staff: 'setup-staff',
}

/**
 * Every field is required: a number that starts without them greets as the
 * head office, with its people and its hours (Roldán greeted as "John
 * Pellegrini Management Group" on 6/11). Returns one message per missing or
 * wrong field, in form order.
 */
export function numberSetupErrors(setup: NumberSetup): Partial<Record<NumberSetupField, string>> {
  const errors: Partial<Record<NumberSetupField, string>> = {}
  if (!setup.botName.trim()) errors.botName = 'Escribí cómo se llama el bot en este número.'
  if (!setup.presentationName.trim()) errors.presentationName = 'Escribí de quién se presenta como asistente.'
  if (!setup.transferByOffice && !setup.transferAlias.trim()) {
    errors.transferAlias = 'Escribí el alias al que transfieren los clientes, o marcá que no dan alias.'
  }
  if (splitNames(setup.staff).length === 0) errors.staff = 'Escribí al menos una persona de la oficina.'
  const invalid = firstInvalidDay(setup.weekly)
  if (invalid) errors.weekly = `Revisá ${WEEKDAY_LABEL[invalid]}: el inicio debe ser anterior al fin.`
  else if (!WEEKDAYS.some(day => setup.weekly[day].length > 0)) errors.weekly = 'Abrí al menos un día con su horario.'
  return errors
}

/**
 * What a number answers with today (its own values, the organization's where it
 * has none), to fill the form when it is reconnected: sent back unchanged, the
 * API changes nothing on the number.
 */
export function numberSetupFrom({ own, organization }: NumberAssistant): NumberSetup {
  const p = own.botProfile
  // The transfer goes as a whole: with an account of its own, or the office passing the data, only the number's.
  const transfer = transferChoiceOf(p) === 'organization' ? organization.botProfile : p
  return {
    botName: own.botName ?? organization.botName ?? '',
    presentationName: p.orgName ?? organization.botProfile.orgName ?? organization.name,
    transferAlias: transfer.transferAlias ?? '',
    transferByOffice: transfer.transferMode === TRANSFER_BY_OFFICE,
    staff: (own.staffNames.length ? own.staffNames : organization.staffNames).join(', '),
    weekly: own.businessHours ?? organization.businessHours,
  }
}

/** The setup as the API takes it. */
export function numberSetupPayload(
  setup: NumberSetup,
): Pick<
  OnboardWhatsappRequest,
  'botName' | 'presentationName' | 'transferMode' | 'transferAlias' | 'staffNames' | 'businessHours'
> {
  return {
    botName: setup.botName.trim(),
    presentationName: setup.presentationName.trim(),
    ...(setup.transferByOffice
      ? { transferMode: TRANSFER_BY_OFFICE }
      : { transferMode: '', transferAlias: setup.transferAlias.trim() }),
    staffNames: splitNames(setup.staff),
    businessHours: setup.weekly,
  }
}

interface Props {
  value: NumberSetup
  onChange: (value: NumberSetup) => void
  errors?: Partial<Record<NumberSetupField, string>>
}

/** Hints go under the input, as everywhere in the panel's forms. */
const BELOW: ('label' | 'input' | 'description' | 'error')[] = ['label', 'input', 'description', 'error']

/**
 * The assistant of a number, asked together with the branch name before the
 * number is connected: how the bot is called, whose assistant it says it is,
 * the people the customers may write to and when the office answers.
 */
export function NumberSetupFields({ value, onChange, errors = {} }: Props) {
  const set = <K extends NumberSetupField>(key: K, field: NumberSetup[K]) => onChange({ ...value, [key]: field })
  const botName = value.botName.trim() || 'el bot'
  const presentation = value.presentationName.trim()

  return (
    <div className="flex flex-col gap-6">
      <TextInput
        id={NUMBER_SETUP_INPUT_IDS.botName}
        label="Nombre del bot"
        required
        withAsterisk={false}
        maxLength={60}
        placeholder="Ej: Nico"
        leftSection={<Bot className="size-4" />}
        value={value.botName}
        onChange={e => set('botName', e.target.value)}
        inputWrapperOrder={BELOW}
        description="Cómo se presenta el asistente en los chats de este número."
        error={errors.botName}
      />

      <TextInput
        id={NUMBER_SETUP_INPUT_IDS.presentationName}
        label="De quién es asistente"
        required
        withAsterisk={false}
        maxLength={120}
        placeholder="Ej: Vanesa Aguilar"
        value={value.presentationName}
        onChange={e => set('presentationName', e.target.value)}
        inputWrapperOrder={BELOW}
        description={
          <>
            El nombre de la sucursal o de quien la atiende, tal como lo conocen los clientes. Es el que el bot usa al
            saludar y cuando responde en texto libre.
            {presentation && (
              <span className="mt-1 block">
                Va a saludar así:{' '}
                <span className="font-medium text-ink">
                  ¡Hola! Soy {botName}, el asistente de {presentation} 👋
                </span>
              </span>
            )}
          </>
        }
        error={errors.presentationName}
      />

      <div className="flex flex-col gap-2">
        <TextInput
          id={NUMBER_SETUP_INPUT_IDS.transferAlias}
          label="Alias para transferencias"
          required={!value.transferByOffice}
          withAsterisk={false}
          disabled={value.transferByOffice}
          maxLength={60}
          placeholder={value.transferByOffice ? 'La oficina pasa los datos' : 'Ej: TRUENO.VUELO.DELTA'}
          leftSection={<Landmark className="size-4" />}
          value={value.transferByOffice ? '' : value.transferAlias}
          onChange={e => set('transferAlias', e.target.value)}
          error={errors.transferAlias}
        />
        <Checkbox
          id={NUMBER_SETUP_INPUT_IDS.transferByOffice}
          size="sm"
          checked={value.transferByOffice}
          onChange={e => set('transferByOffice', e.target.checked)}
          label="En esta sucursal no damos alias: los datos los pasa la oficina por el chat"
        />
        <Text size="xs" c="dimmed">
          {value.transferByOffice
            ? 'Si un cliente quiere pagar por transferencia, el bot le dice que la oficina le pasa los datos y les avisa en Asuntos pendientes.'
            : 'El alias que el bot da cuando un cliente quiere pagar por transferencia. El CBU, el titular y el banco se completan después en Asistente.'}
        </Text>
      </div>

      <TextInput
        id={NUMBER_SETUP_INPUT_IDS.staff}
        label="Personas de la oficina"
        required
        withAsterisk={false}
        placeholder="Ej: Vanesa, Vane, Emilia, Emi"
        leftSection={<Users className="size-4" />}
        value={value.staff}
        onChange={e => set('staff', e.target.value)}
        inputWrapperOrder={BELOW}
        description="Separadas por coma, con las variantes con que las nombran los clientes. Si alguien escribe «Hola Vane», el bot le avisa a esa persona y sigue atendiendo."
        error={errors.staff}
      />

      <Input.Wrapper
        label={
          <span className="inline-flex items-center gap-2">
            <Clock className="size-4 text-muted-foreground" /> Horario de atención
          </span>
        }
        description="Cuándo contesta la oficina de esta sucursal. Fuera de ese horario el bot avisa que responden al reabrir."
        error={errors.weekly}
        inputWrapperOrder={['label', 'description', 'input', 'error']}
      >
        <div className="mt-2">
          <WeeklyScheduleFields value={value.weekly} onChange={weekly => set('weekly', weekly)} />
        </div>
      </Input.Wrapper>
    </div>
  )
}
