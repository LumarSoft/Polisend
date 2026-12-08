'use client'

import { Button, Text, TextInput } from '@mantine/core'
import { TRANSFER_BY_OFFICE, type BotProfile } from '@/types/api/config'
import { ACCOUNT_FIELDS, type TransferChoice } from '../lib/number-assistant-form'
import { BOT_PROFILE_GROUPS } from './bot-profile-section'

type AccountField = (typeof ACCOUNT_FIELDS)[number]

const ACCOUNT_SPECS = BOT_PROFILE_GROUPS.flatMap(group => group.fields).filter(field =>
  (ACCOUNT_FIELDS as ReadonlyArray<string>).includes(field.key),
)

const CHOICES: Array<{ value: TransferChoice; label: string }> = [
  { value: 'organization', label: 'La de la organización' },
  { value: 'own', label: 'Cuenta propia' },
  { value: 'office', label: 'No dar datos' },
]

/** "Alias X · CBU Y · Titular Z", or what the bot says when the organization gives no account. */
function organizationAccount(profile: BotProfile): string {
  const parts = [
    profile.transferAlias && `Alias ${profile.transferAlias}`,
    profile.transferCbu && `CBU ${profile.transferCbu}`,
    profile.transferHolder && `Titular ${profile.transferHolder}`,
    profile.transferBank,
  ].filter(Boolean)
  if (profile.transferMode === TRANSFER_BY_OFFICE || (!profile.transferAlias && !profile.transferCbu)) {
    return 'La organización no da cuenta: el bot dice que la oficina pasa los datos.'
  }
  return parts.join(' · ')
}

interface Props {
  choice: TransferChoice
  account: Record<AccountField, string>
  organization: BotProfile
  onChoice: (choice: TransferChoice) => void
  onAccount: (field: AccountField, value: string) => void
}

/**
 * Which account the bot gives on a number when a customer wants to transfer:
 * the organization's, one of its own (never mixed with the organization's), or
 * none, for a branch that does not hand out an alias: the bot says the office
 * passes the data in the chat and tells the office.
 */
export function NumberTransferFields({ choice, account, organization, onChoice, onAccount }: Props) {
  return (
    <div className="flex flex-col gap-3">
      <Text fz="sm" fw={500}>
        Cuenta para transferir
      </Text>
      <div className="flex flex-col gap-2 sm:flex-row">
        {CHOICES.map(option => (
          <Button
            key={option.value}
            type="button"
            variant={choice === option.value ? 'light' : 'default'}
            aria-pressed={choice === option.value}
            fw={choice === option.value ? 600 : 400}
            className="flex-1"
            onClick={() => onChoice(option.value)}
          >
            {option.label}
          </Button>
        ))}
      </div>

      {choice === 'organization' && (
        <Text size="xs" c="dimmed">
          Usa la de la organización: <span className="text-ink">{organizationAccount(organization)}</span>
        </Text>
      )}

      {choice === 'own' && (
        <>
          {ACCOUNT_SPECS.map(field => (
            <TextInput
              key={field.key}
              id={`number-${field.key}`}
              label={field.label}
              maxLength={field.maxLength}
              placeholder={field.placeholder}
              value={account[field.key as AccountField]}
              onChange={e => onAccount(field.key as AccountField, e.target.value)}
            />
          ))}
          <Text size="xs" c="dimmed">
            El asistente da solo los datos que cargues acá: nunca los mezcla con los de la organización. Hace falta al
            menos el alias o el CBU.
          </Text>
        </>
      )}

      {choice === 'office' && (
        <Text size="xs" c="dimmed">
          El bot no da alias ni CBU en este número. Si un cliente quiere pagar por transferencia, le dice que la oficina
          le pasa los datos por el chat y les avisa en Asuntos pendientes.
        </Text>
      )}
    </div>
  )
}
