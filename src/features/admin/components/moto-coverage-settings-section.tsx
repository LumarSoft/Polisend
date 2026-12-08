'use client'

import { Eye, EyeOff } from 'lucide-react'
import { toast } from 'sonner'
import { ActionIcon, Badge, Group, Paper, Stack, Text } from '@mantine/core'
import { cn } from '@/lib/utils'
import type { MotoCoverage } from '@/types/api/coverage-settings'
import { useMotoCoverages, useUpdateMotoCoverage } from '../hooks/use-coverage-settings'
import { SuperAdminOnlyNote } from './super-admin-only-note'
import { PanelState } from './panel-ui'

/**
 * The motorcycle catalog: four coverages with Triunfo's own names and texts,
 * where the office only chooses which ones it offers. Kept apart from the car
 * coverages because the same code is another product on a moto.
 */
export function MotoCoverageSettingsSection({ canEdit }: { canEdit: boolean }) {
  const { data: coverages, isLoading, isError } = useMotoCoverages()
  const update = useUpdateMotoCoverage()

  const toggle = (coverage: MotoCoverage) => {
    update.mutate(
      { code: coverage.code, isActive: !coverage.isActive },
      {
        onSuccess: () => toast.success(coverage.isActive ? 'Cobertura de motos oculta' : 'Cobertura de motos visible'),
        onError: () => toast.error('No se pudo cambiar la visibilidad'),
      },
    )
  }

  return (
    <Paper withBorder radius="md" p="md">
      <Text component="h2" fz={14} fw={600}>
        Coberturas de motos
      </Text>
      <Text fz={13} c="dimmed" mt={4}>
        Las motos se cotizan con estas cuatro coberturas, con los nombres y textos de Triunfo. Acá solo se elige cuáles
        ve el cliente, aparte de las de automotor: ocultar una acá no cambia la del auto que lleva la misma letra.
      </Text>

      <Stack gap="xs" mt="md">
        {!canEdit && <SuperAdminOnlyNote />}
        <fieldset disabled={!canEdit} className="contents">
          {isLoading && <PanelState kind="loading" bare />}

          {isError && <PanelState kind="error" title="No se pudieron cargar las coberturas de motos." bare />}

          {coverages && coverages.length > 0 && (
            <ul className="divide-y divide-line-2 overflow-hidden rounded-md border border-line-2">
              {coverages.map(coverage => (
                <li
                  key={coverage.code}
                  className={cn('flex items-center gap-3 px-3 py-2', !coverage.isActive && 'bg-muted/40 opacity-70')}
                >
                  <Badge variant="light" color="gray" size="sm" radius="sm" ff="monospace" tt="none">
                    {coverage.code}
                  </Badge>

                  <div className="min-w-0 flex-1">
                    <Group gap={6} wrap="wrap">
                      <Text size="sm" fw={500} truncate>
                        {coverage.name}
                      </Text>
                      {!coverage.isActive && (
                        <Badge variant="light" color="gray" size="sm" radius="sm">
                          Oculta
                        </Badge>
                      )}
                    </Group>
                    {coverage.tagline && (
                      <Text size="xs" c="dimmed" truncate>
                        {coverage.tagline}
                      </Text>
                    )}
                  </div>

                  <ActionIcon
                    variant="subtle"
                    color="gray"
                    onClick={() => toggle(coverage)}
                    disabled={update.isPending}
                    aria-label={
                      coverage.isActive ? `Ocultar ${coverage.name} en motos` : `Mostrar ${coverage.name} en motos`
                    }
                    title={
                      coverage.isActive ? `Ocultar ${coverage.name} en motos` : `Mostrar ${coverage.name} en motos`
                    }
                  >
                    {coverage.isActive ? <Eye className="size-4" /> : <EyeOff className="size-4" />}
                  </ActionIcon>
                </li>
              ))}
            </ul>
          )}
        </fieldset>
      </Stack>
    </Paper>
  )
}
