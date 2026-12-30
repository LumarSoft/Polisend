'use client'

import { useEffect, useRef, type ReactNode } from 'react'
import { useRouter } from 'next/navigation'
import { Bell, UserRound } from 'lucide-react'
import { Button, Group, Modal, Paper, SimpleGrid, Skeleton, Stack, Text, ThemeIcon } from '@mantine/core'
import { cn } from '@/lib/utils'
import { ApiError } from '@/lib/api-client'
import type { NovedadItem } from '@/types/api/novedades'
import { useSetAddress } from '../hooks/use-address'
import { useLastPresent } from '../hooks/use-last-present'
import { useNovedad } from '../hooks/use-novedad'
import { useNovedadesActions } from '../hooks/use-novedades-actions'
import { RECORD_CLOSE, useRecordDialog } from '../hooks/use-record-dialog'
import { useWhileOpen } from '../hooks/use-while-open'
import { matterLink } from '../lib/matter-link'
import { Crossfade } from './crossfade'
import {
  MATTER_WITHOUT_TEXT,
  MatterBadges,
  MatterCategorySelect,
  MatterMoment,
  MatterStatusSelect,
} from './matter-fields'
import { Field, SectionTitle } from './siniestro-sheet'

interface MatterSheetProps {
  matterId: number | null
  /** The matter as the list has it: it shows at once. From a notice or a mail there is none. */
  known?: NovedadItem
  onClose: () => void
}

/** A matter of Asuntos pendientes open: its text whole, its state and the way to the chat it came from. */
export function MatterSheet({ matterId, known, onClose }: MatterSheetProps) {
  // Closing takes a moment: the matter stays until the dialog is gone.
  const shownId = useLastPresent(matterId)
  const shownKnown = useWhileOpen(known, matterId !== null)
  const { root, surfaceRef, close, phone, height } = useRecordDialog(matterId !== null, onClose)

  return (
    <Modal.Root {...root} size={560} classNames={{ content: cn('relative flex flex-col overflow-hidden', height) }}>
      <Modal.Overlay />
      <Modal.Content ref={surfaceRef} data-shared-surface="dialog">
        <Modal.CloseButton className={RECORD_CLOSE} iconSize={20} aria-label="Cerrar" />
        <Modal.Body p={0} className="flex min-h-0 flex-1 flex-col">
          {shownId !== null && (
            <MatterRecord key={shownId} matterId={shownId} known={shownKnown} phone={phone} onClose={close} />
          )}
        </Modal.Body>
      </Modal.Content>
    </Modal.Root>
  )
}

function MatterRecord({
  matterId,
  known,
  phone,
  onClose,
}: {
  matterId: number
  known: NovedadItem | undefined
  phone: boolean
  onClose: () => void
}) {
  const { data, isError, isFetching, error, refetch } = useNovedad(matterId)
  const notFound = error instanceof ApiError && [400, 404].includes(error.status)
  const matter = notFound ? undefined : (data ?? known)
  const failed = !matter && isError
  const failure = notFound ? 'Este asunto ya no está' : 'No se pudo cargar el asunto'

  return (
    <>
      {/* The dialog's name: only one, outside what fades (Mantine drops it when a second title unmounts). */}
      <Modal.Title className="sr-only">{failed ? failure : (matter?.title ?? 'Cargando asunto')}</Modal.Title>
      <Crossfade swapKey={failed ? 'error' : matter ? 'record' : 'loading'} fill>
        {failed ? (
          <Stack gap="md" p="lg" role="alert">
            <Text component="h2" fz={16} fw={600}>
              {failure}
            </Text>
            <Text size="sm" c="dimmed">
              {notFound
                ? 'Puede que alguien de la oficina lo haya limpiado, o que sea de una sucursal que no ves. Cerrá esta ventana para ver los que siguen pendientes.'
                : 'Hubo un problema al consultarlo. Podés volver a intentarlo.'}
            </Text>
            <Group gap="xs">
              {!notFound && (
                <Button size="sm" disabled={isFetching} onClick={() => void refetch()}>
                  Reintentar
                </Button>
              )}
              <Button size="sm" variant="default" onClick={onClose}>
                Cerrar
              </Button>
            </Group>
          </Stack>
        ) : matter ? (
          <MatterContent matter={matter} phone={phone} />
        ) : (
          <Stack gap="md" p="lg">
            <Skeleton h={24} w={224} radius="md" />
            <Skeleton h={96} radius="md" />
            <Skeleton h={64} radius="md" />
          </Stack>
        )}
      </Crossfade>
    </>
  )
}

function MatterContent({ matter, phone }: { matter: NovedadItem; phone: boolean }) {
  const router = useRouter()
  const setAddress = useSetAddress()
  const { markRead } = useNovedadesActions()
  const link = matterLink(matter)
  const { client } = matter

  // Opened is read, also from a notice or a mail. Once: a failed one is not asked again and again.
  const marked = useRef(false)
  useEffect(() => {
    if (marked.current || matter.readAt) return
    marked.current = true
    markRead(matter)
  }, [matter, markRead])

  return (
    <>
      <Group
        component="header"
        gap="sm"
        align="flex-start"
        wrap="nowrap"
        px="md"
        py="sm"
        pr={48}
        className="shrink-0 border-b border-line-2"
      >
        <ThemeIcon variant="light" size={40} radius="xl">
          <Bell className="size-[18px]" />
        </ThemeIcon>
        <div className="min-w-0">
          <Text component="h2" fz={16} fw={600} lh={1.3} className="break-words">
            {matter.title}
          </Text>
          <Text size="xs" c="dimmed" mt={2}>
            Recibido el <MatterMoment at={matter.createdAt} />
          </Text>
          <MatterBadges matter={matter} />
        </div>
      </Group>

      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
        <Stack gap="lg">
          <section>
            <SectionTitle>Qué pasó</SectionTitle>
            <Paper withBorder radius="md" px="sm" py="xs">
              <Text size="sm" lh={1.6} className="break-words whitespace-pre-wrap text-ink-3">
                {matter.body || MATTER_WITHOUT_TEXT}
              </Text>
            </Paper>
          </section>
          {client && (
            <SimpleGrid cols={2} spacing="xs">
              <Field label="Cliente" value={`${client.firstName} ${client.lastName}`.trim()} />
              <Field label="DNI" value={<span className="font-mono tabular-nums">{client.dni}</span>} />
            </SimpleGrid>
          )}
          <SimpleGrid cols={2} spacing="xs">
            <MatterStatusSelect matter={matter} label="Estado" size="sm" data-help="asunto-abierto-estado" />
            <MatterCategorySelect matter={matter} label="Categoría" size="sm" data-help="asunto-abierto-categoria" />
          </SimpleGrid>
        </Stack>
      </div>

      {(link || client) && (
        <Footer phone={phone}>
          {client && (
            <Button
              variant="default"
              leftSection={<UserRound className="size-4" />}
              // One record open, not one over the other: Back closes the file.
              onClick={() => setAddress({ novedad: null, cliente: String(client.id) })}
            >
              Ver ficha
            </Button>
          )}
          {link && (
            <Button data-help="asunto-ver-chat" onClick={() => router.push(link.href)}>
              {link.label}
            </Button>
          )}
        </Footer>
      )}
    </>
  )
}

/** On a phone the buttons share the row, at a finger's size. */
function Footer({ phone, children }: { phone: boolean; children: ReactNode }) {
  return (
    <Group justify="flex-end" gap="xs" px="md" py="sm" grow={phone} className="shrink-0 border-t border-line-2">
      {children}
    </Group>
  )
}
