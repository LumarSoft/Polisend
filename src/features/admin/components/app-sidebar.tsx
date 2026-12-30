'use client'

import {
  Suspense,
  useMemo,
  useState,
  useSyncExternalStore,
  type ComponentType,
  type ReactNode,
  type SVGProps,
} from 'react'
import Link from 'next/link'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { motion, useReducedMotion } from 'framer-motion'
import {
  AdjustmentsHorizontalIcon,
  ArrowPathIcon,
  ArrowRightStartOnRectangleIcon,
  ArrowTrendingUpIcon,
  BellIcon,
  BuildingOffice2Icon,
  CalculatorIcon,
  ChatBubbleLeftRightIcon,
  CheckCircleIcon,
  ChevronRightIcon,
  ChevronUpDownIcon,
  ClockIcon,
  Cog6ToothIcon,
  CreditCardIcon,
  DocumentDuplicateIcon,
  DocumentTextIcon,
  ExclamationTriangleIcon,
  GlobeAltIcon,
  HomeIcon,
  LifebuoyIcon,
  MapIcon,
  MegaphoneIcon,
  PhoneIcon,
  ReceiptRefundIcon,
  RectangleStackIcon,
  ScaleIcon,
  ShieldCheckIcon,
  SignalIcon,
  SparklesIcon,
  Squares2X2Icon,
  SquaresPlusIcon,
  SwatchIcon,
  UserCircleIcon,
  UserMinusIcon,
  UsersIcon,
  WalletIcon,
  ChartPieIcon,
} from '@heroicons/react/20/solid'
import { Avatar, Menu, Tooltip, UnstyledButton } from '@mantine/core'
import { Sidebar, SidebarContent, SidebarFooter, SidebarHeader, useSidebar } from '@/components/ui/sidebar'
import { cn } from '@/lib/utils'
import { useAuth } from '../context/auth-context'
import { usePanelBrand } from '../hooks/use-panel-brand'
import { OrgMark } from './org-mark'
import { useBackLayer } from '../hooks/use-back-layer'
import { useProfile } from '../hooks/use-profile'
import { useNovedadesStats } from '../hooks/use-novedades-stats'
import { useInboxConversations } from '../hooks/use-inbox-conversations'
import { useInboxMessageSound } from '../hooks/use-inbox-message-sound'
import { useAppReplyNotice } from '../hooks/use-app-reply-notice'
import { useNewSolicitudesCount } from '../hooks/use-solicitudes'
import { useImprovementsUnseenCount } from '../hooks/use-improvements'
import { usePlatformSupportUnread } from '../hooks/use-platform-support'
import { useNewProposalsCount } from '../hooks/use-proposals'
import { useTaskStats } from '../hooks/use-tasks'
import { useIntegrationStatus } from '../hooks/use-integration-status'
import { failingNames } from '../lib/integration-status'
import { CAMPAIGN_PAGES, campaignHref } from '../lib/campaign-pages'
import { panelHistory } from '../lib/panel-history'
import { ALSO_PARTNER_LABEL, ROLES, roleLabel } from '../lib/roles'
import { useActingPrincipal } from '../context/acting-principal-context'
import { useRole } from '../hooks/use-role'
import { useTenantQueriesEnabled } from '../hooks/use-tenant-queries'
import { AppearanceDialog } from './appearance-dialog'
import { Magnified, MagnifyColumn, useMagnify } from './magnify'
import { OWNER_HIDDEN_PATHS, OWNER_NETWORK_PATHS, matchesPath } from '../lib/panel-areas'
import { SidebarUsage } from './sidebar-usage'
import { DemoTourButton } from '../demo-tour/demo-tour-button'

/** Heroicons' 20 px solid set (MIT): drawn at 16 px in the menu. */
type NavIcon = ComponentType<SVGProps<SVGSVGElement>>

interface NavItem {
  label: string
  /** May carry a query (`?tab=`): the item is then active only on that tab. */
  href: string
  icon: NavIcon
  /** Only for whoever manages the principal (SuperAdmin, or an Owner inside it). */
  manageOnly?: boolean
  /** With a `?tab=` href: the item is also active when the screen opens without a tab. */
  defaultTab?: boolean
  /** Its `data-help` anchor, for a step-by-step guide to point at it. */
  help?: string
}

/** A block of the menu that opens and closes; closed, it still shows its pending count. */
interface NavGroup {
  key: string
  label: string
  items: NavItem[]
}

