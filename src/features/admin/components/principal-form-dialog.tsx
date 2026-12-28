'use client'

import { useState, type FormEvent } from 'react'
import { Mail, Plus, X } from 'lucide-react'
import { ActionIcon, Button, Group, Paper, Select, Stack, Text, TextInput } from '@mantine/core'
import type { NewPrincipalCode } from '@/types/api/hierarchy'
import { CODE_HINT, isValidCode } from '../lib/producer-code'
import { Modal } from './panel-modal'

export interface PrincipalFormValues {
  name: string
  /** Null = no zone (only where the zone is optional). */
  zoneId: number | null
  /** "" = none (only where the master code is optional). */
  masterCode: string
  codes: NewPrincipalCode[]
  /** The first SuperAdmin, invited by a mailed link; "" = none. Only with `withFirstAccount`. */
  adminEmail: string
}

interface PrincipalFormDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description: string
  zones: Array<{ id: number; name: string }>
  /** The Owner's principals always go in one of its zones; the platform's may go in none. */
  zoneRequired: boolean
  defaultZoneId?: number | null
  masterRequired: boolean
  /** The platform may invite the first SuperAdmin (never with a password). */
  withFirstAccount?: boolean
  saving: boolean
  submitLabel: string
  /** Saves; the caller closes the dialog and shows the result. */
  onSubmit: (values: PrincipalFormValues) => void
}

/** The "Sin zona" option of the zone selector (a Mantine option needs a non-empty value). */
const NO_ZONE = 'none'

/**
 * "Nuevo principal": zone, name, master code and its productores (codes with holder). The Owner creates it in one of its
 * zones without users (Mi red); the platform also uses it for "Nueva organización", with an optional zone and an
 * optional first SuperAdmin invited by mail.
 */
