'use client'

import { Suspense, ViewTransition, useEffect, useRef, type ReactNode } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { Loader2 } from 'lucide-react'
import { SidebarInset, SidebarProvider, SidebarTrigger } from '@/components/ui/sidebar'
import { Separator } from '@/components/ui/separator'
import { TooltipProvider } from '@/components/ui/tooltip'
import { AssistantProvider } from '../context/assistant-context'
import { useActingPrincipal } from '../context/acting-principal-context'
import { useAuth } from '../context/auth-context'
import { SupportChatProvider } from '../context/support-chat-context'
import { useRole } from '../hooks/use-role'
import { useLeaveGuard } from '../hooks/use-leave-guard'
import { useNewYearGreeting } from '../hooks/use-new-year-greeting'
import { usePushNotices } from '../hooks/use-push-notices'
import { useTenantQueriesEnabled } from '../hooks/use-tenant-queries'
import {
  DEVELOPER_PATHS,
  OWNER_HIDDEN_PATHS,
  OWNER_NETWORK_PATHS,
  PARTNER_PATHS,
  PLATFORM_ONLY_PATHS,
  SCREENS_WITH_NETWORK_FILTER,
  matchesPath,
} from '../lib/panel-areas'
import { SAME_SCREEN } from '../lib/panel-history'
import { homePathFor, isTenantRole } from '../lib/roles'
import { screenTitle } from '../lib/screen-titles'
import { keepSupportLink } from '../lib/support-link'
import { AddressSync } from './address-sync'
import { AppSidebar } from './app-sidebar'
import { AssistantFab, AssistantLauncher } from './assistant-launcher'
import { ImprovementAnnouncement } from './improvement-announcement'
import { NewYearGreeting } from './new-year-greeting'
import { ProposeImprovementButton } from './propose-improvement-button'
import { TourOverlay } from './tour-overlay'
import { PhotoViewer } from './photo-viewer'
import { RequirePrincipal } from './require-principal'
import { TriunfoStatusBanner } from './triunfo-status-banner'
import { SectionFocus } from './section-focus'
import { SupportBanner } from './support-banner'
import { SupportChatButton } from './support-chat-button'
import { DemoTour } from '../demo-tour/demo-tour'
import { useDemoTour } from '../demo-tour/demo-tour-store'

function ShellLoading() {
  return (
    <div className="flex min-h-svh items-center justify-center bg-sidebar">
      <Loader2 className="size-5 animate-spin text-muted-foreground" />
    </div>
  )
}

