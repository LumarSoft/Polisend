import { useQueryClient, type FetchQueryOptions, type QueryKey } from '@tanstack/react-query'
import type { PointerEvent } from 'react'
import type { SolicitudKind } from '@/types/api/solicitudes'
import { useAuth } from '../context/auth-context'
import { clientRecord, siniestroRecord, solicitudRecord } from '../lib/record-queries'

/** A mouse on its way to somewhere else crosses a row faster than this. */
const INTENT_MS = 80
/** Read this long ago, a record is read again before it opens; not opened, it is forgotten. */
const FRESH_MS = 30_000

// There is one mouse.
let waiting: ReturnType<typeof setTimeout> | undefined

function onIntent(load: () => void) {
  const now = () => {
    clearTimeout(waiting)
    load()
  }
  // Not for a finger: it touches the rows to scroll too.
  return {
    onPointerEnter: (event: PointerEvent) => {
      if (event.pointerType === 'touch') return
      clearTimeout(waiting)
      waiting = setTimeout(load, INTENT_MS)
    },
    onPointerLeave: () => clearTimeout(waiting),
    onPointerDown: (event: PointerEvent) => {
      if (event.pointerType !== 'touch') now()
    },
    onFocus: now,
  }
}

/**
 * Reads a record as the mouse rests on what opens it (or the keyboard reaches it), so it opens already complete. The
 * result goes on that row or button: `<Table.Tr {...prefetch.client(id)}>`.
 */
export function useRecordPrefetch() {
  const { token } = useAuth()
  const queryClient = useQueryClient()

  function reading<T, K extends QueryKey>(options: FetchQueryOptions<T, Error, T, K>) {
    return onIntent(() => void queryClient.prefetchQuery({ ...options, staleTime: FRESH_MS, gcTime: FRESH_MS }))
  }

  return {
    client: (id: number) => reading(clientRecord(id, token)),
    siniestro: (id: number) => reading(siniestroRecord(id, token)),
    solicitud: (kind: SolicitudKind, id: number) => reading(solicitudRecord(kind, id, token)),
  }
}
