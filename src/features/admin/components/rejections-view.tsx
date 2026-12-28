'use client'

import { useRef } from 'react'
import { BanknoteX, FileSpreadsheet, Upload } from 'lucide-react'
import { Alert, Button, Paper, ScrollArea, Text, UnstyledButton } from '@mantine/core'
import { cn } from '@/lib/utils'
import { useRejectionImports } from '../hooks/use-rejections'
import { useRejectionUpload } from '../hooks/use-rejection-upload'
import { useTenantQueriesEnabled } from '../hooks/use-tenant-queries'
import { formatMoment } from '../lib/rejections-format'
import { RejectionImportDetail, type ReplyFilter } from './rejection-import-detail'
import { NetworkFilter } from './network-filter'
import { NoticeTextButton } from './notice-text-dialog'
import { RequirePrincipal } from './require-principal'
import { Crossfade, listState } from './crossfade'
import { PageContainer, PageHeader, PanelState } from './panel-ui'
import { choice, idParam } from '../lib/address-params'
import { useAddressFilters } from '../hooks/use-address'

const ADDRESS_FILTERS = {
  pickedId: idParam('excel'),
  reply: choice<ReplyFilter>('respuesta', ['all', 'replied', 'unanswered'], 'all'),
}

export function RejectionsView() {
  // Nothing loads while an Owner's zone change left it without a principal (RequirePrincipal shows why).
  const tenantEnabled = useTenantQueriesEnabled()
  const { data, isLoading, isError } = useRejectionImports(tenantEnabled)
  const [{ pickedId, reply }, setFilters] = useAddressFilters(ADDRESS_FILTERS)
  // Which answers are shown is of the Excel on screen.
  const pick = (id: number | null) => setFilters({ pickedId: id, reply: 'all' })
  const { upload, busy } = useRejectionUpload(pick)
  const fileInput = useRef<HTMLInputElement>(null)

  const imports = data?.imports ?? []
  // The one picked, else the latest Excel.
  const selectedId = imports.some(item => item.id === pickedId) ? pickedId : (imports[0]?.id ?? null)

  return (
    <PageContainer width="wide">
      <input
        ref={fileInput}
        type="file"
        accept=".xls,.xlsx"
        className="hidden"
        onChange={event => {
          const file = event.target.files?.[0]
          event.target.value = ''
          if (file) void upload(file)
        }}
      />
      <PageHeader
        title="Rechazos"
        icon={BanknoteX}
        description="Cargá el Excel de débitos rechazados que baja de Triunfo (el de CBU o el de tarjetas) y el bot le avisa a cada cliente por WhatsApp."
        actions={
          <>
            {/* An Owner's Zona › Principal: an Excel is the whole principal's, not a productor's. */}
            <NetworkFilter showProducer={false} />
            {tenantEnabled && (
              <>
                <NoticeTextButton kind="payment_rejection" />
                <Button
                  data-help="rechazos-cargar"
                  onClick={() => fileInput.current?.click()}
                  loading={busy}
                  leftSection={<Upload className="size-4" />}
                >
                  Cargar Excel
                </Button>
              </>
            )}
          </>
        }
      />

      <RequirePrincipal showFilter={false}>
        {data && !data.templateReady && (
          <Alert color="yellow" variant="light" radius="md" mb="md">
            El mensaje de WhatsApp para avisar rechazos está en revisión de Meta. Ya podés cargar los Excel; el botón de
            enviar se habilita cuando lo aprueben.
          </Alert>
        )}

        <Crossfade swapKey={listState({ isLoading, isError, isEmpty: imports.length === 0 })}>
          {isError ? (
            <PanelState kind="error" title="No se pudieron cargar los rechazos." />
          ) : isLoading ? (
            <PanelState kind="loading" skeleton="rows" />
          ) : imports.length === 0 ? (
            <PanelState
              kind="empty"
              icon={FileSpreadsheet}
              title="Todavía no cargaste ningún Excel de rechazos."
              action={
                <Button
                  variant="default"
                  onClick={() => fileInput.current?.click()}
                  loading={busy}
                  leftSection={<Upload className="size-4" />}
                >
                  Cargar el primero
                </Button>
              }
            />
          ) : (
            <div className="flex flex-col gap-3">
              <ScrollArea type="hover" scrollbarSize={6} offsetScrollbars="x">
                <ul className="flex gap-2 pb-1">
                  {imports.map(item => {
                    const sent = (item.counts.SENT ?? 0) + (item.counts.MARKED ?? 0)
                    const total = Object.values(item.counts).reduce((sum, n) => sum + (n ?? 0), 0)
                    const active = item.id === selectedId
                    return (
                      <li key={item.id} className="w-[240px] shrink-0">
                        <UnstyledButton
                          onClick={() => pick(item.id)}
                          aria-pressed={active}
                          className={cn(
                            'w-full rounded-md border px-3 py-2 transition-colors',
                            active ? 'border-ember-ring bg-ember-soft' : 'border-line-2 bg-card hover:bg-secondary/60',
                          )}
                        >
                          <Text size="sm" fw={500} truncate>
                            {item.fileName}
                          </Text>
                          <Text size="xs" c="dimmed" mt={2}>
                            {formatMoment(item.createdAt)} ·{' '}
                            <span className="font-mono tabular-nums">
                              {sent}/{total}
                            </span>{' '}
                            avisados
                          </Text>
                        </UnstyledButton>
                      </li>
                    )
                  })}
                </ul>
              </ScrollArea>

              <Paper
                component="section"
                data-help="rechazos-carga"
                withBorder
                radius="md"
                className="min-w-0 overflow-hidden"
              >
                {selectedId !== null && (
                  <RejectionImportDetail
                    key={selectedId}
                    importId={selectedId}
                    replyFilter={reply}
                    onReplyFilter={next => setFilters({ reply: next })}
                    onDeleted={() => pick(null)}
                  />
                )}
              </Paper>
            </div>
          )}
        </Crossfade>
      </RequirePrincipal>
    </PageContainer>
  )
}
