'use client'

import type { LucideIcon } from 'lucide-react'
import { AlertTriangle, ShieldAlert, ShieldCheck, Users, Wallet } from 'lucide-react'
import { Skeleton } from '@mantine/core'
import type { AdminClientsStats, ClientEstadoFilter } from '@/types/api/clients'
import { useAdminClientsStats } from '../hooks/use-admin-clients-stats'
import type { ScopeFilterValue } from './scope-filter'
import { Crossfade } from './crossfade'
import { StatStrip, type PanelColor, type Stat } from './panel-ui'

interface StatDef {
  key: string
  label: string
  value: number
  icon: LucideIcon
  tone: 'neutral' | 'emerald' | 'amber' | 'destructive'
  estado?: ClientEstadoFilter
}

/** Each tone as a Mantine color: `violet` is the panel's accent (ember). */
const TONE_COLORS: Record<StatDef['tone'], PanelColor> = {
  neutral: 'violet',
  emerald: 'green',
  amber: 'yellow',
  destructive: 'red',
}

function buildStats(data: AdminClientsStats): StatDef[] {
  return [
    { key: 'total', label: 'Asegurados', value: data.totalClients, icon: Users, tone: 'neutral' },
    {
      key: 'vigentes',
      label: 'Pólizas vigentes',
      value: data.inForce,
      icon: ShieldCheck,
      tone: 'emerald',
      estado: 'vigente',
    },
    {
      key: 'porVencer',
      label: 'Por vencer (30d)',
      value: data.expiringSoon,
      icon: AlertTriangle,
      tone: 'amber',
      estado: 'por_vencer',
    },
    {
      key: 'vencidas',
      label: 'Pólizas vencidas',
      value: data.expired,
      icon: ShieldAlert,
      tone: 'destructive',
      estado: 'vencida',
    },
    { key: 'cuotas', label: 'Cuotas vencidas', value: data.overdueInstallments, icon: Wallet, tone: 'destructive' },
  ]
}

interface AseguradosStatsProps {
  activeEstado?: ClientEstadoFilter
  onSelectEstado: (estado?: ClientEstadoFilter) => void
  /** The list's section filter: the KPIs follow it. */
  scope?: ScopeFilterValue
}

export function AseguradosStats({ activeEstado, onSelectEstado, scope }: AseguradosStatsProps) {
  const { data, isLoading } = useAdminClientsStats(scope)

  const loading = isLoading || !data
  const stats: Stat[] = loading
    ? []
    : buildStats(data).map(stat => {
        const active = !!stat.estado && stat.estado === activeEstado
        return {
          key: stat.key,
          label: stat.label,
          value: stat.value,
          icon: stat.icon,
          color: TONE_COLORS[stat.tone],
          // The cards with an estado filter the list below; a second click clears it.
          onClick: stat.estado ? () => onSelectEstado(active ? undefined : stat.estado) : undefined,
          active,
        }
      })

  return (
    <Crossfade swapKey={loading ? 'loading' : 'ready'} className="mb-4">
      {loading ? <Skeleton h={96} radius="md" /> : <StatStrip stats={stats} />}
    </Crossfade>
  )
}
