'use client'

import { useState, type ReactNode } from 'react'
import { Smartphone } from 'lucide-react'
import { Alert, Button, Group, Paper, Stack, Text } from '@mantine/core'
import { useNumberAssistant } from '../hooks/use-number-assistant'
import { useOwnNumbers } from '../hooks/use-own-numbers'
import { numberAssistantFormKey } from '../lib/number-assistant-form'
import { numberLabel } from '../lib/number-label'
import { NumberAssistantEditor } from './number-assistant-editor'
import { PanelState } from './panel-ui'

function EditorSkeleton() {
  return (
    <Paper withBorder radius="md" className="max-w-2xl">
      <PanelState kind="loading" bare />
    </Paper>
  )
}

/**
 * Configuración → Asistente for a branch's admin: their own number's assistant,
 * never the whole organization's, which only the SuperAdmin changes. On 6/11
 * and 10/11 a branch's admin saved their branch's name, people and bank account
 * as the organization's and every other branch started using them.
 */
export function OwnNumberSettings({ fallback }: { fallback: ReactNode }) {
  const { numbers, isLoading, isError } = useOwnNumbers()
  const [picked, setPicked] = useState<number | null>(null)
  const selectedId = numbers.some(number => number.id === picked) ? picked : (numbers[0]?.id ?? null)
  const { data: assistant, isError: assistantError } = useNumberAssistant(selectedId)

  if (isLoading) return <EditorSkeleton />
  if (isError) return <PanelState kind="error" title="No se pudieron cargar tus números." className="max-w-2xl" />

  if (!numbers.length) {
    return (
      <Stack gap="md">
        <Alert
          variant="light"
          color="gray"
          radius="md"
          icon={<Smartphone className="size-4" />}
          className="max-w-xl"
          styles={{ message: { fontSize: 13 } }}
        >
          No tenés un número de WhatsApp a cargo. Esto es lo de toda la organización y solo un SuperAdmin lo cambia.
        </Alert>
        {fallback}
      </Stack>
    )
  }

  return (
    <Stack gap="md">
      {numbers.length > 1 && (
        <Group gap="xs" className="max-w-2xl" role="group" aria-label="Tus números">
          {numbers.map(number => (
            <Button
              key={number.id}
              type="button"
              size="compact-sm"
              variant={number.id === selectedId ? 'light' : 'default'}
              aria-pressed={number.id === selectedId}
              onClick={() => setPicked(number.id)}
              fw={number.id === selectedId ? 600 : 400}
            >
              {numberLabel(number)}
            </Button>
          ))}
        </Group>
      )}

      {assistantError && (
        <PanelState kind="error" title="No se pudo cargar el asistente de tu número." className="max-w-2xl" />
      )}
      {!assistantError && (!assistant || assistant.id !== selectedId) && <EditorSkeleton />}
      {assistant && assistant.id === selectedId && (
        <Paper data-help="config-mi-numero" withBorder radius="md" className="max-w-2xl">
          <div className="border-b border-line-2 px-4 py-3">
            <Text component="h2" fz={14} fw={600}>
              Asistente de tu número
            </Text>
            <Text fz={13} c="dimmed" mt={4}>
              {numberLabel(assistant)}. Lo que cambies acá vale solo para este número. Lo que dejes vacío usa lo de toda
              la organización (se ve en gris), que solo cambia un SuperAdmin.
            </Text>
          </div>
          <NumberAssistantEditor key={numberAssistantFormKey(assistant)} assistant={assistant} inline />
        </Paper>
      )}
    </Stack>
  )
}
