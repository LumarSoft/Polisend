'use client'

import { ArrowDownAZ, ArrowUpDown, Check, X } from 'lucide-react'
import { Button, Group, Menu } from '@mantine/core'
import type { ClientEstadoFilter, ClientSort, RiskType } from '@/types/api/clients'
import { RiskIcon } from '../lib/asegurados-ui'

export const RAMOS: { value: RiskType; label: string }[] = [
  { value: 'auto', label: 'Automotor' },
  { value: 'home', label: 'Hogar' },
  { value: 'life', label: 'AP y sepelio' },
  { value: 'commercial', label: 'Comercial' },
]

export const SORT_LABELS: Record<ClientSort, string> = {
  nombre_asc: 'Apellido (A–Z)',
  nombre_desc: 'Apellido (Z–A)',
  reciente: 'Más recientes',
}

export const ESTADO_LABELS: Record<ClientEstadoFilter, string> = {
  vigente: 'Con póliza vigente',
  por_vencer: 'Por vencer (30d)',
  vencida: 'Sin pólizas vigentes',
  sin_polizas: 'Sin pólizas',
}

interface AseguradosFiltersProps {
  riskType?: RiskType
  estado?: ClientEstadoFilter
  sort: ClientSort
  onRiskTypeChange: (value?: RiskType) => void
  onEstadoChange: (value?: ClientEstadoFilter) => void
  onSortChange: (value: ClientSort) => void
}

export function AseguradosFilters({
  riskType,
  estado,
  sort,
  onRiskTypeChange,
  onEstadoChange,
  onSortChange,
}: AseguradosFiltersProps) {
  const hasFilters = !!riskType || !!estado

  return (
    <Group gap="xs" mb="sm">
      <Group gap={6}>
        {RAMOS.map(ramo => {
          const active = riskType === ramo.value
          return (
            <Button
              key={ramo.value}
              type="button"
              size="compact-sm"
              variant={active ? 'light' : 'default'}
              aria-pressed={active}
              fw={500}
              onClick={() => onRiskTypeChange(active ? undefined : ramo.value)}
              leftSection={<RiskIcon type={ramo.value} className="size-3.5" />}
            >
              {ramo.label}
            </Button>
          )
        })}
      </Group>

      {estado && (
        <Button
          type="button"
          size="compact-sm"
          variant="light"
          fw={500}
          onClick={() => onEstadoChange(undefined)}
          rightSection={<X className="size-3.5" />}
        >
          {ESTADO_LABELS[estado]}
        </Button>
      )}

      <Group gap="xs" ml="auto">
        {hasFilters && (
          <Button
            type="button"
            size="compact-sm"
            variant="subtle"
            color="gray"
            fw={500}
            onClick={() => {
              onRiskTypeChange(undefined)
              onEstadoChange(undefined)
            }}
          >
            Limpiar
          </Button>
        )}

        <Menu position="bottom-end" width={192}>
          <Menu.Target>
            <Button
              type="button"
              size="compact-sm"
              variant="default"
              fw={500}
              leftSection={<ArrowUpDown className="size-3.5" />}
            >
              {SORT_LABELS[sort]}
            </Button>
          </Menu.Target>
          <Menu.Dropdown>
            {(Object.keys(SORT_LABELS) as ClientSort[]).map(value => (
              <Menu.Item
                key={value}
                onClick={() => onSortChange(value)}
                leftSection={<ArrowDownAZ className="size-3.5 text-muted-foreground" />}
                rightSection={sort === value ? <Check className="size-3.5 text-ember-2" /> : null}
              >
                {SORT_LABELS[value]}
              </Menu.Item>
            ))}
          </Menu.Dropdown>
        </Menu>
      </Group>
    </Group>
  )
}
