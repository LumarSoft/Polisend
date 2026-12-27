'use client'

import { useEffect, type ReactNode } from 'react'
import { Box, useTabsContext, type BoxProps } from '@mantine/core'
import { Crossfade } from './crossfade'

interface TabPanelProps extends BoxProps {
  value: string
  children: ReactNode
}

/** `Tabs.Panel` for one tab that always shows: Mantine's hides itself as soon as its tab is not the open one. */
function TabPanel({ value, children, ...box }: TabPanelProps) {
  const { getPanelId, getTabId, setMountedPanel } = useTabsContext()
  // What gives the tab its aria-controls.
  useEffect(() => {
    setMountedPanel(value, true)
    return () => setMountedPanel(value, false)
  }, [value, setMountedPanel])

  return (
    <Box role="tabpanel" id={getPanelId(value)} aria-labelledby={getTabId(value)} {...box}>
      {children}
    </Box>
  )
}

/**
 * The content of a `Tabs`, one entry per tab: goes inside it in place of a `Tabs.Panel` each. Going to another tab
 * fades from one to the other, and only the open one stays mounted.
 */
export function TabPanels({ panels, ...box }: { panels: Record<string, ReactNode> } & BoxProps) {
  const { value } = useTabsContext()
  if (value === null) return null
  return (
    <Crossfade swapKey={value}>
      <TabPanel value={value} {...box}>
        {panels[value]}
      </TabPanel>
    </Crossfade>
  )
}
