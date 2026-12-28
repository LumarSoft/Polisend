'use client'

import { Compass } from 'lucide-react'
import { useSidebar } from '@/components/ui/sidebar'
import { cn } from '@/lib/utils'
import { useRole } from '../hooks/use-role'
import { demoTourStore, useDemoTour } from './demo-tour-store'

/**
 * The sidebar's eye-catching button that starts the panel tour (or brings back its card while it runs). Only
 * the office's panel has it: the tour walks through a principal's screens.
 */
export function DemoTourButton() {
  const { active, step, minimized } = useDemoTour()
  const { isDeveloper, isPartner, isOwner } = useRole()
  const { state, isMobile, setOpenMobile } = useSidebar()
  if (isDeveloper || isPartner || isOwner) return null

  const iconsOnly = state === 'collapsed' && !isMobile
  const label = active ? 'Recorrido en curso' : 'Recorrido por el panel'
  const caption = active ? `Paso ${step + 1} · ${minimized ? 'tocá para verlo' : 'en pantalla'}` : 'Conocé cada sección'

  const onClick = () => {
    if (!active) demoTourStore.start()
    else if (minimized) demoTourStore.toggleMinimized()
    // On a phone the menu covers the screen the tour opens.
    if (isMobile) setOpenMobile(false)
  }

  return (
    <button
      type="button"
      onClick={onClick}
      title={iconsOnly ? label : undefined}
      className={cn(
        'group relative isolate flex w-full items-center gap-2.5 overflow-hidden rounded-xl bg-[linear-gradient(120deg,var(--color-ember),var(--color-ember-2))] text-left text-on-ember shadow-[0_10px_24px_-10px_var(--color-ember)] transition-transform hover:scale-[1.02] active:scale-[0.99]',
        'motion-safe:animate-[guide-pulse_2.4s_ease-out_infinite]',
        iconsOnly ? 'size-8 justify-center p-0 touch:size-[44px]' : 'px-3 py-2.5',
      )}
    >
      {/* A sheen that sweeps across now and then. */}
      <span
        aria-hidden
        className="pointer-events-none absolute inset-y-0 left-0 -z-10 w-1/3 bg-white/25 blur-md motion-safe:animate-[demo-sheen_3.6s_ease-in-out_infinite]"
      />
      <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-white/20">
        <Compass className="size-4.5" />
      </span>
      {!iconsOnly && (
        <span className="min-w-0 leading-tight">
          <span className="block truncate text-[13.5px] font-semibold touch:text-[15.5px]">{label}</span>
          <span className="block truncate text-[11.5px] opacity-85 touch:text-[13px]">{caption}</span>
        </span>
      )}
    </button>
  )
}
