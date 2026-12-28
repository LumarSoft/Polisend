'use client'

import { useState, type FormEvent } from 'react'
import { Button, Group, Stack, Text, TextInput } from '@mantine/core'
import type { CreateZoneRequest, Zone } from '@/types/api/hierarchy'
import { CODE_HINT, isValidCode } from '../lib/producer-code'
import { Modal } from './panel-modal'

interface ZoneFormDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** The zone to rename, or null for a new one. */
  zone: Zone | null
  /** What a new zone means for whoever creates it (an Owner's is its own; the platform's has no Owner yet). */
  description: string
  saving: boolean
  /** Saves and closes on success; the caller shows its errors. */
  onSave: (data: CreateZoneRequest) => void
}

/** New zone or rename one: name and, optionally, its Triunfo code (informational for now). */
export function ZoneFormDialog({ open, onOpenChange, zone, description, saving, onSave }: ZoneFormDialogProps) {
  return (
    <Modal
      opened={open}
      onClose={() => onOpenChange(false)}
      centered
      size={440}
      title={<Text fw={600}>{zone ? 'Editar zona' : 'Nueva zona'}</Text>}
    >
      <Text size="sm" c="dimmed" mb="md">
        {description}
      </Text>
      {open && <ZoneForm zone={zone} saving={saving} onSave={onSave} onCancel={() => onOpenChange(false)} />}
    </Modal>
  )
}

function ZoneForm({
  zone,
  saving,
  onSave,
  onCancel,
}: {
  zone: Zone | null
  saving: boolean
  onSave: (data: CreateZoneRequest) => void
  onCancel: () => void
}) {
  const [name, setName] = useState(zone?.name ?? '')
  const [code, setCode] = useState(zone?.code ?? '')
  const trimmedCode = code.trim()
  const codeError = trimmedCode && !isValidCode(trimmedCode) ? CODE_HINT : null
  const nameError = name.trim().length > 0 && name.trim().length < 2 ? 'El nombre necesita al menos 2 letras.' : null

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (codeError || name.trim().length < 2) return
    onSave({ name: name.trim(), code: trimmedCode || null })
  }

  return (
    <form onSubmit={submit}>
      <Stack gap="md">
        <TextInput
          id="zone-name"
          label="Nombre"
          required
          withAsterisk={false}
          maxLength={120}
          value={name}
          onChange={event => setName(event.currentTarget.value)}
          placeholder="Rosario"
          data-autofocus
          error={nameError}
        />
        <TextInput
          id="zone-code"
          label="Código de Triunfo (opcional)"
          maxLength={20}
          value={code}
          onChange={event => setCode(event.currentTarget.value)}
          placeholder="R-1"
          classNames={{ input: 'font-mono' }}
          error={codeError}
          description={codeError ? undefined : 'Si la zona tiene un código en Triunfo. Por ahora es solo informativo.'}
          inputWrapperOrder={['label', 'input', 'description', 'error']}
        />
        <Group justify="flex-end" gap="xs" mt="xs">
          <Button type="button" variant="default" onClick={onCancel}>
            Cancelar
          </Button>
          <Button type="submit" loading={saving}>
            {zone ? 'Guardar' : 'Crear zona'}
          </Button>
        </Group>
      </Stack>
    </form>
  )
}
