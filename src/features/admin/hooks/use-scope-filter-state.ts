'use client'

import type { ScopeFilterValue } from '../components/scope-filter'
import { useActingPrincipal } from '../context/acting-principal-context'
import { PAGE_PARAM, positiveInt } from '../lib/address-params'
import { setUrlParams } from '../lib/panel-history'
import { useAddressParams } from './use-address'
import { useOwnProducerCodes } from './use-own-producer-codes'
import { usePhoneNumbers } from './use-phone-numbers'
import { useProducerCodes } from './use-producer-codes'
import { useProfile } from './use-profile'
import { useRole } from './use-role'
import { useTenantQueriesEnabled } from './use-tenant-queries'

const PRODUCER = 'productor'
const NUMBER = 'linea'
/** A SuperAdmin starts on the office line: its «Todos» has to be said. */
const EVERY_NUMBER = 'todas'

/** What a link names, unless it is known not to be on this person's list: it would filter by something they cannot see. */
const listed = (id: number | null, list: { id: number }[] | undefined) =>
  id !== null && list && !list.some(item => item.id === id) ? null : id

/**
 * The section filter of a work screen (a producer code OR a phone number, never both), kept in its address.
 *
 * - SuperAdmin: opens on the office line (the principal's default number, from /users/me) until they pick something
 *   else, "Todos" included.
 * - Owner: opens on all the acting principal's numbers ("Todos los números"), never on the office line; the productor
 *   is the cascading filter's, shared by every tab (`useActingPrincipal().selection.producerCodeId`); choosing a
 *   number clears it.
 * - Admin: no default: the API already limits them to their own numbers. Theirs is only the productor.
 */
export function useScopeFilterState(): [ScopeFilterValue, (value: ScopeFilterValue) => void] {
  const { canManageOrg, isOwner } = useRole()
  const { data: profile } = useProfile()
  const acting = useActingPrincipal()
  const params = useAddressParams()
  // The filter itself loads both lists.
  const tenantEnabled = useTenantQueriesEnabled()
  const { data: numbers } = usePhoneNumbers(canManageOrg && tenantEnabled)
  const { data: codes } = useProducerCodes(canManageOrg && !isOwner)
  const ownCodes = useOwnProducerCodes()

  // The office line is the SuperAdmin's starting point; an Owner opens every principal on all its numbers.
  const defaultId = canManageOrg && !isOwner ? (profile?.organization?.defaultPhoneNumber?.id ?? null) : null
  const phoneNumberId = canManageOrg ? listed(positiveInt(params.get(NUMBER)), numbers) : null
  const linkedCodeId = listed(positiveInt(params.get(PRODUCER)), canManageOrg ? codes : ownCodes)

  const write = (value: ScopeFilterValue) => {
    const number = value.phoneNumberId ?? null
    const everyNumber = number === null && value.producerCodeId == null && defaultId !== null
    setUrlParams({
      [PRODUCER]: !isOwner && value.producerCodeId != null ? String(value.producerCodeId) : null,
      [NUMBER]: everyNumber ? EVERY_NUMBER : number === null || number === defaultId ? null : String(number),
      [PAGE_PARAM.name]: null,
    })
  }

  if (!isOwner) {
    if (linkedCodeId !== null) return [{ producerCodeId: linkedCodeId }, write]
    if (phoneNumberId !== null) return [{ phoneNumberId }, write]
    return [defaultId !== null && params.get(NUMBER) !== EVERY_NUMBER ? { phoneNumberId: defaultId } : {}, write]
  }

  const producerCodeId = acting.selection.producerCodeId
  // A group chosen at the level of a principal narrows every screen to its codes (with one of them, to that one).
  const group = acting.selection.groupId ? { codeGroupId: acting.selection.groupId } : {}
  const scope: ScopeFilterValue =
    producerCodeId !== null
      ? { producerCodeId, ...group }
      : acting.selection.groupId
        ? group
        : phoneNumberId !== null
          ? { phoneNumberId }
          : {}
  const choose = (value: ScopeFilterValue) => {
    acting.selectProducerCode(value.producerCodeId ?? null)
    write(value)
  }
  return [scope, choose]
}