export function AdminShell({ children }: { children: ReactNode }) {
  const router = useRouter()
  const pathname = usePathname()
  const { isAuthenticated, hydrated } = useAuth()
  const { role, isDeveloper, isPartner, isAlsoPartner, isOwner, isLoading: roleLoading } = useRole()
  const { hasPrincipal, zone } = useActingPrincipal()
  const tenant = useTenantQueriesEnabled()
  const demo = useDemoTour()
  const { open: greetingOpen } = useNewYearGreeting()
  const scrollerRef = useRef<HTMLElement>(null)
  useLeaveGuard()
  usePushNotices()
  // A pasted cartera URL: neither the Developer nor its partner ever enters one.
  const platformOutside =
    (isDeveloper && !matchesPath(pathname, DEVELOPER_PATHS)) || (isPartner && !matchesPath(pathname, PARTNER_PATHS))
  // Where the platform answers and reads its billing: whoever asks for help has the chat of the top bar.
  const officeOutside = isTenantRole(role) && !isAlsoPartner && matchesPath(pathname, PLATFORM_ONLY_PATHS)
  // A pasted URL of a screen the Owner does not use goes back to Inicio.
  const ownerOutside = isOwner && matchesPath(pathname, OWNER_HIDDEN_PATHS)

  useEffect(() => {
    if (!hydrated || isAuthenticated) return
    keepSupportLink()
    router.replace('/admin/login')
  }, [hydrated, isAuthenticated, router])

  useEffect(() => {
    if (platformOutside || officeOutside) router.replace(homePathFor(role))
  }, [platformOutside, officeOutside, role, router])

  useEffect(() => {
    if (ownerOutside) router.replace('/admin')
  }, [ownerOutside, router])

  // Nothing renders (nothing loads) until the role is known, nor a screen the person is being taken out of.
  if (!hydrated || !isAuthenticated || (roleLoading && !role) || platformOutside || officeOutside || ownerOutside) {
    return <ShellLoading />
  }

  const title = screenTitle(pathname)
  // The Whatsapp section fills the whole screen, like WhatsApp Web, and carries
  // the menu button in its own header.
  const fullScreen = pathname === '/admin/inbox'
  // An Owner whose zone change left it without a principal: a work screen that does not show the cascading filter
  // itself shows RequirePrincipal's message (with the filter) instead of loading anything.
  // Inicio with a zone and «Todos»: the whole zone added up (DashboardHome), not a request to choose a principal.
  const zoneHome = pathname === '/admin' && typeof zone?.key === 'number'
  const guardPrincipal =
    isOwner &&
    !hasPrincipal &&
    !zoneHome &&
    !matchesPath(pathname, OWNER_NETWORK_PATHS) &&
    !matchesPath(pathname, SCREENS_WITH_NETWORK_FILTER)

  return (
    <TooltipProvider delayDuration={200}>
      {/* The assistant works on a principal's cartera: never for the Developer, and for an Owner only inside one. */}
      <AssistantProvider enabled={tenant} route={pathname} screen={title}>
        {/* Asking for help needs no principal, unlike the assistant. Whoever answers the cases asks for none. */}
        <SupportChatProvider enabled={isTenantRole(role) && !isAlsoPartner}>
          {/* Down to icons, the rail makes room for rows of a finger's size. */}
          <SidebarProvider className="touch:[--sidebar-width-icon:58px]! touch:[--sidebar-width:272px]!">
            <AppSidebar />
            {/* Going to another screen fades from one to the other (panel.css, «Crossfade between screens»). */}
            <ViewTransition default={{ [SAME_SCREEN]: 'none', default: 'panel-screen' }}>
              <SidebarInset ref={scrollerRef}>
                {/* An Owner giving support sees, over every screen, whose panel it is in and how to leave. */}
                {fullScreen ? (
                  <SupportBanner />
                ) : (
                  <div className="sticky top-0 z-10 shrink-0 overflow-hidden">
                    <SupportBanner />
                    <header className="flex h-14 shrink-0 items-center gap-2 border-b border-line bg-background/85 px-4 backdrop-blur-md">
                      <SidebarTrigger className="-ml-1 text-muted-foreground" />
                      <Separator orientation="vertical" className="mr-1 h-4! self-center!" />
                      <span className="min-w-0 truncate font-display text-[14.5px] tracking-[-0.01em] text-ink">
                        {title}
                      </span>
                      <div className="ml-auto flex shrink-0 items-center gap-2">
                        {/* The Developer answers proposals, it does not send them; its partner has no Mejoras. */}
                        {!isDeveloper && !isPartner && <ProposeImprovementButton screen={title} />}
                        <SupportChatButton />
                        <AssistantLauncher />
                      </div>
                    </header>
                  </div>
                )}
                {/* The Developer sees each organization's outage in Organizaciones instead. */}
                <TriunfoStatusBanner enabled={tenant} />
                {/* Inicio's conversation (data-home-chat) scrolls inside itself, with its box fixed at the bottom. */}
                <div className="flex flex-1 flex-col has-data-home-chat:min-h-0">
                  {guardPrincipal ? <RequirePrincipal>{children}</RequirePrincipal> : children}
                </div>
              </SidebarInset>
            </ViewTransition>
            {/* Outside the top bar: the guide carries on in Whatsapp, which has none. */}
            <TourOverlay />
            {/* Whatsapp has its own button and its box to write in sits there; the panel tour's card sits there too. */}
            <AssistantFab hidden={fullScreen || demo.active} />
            {!demo.active && <NewYearGreeting />}
            {/* What's new since the last visit, on signing in, once per browser (Mejoras with a screen); never in the middle of the panel tour, nor under the greeting. */}
            {!demo.active && !greetingOpen && <ImprovementAnnouncement />}
            <DemoTour />
            <PhotoViewer />
            {/* ?seccion= of a link: the exact section lights up once it shows. */}
            <Suspense fallback={null}>
              <SectionFocus />
            </Suspense>
            <Suspense fallback={null}>
              <AddressSync scroller={scrollerRef} />
            </Suspense>
          </SidebarProvider>
        </SupportChatProvider>
      </AssistantProvider>
    </TooltipProvider>
  )
}