type NavEntry = NavItem | NavGroup

/**
 * A labelled part of the menu. The Owner has two ("Mi red" and its acting principal), and so does a SuperAdmin that is
 * also the partner (its organization and "Plataforma"); everyone else, one.
 */
interface NavSection {
  key: string
  label: string
  entries: NavEntry[]
}

const isGroup = (entry: NavEntry): entry is NavGroup => 'items' in entry

const USERS_HREF = '/admin/usuarios'

/** The campaigns' icons in the menu, by the last part of their address. */
const CAMPAIGN_ICONS: Record<string, NavIcon> = {
  'mejora-de-coberturas': ArrowTrendingUpIcon,
  'cotizaciones-sin-cerrar': ClockIcon,
  renovaciones: ArrowPathIcon,
  'bajas-y-anulaciones': UserMinusIcon,
  'venta-cruzada': SquaresPlusIcon,
}

/** The office's menu: SuperAdmin, Admin, and an Owner inside its acting principal. What it uses every day goes first. */
const PRINCIPAL_NAV: NavEntry[] = [
  // Inicio is the assistant; the numbers it had live in Métricas (8/12/2026).
  { label: 'Inicio', href: '/admin', icon: HomeIcon },
  { label: 'Métricas', href: '/admin/metricas', icon: ChartPieIcon, help: 'menu-metricas' },
  { label: 'Asuntos pendientes', href: '/admin/novedades', icon: BellIcon },
  { label: 'Whatsapp', href: '/admin/inbox', icon: ChatBubbleLeftRightIcon },
  { label: 'Tareas', href: '/admin/tareas', icon: CheckCircleIcon },
  {
    key: 'cartera',
    label: 'Cartera',
    items: [
      { label: 'Asegurados', href: '/admin/asegurados', icon: ShieldCheckIcon },
      { label: 'Solicitudes', href: '/admin/solicitudes', icon: DocumentTextIcon },
      { label: 'Siniestros', href: '/admin/siniestros', icon: ExclamationTriangleIcon },
      { label: 'Cobranzas', href: '/admin/cobranzas', icon: WalletIcon },
      { label: 'Rechazos', href: '/admin/rechazos', icon: ReceiptRefundIcon },
    ],
  },
  // Each campaign has its own page.
  {
    key: 'campanas',
    label: 'Campañas',
    items: CAMPAIGN_PAGES.map(page => ({
      label: page.label,
      href: campaignHref(page),
      icon: CAMPAIGN_ICONS[page.slug] ?? MegaphoneIcon,
    })),
  },
  {
    key: 'administracion',
    label: 'Administración',
    items: [
      // Admins see each number's messages; managing numbers stays with the SuperAdmin.
      { label: 'Números', href: '/admin/numeros', icon: PhoneIcon },
      { label: 'Usuarios', href: USERS_HREF, icon: UsersIcon, manageOnly: true },
      // Each number's plan and month, in messages.
      { label: 'Facturación', href: '/admin/facturacion', icon: CreditCardIcon },
      { label: 'Configuración', href: '/admin/configuracion', icon: Cog6ToothIcon },
    ],
  },
  {
    key: 'ayuda',
    label: 'Ayuda',
    items: [
      { label: 'Mejoras', href: '/admin/mejoras', icon: SparklesIcon },
      // How Triunfo, InfoAuto and the WhatsApp numbers are answering.
      { label: 'Status', href: '/admin/status', icon: SignalIcon },
    ],
  },
]

/** The offices' support chat, answered by the Developer and its partner. */
const SUPPORT_ITEM: NavItem = { label: 'Soporte', href: '/admin/soporte', icon: LifebuoyIcon }

