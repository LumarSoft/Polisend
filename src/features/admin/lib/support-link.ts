import { positiveInt } from './address-params'

/**
 * The links of the support e-mails: `/admin?soporte=12` for whoever asked for help and `/admin/soporte?caso=12` for the
 * platform. Opened without a session they would end in the login's usual screen, so the case is kept until then.
 */
const KEY = 'panel_support_link'

const LINKS = [
  { path: '/admin/soporte', param: 'caso' },
  { path: '/admin', param: 'soporte' },
] as const

/** Notes the case of the address in the browser, if it is one of those links. */
export function keepSupportLink(): void {
  const { pathname, search } = window.location
  const link = LINKS.find(({ path }) => path === pathname)
  const id = link && positiveInt(new URLSearchParams(search).get(link.param))
  if (!id) return
  try {
    sessionStorage.setItem(KEY, `${link.path}?${link.param}=${id}`)
  } catch {
    // Without storage the login ends where it always does.
  }
}

/** The link kept, once. */
export function takeSupportLink(): string | null {
  try {
    const link = sessionStorage.getItem(KEY)
    sessionStorage.removeItem(KEY)
    return link
  } catch {
    return null
  }
}