export function PrincipalFormDialog({ open, onOpenChange, title, description, ...form }: PrincipalFormDialogProps) {
  return (
    <Modal opened={open} onClose={() => onOpenChange(false)} centered size={520} title={<Text fw={600}>{title}</Text>}>
      <Text size="sm" c="dimmed" mb="md">
        {description}
      </Text>
      {open && <PrincipalForm {...form} onCancel={() => onOpenChange(false)} />}
    </Modal>
  )
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

type CodeRow = { key: number; code: string; holderName: string }

function PrincipalForm({
  zones,
  zoneRequired,
  defaultZoneId = null,
  masterRequired,
  withFirstAccount = false,
  saving,
  submitLabel,
  onSubmit,
  onCancel,
}: Omit<PrincipalFormDialogProps, 'open' | 'onOpenChange' | 'title' | 'description'> & { onCancel: () => void }) {
  const [zoneId, setZoneId] = useState<number | null>(defaultZoneId ?? (zoneRequired ? (zones[0]?.id ?? null) : null))
  const [name, setName] = useState('')
  const [masterCode, setMasterCode] = useState('')
  const [rows, setRows] = useState<CodeRow[]>([])
  const [nextKey, setNextKey] = useState(1)
  const [adminEmail, setAdminEmail] = useState('')
  const [submitted, setSubmitted] = useState(false)

  const master = masterCode.trim()
  const filled = rows.map(row => ({ ...row, code: row.code.trim(), holderName: row.holderName.trim() }))
  const seen = new Set(master ? [master.toLowerCase()] : [])
  const rowErrors = filled.map(row => {
    if (!row.code) return row.holderName ? 'Falta el código.' : null
    if (!isValidCode(row.code)) return CODE_HINT
    const key = row.code.toLowerCase()
    if (seen.has(key)) return 'Ese código está repetido.'
    seen.add(key)
    return null
  })

  const errors = {
    zone: zoneRequired && zoneId === null ? 'Elegí la zona del principal.' : null,
    name: name.trim().length < 2 ? 'El nombre necesita al menos 2 letras.' : null,
    master: masterRequired && !master ? 'Falta el código master.' : master && !isValidCode(master) ? CODE_HINT : null,
    adminEmail:
      withFirstAccount && adminEmail.trim() && !EMAIL_PATTERN.test(adminEmail.trim()) ? 'Revisá el correo.' : null,
  }
  const invalid = Object.values(errors).some(Boolean) || rowErrors.some(Boolean)

  const updateRow = (key: number, patch: Partial<CodeRow>) =>
    setRows(prev => prev.map(row => (row.key === key ? { ...row, ...patch } : row)))
  const addRow = () => {
    setRows(prev => [...prev, { key: nextKey, code: '', holderName: '' }])
    setNextKey(nextKey + 1)
  }

  const submit = (event: FormEvent) => {
    event.preventDefault()
    setSubmitted(true)
    if (invalid) return
    onSubmit({
      name: name.trim(),
      zoneId,
      masterCode: master,
      codes: filled
        .filter(row => row.code)
        .map(row => ({ code: row.code, ...(row.holderName ? { holderName: row.holderName } : {}) })),
      adminEmail: withFirstAccount ? adminEmail.trim() : '',
    })
  }

  const show = (message: string | null) => (submitted && message ? message : null)

  // A required zone has no empty option once one is chosen; an optional one offers «Sin zona».
  const zoneOptions = [
    ...(zoneRequired ? [] : [{ value: NO_ZONE, label: 'Sin zona' }]),
    ...zones.map(zone => ({ value: String(zone.id), label: zone.name })),
  ]

  return (
    <form onSubmit={submit} noValidate>
      <Stack gap="md">
        <Select
          id="principal-zone"
          label={`Zona${zoneRequired ? '' : ' (opcional)'}`}
          placeholder="Elegí una zona"
          data={zoneOptions}
          value={zoneId === null ? (zoneRequired ? null : NO_ZONE) : String(zoneId)}
          onChange={value => setZoneId(value && value !== NO_ZONE ? Number(value) : null)}
          allowDeselect={false}
          error={show(errors.zone)}
        />

        <div className="grid gap-3 sm:grid-cols-[1fr_9rem]">
          <TextInput
            id="principal-name"
            label="Nombre del principal"
            maxLength={120}
            value={name}
            onChange={event => setName(event.currentTarget.value)}
            placeholder="ACME Seguros SRL"
            data-autofocus
            error={show(errors.name)}
          />
          <TextInput
            id="principal-master"
            label={`Código master${masterRequired ? '' : ' (opcional)'}`}
            maxLength={20}
            value={masterCode}
            onChange={event => setMasterCode(event.currentTarget.value)}
            placeholder="11425"
            classNames={{ input: 'font-mono' }}
            error={show(errors.master)}
          />
        </div>

        <Stack gap={8}>
          <Group justify="space-between" gap="xs">
            <Text size="sm" fw={500}>
              Productores (opcional)
            </Text>
            <Button
              type="button"
              variant="subtle"
              size="compact-sm"
              onClick={addRow}
              leftSection={<Plus className="size-3.5" />}
            >
              Agregar código
            </Button>
          </Group>
          {rows.length === 0 ? (
            <Text size="xs" c="dimmed">
              Cada productor es un código de Triunfo con su titular.
              {master ? ' El código master ya queda cargado.' : ''} Podés sumar más ahora o después, desde los códigos
              del principal.
            </Text>
          ) : (
            <Stack gap={8}>
              {rows.map((row, index) => (
                <Stack key={row.key} gap={4}>
                  <Group gap="xs" wrap="nowrap">
                    <TextInput
                      aria-label={`Código ${index + 1}`}
                      maxLength={20}
                      value={row.code}
                      onChange={event => updateRow(row.key, { code: event.currentTarget.value })}
                      placeholder="14831"
                      w={128}
                      classNames={{ input: 'font-mono' }}
                    />
                    <TextInput
                      aria-label={`Titular del código ${index + 1}`}
                      maxLength={120}
                      value={row.holderName}
                      onChange={event => updateRow(row.key, { holderName: event.currentTarget.value })}
                      placeholder="Titular (opcional)"
                      className="flex-1"
                    />
                    <ActionIcon
                      type="button"
                      variant="subtle"
                      color="gray"
                      size="lg"
                      onClick={() => setRows(prev => prev.filter(r => r.key !== row.key))}
                      aria-label={`Quitar el código ${index + 1}`}
                    >
                      <X className="size-4" />
                    </ActionIcon>
                  </Group>
                  {show(rowErrors[index]) && (
                    <Text size="xs" c="red">
                      {rowErrors[index]}
                    </Text>
                  )}
                </Stack>
              ))}
            </Stack>
          )}
        </Stack>

        {withFirstAccount && (
          <Paper withBorder radius="md" p="sm" className="bg-secondary/40">
            <TextInput
              id="principal-admin-email"
              label="Primer SuperAdmin (opcional)"
              type="email"
              value={adminEmail}
              onChange={event => setAdminEmail(event.currentTarget.value)}
              placeholder="persona@empresa.com"
              error={show(errors.adminEmail)}
            />
            <Group gap={6} align="flex-start" wrap="nowrap" mt={8}>
              <Mail className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" />
              <Text size="xs" c="dimmed">
                Le llega una invitación a ese correo para que elija su contraseña (vence en 72 horas). Vos no elegís ni
                ves ninguna contraseña. Sin correo, el principal queda sin usuarios.
              </Text>
            </Group>
          </Paper>
        )}

        <Group justify="flex-end" gap="xs" mt="xs">
          <Button type="button" variant="default" onClick={onCancel}>
            Cancelar
          </Button>
          <Button type="submit" loading={saving}>
            {submitLabel}
          </Button>
        </Group>
      </Stack>
    </form>
  )
}
