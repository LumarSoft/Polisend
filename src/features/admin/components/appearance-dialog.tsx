'use client'

import { Check, Monitor, Moon, Sun, type LucideIcon } from 'lucide-react'
import { Group, SegmentedControl, Stack, Text, UnstyledButton } from '@mantine/core'
import { cn } from '@/lib/utils'
import { usePanelTheme } from '../context/panel-theme-context'
import { PANEL_PALETTES, type PanelMode, type PanelPalette } from '../lib/panel-theme'
import { Modal } from './panel-modal'

const MODE_OPTIONS: { mode: PanelMode; label: string; icon: LucideIcon }[] = [
  { mode: 'light', label: 'Claro', icon: Sun },
  { mode: 'dark', label: 'Oscuro', icon: Moon },
  { mode: 'system', label: 'Automático', icon: Monitor },
]

// A tiny panel drawn with the palette's own tokens, in the current mode.
function PalettePreview({ id }: { id: PanelPalette['id'] }) {
  return (
    <div data-palette={id} aria-hidden className="flex h-[68px] overflow-hidden rounded-sm bg-sidebar">
      <div className="flex w-[34%] flex-col gap-1.5 p-2">
        <span className="h-1.5 w-3/4 rounded-full bg-ink-3/25" />
        <span className="flex h-3 items-center rounded-[4px] bg-ember-soft px-1">
          <span className="h-1 w-3/4 rounded-full bg-ember-2" />
        </span>
        <span className="h-1.5 w-2/3 rounded-full bg-ink-3/25" />
        <span className="h-1.5 w-1/2 rounded-full bg-ink-3/25" />
      </div>
      <div className="my-1.5 mr-1.5 flex flex-1 flex-col gap-1.5 rounded-md bg-background p-2 shadow-[0_0_0_1px_var(--color-line)]">
        <span className="h-1.5 w-2/3 rounded-full bg-ink/70" />
        <span className="h-1.5 w-1/2 rounded-full bg-faint-2/50" />
        <span className="mt-auto flex items-center gap-1">
          <span className="h-3 w-8 rounded-[4px] bg-ember" />
          <span className="h-3 w-5 rounded-[4px] bg-canvas-2" />
        </span>
      </div>
    </div>
  )
}

export function AppearanceDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const { mode, palette, isDark, setMode, setPalette } = usePanelTheme()

  return (
    <Modal.Root opened={open} onClose={() => onOpenChange(false)} centered size={560}>
      <Modal.Overlay />
      <Modal.Content data-help="apariencia-opciones">
        <Modal.Header>
          <Modal.Title fw={600}>Apariencia</Modal.Title>
          <Modal.CloseButton />
        </Modal.Header>
        <Modal.Body>
          <Stack gap="lg">
            <Text size="sm" c="dimmed" mt={-8}>
              Elegí cómo se ve el panel. Se guarda en este navegador y no cambia nada para los demás.
            </Text>

            <Stack component="section" gap={8}>
              <SectionTitle>Modo</SectionTitle>
              <SegmentedControl
                aria-label="Modo"
                fullWidth
                value={mode}
                onChange={next => setMode(next as PanelMode)}
                data={MODE_OPTIONS.map(option => ({
                  value: option.mode,
                  label: (
                    <Group gap={6} justify="center" wrap="nowrap">
                      <option.icon className="size-4" />
                      <span>{option.label}</span>
                    </Group>
                  ),
                }))}
              />
              {mode === 'system' && (
                <Text size="xs" c="dimmed">
                  Sigue el modo de tu computadora (ahora está en {isDark ? 'oscuro' : 'claro'}).
                </Text>
              )}
            </Stack>

            <Stack component="section" gap={8}>
              <SectionTitle>Colores</SectionTitle>
              <div role="radiogroup" aria-label="Colores" className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {PANEL_PALETTES.map(option => {
                  const selected = option.id === palette
                  return (
                    <UnstyledButton
                      key={option.id}
                      role="radio"
                      aria-checked={selected}
                      onClick={() => setPalette(option.id)}
                      className={cn(
                        'flex flex-col gap-2 rounded-md border bg-card p-1.5 text-left transition-[border-color,box-shadow] outline-none focus-visible:ring-2 focus-visible:ring-ember-ring',
                        selected
                          ? 'border-ember shadow-[0_0_0_2px_var(--color-ember-soft)]'
                          : 'border-line-2 hover:border-line-strong',
                      )}
                    >
                      <PalettePreview id={option.id} />
                      <Group gap="xs" justify="space-between" align="flex-start" wrap="nowrap" px={4} pb={2}>
                        <div className="grid min-w-0 leading-tight">
                          <Text size="sm" fw={selected ? 600 : 400} truncate>
                            {option.label}
                          </Text>
                          <Text size="xs" c="dimmed">
                            {option.description}
                          </Text>
                        </div>
                        {selected && <Check className="mt-0.5 size-4 shrink-0 text-ember-2" />}
                      </Group>
                    </UnstyledButton>
                  )
                })}
              </div>
            </Stack>
          </Stack>
        </Modal.Body>
      </Modal.Content>
    </Modal.Root>
  )
}

function SectionTitle({ children }: { children: string }) {
  return (
    <Text component="h3" size="xs" c="dimmed" tt="uppercase" fw={500} lts="0.06em">
      {children}
    </Text>
  )
}
