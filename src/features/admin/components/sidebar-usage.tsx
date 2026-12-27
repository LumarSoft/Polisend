'use client'

import Link from 'next/link'
import { Tooltip } from '@mantine/core'
import { useMonthUsage } from '../hooks/use-month-usage'
import { NEAR_LIMIT_PERCENT } from '../lib/month-usage'
import { numberLabel } from '../lib/number-label'

const int = (n: number) => n.toLocaleString('es-AR')

/** The month's tokens against the plan, above the user menu. Opens Facturación. */
export function SidebarUsage({ enabled }: { enabled: boolean }) {
  const usage = useMonthUsage(enabled)
  if (!usage) return null

  const tone =
    usage.paused > 0
      ? 'bg-red-500 dark:bg-red-400'
      : usage.percent >= NEAR_LIMIT_PERCENT || usage.nearLimit
        ? 'bg-amber'
        : 'bg-ember'
  const several = usage.numbers.length > 1

  const label = several ? (
    <ul className="space-y-0.5">
      {usage.numbers.map(n => (
        <li key={n.id} className="flex justify-between gap-3 tabular-nums">
          <span>{numberLabel(n)}</span>
          <span>
            {int(n.used)} de {int(n.included)}
          </span>
        </li>
      ))}
    </ul>
  ) : (
    <span>
      1 mensaje = 1 token, un mensaje de campaña = 2 y una respuesta del asistente = 1. Al llegar al límite del plan, el
      bot y el asistente se pausan hasta que elijas. Detalle en Facturación.
    </span>
  )

  return (
    <Tooltip label={label} position="right-end" multiline w={256} withArrow={false}>
      <Link
        href="/admin/facturacion"
        data-help="menu-tokens"
        aria-label={`Tokens de ${usage.monthLabel}: ${int(usage.used)} de ${int(usage.included)}`}
        className="block rounded-md px-2 py-1.5 transition-colors hover:bg-sidebar-accent/60 group-data-[collapsible=icon]:hidden"
      >
        <div className="flex items-baseline justify-between gap-2 text-[11px] leading-none touch:text-[13px]">
          <span className="text-faint">Tokens · {usage.monthLabel}</span>
          <span className="font-mono text-faint tabular-nums">
            <span className="font-medium text-sidebar-foreground">{int(usage.used)}</span>/{int(usage.included)}
          </span>
        </div>
        <div className="mt-1.5 h-1 w-full touch:mt-2 touch:h-1.5 overflow-hidden rounded-full bg-line-2">
          <div className={`h-full rounded-full transition-all ${tone}`} style={{ width: `${usage.percent}%` }} />
        </div>
        <p className="mt-1.5 text-[11px] leading-none text-faint touch:mt-2 touch:text-[13px]">
          {usage.paused > 0 ? (
            <span className="font-medium text-red-600 dark:text-red-400">
              {usage.paused === 1 ? 'Asistente en pausa' : `${usage.paused} números en pausa`} · elegí qué hacer
            </span>
          ) : (
            <>
              {usage.remaining > 0 ? `Quedan ${int(usage.remaining)}` : 'Plan completo'}
              {several ? ` · ${usage.numbers.length} números` : ''}
            </>
          )}
        </p>
      </Link>
    </Tooltip>
  )
}
