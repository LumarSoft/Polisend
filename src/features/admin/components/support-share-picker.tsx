'use client'

import { useState } from 'react'
import { ChevronRight, FileText, Loader2, Search, ShieldAlert, ShieldCheck, X, type LucideIcon } from 'lucide-react'
import { ActionIcon, Button, Group, Paper, Text, TextInput } from '@mantine/core'
import { WhatsAppIcon } from '@/components/ui/brand-icons'
import { cn } from '@/lib/utils'
import { useDebouncedValue } from '@/hooks/use-debounced-value'
import type { SupportShareInput, SupportShareKind } from '@/types/api/support-cases'
import { useShareOptions } from '../hooks/use-support-cases'
import { useTenantQueriesEnabled } from '../hooks/use-tenant-queries'
import { isSameShare, SHARE_KIND_LABEL, type PickedShare, type SupportPickList } from '../lib/support-cases'

const LISTS: { value: SupportPickList; label: string; search: string }[] = [
  { value: 'chats', label: 'Chats', search: 'Nombre, DNI o teléfono' },
  { value: 'solicitudes', label: 'Solicitudes', search: 'Nombre, teléfono o e-mail' },
  { value: 'asegurados', label: 'Asegurados', search: 'Nombre, DNI, e-mail o patente' },
  { value: 'siniestros', label: 'Siniestros', search: 'Nombre, DNI, patente o certificado' },
]

const ICONS: Record<SupportShareKind, LucideIcon | typeof WhatsAppIcon> = {
  CHAT: WhatsAppIcon,
  LEAD: FileText,
  QUOTE_REQUEST: FileText,
  CLIENT: ShieldCheck,
  CLAIM: ShieldAlert,
}

export function ShareIcon({ kind, className }: { kind: SupportShareKind; className?: string }) {
  const Icon = ICONS[kind]
  return <Icon className={cn('size-4 shrink-0', className)} />
}

/** Something support may see, with the way to take it back. */
export function ShareChip({
  share,
  onRemove,
  removeLabel = 'Que soporte deje de verlo',
  removing = false,
}: {
  share: { kind: SupportShareKind; label: string }
  onRemove: () => void
  removeLabel?: string
  removing?: boolean
}) {
  return (
    <span className="flex max-w-full items-center gap-1.5 rounded-lg border border-ember-ring bg-ember-soft py-0.5 pr-0.5 pl-2 text-[12.5px] text-ink-2">
      <ShareIcon kind={share.kind} className="size-3.5 text-ember-2" />
      <span className="min-w-0 truncate" title={`${SHARE_KIND_LABEL[share.kind]}: ${share.label}`}>
        {share.label}
      </span>
      <ActionIcon
        variant="subtle"
        color="gray"
        size={26}
        className="touch:size-[36px]"
        loading={removing}
        onClick={onRemove}
        title={removeLabel}
        aria-label={`${removeLabel}: ${share.label}`}
      >
        <X className="size-3.5" />
      </ActionIcon>
    </span>
  )
}

/** Picks one thing of the person's own panel for support to see. */
export function SupportSharePicker({
  start,
  chosen,
  onPick,
  onClose,
  picking = false,
}: {
  /** The list it opens on, from the topic. */
  start: SupportPickList
  chosen: readonly SupportShareInput[]
  onPick: (share: PickedShare) => void
  onClose: () => void
  picking?: boolean
}) {
  const canPick = useTenantQueriesEnabled()
  const [list, setList] = useState(start)

  return (
    <Paper withBorder radius="md" p="sm" className="flex min-h-0 flex-col gap-2.5">
      <Group justify="space-between" wrap="nowrap" gap="xs">
        <Text size="sm" fw={600}>
          ¿Qué querés mostrar?
        </Text>
        <ActionIcon
          variant="subtle"
          color="gray"
          className="touch:size-[44px]"
          onClick={onClose}
          aria-label="No mostrar nada"
        >
          <X className="size-4" />
        </ActionIcon>
      </Group>
      {canPick ? (
        <>
          <Group gap={6}>
            {LISTS.map(option => (
              <Button
                key={option.value}
                size="compact-sm"
                fw={500}
                variant={list === option.value ? 'light' : 'default'}
                aria-pressed={list === option.value}
                className="touch:h-[40px]"
                onClick={() => setList(option.value)}
              >
                {option.label}
              </Button>
            ))}
          </Group>
          <PickList key={list} list={list} chosen={chosen} onPick={onPick} picking={picking} />
        </>
      ) : (
        <Text size="sm" c="dimmed">
          Elegí un principal arriba para mostrar algo suyo.
        </Text>
      )}
    </Paper>
  )
}

function PickList({
  list,
  chosen,
  onPick,
  picking,
}: {
  list: SupportPickList
  chosen: readonly SupportShareInput[]
  onPick: (share: PickedShare) => void
  picking: boolean
}) {
  const [typed, setTyped] = useState('')
  const search = useDebouncedValue(typed.trim(), 300)
  const { data: options, isLoading, isError, refetch, isPlaceholderData } = useShareOptions(list, search)

  return (
    <>
      <TextInput
        size="sm"
        value={typed}
        onChange={event => setTyped(event.target.value)}
        placeholder={LISTS.find(option => option.value === list)?.search}
        aria-label="Buscar qué mostrar"
        leftSection={<Search className="size-3.5" />}
        classNames={{ input: 'touch:h-[44px] touch:text-[16px]' }}
      />
      {isLoading && (
        <div className="flex justify-center py-4" role="status" aria-label="Buscando">
          <Loader2 className="size-4 animate-spin text-faint" />
        </div>
      )}
      {isError && (
        <Text size="sm" c="dimmed" role="alert">
          No se pudo cargar la lista.{' '}
          <button type="button" onClick={() => void refetch()} className="font-medium text-ember-2 underline">
            Reintentar
          </button>
        </Text>
      )}
      {options?.length === 0 && (
        <Text size="sm" c="dimmed">
          No hay resultados.
        </Text>
      )}
      {options && options.length > 0 && (
        <ul className={cn('-mx-1 max-h-[232px] overflow-y-auto transition-opacity', isPlaceholderData && 'opacity-60')}>
          {options.map(({ detail, ...option }) => {
            const already = chosen.some(share => isSameShare(share, option))
            return (
              <li key={`${option.kind}-${option.refId}`}>
                <button
                  type="button"
                  disabled={already || picking}
                  onClick={() => onPick(option)}
                  className="flex w-full items-center gap-2.5 rounded-md px-2 py-1.5 text-left transition-colors hover:bg-accent disabled:opacity-60 touch:min-h-[48px]"
                >
                  <ShareIcon kind={option.kind} className="text-faint" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13.5px] font-medium text-ink">{option.label}</span>
                    <span className="block truncate text-[12px] text-faint">{detail}</span>
                  </span>
                  {already ? (
                    <span className="shrink-0 text-[12px] text-faint">Ya lo ve</span>
                  ) : (
                    <ChevronRight className="size-4 shrink-0 text-faint" />
                  )}
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </>
  )
}
