import { useRef, type RefObject } from 'react'
import { PAGE_PARAM } from '../lib/address-params'
import { useAddressFilters, useLastPage } from './use-address'

interface ListPage {
  /** Goes to a page and brings the top of the list into view (the cards are tall). */
  goTo: (page: number) => void
  /** Put it on the element the list should scroll back to. */
  topRef: RefObject<HTMLDivElement | null>
}

const FILTERS = { page: PAGE_PARAM }

/** Page of a server-paginated list of cards, in the address. It starts over when a filter of the screen changes. */
export function useListPage(): number {
  return useAddressFilters(FILTERS)[0].page
}

/** Moves that list. `totalPages` is undefined while it is not known. */
export function useListPager(totalPages: number | undefined): ListPage {
  const [{ page }, change] = useAddressFilters(FILTERS)
  const topRef = useRef<HTMLDivElement>(null)
  // The list shrank under the current page: an item published, answered or deleted.
  useLastPage(page, totalPages, last => change({ page: last }))

  const goTo = (next: number) => {
    change({ page: next })
    topRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  return { goTo, topRef }
}
