'use client'

import { useCallback, useState } from 'react'
import { FloatingIndicator, Tabs, type TabsListProps } from '@mantine/core'
import { useReducedMotion } from 'framer-motion'
import { cn } from '@/lib/utils'

interface Sides {
  list: HTMLElement
  tab: HTMLElement | null
}

/** Mantine's `Tabs.List` with one line under the open tab that slides to the next one, instead of one line per tab. */
export function TabsList({ className, children, ...props }: TabsListProps) {
  const reduced = useReducedMotion()
  const [sides, setSides] = useState<Sides | null>(null)

  const follow = useCallback((list: HTMLDivElement | null) => {
    if (!list) return
    const read = () => {
      const tab = list.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]')
      setSides(current => (current?.list === list && current.tab === tab ? current : { list, tab }))
    }
    read()
    const observer = new MutationObserver(read)
    observer.observe(list, { subtree: true, childList: true, attributes: true, attributeFilter: ['aria-selected'] })
    return () => observer.disconnect()
  }, [])

  return (
    <Tabs.List ref={follow} className={cn('[&>[role=tab]]:border-b-transparent!', className)} {...props}>
      {children}
      <FloatingIndicator
        parent={sides?.list}
        target={sides?.tab}
        transitionDuration={reduced ? 0 : 220}
        className="pointer-events-none border-b-2 border-(--tabs-color) ease-out!"
      />
    </Tabs.List>
  )
}
