'use client'

import { toast } from 'sonner'
import { Button, Checkbox, Paper, Skeleton, Stack, Text } from '@mantine/core'
import { ApiError } from '@/lib/api-client'
import { useOrganizationTriunfo, useOrganizationTriunfoActions } from '../hooks/use-organization-triunfo'
import { TriunfoCredentialForm, TriunfoCredentialStatusView } from './triunfo-credential-form'

/**
 * OWNER: the organization's own Triunfo web-service access. Every quote, cartera
 * sync and document of the organization goes out with it; it is only saved
 * once Triunfo accepts it.
 */
export function OrganizacionTriunfo({ orgId }: { orgId: number }) {
  const { data: status, isLoading } = useOrganizationTriunfo(orgId)
  const { save, remove, setQuoteFallback } = useOrganizationTriunfoActions(orgId)

  if (isLoading || !status) return <Skeleton h={160} radius="md" />

  return (
    <section className="flex flex-col gap-3">
      <Text component="h2" fz={14} fw={600}>
        Integración con Triunfo
      </Text>
      <Paper withBorder radius="md" p="md" className="flex flex-col gap-5">
        <TriunfoCredentialStatusView status={status} audience="owner" />

        <TriunfoCredentialForm status={status} save={save}>
          {status.configured && (
            <Button
              type="button"
              variant="default"
              size="sm"
              disabled={remove.isPending}
              onClick={() =>
                remove.mutate(undefined, {
                  onSuccess: () => toast.success('Credenciales de Triunfo quitadas'),
                  onError: () => toast.error('No se pudieron quitar. Intentá de nuevo.'),
                })
              }
            >
              Quitar
            </Button>
          )}
        </TriunfoCredentialForm>

        {!status.configured && !status.usesDefaultSettings && (
          <Stack gap={6} className="border-t border-line-2 pt-4">
            <Checkbox
              size="xs"
              label="Cotizar con la cuenta de Polisend mientras llegan sus credenciales"
              checked={status.quoteFallback ?? false}
              disabled={setQuoteFallback.isPending}
              onChange={e =>
                setQuoteFallback.mutate(e.currentTarget.checked, {
                  onSuccess: next =>
                    toast.success(
                      next.quoteFallback
                        ? 'Cotiza con la cuenta de Polisend hasta tener la propia'
                        : 'Ya no cotiza con la cuenta de Polisend',
                    ),
                  onError: error =>
                    toast.error(error instanceof ApiError ? error.message : 'No se pudo guardar. Intentá de nuevo.'),
                })
              }
            />
            <Text size="xs" c="dimmed">
              Provisorio. Las cotizaciones de autos y motos de esta organización salen con la cuenta de Triunfo de
              Polisend y quedan registradas en Triunfo a su nombre. La cartera y los documentos siguen esperando las
              credenciales propias. Se desactiva solo al guardarlas.
            </Text>
          </Stack>
        )}
      </Paper>
    </section>
  )
}