/** The Developer's menu: the platform, never a cartera (see DEVELOPER_PATHS). */
const DEVELOPER_NAV: NavEntry[] = [
  { label: 'Organizaciones', href: '/admin/organizaciones', icon: BuildingOffice2Icon },
  { label: 'Owners y zonas', href: '/admin/owners', icon: MapIcon },
  { label: 'Usuarios', href: USERS_HREF, icon: UsersIcon },
  {
    key: 'facturacion',
    label: 'Facturación',
    items: [
      { label: 'Costos reales', href: '/admin/facturacion?tab=costos', icon: ScaleIcon, defaultTab: true },
      { label: 'Tablero', href: '/admin/facturacion?tab=tablero', icon: Squares2X2Icon },
      { label: 'Liquidación', href: '/admin/facturacion?tab=liquidacion', icon: CalculatorIcon },
      { label: 'Proyección', href: '/admin/facturacion?tab=proyeccion', icon: ArrowTrendingUpIcon },
      { label: 'Planes', href: '/admin/facturacion?tab=planes', icon: RectangleStackIcon },
    ],
  },
  // What each plan, and each role, can use.
  { label: 'Funciones por plan', href: '/admin/funciones', icon: AdjustmentsHorizontalIcon },
  // Every organization's Meta templates, account by account.
  { label: 'Plantillas', href: '/admin/plantillas', icon: DocumentDuplicateIcon },
  {
    key: 'ayuda',
    label: 'Ayuda',
    items: [
      SUPPORT_ITEM,
      { label: 'Mejoras', href: '/admin/mejoras', icon: SparklesIcon },
      { label: 'Status', href: '/admin/status', icon: SignalIcon },
    ],
  },
  { label: 'Mi cuenta', href: '/admin/cuenta', icon: UserCircleIcon },
]

/** The menu of Lumar's partner (Nico): the platform's Facturación, Soporte and its own account (see PARTNER_PATHS). */
const PARTNER_NAV: NavEntry[] = [
  {
    key: 'facturacion',
    label: 'Facturación',
    items: [
      { label: 'Tablero', href: '/admin/facturacion?tab=tablero', icon: Squares2X2Icon, defaultTab: true },
      { label: 'Liquidación', href: '/admin/facturacion?tab=liquidacion', icon: CalculatorIcon },
      { label: 'Planes', href: '/admin/facturacion?tab=planes', icon: RectangleStackIcon },
    ],
  },
  { key: 'ayuda', label: 'Ayuda', items: [SUPPORT_ITEM] },
  { label: 'Mi cuenta', href: '/admin/cuenta', icon: UserCircleIcon },
]

/**
 * What a SuperAdmin that is also the partner has besides its organization's menu: the same as PARTNER_NAV, with the
 * platform's Facturación at an address of its own (`/admin/facturacion` is its organization's).
 */
const PLATFORM_NAV: NavEntry[] = [
  {
    key: 'facturacion-plataforma',
    label: 'Facturación',
    items: [
      { label: 'Tablero', href: '/admin/plataforma?tab=tablero', icon: Squares2X2Icon, defaultTab: true },
      { label: 'Liquidación', href: '/admin/plataforma?tab=liquidacion', icon: CalculatorIcon },
      { label: 'Planes', href: '/admin/plataforma?tab=planes', icon: RectangleStackIcon },
    ],
  },
  SUPPORT_ITEM,
]

/**
 * The Owner's network: the whole of it, whatever principal is active. Its Facturación is the network's tokens with
 * every zone, principal and productor (what "Consumo de la red" showed), and its Configuración is global.
 */
const OWNER_NETWORK_NAV: NavEntry[] = [
  { label: 'Mi red', href: '/admin/red', icon: GlobeAltIcon },
  { label: 'Usuarios', href: USERS_HREF, icon: UsersIcon },
  {
    key: 'administracion-red',
    label: 'Administración',
    items: [
      { label: 'Facturación', href: '/admin/facturacion', icon: CreditCardIcon },
      { label: 'Configuración', href: '/admin/configuracion', icon: Cog6ToothIcon },
    ],
  },
]

/** Keeps the entries `keep` allows; a group left empty goes too. */
function filterNav(entries: NavEntry[], keep: (item: NavItem) => boolean): NavEntry[] {
  return entries.flatMap<NavEntry>(entry => {
    if (!isGroup(entry)) return keep(entry) ? [entry] : []
    const items = entry.items.filter(keep)
    return items.length ? [{ ...entry, items }] : []
  })
}

/** Which groups the user left open, per browser. */
const GROUPS_STORAGE_KEY = 'panel.sidebar.groups'
const GROUPS_EVENT = 'panel-sidebar-groups'

function subscribeGroups(onChange: () => void) {
  window.addEventListener('storage', onChange)
  window.addEventListener(GROUPS_EVENT, onChange)
  return () => {
    window.removeEventListener('storage', onChange)
    window.removeEventListener(GROUPS_EVENT, onChange)
  }
}

function groupsSnapshot(): string {
  try {
    return localStorage.getItem(GROUPS_STORAGE_KEY) ?? '{}'
  } catch {
    return '{}'
  }
}

function parseGroups(raw: string): Record<string, boolean> {
  try {
    const parsed: unknown = JSON.parse(raw)
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, boolean>) : {}
  } catch {
    return {}
  }
}

