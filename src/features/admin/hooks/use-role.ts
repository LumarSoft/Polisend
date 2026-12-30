import type { AdminRole } from '@/types/api/auth'
import {
  canManageOrgRole,
  isAdminRole,
  isDeveloperRole,
  isOwnerRole,
  isPartnerRole,
  isSuperAdminRole,
  seesMoneyRole,
} from '../lib/roles'
import { useProfile } from './use-profile'

export interface RoleFlags {
  role: AdminRole | null
  /** Lumar: the platform screens only (Organizaciones, Owners y zonas, Facturación, …), never a cartera. */
  isDeveloper: boolean
  /** Lumar's commercial partner and nothing else: the platform's Facturación, read-only, Soporte and its own account. */
  isPartner: boolean
  /** A SuperAdmin that is also the partner: its organization as any SuperAdmin, plus the platform's Facturación and Soporte. */
  isAlsoPartner: boolean
  /** Answers the offices in Soporte (the Developer, the partner), so it has no button to ask for help. */
  attendsSupport: boolean
  /** The owner of a network: "Mi red" plus the SuperAdmin screens of its acting principal. */
  isOwner: boolean
  isSuperAdmin: boolean
  isAdmin: boolean
  /** Manages the principal it is in (users, numbers, plans, settings): SuperAdmin, or Owner inside a principal. */
  canManageOrg: boolean
  /** Sees amounts in USD on every screen: the Developer and its partner. `isAlsoPartner` only in /admin/plataforma. */
  seesMoney: boolean
  isLoading: boolean
}

/** The logged-in user's role, from the profile (/users/me): the API re-reads it on every request. */
export function useRole(): RoleFlags {
  const { data, isLoading } = useProfile()
  const role = data?.role ?? null
  const isAlsoPartner = isSuperAdminRole(role) && data?.platformPartner === true
  return {
    role,
    isDeveloper: isDeveloperRole(role),
    isPartner: isPartnerRole(role),
    isAlsoPartner,
    attendsSupport: isDeveloperRole(role) || isPartnerRole(role) || isAlsoPartner,
    isOwner: isOwnerRole(role),
    isSuperAdmin: isSuperAdminRole(role),
    isAdmin: isAdminRole(role),
    canManageOrg: canManageOrgRole(role),
    seesMoney: seesMoneyRole(role),
    isLoading,
  }
}
