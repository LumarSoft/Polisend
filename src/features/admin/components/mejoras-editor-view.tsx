'use client'

import { useState } from 'react'
import { Eye, EyeOff, Pencil, Plus, Sparkles, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { Badge, Button, Group, Text } from '@mantine/core'
import { cn } from '@/lib/utils'
import type { PlatformImprovement, PlatformImprovementFilter } from '@/types/api/improvements'
import { guideScreenLabel } from '../lib/improvement-guides'
import { usePlatformImprovementActions, usePlatformImprovements } from '../hooks/use-improvements'
import { useLastPresent } from '../hooks/use-last-present'
import { useListPage, useListPager } from '../hooks/use-list-page'
import { useShownView } from '../hooks/use-shown-view'
import { Crossfade, listState } from './crossfade'
import { ImprovementCard } from './improvement-card'
import { ImprovementFormDialog } from './improvement-form-dialog'
import { ListPagination } from './list-pagination'
import { PanelState } from './panel-ui'
import { Modal } from './panel-modal'
import { choice } from '../lib/address-params'
import { useAddressFilters } from '../hooks/use-address'

const PAGE_SIZE = 10

const FILTERS: { key: PlatformImprovementFilter; label: string }[] = [
  { key: 'all', label: 'Todas' },
  { key: 'drafts', label: 'Borradores' },
  { key: 'published', label: 'Publicadas' },
]

const ADDRESS_FILTERS = {
  filter: choice(
    'estado',
    FILTERS.map(option => option.key),
    'all',
  ),
}

/** Lumar (OWNER) writes, previews and publishes the improvements the organizations read. */
export function MejorasEditorView() {
  const [{ filter }, setFilters] = useAddressFilters(ADDRESS_FILTERS)
  const page = useListPage()
  const {
    data: result,
    isLoading,
    isError,
    isPlaceholderData,
  } = usePlatformImprovements({ page, pageSize: PAGE_SIZE, filter })
  const { goTo, topRef } = useListPager(isPlaceholderData ? undefined : result?.totalPages)
  const shown = useShownView({ filter, page }, isPlaceholderData)
  const { update, remove } = usePlatformImprovementActions()
  const [editing, setEditing] = useState<PlatformImprovement | null>(null)
  const [formOpen, setFormOpen] = useState(false)
  const [deleting, setDeleting] = useState<PlatformImprovement | null>(null)
  const shownDeleting = useLastPresent(deleting)

  const visible = result?.data ?? []
  const drafts = result?.counts.drafts ?? 0

  const openForm = (improvement: PlatformImprovement | null) => {
    setEditing(improvement)
    setFormOpen(true)
  }

  const setPublished = (improvement: PlatformImprovement, published: boolean) =>
    update.mutate(
      { id: improvement.id, data: { published } },
      {
        onSuccess: () => toast.success(published ? 'Mejora publicada' : 'Pasó a borrador'),
        onError: () => toast.error('No se pudo actualizar la mejora'),
      },
    )

  const confirmDelete = () => {
    if (!deleting) return
    remove.mutate(deleting.id, {
      onSuccess: () => {
        toast.success('Mejora eliminada')
        setDeleting(null)
      },
      onError: () => toast.error('No se pudo eliminar la mejora'),
    })
  }

  return (
    <div ref={topRef} className="scroll-mt-20">
      <Group justify="space-between" align="flex-start" gap="sm" mb="md">
        <Text size="sm" c="dimmed" maw={576}>
          Lo que publiques acá lo ven los usuarios de la organización en su panel, con un aviso de nuevas.
          {drafts > 0 && ` Tenés ${drafts === 1 ? '1 borrador' : `${drafts} borradores`} sin publicar.`}
        </Text>
        <Button size="sm" onClick={() => openForm(null)} leftSection={<Plus className="size-4" />}>
          Nueva mejora
        </Button>
      </Group>

      <Group gap={6} mb="md">
        {FILTERS.map(f => (
          <Button
            key={f.key}
            size="compact-sm"
            variant={filter === f.key ? 'light' : 'default'}
            aria-pressed={filter === f.key}
            onClick={() => setFilters({ filter: f.key })}
            fw={500}
            rightSection={<span className="font-mono tabular-nums opacity-70">{result?.counts[f.key] ?? 0}</span>}
          >
            {f.label}
          </Button>
        ))}
      </Group>

      <Crossfade swapKey={listState({ isLoading, isError, isEmpty: visible.length === 0 })}>
        {isLoading && <PanelState kind="loading" skeleton="rows" />}
        {isError && <PanelState kind="error" title="No se pudieron cargar las mejoras." />}
        {!isLoading && !isError && visible.length === 0 && (
          <PanelState kind="empty" title="No hay mejoras en esta lista." />
        )}

        <Crossfade swapKey={shown.key}>
          <div className={cn('flex flex-col gap-3 transition-opacity', isPlaceholderData && 'opacity-60')}>
            {visible.map(improvement => {
              const published = !!improvement.publishedAt
              const busy = update.isPending && update.variables?.id === improvement.id
              return (
                <ImprovementCard
                  key={improvement.id}
                  improvement={improvement}
                  meta={
                    <>
                      <Badge variant={published ? 'light' : 'outline'} color="gray" size="sm" radius="sm">
                        {published ? 'Publicada' : 'Borrador'}
                      </Badge>
                      <Text size="xs" c="dimmed">
                        · {improvement.producer?.name ?? 'Todas las organizaciones'}
                      </Text>
                      {improvement.screen && (
                        <Badge
                          variant="light"
                          color="violet"
                          size="sm"
                          radius="sm"
                          tt="none"
                          leftSection={<Sparkles className="size-3" />}
                        >
                          Aviso en {guideScreenLabel(improvement.screen)}
                          {!!improvement.steps?.length &&
                            ` · ${improvement.steps.length === 1 ? '1 paso' : `${improvement.steps.length} pasos`}`}
                        </Badge>
                      )}
                    </>
                  }
                  actions={
                    <>
                      <Button
                        variant="default"
                        size="xs"
                        onClick={() => openForm(improvement)}
                        leftSection={<Pencil className="size-3.5" />}
                      >
                        Editar
                      </Button>
                      <Button
                        variant={published ? 'default' : 'filled'}
                        size="xs"
                        loading={busy}
                        onClick={() => setPublished(improvement, !published)}
                        leftSection={published ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
                      >
                        {published ? 'Pasar a borrador' : 'Publicar'}
                      </Button>
                      <Button
                        variant="subtle"
                        color="red"
                        size="xs"
                        ml="auto"
                        onClick={() => setDeleting(improvement)}
                        leftSection={<Trash2 className="size-3.5" />}
                      >
                        Eliminar
                      </Button>
                    </>
                  }
                />
              )
            })}
          </div>
        </Crossfade>

        {result && (
          <ListPagination
            page={result.page}
            pageSize={result.pageSize}
            total={result.total}
            totalPages={result.totalPages}
            noun={['mejora', 'mejoras']}
            onPageChange={goTo}
            disabled={isPlaceholderData}
            className="mt-6"
          />
        )}
      </Crossfade>

      <ImprovementFormDialog improvement={editing} open={formOpen} onOpenChange={setFormOpen} />

      <Modal
        opened={!!deleting}
        onClose={() => {
          if (!remove.isPending) setDeleting(null)
        }}
        closeOnClickOutside={!remove.isPending}
        closeOnEscape={!remove.isPending}
        withCloseButton={false}
        centered
        title={<Text fw={600}>¿Eliminar esta mejora?</Text>}
      >
        <Text size="sm" c="dimmed">
          «{shownDeleting?.title}» deja de verse en el panel de la organización. Si solo querés ocultarla un tiempo,
          pasala a borrador.
        </Text>
        <Group justify="flex-end" gap="xs" mt="lg">
          <Button variant="default" disabled={remove.isPending} onClick={() => setDeleting(null)}>
            Cancelar
          </Button>
          <Button color="red" loading={remove.isPending} onClick={confirmDelete}>
            Eliminar
          </Button>
        </Group>
      </Modal>
    </div>
  )
}
