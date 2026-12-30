import { positiveInt } from './address-params'

/**
 * The links of the e-mails and of the notices on a phone. Opened without a session they would end in the login's usual
 * screen, so what they open is kept until then. Each with its params, written as the API writes them.
 */
const KEY = 'panel_kept_link'

const isId = (value: string) => positiveInt(value) !== null

const LINKS: { path: string; params: Record<string, (value: string) => boolean> }[] = [
  // A support case: the platform's side and the one of whoever asked for help.
  { path: '/admin/soporte', params: { caso: isId } },
  { path: '/admin', params: { soporte: isId } },
  // A matter of Asuntos pendientes, or the record it is about.
  { path: '/admin/novedades', params: { novedad: isId } },
  { path: '/admin/siniestros', params: { siniestro: isId } },
  { path: '/admin/solicitudes', params: { kind: value => ['lead', 'cotizacion'].includes(value), id: isId } },
  { path: '/admin/inbox', params: { conversation: isId, linea: value => value === 'todas' } },
]

/** Notes what the address in the browser opens, if it is one of those links. */
export function keepLink(): void {
  const { pathname, search } = window.location
  const params = LINKS.find(({ path }) => path === pathname)?.params
  if (!params) return
  const given = new URLSearchParams(search)
  const kept = new URLSearchParams()
  for (const [name, valid] of Object.entries(params)) {
    const value = given.get(name)
    if (value === null || !valid(value)) return
    kept.set(name, value)
  }
  try {
    sessionStorage.setItem(KEY, `${pathname}?${kept}`)
  } catch {
    // Without storage the login ends where it always does.
  }
}

/** The link kept, once. */
export function takeKeptLink(): string | null {
  try {
    const link = sessionStorage.getItem(KEY)
    sessionStorage.removeItem(KEY)
    return link
  } catch {
    return null
  }
}
