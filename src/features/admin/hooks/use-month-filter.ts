import { thisMonth } from '../components/billing-ui'
import { monthParam } from '../lib/address-params'
import { useAddressFilters } from './use-address'

const FILTERS = { month: monthParam('mes') }

/** The month of a screen (`2026-12`), kept in its address. It starts on the running one, and there is none after it. */
export function useMonthFilter(): [month: string, change: (month: string) => void] {
  const [{ month }, change] = useAddressFilters(FILTERS)
  const running = thisMonth()
  return [
    month !== null && month < running ? month : running,
    next => change({ month: next === running ? null : next }),
  ]
}
