'use client'

import { useEffect, useRef } from 'react'
import Link from 'next/link'
import { ChartBarIcon } from '@heroicons/react/20/solid'
import { useAssistantChat } from '../context/assistant-context'
import { AssistantConversation } from './assistant-conversation'
import { DashboardHome } from './dashboard-home'

/**
 * Inicio: the AI assistant, full screen, like the home of the apps people
 * already use (Shopify, ElevenLabs). The same conversation as the side panel:
 * while it is here, the top bar's button and ⌘K write in this box instead.
 * The numbers live in Métricas. Where there is no assistant (no plan has it, the
 * person's plan or role does not include it, the Developer, an Owner without a
 * principal), Inicio stays the numbers.
 */
export function AssistantHome() {
  const chat = useAssistantChat()
  const showChat = !!chat && chat.plan.included
  // Until the plan's functions are known, nothing: neither the numbers nor the chat flash in and out.
  if (chat && !chat.plan.known) return null
  return showChat ? <HomeChat chat={chat} /> : <DashboardHome />
}

function HomeChat({ chat }: { chat: NonNullable<ReturnType<typeof useAssistantChat>> }) {
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const { registerInline } = chat

  // While Inicio is on screen the launchers write here (see AssistantProvider).
  useEffect(
    () =>
      registerInline(() => {
        const input = inputRef.current
        if (!input) return
        input.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
        input.focus()
      }),
    [registerInline],
  )

  return (
    <AssistantConversation
      variant="page"
      assistant={chat.assistant}
      plan={chat.plan}
      route={chat.route}
      screen={chat.screen}
      record={chat.record}
      active
      onNavigate={() => undefined}
      inputRef={inputRef}
      draft={chat.draft}
      onDraftChange={chat.setDraft}
      pageFooter={
        <Link
          href="/admin/metricas"
          data-help="inicio-metricas"
          className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[12.5px] text-faint transition-colors hover:bg-secondary hover:text-ink-2"
        >
          <ChartBarIcon className="size-4" />
          Ver las métricas de la oficina
        </Link>
      }
    />
  )
}
