'use client'

import { useState, type FormEvent } from 'react'
import { Pencil, Plus, Save, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { useQueryClient } from '@tanstack/react-query'
import {
  ActionIcon,
  Badge,
  Button,
  Checkbox,
  Group,
  Paper,
  Stack,
  Text,
  TextInput,
  UnstyledButton,
} from '@mantine/core'
import { pricingPlansService } from '@/services/pricing-plans.service'
import type { CreatePlanRequest, FixedProductType, ProductPlan } from '@/types/api/pricing'
import { useAuth } from '../context/auth-context'
import { useLastPresent } from '../hooks/use-last-present'
import { usePricingPlans } from '../hooks/use-pricing-plans'
import { usePricingPlansActions } from '../hooks/use-pricing-plans-actions'
import { SuperAdminOnlyNote } from './super-admin-only-note'
import { PanelState } from './panel-ui'
import { Modal } from './panel-modal'

const FIXED_PRODUCTS: { value: FixedProductType; label: string }[] = [
  { value: 'bolso', label: 'Bolso protegido' },
  { value: 'hogar', label: 'Hogar' },
]

function money(value: number): string {
  return value.toLocaleString('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 })
}

const coverageKey = (label: string, category: string = '') =>
  `${label.trim().toLowerCase()}__${category.trim().toLowerCase()}`

interface CoverageType {
  label: string
  category: string
}

interface CoverageRow extends CoverageType {
  amount: string
}

interface FormState {
  productType: FixedProductType
  name: string
  monthlyPrice: string
  description: string
  coverageItems: CoverageRow[]
  isActive: boolean
  sortOrder: string
}

function getProductCoverageTypes(plans: ProductPlan[]): CoverageType[] {
  const seen = new Set<string>()
  const result: CoverageType[] = []
  for (const plan of plans) {
    for (const c of plan.coverageItems) {
      const key = coverageKey(c.label, c.category)
      if (!seen.has(key)) {
        seen.add(key)
        result.push({ label: c.label, category: c.category ?? '' })
      }
    }
  }
  return result
}

const emptyRow = (): CoverageRow => ({ label: '', category: '', amount: '' })

function emptyForm(productType: FixedProductType, coverageTypes?: CoverageType[]): FormState {
  return {
    productType,
    name: '',
    monthlyPrice: '',
    description: '',
    coverageItems: coverageTypes?.length ? coverageTypes.map(ct => ({ ...ct, amount: '' })) : [emptyRow()],
    isActive: true,
    sortOrder: '0',
  }
}

function planToForm(plan: ProductPlan): FormState {
  return {
    productType: plan.productType as FixedProductType,
    name: plan.name,
    monthlyPrice: String(plan.monthlyPrice),
    description: plan.description ?? '',
    coverageItems: plan.coverageItems.length
      ? plan.coverageItems.map(c => ({ label: c.label, category: c.category ?? '', amount: String(c.amount) }))
      : [emptyRow()],
    isActive: plan.isActive,
    sortOrder: String(plan.sortOrder),
  }
}

export function PricingPlansSection({ canEdit }: { canEdit: boolean }) {
  const { token } = useAuth()
  const queryClient = useQueryClient()
  const { data: plans, isLoading } = usePricingPlans()
  const { create, update, remove } = usePricingPlansActions()

  // Plan dialog
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editing, setEditing] = useState<ProductPlan | null>(null)
  const [form, setForm] = useState<FormState>(emptyForm('bolso'))
  // The plan whose delete is being confirmed.
  const [deleting, setDeleting] = useState<ProductPlan | null>(null)
  const shownDeleting = useLastPresent(deleting)

  // Coverage type editing per product
  const [coverageDraft, setCoverageDraft] = useState<Record<string, CoverageType[]>>({})
  const [coverageEditing, setCoverageEditing] = useState<Record<string, boolean>>({})
  const [coverageSyncing, setCoverageSyncing] = useState<Record<string, boolean>>({})

  const openCreate = (productType: FixedProductType) => {
    setEditing(null)
    const coverageTypes = getProductCoverageTypes((plans ?? []).filter(p => p.productType === productType))
    setForm(emptyForm(productType, coverageTypes))
    setDialogOpen(true)
  }

  const openEdit = (plan: ProductPlan) => {
    setEditing(plan)
    setForm(planToForm(plan))
    setDialogOpen(true)
  }

  const setField = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setForm(prev => ({ ...prev, [key]: value }))

  const updateRow = (index: number, key: keyof CoverageRow, value: string) =>
    setForm(prev => ({
      ...prev,
      coverageItems: prev.coverageItems.map((row, i) => (i === index ? { ...row, [key]: value } : row)),
    }))

  const addRow = () => setForm(prev => ({ ...prev, coverageItems: [...prev.coverageItems, emptyRow()] }))

  const removeRow = (index: number) =>
    setForm(prev => ({ ...prev, coverageItems: prev.coverageItems.filter((_, i) => i !== index) }))

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    const price = Number(form.monthlyPrice)
    if (!form.name.trim() || !Number.isFinite(price) || price < 0) {
      toast.error('Completá nombre y un precio válido.')
      return
    }
    const coverageItems = form.coverageItems
      .filter(r => r.label.trim() && r.amount !== '' && Number.isFinite(Number(r.amount)))
      .map(r => ({ label: r.label.trim(), category: r.category.trim() || undefined, amount: Number(r.amount) }))

    const payload: CreatePlanRequest = {
      productType: form.productType,
      name: form.name.trim(),
      monthlyPrice: price,
      description: form.description.trim() || undefined,
      coverageItems,
      isActive: form.isActive,
      sortOrder: Number(form.sortOrder) || 0,
    }

    const onSuccess = () => {
      toast.success(editing ? 'Plan actualizado' : 'Plan creado')
      setDialogOpen(false)
    }
    const onError = () => toast.error('No se pudo guardar. Intentá de nuevo.')

    if (editing) {
      update.mutate(
        {
          id: editing.id,
          data: {
            name: payload.name,
            monthlyPrice: payload.monthlyPrice,
            description: payload.description,
            coverageItems: payload.coverageItems,
            isActive: payload.isActive,
            sortOrder: payload.sortOrder,
          },
        },
        { onSuccess, onError },
      )
    } else {
      create.mutate(payload, { onSuccess, onError })
    }
  }

  const handleDelete = (plan: ProductPlan) => {
    remove.mutate(plan.id, {
      onSuccess: () => toast.success('Plan eliminado'),
      onError: () => toast.error('No se pudo eliminar.'),
    })
  }

  // Coverage type management
  const startCoverageEdit = (productType: string, currentTypes: CoverageType[]) => {
    setCoverageDraft(prev => ({
      ...prev,
      [productType]: currentTypes.length ? [...currentTypes] : [{ label: '', category: '' }],
    }))
    setCoverageEditing(prev => ({ ...prev, [productType]: true }))
  }

  const cancelCoverageEdit = (productType: string) => setCoverageEditing(prev => ({ ...prev, [productType]: false }))

  const updateCoverageType = (productType: string, index: number, key: keyof CoverageType, value: string) =>
    setCoverageDraft(prev => ({
      ...prev,
      [productType]: (prev[productType] ?? []).map((ct, i) => (i === index ? { ...ct, [key]: value } : ct)),
    }))

  const addCoverageType = (productType: string) =>
    setCoverageDraft(prev => ({
      ...prev,
      [productType]: [...(prev[productType] ?? []), { label: '', category: '' }],
    }))

  const removeCoverageType = (productType: string, index: number) =>
    setCoverageDraft(prev => ({
      ...prev,
      [productType]: (prev[productType] ?? []).filter((_, i) => i !== index),
    }))

  const syncCoverages = async (productType: string) => {
    const newTypes = (coverageDraft[productType] ?? []).filter(ct => ct.label.trim())
    if (newTypes.length === 0) {
      toast.error('Agregá al menos una cobertura.')
      return
    }
    setCoverageSyncing(prev => ({ ...prev, [productType]: true }))
    try {
      const productPlans = (plans ?? []).filter(p => p.productType === productType)
      for (const plan of productPlans) {
        const newItems = newTypes.map(ct => {
          const existing = plan.coverageItems.find(
            c => coverageKey(c.label, c.category) === coverageKey(ct.label, ct.category),
          )
          return { label: ct.label.trim(), category: ct.category.trim() || undefined, amount: existing?.amount ?? 0 }
        })
        await pricingPlansService.update(token!, plan.id, { coverageItems: newItems })
      }
      void queryClient.invalidateQueries({ queryKey: ['admin', 'pricing'] })
      toast.success(
        (plans ?? []).filter(p => p.productType === productType).length > 0
          ? 'Coberturas guardadas y sincronizadas en todos los planes.'
          : 'Coberturas guardadas.',
      )
      setCoverageEditing(prev => ({ ...prev, [productType]: false }))
    } catch {
      toast.error('No se pudo sincronizar. Intentá de nuevo.')
    } finally {
      setCoverageSyncing(prev => ({ ...prev, [productType]: false }))
    }
  }

  const saving = create.isPending || update.isPending

  return (
    <Paper withBorder radius="md" p="md" className="max-w-xl">
      <Text component="h2" fz={14} fw={600}>
        Planes y precios
      </Text>
      <Text fz={13} c="dimmed" mt={4}>
        Definí las coberturas de cada producto una sola vez y luego creá los planes indicando los montos.
      </Text>
      <Stack gap="xl" mt="md">
        {!canEdit && <SuperAdminOnlyNote />}
        <fieldset disabled={!canEdit} className="contents">
          {isLoading ? (
            <PanelState kind="loading" bare />
          ) : (
            FIXED_PRODUCTS.map(product => {
              const productPlans = (plans ?? []).filter(p => p.productType === product.value)
              const coverageTypes = getProductCoverageTypes(productPlans)
              const isEditingCoverage = coverageEditing[product.value] ?? false
              const draft = coverageDraft[product.value] ?? []
              const isSyncing = coverageSyncing[product.value] ?? false

              return (
                <Stack key={product.value} gap="sm">
                  <Text component="h3" fz={13} fw={600}>
                    {product.label}
                  </Text>

                  {/* Coverage types section */}
                  <Paper withBorder radius="md" p="sm" className="bg-canvas-2">
                    <Group justify="space-between" mb="xs">
                      <SubLabel>Coberturas del producto</SubLabel>
                      {!isEditingCoverage && (
                        <UnstyledButton
                          onClick={() => startCoverageEdit(product.value, coverageTypes)}
                          className="flex items-center gap-1 text-[11.5px] text-muted-foreground hover:text-foreground"
                        >
                          <Pencil className="size-3" />
                          {coverageTypes.length > 0 ? 'Editar' : 'Definir'}
                        </UnstyledButton>
                      )}
                    </Group>

                    {isEditingCoverage ? (
                      <Stack gap="xs">
                        <div className="grid grid-cols-[1fr_minmax(80px,0.6fr)_auto] gap-2 px-1">
                          <SubLabel>Nombre</SubLabel>
                          <SubLabel>Rubro</SubLabel>
                          <span className="w-7" />
                        </div>
                        {draft.map((ct, i) => (
                          <div key={i} className="grid grid-cols-[1fr_minmax(80px,0.6fr)_auto] items-center gap-2">
                            <TextInput
                              size="xs"
                              value={ct.label}
                              onChange={e => updateCoverageType(product.value, i, 'label', e.target.value)}
                              placeholder="Incendio"
                            />
                            <TextInput
                              size="xs"
                              value={ct.category}
                              onChange={e => updateCoverageType(product.value, i, 'category', e.target.value)}
                              placeholder="EDIFICIO"
                            />
                            <ActionIcon
                              variant="subtle"
                              color="red"
                              onClick={() => removeCoverageType(product.value, i)}
                              disabled={draft.length === 1}
                              aria-label="Quitar cobertura"
                              title="Quitar cobertura"
                            >
                              <Trash2 className="size-4" />
                            </ActionIcon>
                          </div>
                        ))}
                        <Button
                          type="button"
                          size="xs"
                          variant="default"
                          className="w-fit"
                          onClick={() => addCoverageType(product.value)}
                          leftSection={<Plus className="size-3.5" />}
                        >
                          Agregar cobertura
                        </Button>
                        <Group gap="xs" mt={4}>
                          <Button
                            type="button"
                            size="xs"
                            onClick={() => void syncCoverages(product.value)}
                            loading={isSyncing}
                            leftSection={<Save className="size-3.5" />}
                          >
                            {productPlans.length > 0 ? 'Guardar y sincronizar en todos los planes' : 'Guardar'}
                          </Button>
                          <Button
                            type="button"
                            size="xs"
                            variant="subtle"
                            color="gray"
                            onClick={() => cancelCoverageEdit(product.value)}
                            disabled={isSyncing}
                          >
                            Cancelar
                          </Button>
                        </Group>
                      </Stack>
                    ) : coverageTypes.length === 0 ? (
                      <Text fz={12} c="dimmed">
                        Sin coberturas definidas todavía.
                      </Text>
                    ) : (
                      <ul className="flex flex-col gap-1.5">
                        {coverageTypes.map(ct => (
                          <li
                            key={coverageKey(ct.label, ct.category)}
                            className="flex items-center gap-2 text-[12.5px] text-muted-foreground"
                          >
                            <span className="size-1 shrink-0 rounded-full bg-faint" />
                            {ct.label}
                            {ct.category && <span className="text-[10.5px] text-faint">· {ct.category}</span>}
                          </li>
                        ))}
                      </ul>
                    )}
                  </Paper>

                  {/* Plans list */}
                  <Group justify="space-between">
                    <SubLabel>Planes</SubLabel>
                    <Button
                      type="button"
                      size="xs"
                      variant="default"
                      onClick={() => openCreate(product.value)}
                      leftSection={<Plus className="size-3.5" />}
                    >
                      Nuevo plan
                    </Button>
                  </Group>

                  {productPlans.length === 0 ? (
                    <PanelState kind="empty" title="Sin planes todavía." className="py-4" />
                  ) : (
                    <ul className="divide-y divide-line-2 overflow-hidden rounded-md border border-line-2">
                      {productPlans.map(plan => (
                        <li key={plan.id} className="flex items-center gap-2 px-3 py-2">
                          <div className="min-w-0 flex-1">
                            <Group gap={8} wrap="nowrap">
                              <Text size="sm" fw={500} truncate>
                                {plan.name}
                              </Text>
                              {!plan.isActive && (
                                <Badge variant="light" color="gray" size="xs" radius="sm">
                                  Inactivo
                                </Badge>
                              )}
                            </Group>
                            <Text fz={12} c="dimmed">
                              <span className="font-mono tabular-nums">{money(plan.monthlyPrice)}</span> / mes
                            </Text>
                          </div>
                          <ActionIcon
                            variant="subtle"
                            color="gray"
                            onClick={() => openEdit(plan)}
                            aria-label="Editar plan"
                            title="Editar plan"
                          >
                            <Pencil className="size-4" />
                          </ActionIcon>
                          <ActionIcon
                            variant="subtle"
                            color="red"
                            onClick={() => setDeleting(plan)}
                            aria-label="Eliminar plan"
                            title="Eliminar plan"
                          >
                            <Trash2 className="size-4" />
                          </ActionIcon>
                        </li>
                      ))}
                    </ul>
                  )}
                </Stack>
              )
            })
          )}
        </fieldset>
      </Stack>

      <Modal
        opened={deleting !== null}
        onClose={() => setDeleting(null)}
        centered
        size="md"
        title={<Text fw={600}>¿Eliminar el plan &quot;{shownDeleting?.name}&quot;?</Text>}
      >
        <Text size="sm" c="dimmed">
          Dejará de aparecer en el cotizador. Esta acción no se puede deshacer.
        </Text>
        <Group justify="flex-end" gap="xs" mt="lg">
          <Button type="button" variant="default" onClick={() => setDeleting(null)}>
            Cancelar
          </Button>
          <Button
            type="button"
            onClick={() => {
              if (deleting) handleDelete(deleting)
              setDeleting(null)
            }}
          >
            Eliminar
          </Button>
        </Group>
      </Modal>

      <Modal
        opened={dialogOpen}
        onClose={() => setDialogOpen(false)}
        centered
        size="md"
        title={
          <div>
            <Text fw={600}>{editing ? 'Editar plan' : 'Nuevo plan'}</Text>
            <Text size="sm" c="dimmed">
              {FIXED_PRODUCTS.find(p => p.value === form.productType)?.label}
            </Text>
          </div>
        }
      >
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <TextInput
            id="plan-name"
            label="Nombre"
            value={form.name}
            onChange={e => setField('name', e.target.value)}
            placeholder="Básico, Plus…"
            required
            withAsterisk={false}
          />

          <div className="grid grid-cols-2 gap-3">
            <TextInput
              id="plan-price"
              label="Precio mensual (ARS)"
              type="number"
              min={0}
              step="0.01"
              value={form.monthlyPrice}
              onChange={e => setField('monthlyPrice', e.target.value)}
              placeholder="4200"
              required
              withAsterisk={false}
              classNames={{ input: 'font-mono tabular-nums' }}
            />
            <TextInput
              id="plan-order"
              label="Orden"
              type="number"
              min={0}
              value={form.sortOrder}
              onChange={e => setField('sortOrder', e.target.value)}
              classNames={{ input: 'font-mono tabular-nums' }}
            />
          </div>

          <TextInput
            id="plan-desc"
            label="Descripción (opcional)"
            value={form.description}
            onChange={e => setField('description', e.target.value)}
            placeholder="Protección esencial…"
          />

          {/* Coverage section: amounts-only when types exist, full editor for first plan */}
          {(() => {
            const productPlans = (plans ?? []).filter(p => p.productType === form.productType)
            const coverageTypes = getProductCoverageTypes(productPlans)
            const showAmountsOnly = editing !== null || coverageTypes.length > 0

            if (showAmountsOnly) {
              return (
                <Stack gap="xs">
                  <Text fz={14} fw={500}>
                    Montos asegurados
                  </Text>
                  <Stack gap={6}>
                    {form.coverageItems.map((row, i) => (
                      <Paper key={i} withBorder radius="md" px="sm" py={6} className="bg-canvas-2">
                        <Group gap="sm" wrap="nowrap">
                          <div className="min-w-0 flex-1">
                            <Text fz={12} fw={500}>
                              {row.label}
                            </Text>
                            {row.category && <SubLabel>{row.category}</SubLabel>}
                          </div>
                          <TextInput
                            size="xs"
                            type="number"
                            min={0}
                            value={row.amount}
                            onChange={e => updateRow(i, 'amount', e.target.value)}
                            placeholder="0"
                            className="w-32"
                            classNames={{ input: 'text-right font-mono tabular-nums' }}
                          />
                        </Group>
                      </Paper>
                    ))}
                  </Stack>
                  <Text fz={11} c="dimmed">
                    Para cambiar las coberturas del producto usá la sección &quot;Coberturas del producto&quot;.
                  </Text>
                </Stack>
              )
            }

            return (
              <Stack gap="xs">
                <Text fz={14} fw={500}>
                  Coberturas
                </Text>
                <Text fz={11} c="dimmed" mt={-4}>
                  Primer plan del producto — definí las coberturas acá. Una vez creado vas a poder gestionarlas desde la
                  sección &quot;Coberturas del producto&quot;.
                </Text>
                <Stack gap="xs">
                  <div className="grid grid-cols-[1fr_minmax(70px,0.7fr)_minmax(90px,0.8fr)_auto] gap-2 px-1">
                    <SubLabel>Cobertura</SubLabel>
                    <SubLabel>Rubro</SubLabel>
                    <SubLabel>Suma ($)</SubLabel>
                    <span className="w-7" />
                  </div>
                  {form.coverageItems.map((row, i) => (
                    <div
                      key={i}
                      className="grid grid-cols-[1fr_minmax(70px,0.7fr)_minmax(90px,0.8fr)_auto] items-center gap-2"
                    >
                      <TextInput
                        size="xs"
                        value={row.label}
                        onChange={e => updateRow(i, 'label', e.target.value)}
                        placeholder="Incendio"
                      />
                      <TextInput
                        size="xs"
                        value={row.category}
                        onChange={e => updateRow(i, 'category', e.target.value)}
                        placeholder="EDIFICIO"
                      />
                      <TextInput
                        size="xs"
                        type="number"
                        min={0}
                        value={row.amount}
                        onChange={e => updateRow(i, 'amount', e.target.value)}
                        placeholder="9000000"
                        classNames={{ input: 'font-mono tabular-nums' }}
                      />
                      <ActionIcon
                        variant="subtle"
                        color="red"
                        onClick={() => removeRow(i)}
                        disabled={form.coverageItems.length === 1}
                        aria-label="Quitar cobertura"
                        title="Quitar cobertura"
                      >
                        <Trash2 className="size-4" />
                      </ActionIcon>
                    </div>
                  ))}
                </Stack>
                <Button
                  type="button"
                  size="xs"
                  variant="default"
                  className="w-fit"
                  onClick={addRow}
                  leftSection={<Plus className="size-3.5" />}
                >
                  Agregar cobertura
                </Button>
              </Stack>
            )
          })()}

          <Checkbox
            size="xs"
            checked={form.isActive}
            onChange={e => setField('isActive', e.currentTarget.checked)}
            label="Activo (visible en el cotizador)"
          />

          <Group justify="flex-end">
            <Button type="submit" loading={saving}>
              Guardar plan
            </Button>
          </Group>
        </form>
      </Modal>
    </Paper>
  )
}

/** The small uppercase label over a group of fields or a list. */
function SubLabel({ children }: { children: string }) {
  return (
    <Text fz={10} fw={600} tt="uppercase" lts="0.12em" c="dimmed">
      {children}
    </Text>
  )
}
