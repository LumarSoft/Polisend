'use client'

import { useEffect, useEffectEvent, useState } from 'react'
import { Loader2, MoreVertical, Search, SquarePen, Trash2 } from 'lucide-react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { inboxService } from '@/services/inbox.service'
import { useAuth } from '../context/auth-context'
import { Button } from '@/components/ui/button'
import { SidebarTrigger } from '@/components/ui/sidebar'
import { WhatsAppIcon } from '@/components/ui/brand-icons'
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogCancel,
} from '@/components/ui/alert-dialog'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { cn } from '@/lib/utils'
import { useDebouncedValue } from '@/hooks/use-debounced-value'
import { useInboxConversations } from '../hooks/use-inbox-conversations'
import { useUnsentChats } from '../hooks/use-inbox-outbox'
import { Crossfade } from './crossfade'
import { InboxList } from './inbox-list'
import { InboxLoadError } from './inbox-load-error'
import { InboxThread } from './inbox-thread'
import { ChatStartDialog } from './chat-start-dialog'
import { AseguradoSheet } from './asegurado-sheet'
import { ScopeFilter } from './scope-filter'
import { NetworkFilter } from './network-filter'
import { RequirePrincipal } from './require-principal'
import { useScopeFilterState } from '../hooks/use-scope-filter-state'
import { useTenantQueriesEnabled } from '../hooks/use-tenant-queries'
import { useRole } from '../hooks/use-role'
import { useActingPrincipal } from '../context/acting-principal-context'
import type { InboxConversation } from '@/types/api/inbox'
import { contactDisplayName } from '../lib/inbox-contact'
import { onGoToChat } from '../lib/open-chat'
import { choice } from '../lib/address-params'
import { setUrlParams } from '../lib/panel-history'
import { useAddressFilters, useAddressRecord } from '../hooks/use-address'
import { useBackLayer } from '../hooks/use-back-layer'
import { useIsPhone } from '../hooks/use-is-phone'
import { AssistantLauncher } from './assistant-launcher'
import { SupportChatButton } from './support-chat-button'
import { useAssistantRecord } from '../context/assistant-context'

type InboxFilter = 'all' | 'unread' | 'pending' | 'taken'

const FILTERS: { key: InboxFilter; label: string; help?: string }[] = [
  { key: 'all', label: 'Todos' },
  { key: 'unread', label: 'No leídos', help: 'chat-no-leidos' },
  { key: 'pending', label: 'Pendientes' },
  { key: 'taken', label: 'Tomados' },
]

const ADDRESS_FILTERS = {
  filter: choice(
    'estado',
    FILTERS.map(option => option.key),
    'all',
  ),
}

function matchesFilter(conv: InboxConversation, filter: InboxFilter): boolean {
  if (filter === 'unread') return conv.unreadCount > 0
  if (filter === 'pending') return conv.status === 'pending'
  if (filter === 'taken') return conv.botPaused || !!conv.numberBotDisabled
  return true
}

function InboxListSkeleton() {
  return (
    <ul>
      {Array.from({ length: 8 }).map((_, i) => (
        <li key={i} className="flex h-[72px] items-center gap-[15px] px-3">
          <div className="size-[49px] shrink-0 animate-pulse rounded-full bg-(--wa-panel)" />
          <div className="min-w-0 flex-1 space-y-2.5">
            <div className="h-3 w-1/2 animate-pulse rounded bg-(--wa-panel)" />
            <div className="h-2.5 w-3/4 animate-pulse rounded bg-(--wa-panel)" />
          </div>
        </li>
      ))}
    </ul>
  )
}