function saveOpenGroups(groups: Record<string, boolean>) {
  try {
    localStorage.setItem(GROUPS_STORAGE_KEY, JSON.stringify(groups))
  } catch {
    // Private window or blocked storage: the groups just reopen as they were.
  }
  window.dispatchEvent(new Event(GROUPS_EVENT))
}

/** The path of an href, without its query. */
function pathOf(href: string): string {
  return href.split('?')[0]
}

function isActive(pathname: string, href: string): boolean {
  const path = pathOf(href)
  if (path === '/admin') return pathname === '/admin'
  return pathname === path || pathname.startsWith(`${path}/`)
}

/** The `?tab=` an href points at, or null. */
function tabOf(href: string): string | null {
  return new URLSearchParams(href.split('?')[1] ?? '').get('tab')
}

/** An item with a `?tab=`: active only on its tab (reads the URL, so it renders inside Suspense). */
function TabAwareActive({
  item,
  pathname,
  children,
}: {
  item: NavItem
  pathname: string
  children: (active: boolean) => ReactNode
}) {
  const current = useSearchParams().get('tab')
  const tab = tabOf(item.href)
  return children(isActive(pathname, item.href) && (current === tab || (current === null && !!item.defaultTab)))
}

/** Whether an item is active: by path, or by path and tab for the items that point at a tab. */
function ActiveState({
  item,
  pathname,
  children,
}: {
  item: NavItem
  pathname: string
  children: (active: boolean) => ReactNode
}) {
  if (tabOf(item.href) === null) return children(isActive(pathname, item.href))
  return (
    <Suspense fallback={children(false)}>
      <TabAwareActive item={item} pathname={pathname}>
        {children}
      </TabAwareActive>
    </Suspense>
  )
}

/** A pending count: violet and in the mono numbers, quiet next to the label instead of pulsing. */
function Count({ value }: { value: number }) {
  return (
    <span className="ml-auto rounded-[4px] bg-ember-soft px-1.5 font-mono text-[11px] leading-[18px] font-medium text-ember-2 tabular-nums touch:px-2 touch:text-[13px] touch:leading-[24px]">
      {value}
    </span>
  )
}

/** How much an icon grows as the mouse comes near: by half alone in its row, by a quarter next to its label. */
const DOCK = { to: 1.5, reach: 93 }
const BESIDE_LABEL = { to: 1.25, reach: 62 }

/** The row of the screen you are on: its background and its violet bar. One for the whole menu, so it slides to the next. */
function ActiveRowMark() {
  const reduced = useReducedMotion()
  return (
    <motion.span
      layoutId="sidebar-active-row"
      aria-hidden
      transition={reduced ? { duration: 0 } : { type: 'spring', duration: 0.35, bounce: 0.12 }}
      className="absolute inset-0 -z-10 rounded-md bg-sidebar-accent before:absolute before:top-1.5 before:bottom-1.5 before:-left-2 before:w-[3px] before:rounded-r-full before:bg-ember"
    />
  )
}

/**
 * One row of the menu: a 16 px icon and its label; the page you are on gets a lighter surface, a violet icon and a
 * thin violet bar at the edge. Down to icons, the label moves to a tooltip and a pending count to a dot. For a finger
 * everything grows: 44 px is the least that is touched without missing.
 */
