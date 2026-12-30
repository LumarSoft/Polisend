import { CAMPAIGN_PAGES, campaignHref } from './campaign-pages'

/** The name of each screen: the panel's top bar and the browser's tab. Never a client's: a tab is seen by anyone. */
const TITLES = {
  '/admin': 'Inicio',
  '/admin/metricas': 'Métricas',
  '/admin/novedades': 'Asuntos pendientes',
  '/admin/tareas': 'Tareas',
  '/admin/solicitudes': 'Solicitudes de cotización',
  '/admin/asegurados': 'Asegurados',
  '/admin/siniestros': 'Siniestros',
  '/admin/cobranzas': 'Cobranzas',
  '/admin/rechazos': 'Rechazos',
  '/admin/inbox': 'Whatsapp',
  '/admin/usuarios': 'Usuarios',
  '/admin/numeros': 'Números',
  '/admin/facturacion': 'Facturación',
  '/admin/plataforma': 'Facturación de la plataforma',
  '/admin/funciones': 'Funciones por plan',
  '/admin/plantillas': 'Plantillas',
  '/admin/organizaciones': 'Organizaciones',
  '/admin/configuracion': 'Configuración',
  '/admin/mejoras': 'Mejoras',
  '/admin/soporte': 'Soporte',
  '/admin/status': 'Status',
  '/admin/owners': 'Owners y zonas',
  '/admin/red': 'Mi red',
  '/admin/red/consumo': 'Consumo de la red',
  '/admin/cuenta': 'Mi cuenta',
}

const BY_PATH: Record<string, string> = {
  ...TITLES,
  ...Object.fromEntries(CAMPAIGN_PAGES.map(page => [campaignHref(page), page.label])),
}

export function screenTitle(pathname: string): string {
  return BY_PATH[pathname] ?? (pathname.startsWith('/admin/organizaciones/') ? 'Organización' : 'Panel')
}

/** The `metadata` of a screen's page: its name in the browser's tab, over the template of the panel's layout. */
export const screenMetadata = (path: keyof typeof TITLES) => ({ title: TITLES[path] })
