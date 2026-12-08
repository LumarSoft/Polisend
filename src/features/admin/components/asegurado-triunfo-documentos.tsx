'use client'

import { AlertCircle, Download, FileText, RefreshCw } from 'lucide-react'
import { Button, Group, Loader, Paper, Stack, Text, ThemeIcon } from '@mantine/core'
import type { AdminClientDetail, AdminPolizaDetail, AdminPolizaDocumento } from '@/types/api/clients'
import { useAdminPolizaDocumentos, useDownloadPolizaDocumento } from '../hooks/use-admin-poliza-documentos'
import { policyName, RiskIcon } from '../lib/asegurados-ui'

function DocumentoRow({
  client,
  poliza,
  doc,
}: {
  client: AdminClientDetail
  poliza: AdminPolizaDetail
  doc: AdminPolizaDocumento
}) {
  const download = useDownloadPolizaDocumento(client.id, poliza)

  return (
    <Group gap="sm" wrap="nowrap" px="sm" py={8} className="rounded-md border border-line-2 bg-paper">
      <FileText className="size-4 shrink-0 text-ink-3" />
      <div className="min-w-0 flex-1">
        <Text size="sm" fw={500} truncate>
          {doc.name}
        </Text>
        {download.isError && (
          <Text size="xs" c="red">
            Triunfo no entregó el archivo. Probá de nuevo.
          </Text>
        )}
      </div>
      <Button
        type="button"
        variant="subtle"
        size="compact-sm"
        onClick={() => download.mutate(doc)}
        loading={download.isPending}
        leftSection={<Download className="size-3.5" />}
      >
        Descargar
      </Button>
    </Group>
  )
}

/** The documents Triunfo has for one policy, each downloadable as a PDF. */
export function TriunfoDocumentosCard({ client, poliza }: { client: AdminClientDetail; poliza: AdminPolizaDetail }) {
  const { data, isLoading, isError, isFetching, refetch } = useAdminPolizaDocumentos(client.id, poliza.id)

  const subject = [poliza.vehicle?.brand, poliza.vehicle?.model].filter(Boolean).join(' ') || policyName(poliza)

  return (
    <Paper withBorder radius="md" className="overflow-hidden">
      <Group gap="sm" wrap="nowrap" px="md" py="sm" className="border-b border-line-2">
        <ThemeIcon variant="default" size={32} radius="sm" c="dimmed">
          <RiskIcon type={poliza.riskType} className="size-4" />
        </ThemeIcon>
        <div className="min-w-0">
          <Text fz={14} fw={600} truncate>
            {subject}
          </Text>
          <Text size="xs" c="dimmed">
            Póliza <span className="font-mono tabular-nums">{poliza.certificateNumber}</span>
            {poliza.vehicle?.licensePlate ? (
              <>
                {' · '}
                <span className="font-mono">{poliza.vehicle.licensePlate}</span>
              </>
            ) : (
              ''
            )}
          </Text>
        </div>
      </Group>

      <div className="px-4 py-3">
        {isLoading && (
          <Group gap="xs">
            <Loader size="xs" />
            <Text size="sm" c="dimmed">
              Buscando los documentos en Triunfo…
            </Text>
          </Group>
        )}

        {isError && (
          <Group justify="space-between" gap="sm" wrap="nowrap">
            <Group gap="xs" wrap="nowrap" className="text-[13px]">
              <AlertCircle className="size-4 shrink-0 text-red-600 dark:text-red-400" />
              <Text size="sm" c="red">
                No se pudieron traer los documentos de Triunfo.
              </Text>
            </Group>
            <Button
              type="button"
              variant="default"
              size="compact-sm"
              onClick={() => refetch()}
              disabled={isFetching}
              leftSection={<RefreshCw className="size-3.5" />}
            >
              Reintentar
            </Button>
          </Group>
        )}

        {data &&
          (data.length === 0 ? (
            <Text size="sm" c="dimmed">
              Triunfo no tiene documentos para esta póliza.
            </Text>
          ) : (
            <Stack gap={8}>
              {data.map(doc => (
                <DocumentoRow key={doc.code} client={client} poliza={poliza} doc={doc} />
              ))}
            </Stack>
          ))}
      </div>
    </Paper>
  )
}