function NavRow({
  item,
  active,
  count,
  iconsOnly,
}: {
  item: NavItem
  active: boolean
  count: number
  iconsOnly: boolean
}) {
  const { isMobile, setOpenMobile } = useSidebar()
  const router = useRouter()
  const Icon = item.icon
  return (
    <Tooltip label={item.label} position="right" offset={10} disabled={!iconsOnly} openDelay={150}>
      <Link
        href={item.href}
        data-help={item.help}
        data-active={active}
        aria-current={active ? 'page' : undefined}
        aria-label={iconsOnly ? item.label : undefined}
        // On a phone the menu covers the page it opens.
        onClick={() => isMobile && setOpenMobile(false)}
        // Back to a screen as it was left, with its tab and its filters. From the screen itself, it starts over.
        onNavigate={event => {
          const left = panelHistory.leftAt(item.href)
          if (left === item.href || window.location.pathname === item.href) return
          event.preventDefault()
          router.push(left)
        }}
        className={cn(
          'group/row relative isolate flex h-[30px] items-center gap-2.5 rounded-md text-[13px] text-sidebar-foreground/70 transition-colors outline-none touch:h-[44px] touch:gap-3 touch:text-[16px]',
          'hover:bg-sidebar-accent/60 hover:text-sidebar-foreground focus-visible:ring-2 focus-visible:ring-ember-ring',
          'data-[active=true]:font-medium data-[active=true]:text-sidebar-foreground data-[active=true]:hover:bg-transparent',
          iconsOnly ? 'mx-auto w-8 justify-center touch:w-[44px]' : 'px-2',
        )}
      >
        {active && <ActiveRowMark />}
        <Magnified {...(iconsOnly ? DOCK : BESIDE_LABEL)}>
          <Icon
            aria-hidden
            className="size-4 shrink-0 text-faint transition-colors touch:size-5 group-hover/row:text-sidebar-foreground/80 group-data-[active=true]/row:text-ember-2"
          />
        </Magnified>
        {!iconsOnly && <span className="truncate">{item.label}</span>}
        {!iconsOnly && count > 0 && <Count value={count} />}
        {iconsOnly && count > 0 && <span className="absolute top-1 right-1 size-1.5 rounded-full bg-ember-2" />}
      </Link>
    </Tooltip>
  )
}

/** A block of the menu (Cartera, Campañas…): a quiet heading that folds its rows, with their pending count while closed. */
function NavGroupBlock({
  group,
  open,
  onToggle,
  pathname,
  alertCount,
}: {
  group: NavGroup
  open: boolean
  onToggle: () => void
  pathname: string
  alertCount: (href: string) => number
}) {
  const total = group.items.reduce((sum, item) => sum + alertCount(pathOf(item.href)), 0)
  const containsActive = group.items.some(item => isActive(pathname, item.href))
  return (
    <div className="mt-3 touch:mt-1.5">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className={cn(
          'group/head flex h-7 w-full items-center gap-1 rounded-md px-2 text-[11.5px] font-medium tracking-[0.01em] text-faint transition-colors outline-none touch:h-[44px] touch:text-[14px]',
          'hover:text-sidebar-foreground focus-visible:ring-2 focus-visible:ring-ember-ring',
          containsActive && !open && 'text-ember-2',
        )}
      >
        <span className="truncate">{group.label}</span>
        <ChevronRightIcon
          aria-hidden
          className={cn(
            'size-3.5 shrink-0 opacity-60 transition-transform touch:size-4 duration-200 ease-out group-hover/head:opacity-100 motion-reduce:transition-none',
            open && 'rotate-90',
          )}
        />
        {!open && total > 0 && <Count value={total} />}
      </button>
      {/* Always rendered so it can unfold and fold (and the tours can find its links): the grid row goes from 0fr
          to 1fr. Closed, it is hidden from screen readers and out of the tab order. */}
      <div
        aria-hidden={!open}
        inert={!open}
        className={cn(
          'grid transition-[grid-template-rows,opacity] duration-200 ease-out motion-reduce:transition-none',
          open ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0',
        )}
      >
        {/* Reaches the sidebar's edge so the active row's violet bar is not clipped. */}
        <div className="-ml-2.5 flex min-h-0 flex-col gap-px overflow-hidden pl-2.5">
          {group.items.map(item => (
            <ActiveState key={item.href} item={item} pathname={pathname}>
              {active => <NavRow item={item} active={active} count={alertCount(pathOf(item.href))} iconsOnly={false} />}
            </ActiveState>
          ))}
        </div>
      </div>
    </div>
  )
}

