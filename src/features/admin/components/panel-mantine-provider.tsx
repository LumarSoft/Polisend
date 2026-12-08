'use client'

import type { ReactNode } from 'react'
import { MantineProvider, Tabs, createTheme, type CSSVariablesResolver } from '@mantine/core'
import { usePanelTheme } from '../context/panel-theme-context'

/**
 * Mantine's theme for the panel's screens rebuilt with it (Inicio, Rechazos). Dense and dark-first, with Geist and
 * the classic bluish dark greys. Its colours are not its own: the resolver below points Mantine's body, text, borders
 * and primary colour at the panel's tokens, so a Mantine screen follows whatever palette and mode the user picked.
 */
const theme = createTheme({
  primaryColor: 'violet',
  fontFamily: 'var(--font-geist), system-ui, sans-serif',
  fontFamilyMonospace: 'var(--font-geist-mono), ui-monospace, monospace',
  headings: { fontFamily: 'var(--font-geist), system-ui, sans-serif', fontWeight: '600' },
  defaultRadius: 'sm',
  cursorType: 'pointer',
  colors: {
    dark: [
      '#c1c2c5',
      '#a6a7ab',
      '#909296',
      '#5c5f66',
      '#373a40',
      '#2c2e33',
      '#25262b',
      '#1a1b1e',
      '#141517',
      '#101113',
    ],
  },
  components: {
    // Mantine stretches a tab's label, which leaves its icon at the far edge of a wide (grow) tab.
    Tabs: Tabs.extend({ styles: { tab: { justifyContent: 'center' }, tabLabel: { flex: 'none' } } }),
  },
})

// Same for both modes: every value is a panel token, which already changes with the mode.
const panelColors: Record<string, string> = {
  '--mantine-color-body': 'var(--background)',
  '--mantine-color-text': 'var(--foreground)',
  '--mantine-color-dimmed': 'var(--muted-foreground)',
  '--mantine-color-default': 'var(--card)',
  '--mantine-color-default-hover': 'var(--accent)',
  '--mantine-color-default-color': 'var(--foreground)',
  '--mantine-color-default-border': 'var(--border)',
  '--mantine-color-placeholder': 'var(--color-faint-2)',
  '--mantine-primary-color-filled': 'var(--color-ember)',
  '--mantine-primary-color-filled-hover': 'color-mix(in srgb, var(--color-ember) 86%, black)',
  '--mantine-primary-color-light': 'var(--color-ember-soft)',
  '--mantine-primary-color-light-hover': 'var(--color-ember-ring)',
  '--mantine-primary-color-light-color': 'var(--color-ember-2)',
  '--mantine-primary-color-contrast': 'var(--color-on-ember)',
  '--mantine-color-violet-filled': 'var(--color-ember)',
  '--mantine-color-violet-filled-hover': 'color-mix(in srgb, var(--color-ember) 86%, black)',
  '--mantine-color-violet-light': 'var(--color-ember-soft)',
  '--mantine-color-violet-light-hover': 'var(--color-ember-ring)',
  '--mantine-color-violet-light-color': 'var(--color-ember-2)',
  '--mantine-color-violet-text': 'var(--color-ember-2)',
  '--mantine-color-violet-outline': 'var(--color-ember)',
  '--mantine-color-violet-outline-hover': 'var(--color-ember-soft)',
}

/**
 * Mantine 9 paints the `light` variant (badges, alerts, theme icons) as a solid dark shade in dark mode; the compact
 * look wants the colour at 15 % over the surface, so the state colours of the panel get that instead.
 */
const STATE_COLORS = ['red', 'green', 'yellow', 'blue', 'gray', 'orange', 'teal', 'cyan'] as const

const darkStateColors: Record<string, string> = Object.fromEntries(
  STATE_COLORS.flatMap(color => [
    [`--mantine-color-${color}-light`, `color-mix(in srgb, var(--mantine-color-${color}-6) 15%, transparent)`],
    [`--mantine-color-${color}-light-hover`, `color-mix(in srgb, var(--mantine-color-${color}-6) 22%, transparent)`],
    [`--mantine-color-${color}-light-color`, `var(--mantine-color-${color}-3)`],
  ]),
)

const resolver: CSSVariablesResolver = () => ({
  variables: {},
  light: panelColors,
  dark: { ...darkStateColors, ...panelColors },
})

export function PanelMantineProvider({ children }: { children: ReactNode }) {
  const { isDark } = usePanelTheme()
  return (
    <MantineProvider theme={theme} forceColorScheme={isDark ? 'dark' : 'light'} cssVariablesResolver={resolver}>
      {children}
    </MantineProvider>
  )
}
