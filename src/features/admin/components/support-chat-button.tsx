'use client'

import { Headset } from 'lucide-react'
import { Button, Tooltip } from '@mantine/core'
import { useSupportChat } from '../context/support-chat-context'

/**
 * Opens the support chat: in the top bar, next to the assistant, or the icon alone (`compact`) in Whatsapp, which has a
 * header of its own. A dot says there is an answer to read.
 */
export function SupportChatButton({ compact = false }: { compact?: boolean }) {
  const { available, unread, openHome } = useSupportChat()
  if (!available) return null
  const label = unread ? 'Soporte: tenés una respuesta' : 'Pedir ayuda a soporte'

  if (compact) {
    return (
      <button
        type="button"
        data-help="soporte-abrir"
        onClick={openHome}
        aria-label={label}
        title={label}
        className="relative shrink-0 rounded-full p-2 text-(--wa-icon) outline-none hover:bg-(--wa-tint)"
      >
        <Headset className="size-5" />
        {unread && (
          <span className="absolute top-1 right-1 size-2.5 rounded-full bg-ember ring-2 ring-(--wa-surface)" />
        )}
      </button>
    )
  }

  return (
    <Tooltip label={label} classNames={{ tooltip: unread ? undefined : 'md:hidden' }}>
      <Button
        type="button"
        data-help="soporte-abrir"
        onClick={openHome}
        aria-label={label}
        variant="default"
        size="sm"
        radius="xl"
        px={10}
        fw={500}
        leftSection={
          <span className="relative">
            <Headset className="size-4" />
            {unread && (
              <span className="absolute -top-1 -right-1 size-2 rounded-full bg-ember ring-2 ring-background" />
            )}
          </span>
        }
        classNames={{ section: 'max-md:m-0' }}
        className="shrink-0 text-[12.5px] text-ink-3 hover:text-ember-2"
      >
        <span className="hidden md:inline">Soporte</span>
      </Button>
    </Tooltip>
  )
}
