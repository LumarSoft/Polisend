import type { NetworkListFilterValue } from '../components/network-filter'
import { idParam, positiveInt, type AddressParam } from '../lib/address-params'
import { NO_ZONE, withinReach, type ZoneKey } from '../lib/network'
import { USERS_GROUP_PARAM, USERS_PRINCIPAL_PARAM } from '../lib/network-links'
import { useAddressFilters } from './use-address'
import { useHierarchyPrincipals } from './use-hierarchy'
import { useRole } from './use-role'

const NO_ZONE_VALUE = 'sin-zona'

/** A zone of the network, the principals without one, or every zone. */
export const ZONE_PARAM: AddressParam<ZoneKey | null> = {
  name: 'zona',
  fallback: null,
  read: raw => (raw === NO_ZONE_VALUE ? NO_ZONE : positiveInt(raw)),
  write: value => (value === null ? null : value === NO_ZONE ? NO_ZONE_VALUE : String(value)),
}

const FILTERS = {
  zoneKey: ZONE_PARAM,
  principalId: idParam(USERS_PRINCIPAL_PARAM),
  groupId: idParam(USERS_GROUP_PARAM),
  producerCodeId: idParam('productor'),
}

/** The three levels of a list of the whole network (`<NetworkFilter mode="network">`), kept in the address. */
export function useNetworkListFilter(): [NetworkListFilterValue, (value: NetworkListFilterValue) => void] {
  const { isDeveloper, isOwner, isSuperAdmin } = useRole()
  const { data: principals, isFetching } = useHierarchyPrincipals(isDeveloper || isOwner || isSuperAdmin)
  const [wanted, change] = useAddressFilters(FILTERS)
  // While the list is on its way the link is taken at its word: it may name a principal created a moment ago.
  const filter = principals && !isFetching ? withinReach(wanted, principals) : wanted
  // A level that is not named was cleared by one above it.
  return [filter, value => change({ ...value, groupId: value.groupId ?? null })]
}