/** One part of the menu. Only the Owner has two, so only its parts carry a heading. */
function NavSectionBlock({
  section,
  labelled,
  pathname,
  alertCount,
  isGroupOpen,
  toggleGroup,
}: {
  section: NavSection
  labelled: boolean
  pathname: string
  alertCount: (href: string) => number
  isGroupOpen: (key: string) => boolean
  toggleGroup: (key: string) => void
}) {
  const { state, isMobile } = useSidebar()
  // Down to icons, groups can't open: every entry shows as its own icon, a short line between the blocks.
  const iconsOnly = state === 'collapsed' && !isMobile

  return (
    <nav
      aria-label={section.label}
      className="flex flex-col gap-px [&+&]:mt-4 [&+&]:border-t [&+&]:border-sidebar-border [&+&]:pt-3"
    >
      {labelled && !iconsOnly && (
        <p className="mb-1 truncate px-2 text-[10.5px] font-semibold tracking-[0.12em] text-faint uppercase touch:text-[12px]">
          {section.label}
        </p>
      )}
      {iconsOnly
        ? section.entries.map((entry, index) =>
            isGroup(entry) ? (
              <div key={entry.key} className="flex flex-col gap-px">
                {index > 0 && <span aria-hidden className="mx-auto my-1.5 h-px w-4 bg-sidebar-border" />}
                {entry.items.map(item => (
                  <ActiveState key={item.href} item={item} pathname={pathname}>
                    {active => <NavRow item={item} active={active} count={alertCount(pathOf(item.href))} iconsOnly />}
                  </ActiveState>
                ))}
              </div>
            ) : (
              <ActiveState key={entry.href} item={entry} pathname={pathname}>
                {active => <NavRow item={entry} active={active} count={alertCount(pathOf(entry.href))} iconsOnly />}
              </ActiveState>
            ),
          )
        : section.entries.map(entry =>
            isGroup(entry) ? (
              <NavGroupBlock
                key={entry.key}
                group={entry}
                open={isGroupOpen(entry.key)}
                onToggle={() => toggleGroup(entry.key)}
                pathname={pathname}
                alertCount={alertCount}
              />
            ) : (
              <ActiveState key={entry.href} item={entry} pathname={pathname}>
                {active => (
                  <NavRow item={entry} active={active} count={alertCount(pathOf(entry.href))} iconsOnly={false} />
                )}
              </ActiveState>
            ),
          )}
    </nav>
  )
}

/** The menu of the role: the Developer's platform, its partner's Facturación, the Owner's network plus its principal, or the office's. */
function useNavSections(): NavSection[] {
  const { isDeveloper, isPartner, isAlsoPartner, isOwner, canManageOrg } = useRole()
  const { hasPrincipal, group } = useActingPrincipal()
  const brand = usePanelBrand()
  if (isDeveloper) return [{ key: 'platform', label: 'Plataforma', entries: DEVELOPER_NAV }]
  if (isPartner) return [{ key: 'platform', label: 'Plataforma', entries: PARTNER_NAV }]
  const office = filterNav(PRINCIPAL_NAV, item => !item.manageOnly || canManageOrg)
  if (isAlsoPartner) {
    return [
      { key: 'office', label: brand.name, entries: office },
      { key: 'platform', label: 'Plataforma', entries: PLATFORM_NAV },
    ]
  }
  if (!isOwner) return [{ key: 'office', label: 'Navegación', entries: office }]
  return [
    { key: 'network', label: 'Mi red', entries: OWNER_NETWORK_NAV },
    {
      key: 'principal',
      // A zone's group chosen as a principal is named after itself, not after the zone's holding principal.
      label: hasPrincipal ? (group?.name ?? brand.name) : 'Sin principal elegido',
      // Usuarios, Facturación and Configuración are the network's, above; the office's day is not the Owner's.
      entries: filterNav(
        office,
        item => !matchesPath(pathOf(item.href), [...OWNER_NETWORK_PATHS, ...OWNER_HIDDEN_PATHS]),
      ),
    },
  ]
}

/** The pending counts of the menu. Only a principal's office loads them: never the Developer. */
function useAlertCounts(): (href: string) => number {
  const { isDeveloper, attendsSupport, isOwner } = useRole()
  const tenant = useTenantQueriesEnabled()
  // An Owner has no Asuntos pendientes, Whatsapp or Solicitudes in its menu: their counts are not loaded.
  const office = tenant && !isOwner
  const { data: novedadesStats } = useNovedadesStats({}, office)
  const { data: taskStats } = useTaskStats(office)
  // "Pending" conversations = a client asked for a human agent → needs attention.
  const { data: inboxConversations } = useInboxConversations(undefined, undefined, undefined, office)
  useInboxMessageSound(inboxConversations)
  const { data: profile } = useProfile()
  useAppReplyNotice(inboxConversations, profile?.id)
  const inboxPending = inboxConversations?.filter(c => c.status === 'pending').length ?? 0
  const { data: solicitudesNuevas = 0 } = useNewSolicitudesCount(office)
  // "Mejoras" badge: unseen improvements for the office, new proposals for the Developer.
  // Not for an Owner: the "new" marks are per user and would mix its principals.
  const { data: improvementsUnseen } = useImprovementsUnseenCount(tenant && !isOwner)
  const { data: newProposals } = useNewProposalsCount(isDeveloper)
  // Soporte: cases with something nobody of the platform read yet.
  const { data: supportUnread } = usePlatformSupportUnread(attendsSupport)
  // Status: the Developer's global view, or the office's own.
  const { data: integrationStatus } = useIntegrationStatus({ refreshMs: 5 * 60 * 1000, enabled: isDeveloper || tenant })

  return (href: string): number => {
    if (href === '/admin/novedades') return novedadesStats?.actionableTotal ?? 0
    if (href === '/admin/tareas') return taskStats?.open ?? 0
    if (href === '/admin/solicitudes') return solicitudesNuevas
    if (href === '/admin/inbox') return inboxPending
    if (href === '/admin/mejoras') return (isDeveloper ? newProposals?.count : improvementsUnseen?.count) ?? 0
    if (href === '/admin/soporte') return supportUnread?.count ?? 0
    if (href === '/admin/status') return integrationStatus ? failingNames(integrationStatus).length : 0
    return 0
  }
}

