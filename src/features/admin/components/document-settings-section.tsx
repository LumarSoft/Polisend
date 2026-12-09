'use client'

import { Eye, EyeOff } from 'lucide-react'
import { toast } from 'sonner'
import { ActionIcon, Badge, Group, Paper, Stack, Text } from '@mantine/core'
import { cn } from '@/lib/utils'
import type { DocumentType } from '@/types/api/document-types'
import { useDocumentTypes, useUpdateDocumentType } from '../hooks/use-document-types'
import { SuperAdminOnlyNote } from './super-admin-only-note'
import { PanelState } from './panel-ui'

/**
 * The policy documents the bot sends by chat (Triunfo's PDFs). The catalog is
 * fixed; the organization only chooses which ones the bot sends. A hidden one
 * is left to the office: the bot offers the others and hands the customer over.
 */
export function DocumentSettingsSection({ canEdit }: { canEdit: boolean }) {
  const { data: documents, isLoading, isError } = useDocumentTypes()
  const update = useUpdateDocumentType()

  const toggle = (document: DocumentType) => {
    update.mutate(
      { code: document.code, isActive: !document.isActive },
      {
        onSuccess: () =>
          toast.success(document.isActive ? 'El bot ya no manda este documento' : 'El bot manda este documento'),
        onError: () => toast.error('No se pudo cambiar el documento'),
      },
    )
  }

  return (
    <Paper data-help="config-documentos" withBorder radius="md" p="md">
      <Text component="h2" fz={14} fw={600}>
        Documentos que manda el bot
      </Text>
      <Text fz={13} c="dimmed" mt={4}>
        El bot manda por el chat estos PDF de Triunfo cuando el cliente los pide. Acá elegís cuáles: si ocultás uno, el
        bot no lo manda; si el cliente lo pide, le ofrece los otros y le dice que escriba «asesor» para que la oficina
        se lo mande. Con la cuponera oculta, el cupón de pago lo manda siempre la oficina.
      </Text>

      <Stack gap="xs" mt="md">
        {!canEdit && <SuperAdminOnlyNote />}
        <fieldset disabled={!canEdit} className="contents">
          {isLoading && <PanelState kind="loading" bare />}

          {isError && <PanelState kind="error" title="No se pudieron cargar los documentos." bare />}

          {documents && documents.length > 0 && (
            <ul className="divide-y divide-line-2 overflow-hidden rounded-md border border-line-2">
              {documents.map(document => (
                <li
                  key={document.code}
                  className={cn('flex items-center gap-3 px-3 py-2', !document.isActive && 'bg-muted/40 opacity-70')}
                >
                  <Badge variant="light" color="gray" size="sm" radius="sm" ff="monospace" tt="none">
                    {document.code}
                  </Badge>

                  <div className="min-w-0 flex-1">
                    <Group gap={6} wrap="wrap">
                      <Text size="sm" fw={500} truncate>
                        {document.name}
                      </Text>
                      {!document.isActive && (
                        <Badge variant="light" color="gray" size="sm" radius="sm">
                          Oculto
                        </Badge>
                      )}
                    </Group>
                  </div>

                  <ActionIcon
                    variant="subtle"
                    color="gray"
                    onClick={() => toggle(document)}
                    disabled={update.isPending}
                    aria-label={document.isActive ? `Ocultar ${document.name}` : `Mostrar ${document.name}`}
                    title={document.isActive ? `Ocultar ${document.name}` : `Mostrar ${document.name}`}
                  >
                    {document.isActive ? <Eye className="size-4" /> : <EyeOff className="size-4" />}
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
