import { useEffect, useEffectEvent, useMemo, useState, useSyncExternalStore } from 'react'
import { usePathname, useSearchParams } from 'next/navigation'
import { PAGE_PARAM, positiveInt, type AddressParam } from '../lib/address-params'
import { panelHistory, setUrlParams, type AddressChanges } from '../lib/panel-history'

/**
 * What the address says, for a screen (lib/panel-history.ts). The links of the AI assistant and its cards use the same:
 *
 *   ?tab=<value>      a screen with tabs opens on that tab (useUrlTab, also ?vista= in Tareas)
 *   ?cliente=<id>     the record open over the screen (useAddressRecord): ?siniestro=, ?numero=, ?conversation=…
 *   ?estado=<value>   its filters and its page (useAddressFilters)
 *   ?seccion=<anchor> the element with data-help="<anchor>" scrolls into view and lights up (SectionFocus)
 *
 * The address is the only place they are kept, so a link followed while the screen is already open applies too.
 */

/**
 * The query of this screen's address. It follows a change made by the panel at once, without waiting for Next, whose
 * `useSearchParams` comes later in a transition. Next keeps the last screens hidden: a hidden one keeps its own.
 */
export function useAddressParams(): URLSearchParams {
  const pathname = usePathname()
  const fromNext = useSearchParams().toString()
  const [screen] = useState(pathname)
  const address = useSyncExternalStore(panelHistory.subscribe, panelHistory.address, () => null)

  // While Next brings this screen on, the browser is still on the one before.
  const [path, query = ''] = address?.split('?') ?? []
  const current = path === pathname ? query : fromNext
  const [kept, setKept] = useState(current)
  const isOn = pathname === screen
  if (isOn && kept !== current) setKept(current)

  const shown = isOn ? current : kept
  return useMemo(() => new URLSearchParams(shown), [shown])
}

/** Writes in this screen's address, also when what is saved ends with another screen on. */
export function useSetAddress(): (changes: AddressChanges) => void {
  const pathname = usePathname()
  const [screen] = useState(pathname)
  return changes => setUrlParams(changes, screen)
}

type AddressParams<V> = { [K in keyof V]: AddressParam<V[K]> }

/**
 * A screen's filters, kept in its address. `filters` says how each one is written (lib/address-params.ts) and lives
 * outside the component. Any change but the page itself goes back to the first page.
 */
export function useAddressFilters<V extends object>(
  filters: AddressParams<V>,
): [values: V, change: (changes: Partial<V>) => void] {
  const params = useAddressParams()
  const setAddress = useSetAddress()
  const names = Object.keys(filters) as Array<keyof V>

  const values = {} as V
  for (const name of names) {
    const { name: param, read, fallback } = filters[name]
    const raw = params.get(param)
    values[name] = (raw === null ? null : read(raw)) ?? fallback
  }

  const change = (changes: Partial<V>) => {
    const written: AddressChanges = { [PAGE_PARAM.name]: null }
    for (const name of names) {
      if (!(name in changes)) continue
      const value = changes[name] as V[keyof V]
      written[filters[name].name] = value === filters[name].fallback ? null : filters[name].write(value)
    }
    setAddress(written)
  }

  return [values, change]
}

/**
 * A page that is not there any more (a link from yesterday, the last row of the last page just resolved) goes to the
 * last one there is. `totalPages` is undefined while it is not known.
 */
export function useLastPage(page: number, totalPages: number | undefined, goTo: (page: number) => void): void {
  const lastPage = totalPages === undefined ? undefined : Math.max(1, totalPages)
  const goBack = useEffectEvent(goTo)
  useEffect(() => {
    if (lastPage !== undefined && page > lastPage) goBack(lastPage)
  }, [page, lastPage])
}

/** A tab kept in the address (`?tab=` by default). */
export function useUrlTab<T extends string>(tabs: readonly T[], fallback: T, param = 'tab'): [T, (tab: T) => void] {
  const linked = useAddressParams().get(param)
  const setAddress = useSetAddress()
  const change = (tab: T) => setAddress({ [param]: tab, [PAGE_PARAM.name]: null, seccion: null })
  return [tabs.find(tab => tab === linked) ?? fallback, change]
}

/**
 * The record open over a screen, by its id in the address (`?cliente=12`). Opening it takes a step of the browser's
 * history, so Back closes it; its dialog has to know (`useRecordDialog`, or `useBackLayer` without a step of its own).
 */
export function useAddressRecord(param: string) {
  const id = positiveInt(useAddressParams().get(param))
  const setAddress = useSetAddress()
  return {
    id,
    open: (next: number) => {
      const changes = { [param]: String(next) }
      // From one record to another there is one thing open, and one step.
      if (id === null) panelHistory.open(changes)
      else setAddress(changes)
    },
    close: () => setAddress({ [param]: null, seccion: null }),
  }
}