/** Under the brand: where the person stands. An Owner always sees its zone and principal. */
function useHeaderCaption(): string {
  const { isDeveloper, isPartner, isOwner } = useRole()
  const { hasPrincipal, zone, isLoading } = useActingPrincipal()
  if (isDeveloper || isPartner) return 'Panel de la plataforma'
  if (!isOwner) return 'Panel · Polisend'
  if (isLoading) return 'Cargando tu red…'
  if (!hasPrincipal) return zone ? `${zone.name} · sin principal elegido` : 'Sin principal elegido'
  return zone ? `Zona: ${zone.name}` : 'Mi principal'
}

export function AppSidebar() {
  const pathname = usePathname()
  const { logout } = useAuth()
  const { data: profile } = useProfile()
  const { role, isDeveloper, isAlsoPartner } = useRole()
  const tenant = useTenantQueriesEnabled()
  const sections = useNavSections()
  const alertCount = useAlertCounts()
  const brand = usePanelBrand()
  const caption = useHeaderCaption()
  const [appearanceOpen, setAppearanceOpen] = useState(false)

  const initials = profile?.email.slice(0, 2).toUpperCase() ?? brand.initials
  // The SuperAdmin of a zone's groups is an Admin with groups for the API.
  const ownLabel = isAlsoPartner ? ALSO_PARTNER_LABEL : roleLabel(role)
  const label = profile?.managedGroups?.length ? roleLabel(ROLES.superAdmin) : ownLabel

  // Open groups as the user left them (per browser). The group of the page you are on opens by itself;
  // closing it lasts until you move to another page.
  const storedGroups = useSyncExternalStore(subscribeGroups, groupsSnapshot, () => '{}')
  const openGroups = useMemo(() => parseGroups(storedGroups), [storedGroups])
  const [closedOn, setClosedOn] = useState<string | null>(null)
  const activeGroup = sections
    .flatMap(section => section.entries)
    .find((entry): entry is NavGroup => isGroup(entry) && entry.items.some(item => isActive(pathname, item.href)))
  const activeKey = activeGroup?.key ?? null
  const isGroupOpen = (key: string) => (key === activeKey ? closedOn !== pathname : !!openGroups[key])
  const toggleGroup = (key: string) => {
    if (key === activeKey) {
      setClosedOn(closedOn === pathname ? null : pathname)
      return
    }
    saveOpenGroups({ ...openGroups, [key]: !openGroups[key] })
  }

  const { state, isMobile, openMobile, setOpenMobile } = useSidebar()
  const iconsOnly = state === 'collapsed' && !isMobile
  const closeOnPhone = () => {
    if (isMobile) setOpenMobile(false)
  }
  // On a phone the menu covers the screen: Back puts it away.
  useBackLayer(isMobile && openMobile, closeOnPhone)
  const magnify = useMagnify()

  return (
    <>
      <Sidebar collapsible="icon" variant="sidebar" className="border-sidebar-border">
        {/* As tall as the top bar, so their bottom lines meet. */}
        <SidebarHeader className="gap-0 p-0">
          <div
            className={cn(
              'flex h-14 items-center gap-2.5 border-b border-sidebar-border',
              iconsOnly ? 'justify-center px-0' : 'px-3.5',
            )}
          >
            <OrgMark brand={brand} size={iconsOnly ? 24 : 26} className="shrink-0 rounded-md" />
            {!iconsOnly && (
              <div className="grid min-w-0 flex-1 leading-tight">
                <span className="truncate text-[13px] font-semibold text-sidebar-foreground touch:text-[15px]">
                  {brand.name}
                </span>
                <span className="truncate text-[11px] text-faint touch:text-[13px]">{caption}</span>
              </div>
            )}
          </div>
          {/* The tour of the panel, section by section. */}
          <div className={cn('pt-2.5', iconsOnly ? 'flex justify-center px-0' : 'px-2.5')}>
            <DemoTourButton />
          </div>
        </SidebarHeader>

        <SidebarContent
          {...magnify.props}
          // Down to icons every entry shows, so on a short screen it has to scroll too (the base one does not).
          className={cn(
            'menu-scroller gap-0 py-2.5 group-data-[collapsible=icon]:overflow-auto',
            iconsOnly ? 'px-1.5' : 'px-2.5',
          )}
        >
          <MagnifyColumn value={magnify.height}>
            {sections.map(section => (
              <NavSectionBlock
                key={section.key}
                section={section}
                labelled={sections.length > 1}
                pathname={pathname}
                alertCount={alertCount}
                isGroupOpen={isGroupOpen}
                toggleGroup={toggleGroup}
              />
            ))}
          </MagnifyColumn>
        </SidebarContent>

        <SidebarFooter
          className={cn(
            'gap-1.5 border-t border-sidebar-border',
            iconsOnly ? 'px-1.5 py-2' : 'p-2.5',
            'pb-[max(10px,env(safe-area-inset-bottom))]',
          )}
        >
          {/* The month of the principal's numbers; the Developer's month is the platform's, in Facturación. */}
          <SidebarUsage enabled={tenant && !isDeveloper} />
          <Menu
            position={iconsOnly ? 'right-end' : 'top-start'}
            offset={8}
            width={248}
            // On a phone the menu is a dialog: a tap on anything drawn outside it only closes it.
            withinPortal={!isMobile}
            classNames={{ item: 'touch:min-h-[44px] touch:text-[15px]' }}
          >
            <Menu.Target>
              <UnstyledButton
                data-help="usuario-menu"
                aria-label={iconsOnly ? `Tu cuenta: ${profile?.email ?? ''}` : undefined}
                className={cn(
                  'flex w-full items-center gap-2.5 rounded-md p-1.5 transition-colors hover:bg-sidebar-accent/60 data-expanded:bg-sidebar-accent',
                  iconsOnly && 'justify-center',
                )}
              >
                <Avatar size={28} radius="sm" color="violet" variant="light" className="shrink-0 touch:size-9!">
                  <span className="text-[11.5px] font-semibold touch:text-[13.5px]">{initials}</span>
                </Avatar>
                {!iconsOnly && (
                  <>
                    <span className="grid min-w-0 flex-1 text-left leading-tight">
                      <span className="truncate text-[12.5px] font-medium text-sidebar-foreground touch:text-[15px]">
                        {profile?.email ?? 'Cargando…'}
                      </span>
                      <span className="truncate text-[11px] text-faint touch:text-[13px]">{label}</span>
                    </span>
                    <ChevronUpDownIcon aria-hidden className="size-4 shrink-0 text-faint" />
                  </>
                )}
              </UnstyledButton>
            </Menu.Target>
            <Menu.Dropdown>
              <Menu.Label>
                <span className="block truncate text-[12.5px] font-medium text-sidebar-foreground normal-case">
                  {profile?.email}
                </span>
                <span className="block truncate text-[11px] normal-case">{label}</span>
              </Menu.Label>
              <Menu.Divider />
              <Menu.Item
                component={Link}
                href="/admin/cuenta"
                onClick={closeOnPhone}
                leftSection={<UserCircleIcon className="size-4" />}
              >
                Mi cuenta
              </Menu.Item>
              <Menu.Item
                data-help="usuario-apariencia"
                onClick={() => {
                  closeOnPhone()
                  setAppearanceOpen(true)
                }}
                leftSection={<SwatchIcon className="size-4" />}
              >
                Apariencia
              </Menu.Item>
              <Menu.Divider />
              <Menu.Item
                color="red"
                onClick={logout}
                leftSection={<ArrowRightStartOnRectangleIcon className="size-4" />}
              >
                Cerrar sesión
              </Menu.Item>
            </Menu.Dropdown>
          </Menu>
        </SidebarFooter>
      </Sidebar>
      {/* Outside the menu, which on a phone goes away when it closes. */}
      <AppearanceDialog open={appearanceOpen} onOpenChange={setAppearanceOpen} />
    </>
  )
}