export function InboxView() {
  const { token } = useAuth()
  const queryClient = useQueryClient()
  const [deleteTarget, setDeleteTarget] = useState<InboxConversation | 'all' | null>(null)
  // A Novedad links here with ?conversation=123 to open that chat.
  const { id: selectedId, open: openChat, close: clearSelection } = useAddressRecord('conversation')
  useAssistantRecord(selectedId !== null ? { kind: 'chat', id: selectedId } : null, { overlay: false })
  // On a phone the chat covers the list, so Back goes to the list. Next to it, picking one after another leaves no trail.
  const phone = useIsPhone()
  const selectConversation = (id: number) => (phone ? openChat(id) : setUrlParams({ conversation: String(id) }))
  useBackLayer(phone && selectedId !== null, clearSelection, { ownStep: false })
  const client = useAddressRecord('cliente')
  const [startingChat, setStartingChat] = useState(false)
  const [searchInput, setSearchInput] = useState('')
  const [{ filter }, setFilters] = useAddressFilters(ADDRESS_FILTERS)
  // Opens on the office line for a SuperAdmin; see useScopeFilterState.
  const [scope, setScope] = useScopeFilterState()
  const search = useDebouncedValue(searchInput, 350)

  // An Owner works one principal at a time: its Zona › Principal › Productor sits under the header, and nothing loads
  // while a zone change left it without a principal.
  const { isOwnerSession } = useActingPrincipal()
  const tenantEnabled = useTenantQueriesEnabled()
  const {
    data: loaded,
    isLoading,
    isError,
    isFetching,
    isPlaceholderData,
    refetch,
  } = useInboxConversations(undefined, search, scope, tenantEnabled)
  const conversations = loaded ?? []
  // «Ver chat» of a notice about another chat: one the filter or the search leaves out would not open.
  const goToChat = useEffectEvent((id: number) => {
    selectConversation(id)
    if (conversations.some(c => c.id === id)) return
    setSearchInput('')
    setScope({})
  })
  useEffect(() => onGoToChat(id => goToChat(id)), [])
  // Emptying the whole inbox is the SuperAdmin's (or the Owner's acting in the organization): the API refuses anyone else.
  const { canManageOrg } = useRole()

  const deletion = useMutation({
    mutationFn: (target: InboxConversation | 'all') =>
      inboxService.deleteConversations(token as string, target === 'all' ? undefined : target.id),
    onSuccess: async (result, target) => {
      if (target === 'all' || target.id === selectedId) clearSelection()
      queryClient.removeQueries({
        predicate: query =>
          query.queryKey[0] === 'admin' &&
          query.queryKey[1] === 'inbox' &&
          query.queryKey[3] === 'messages' &&
          (target === 'all' || query.queryKey[2] === target.id),
      })
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['admin', 'inbox'] }),
        queryClient.invalidateQueries({ queryKey: ['admin', 'novedades'] }),
      ])
      setDeleteTarget(null)
      toast.success(`${result.deletedCount} ${result.deletedCount === 1 ? 'chat borrado' : 'chats borrados'}`)
    },
    onError: () => toast.error('No se pudieron borrar los chats. Intentá nuevamente.'),
  })

  const closeDeletion = () => {
    if (!deletion.isPending) setDeleteTarget(null)
  }
  useBackLayer(deleteTarget !== null, closeDeletion)

  const unsentChats = useUnsentChats()
  const filtered = conversations.filter(c => matchesFilter(c, filter))
  const selected = conversations.find(c => c.id === selectedId) ?? null
  // A link to a chat, before the list it comes in has loaded.
  const opening = selectedId !== null && isLoading

  const counts: Record<InboxFilter, number> = {
    all: 0,
    unread: conversations.filter(c => c.unreadCount > 0).length,
    pending: conversations.filter(c => c.status === 'pending').length,
    taken: conversations.filter(c => c.botPaused || !!c.numberBotDisabled).length,
  }

  if (isOwnerSession && !tenantEnabled) {
    return (
      <div className="flex h-svh flex-col overflow-hidden bg-background">
        {/* Whatsapp has no top bar of its own: the menu button has to stay reachable. */}
        <div className="flex h-14 shrink-0 items-center gap-2 border-b border-line px-4">
          <SidebarTrigger className="-ml-1 text-muted-foreground" />
          <span className="font-display text-[14.5px] tracking-[-0.01em] text-ink">Whatsapp</span>
        </div>
        <div className="flex-1 overflow-y-auto">
          <RequirePrincipal>{null}</RequirePrincipal>
        </div>
      </div>
    )
  }

  return (
    <div className="wa flex h-svh overflow-hidden bg-(--wa-surface)">
      {/* Chat list */}
      <aside
        className={cn(
          'w-full flex-col bg-(--wa-surface) md:flex md:w-[30%] md:min-w-[360px] md:max-w-[440px]',
          selectedId ? 'hidden' : 'flex',
        )}
      >
        <div className="flex h-[59px] shrink-0 items-center gap-2 pl-3 pr-3">
          <SidebarTrigger className="text-(--wa-icon) hover:bg-(--wa-tint)" />
          <h2 className="text-[22px] font-bold text-(--wa-text)">Chats</h2>
          <div className="ml-auto flex min-w-0 items-center gap-1">
            <button
              type="button"
              data-help="chat-nuevo"
              onClick={() => setStartingChat(true)}
              aria-label="Nuevo chat"
              title="Nuevo chat"
              className="shrink-0 rounded-full p-2 text-(--wa-icon) outline-none hover:bg-(--wa-tint)"
            >
              <SquarePen className="size-5" />
            </button>
            <SupportChatButton compact />
            <AssistantLauncher compact />
            <ScopeFilter
              value={scope}
              onChange={setScope}
              allLabel="Todos los números"
              fill={false}
              numbersOnly={isOwnerSession}
              className={cn(
                '!h-8 min-w-0 max-w-[180px] cursor-pointer truncate !rounded-full !border-0 !px-3 !text-[13px] outline-none',
                scope.phoneNumberId != null || scope.producerCodeId != null
                  ? '!bg-(--wa-green-soft) !text-(--wa-green-dark)'
                  : '!bg-(--wa-panel) !text-(--wa-text-2)',
              )}
            />
            {canManageOrg && (
              <DropdownMenu>
                <DropdownMenuTrigger
                  aria-label="Más opciones"
                  className="ml-auto rounded-full p-2 text-(--wa-icon) outline-none hover:bg-(--wa-tint) data-[state=open]:bg-(--wa-tint-strong) [:is(select)+&]:ml-0"
                >
                  <MoreVertical className="size-5" />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="wa w-auto min-w-52">
                  <DropdownMenuItem variant="destructive" onSelect={() => setDeleteTarget('all')}>
                    <Trash2 className="size-4" /> Borrar todos los chats
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </div>
        </div>

        <div className="space-y-2 px-3 pb-2">
          {isOwnerSession && (
            <NetworkFilter
              producerCodeId={scope.producerCodeId ?? null}
              onProducerCodeChange={id => setScope(id !== null ? { producerCodeId: id } : {})}
              className="gap-1.5 [&>button]:h-8 [&>button]:min-w-0 [&>button]:flex-1 [&>button]:basis-[150px] [&>button]:rounded-full"
            />
          )}
          <label className="flex h-[35px] items-center gap-3 rounded-lg bg-(--wa-panel) px-3 focus-within:bg-(--wa-surface) focus-within:ring-2 focus-within:ring-(--wa-green)">
            <Search className="size-4 shrink-0 text-(--wa-icon)" />
            <input
              value={searchInput}
              onChange={e => setSearchInput(e.target.value)}
              placeholder="Buscar por nombre, DNI o teléfono"
              className="min-w-0 flex-1 bg-transparent text-[15px] text-(--wa-text) outline-none placeholder:text-(--wa-text-2)"
            />
          </label>

          <div className="flex gap-1 overflow-x-auto pb-1 pt-1 [scrollbar-width:none]">
            {FILTERS.map(f => (
              <button
                key={f.key}
                type="button"
                data-help={f.help}
                onClick={() => setFilters({ filter: f.key })}
                className={cn(
                  'flex h-8 shrink-0 items-center gap-1 rounded-full px-2 text-[13.5px] transition-colors',
                  filter === f.key
                    ? 'bg-(--wa-green-soft) text-(--wa-green-dark)'
                    : 'bg-(--wa-panel) text-(--wa-text-2) hover:bg-(--wa-chip-hover)',
                )}
              >
                {f.label}
                {counts[f.key] > 0 && <span className="text-[11.5px] tabular-nums">{counts[f.key]}</span>}
              </button>
            ))}
          </div>
        </div>

        <Crossfade swapKey={isLoading ? 'loading' : loaded === undefined ? 'error' : 'ready'} fill>
          <div className={cn('min-h-0 flex-1 overflow-y-auto transition-opacity', isPlaceholderData && 'opacity-60')}>
            {isError && (
              <InboxLoadError
                subject="los chats"
                stale={loaded !== undefined}
                retrying={isFetching}
                onRetry={() => void refetch()}
              />
            )}
            {isLoading ? (
              <InboxListSkeleton />
            ) : isError && loaded === undefined ? null : (
              <InboxList
                conversations={filtered}
                unsentChats={unsentChats}
                selectedId={selectedId}
                onSelect={selectConversation}
                onDelete={setDeleteTarget}
              />
            )}
          </div>
        </Crossfade>
      </aside>

      {/* Conversation */}
      <main className={cn('min-w-0 flex-1 flex-col md:flex', selectedId ? 'flex' : 'hidden')}>
        {/* Opening a chat fades from the one before (or from the welcome) to it; its polls and new messages do not. */}
        <Crossfade
          swapKey={selected ? `chat-${selected.id}` : opening ? 'opening' : selectedId ? 'missing' : 'none'}
          fill
        >
          {selected ? (
            <InboxThread conversation={selected} onOpenClient={client.open} onBack={clearSelection} />
          ) : (
            <div
              className={cn(
                'flex flex-1 flex-col items-center justify-center gap-5 border-l border-(--wa-line) bg-(--wa-panel) px-6 text-center',
                // On a phone the list takes the whole screen: the welcome would only show as the chat opens over it.
                !selectedId && 'max-md:hidden',
              )}
            >
              <WhatsAppIcon className="size-24 text-(--wa-unread)" />
              {opening ? null : selectedId ? (
                <div className="max-w-md">
                  <p className="text-[28px] font-light text-(--wa-text)">No encontramos ese chat</p>
                  <p className="mt-3 text-[14px] leading-5 text-(--wa-text-2)">
                    Puede estar cerrado o fuera de los filtros actuales. Elegí un chat de la lista.
                  </p>
                </div>
              ) : (
                <div className="max-w-md">
                  <p className="text-[32px] font-light text-(--wa-text)">Whatsapp</p>
                  <p className="mt-3 text-[14px] leading-5 text-(--wa-text-2)">
                    Elegí un chat de la lista para ver la conversación completa y responderle al cliente.
                  </p>
                </div>
              )}
            </div>
          )}
        </Crossfade>
      </main>

      <AlertDialog open={deleteTarget !== null} onOpenChange={open => !open && closeDeletion()}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {deleteTarget === 'all' ? '¿Borrar todos los chats?' : '¿Borrar este chat?'}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {deleteTarget === 'all'
                ? 'Se borrarán todas las conversaciones a las que tenés acceso, incluidas las cerradas y las que no aparecen con los filtros actuales.'
                : `Se borrará la conversación de ${deleteTarget ? contactDisplayName(deleteTarget) : ''}.`}{' '}
              Se eliminarán sus mensajes y se reiniciará el bot para esos chats. Los clientes, pólizas, cotizaciones y
              siniestros se conservan. Esta acción no se puede deshacer desde el panel.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deletion.isPending}>Cancelar</AlertDialogCancel>
            <Button
              variant="destructive"
              disabled={deletion.isPending || deleteTarget === null}
              onClick={() => {
                if (deleteTarget) deletion.mutate(deleteTarget)
              }}
            >
              {deletion.isPending && <Loader2 className="size-4 animate-spin" />}
              {deleteTarget === 'all' ? 'Sí, borrar todos' : 'Sí, borrar chat'}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AseguradoSheet clientId={client.id} onClose={client.close} />

      {startingChat && (
        <ChatStartDialog
          onClose={() => setStartingChat(false)}
          onStarted={id => {
            setStartingChat(false)
            selectConversation(id)
          }}
        />
      )}
    </div>
  )
}
