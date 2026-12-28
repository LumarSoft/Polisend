'use client'

import { Drawer, Skeleton, Stack, Text } from '@mantine/core'
import { useNumberAssistant } from '../hooks/use-number-assistant'
import { numberAssistantFormKey } from '../lib/number-assistant-form'
import { numberLabel } from '../lib/number-label'
import { NumberAssistantEditor, OVER_DRAWER_ATTR } from './number-assistant-editor'
import { useAssistantRecord } from '../context/assistant-context'
import { PanelState } from './panel-ui'
import { useLastPresent } from '../hooks/use-last-present'
import { useBackLayer } from '../hooks/use-back-layer'

/** Números → Asistente: a number's own name, office people, hours and data, over the organization's. */
export function NumberAssistantSheet({
  numberId: openId,
  onClose,
  ownStep = false,
}: {
  /** Null closes it. */
  numberId: number | null
  onClose: () => void
  /** Where the address does not name the number (see useBackLayer). */
  ownStep?: boolean
}) {
  const open = openId !== null
  // It keeps the number while it slides out.
  const numberId = useLastPresent(openId)
  const { data, isError } = useNumberAssistant(numberId)
  useAssistantRecord(openId !== null ? { kind: 'numero', id: openId } : null)

  // Escape reaches every open Mantine overlay: with a confirmation open over the drawer, only that one closes.
  const close = () => {
    if (document.querySelector(`[${OVER_DRAWER_ATTR}]`)) return
    onClose()
  }
  useBackLayer(open, close, { ownStep })

  return (
    <Drawer.Root opened={open} onClose={close} position="right" size={560}>
      <Drawer.Overlay />
      <Drawer.Content>
        {/* The layout goes in a div of its own: Mantine also puts Content's className on the drawer's outer box,
            where flex-col would make the sheet as wide as the screen. */}
        <div className="flex h-full flex-col overflow-hidden">
          <Drawer.Header className="items-start border-b border-line-2">
            <Stack gap={4} className="min-w-0">
              <Drawer.Title fz={16} fw={600}>
                Asistente del número
              </Drawer.Title>
              <Text size="sm" c="dimmed">
                {data && data.id === numberId ? numberLabel(data) : 'Cargando…'} · Para una sucursal o un productor que
                atiende con su propio número.
              </Text>
            </Stack>
            <Drawer.CloseButton />
          </Drawer.Header>
          <Drawer.Body p={0} className="flex min-h-0 flex-1 flex-col">
            {isError && <PanelState kind="error" title="No se pudo cargar el asistente." bare />}
            {!isError && (!data || data.id !== numberId) && (
              <Stack gap="sm" px="lg" py="lg">
                <Skeleton h={20} w={192} radius="sm" />
                <Skeleton h={36} radius="sm" />
                <Skeleton h={36} radius="sm" />
              </Stack>
            )}
            {data && data.id === numberId && (
              <NumberAssistantEditor key={numberAssistantFormKey(data)} assistant={data} onSaved={onClose} />
            )}
          </Drawer.Body>
        </div>
      </Drawer.Content>
    </Drawer.Root>
  )
}
