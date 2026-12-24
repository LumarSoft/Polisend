import { CAMPAIGN_PAGES, campaignHref } from '../lib/campaign-pages'

/**
 * The panel tour's script: one step per section of the office's menu, in the menu's order, saying briefly what
 * the section is for and what is in it. A screen step takes the panel to its screen, rings its entry in the menu
 * (and, if they are there, elements of the screen) and shows the explanation on a card beside it. A stage step
 * shows in the middle of a dimmed page instead (see demo-stages): the welcome, with the map of the tour, and
 * the end.
 *
 * A section added to the menu (PRINCIPAL_NAV in app-sidebar) gets its step here, titled as in the menu.
 */

/** The menu's blocks, plus what is on every screen. */
export type DemoChapter = 'Día a día' | 'Cartera' | 'Campañas' | 'Administración' | 'Ayuda' | 'Siempre a mano'

export type DemoStage = 'intro' | 'close'

export interface DemoStep {
  id: string
  /** Omitted on the welcome and the end, which belong to no block of the menu. */
  chapter?: DemoChapter
  /** Screen to show; omitted = stays on the one the step before left. */
  href?: string
  /** `data-help` anchors to ring as well, when they are on screen. */
  anchors?: string[]
  /** The section's name, as the menu says it. */
  title: string
  /** What it is for, in a sentence. */
  lead: string
  /** What is in it. */
  points?: string[]
  /** A stage in the middle of a dimmed page instead of a card beside the screen. */
  stage?: DemoStage
  /** Only for whoever manages the principal (the menu hides the screen from an Admin). */
  manageOnly?: boolean
  /** Only where the plan and the role have the panel's AI assistant. */
  assistantOnly?: boolean
  /** Only where they do not have it: Inicio then shows the office's numbers. */
  withoutAssistant?: boolean
}

/** What each campaign looks for in the cartera, by the last part of its address. */
const CAMPAIGNS: Record<string, Pick<DemoStep, 'lead' | 'points'>> = {
  'mejora-de-coberturas': {
    lead: 'Busca autos y motos con cobertura básica para ofrecerles una mejor.',
    points: [
      'Así son todas las campañas: el sistema arma la lista y la oficina elige a quién escribirle. Nada sale solo.',
      'Pestaña Clientes: tildás y enviás, se los asignás a un asesor o creás tareas.',
      'Pestaña Mensaje: el texto, aprobado por Meta, y los ajustes. Pestaña Resultados: respuestas y ventas.',
    ],
  },
  'cotizaciones-sin-cerrar': {
    lead: 'Quien cotizó con el asistente y no siguió, o pidió contratar y todavía no tiene póliza.',
    points: [
      'Muestra la cuota más baja que se le cotizó.',
      'Si no responde, vuelve a aparecer arriba para un segundo contacto.',
    ],
  },
  renovaciones: {
    lead: 'Las pólizas que están por vencer, la que vence antes primero.',
    points: ['Vuelven a aparecer como recordatorio cuando faltan pocos días (15 y 7, si no lo cambiás).'],
  },
  'bajas-y-anulaciones': {
    lead: 'Pólizas anuladas, o vencidas sin renovar, para recuperar al cliente.',
    points: ['Filtrás por motivo: falta de pago, venta del bien, la pidió el asegurado.'],
  },
  'venta-cruzada': {
    lead: 'Clientes a los que les falta algún producto: hogar, vida y accidentes personales, auto o moto, comercio.',
    points: ['Filtrás por lo que le falta a cada uno.'],
  },
}

export const DEMO_STEPS: DemoStep[] = [
  {
    id: 'bienvenida',
    href: '/admin',
    stage: 'intro',
    title: 'Un recorrido por el panel',
    lead: 'El asistente contesta el WhatsApp de la productora; el panel es donde la oficina ve y maneja todo. Vamos sección por sección, en el orden del menú: para qué sirve cada una y qué tiene.',
  },

  // Día a día
  {
    id: 'inicio',
    chapter: 'Día a día',
    href: '/admin',
    anchors: ['inicio-conversaciones', 'inicio-metricas'],
    assistantOnly: true,
    title: 'Inicio',
    lead: 'Un asistente con IA que conoce tu cartera: le preguntás con tus palabras y responde con tus datos.',
    points: [
      '«¿Qué pólizas vencen esta semana?», «¿Quién tiene cuotas rechazadas?»: lo busca en tu cartera.',
      'Explica cómo se hace algo en el panel y te lleva a la pantalla.',
      'Prepara cambios (horarios, feriados, tareas) y vos los confirmás. Nunca le escribe a un asegurado.',
    ],
  },
  {
    id: 'inicio-numeros',
    chapter: 'Día a día',
    href: '/admin',
    withoutAssistant: true,
    title: 'Inicio',
    lead: 'Lo primero que ves al entrar: el resumen de la oficina, el mismo de Métricas.',
  },
  {
    id: 'metricas',
    chapter: 'Día a día',
    href: '/admin/metricas',
    title: 'Métricas',
    lead: 'El resumen de la oficina en números, al día.',
    points: [
      'Asegurados, solicitudes nuevas, deuda por cobrar y siniestros abiertos.',
      'Gráficos de próximas renovaciones, cartera, solicitudes, cobranzas y siniestros.',
      'Arriba filtrás por número o por productor. Ese filtro está en casi todas las pantallas.',
    ],
  },
  {
    id: 'asuntos',
    chapter: 'Día a día',
    href: '/admin/novedades',
    anchors: ['novedades-comprobantes'],
    title: 'Asuntos pendientes',
    lead: 'Lo que necesita a una persona de la oficina, en un solo lugar.',
    points: [
      'Pedidos de asesor, bajas, contrataciones, denuncias y reclamos, por categoría y estado.',
      'Los comprobantes de pago que mandan los clientes, aparte.',
      'De cada asunto vas directo al chat, y le cambiás el estado cuando lo resolvés.',
    ],
  },
  {
    id: 'whatsapp',
    chapter: 'Día a día',
    href: '/admin/inbox',
    anchors: ['chat-nuevo'],
    title: 'Whatsapp',
    lead: 'Todos los chats de tus números, como en WhatsApp Web, con el asistente contestando.',
    points: [
      'Para escribirle a un cliente tomás el chat: el asistente deja de responder ahí hasta que se lo devolvés.',
      'Filtrás por no leídos, pendientes y tomados, y buscás por nombre, DNI o teléfono.',
      '«Nuevo chat» le escribe primero a un asegurado, con un mensaje aprobado por Meta.',
    ],
  },
  {
    id: 'tareas',
    chapter: 'Día a día',
    href: '/admin/tareas',
    anchors: ['tareas-nueva'],
    title: 'Tareas',
    lead: 'Los pendientes internos del equipo: llamados para devolver, envíos, lo que no pasa por el WhatsApp.',
    points: [
      '«Nueva tarea»: para quién, qué hay que hacer y para cuándo.',
      'Ves las tuyas y las que asignaste; quien dirige, las de todo el equipo.',
      'Se marcan como hechas y se responden con comentarios.',
    ],
  },

  // Cartera
  {
    id: 'asegurados',
    chapter: 'Cartera',
    href: '/admin/asegurados',
    anchors: ['asegurados-buscar', 'asegurados-sobreseguros'],
    title: 'Asegurados',
    lead: 'Tu cartera de Triunfo. Se actualiza sola todos los días, a las 7 y a las 20.',
    points: [
      'Buscás por nombre, DNI, email o patente y filtrás por ramo.',
      'La ficha de cada uno tiene sus pólizas, sus pagos y los documentos de Triunfo para descargar.',
      'Si tu plan lo incluye, «Sobreseguros» lista las pólizas con la suma asegurada muy arriba del valor del vehículo.',
    ],
  },
  {
    id: 'solicitudes',
    chapter: 'Cartera',
    href: '/admin/solicitudes',
    anchors: ['solicitud-fila'],
    title: 'Solicitudes',
    lead: 'Los pedidos de cotización que llegan por el asistente y por la web, listos para que un asesor los cierre.',
    points: [
      'El contacto, la cobertura, los precios cotizados y los documentos que mandó.',
      'Estados Nueva, Contactada y Cerrada, con notas internas.',
      'La pestaña Chat muestra la conversación de WhatsApp de donde salió.',
    ],
  },
  {
    id: 'siniestros',
    chapter: 'Cartera',
    href: '/admin/siniestros',
    anchors: ['siniestro-fila'],
    title: 'Siniestros',
    lead: 'Las denuncias que el asistente toma por WhatsApp, ordenadas y con sus fotos.',
    points: [
      'El relato, la fecha, el lugar y los adjuntos, y si la póliza cubría ese día.',
      'Le cambiás el estado y cargás el N° de siniestro de la compañía.',
    ],
  },
  {
    id: 'cobranzas',
    chapter: 'Cartera',
    href: '/admin/cobranzas',
    anchors: ['cobranzas-vencidas'],
    title: 'Cobranzas',
    lead: 'La deuda de la cartera, cuota por cuota.',
    points: [
      'Pestaña Cuotas: vencidas, rechazadas y pendientes, con filtro por medio de pago.',
      'Desde cada fila le recordás la cuota por WhatsApp, lo llamás o le mandás un mail.',
      'Pestaña Pólizas vencidas: las que no se renovaron en el último año, para avisarles.',
    ],
  },
  {
    id: 'rechazos',
    chapter: 'Cartera',
    href: '/admin/rechazos',
    anchors: ['rechazos-cargar'],
    title: 'Rechazos',
    lead: 'Los débitos rechazados: subís el Excel de Triunfo y cada asegurado recibe su aviso por WhatsApp.',
    points: [
      'Ves a quién le llegó, quién lo leyó y quién contestó.',
      'Si el cliente contesta, el asistente sigue la charla sabiendo que es por el rechazo.',
      '«Texto del aviso»: el mensaje lo escribís vos, uno general o uno por número.',
    ],
  },
  {
    id: 'balance',
    chapter: 'Cartera',
    href: '/admin/balance',
    manageOnly: true,
    title: 'Balance mensual',
    lead: 'El cierre del mes, comparado con el anterior.',
    points: [
      'Pólizas en vigor, nuevas y perdidas; prima y deuda.',
      'Siniestros, cotizaciones del asistente y pedidos de contacto.',
      'Solo lo ve quien dirige la productora.',
    ],
  },

  // Campañas: one step per page of the menu.
  ...CAMPAIGN_PAGES.map<DemoStep>(page => ({
    id: `campana-${page.slug}`,
    chapter: 'Campañas',
    href: campaignHref(page),
    title: page.label,
    lead: CAMPAIGNS[page.slug]?.lead ?? 'Una campaña para escribirle a una parte de tu cartera.',
    points: CAMPAIGNS[page.slug]?.points,
  })),

  // Administración
  {
    id: 'numeros',
    chapter: 'Administración',
    href: '/admin/numeros',
    title: 'Números',
    lead: 'Los números de WhatsApp de la productora y el consumo de cada uno.',
    points: [
      '«Conectar número de WhatsApp» suma uno. Es tu número de siempre: no cambia.',
      'El botón «Asistente» de cada número: su nombre, personas, horario, feriados, datos de pago y coberturas.',
      'Ahí mismo apagás o prendés el asistente en un solo número.',
    ],
  },
  {
    id: 'usuarios',
    chapter: 'Administración',
    href: '/admin/usuarios',
    manageOnly: true,
    title: 'Usuarios',
    lead: 'Quién entra al panel y qué ve cada uno.',
    points: [
      'Un SuperAdmin ve toda la productora; un Admin, solo los códigos que le asignes.',
      'Los sumás con una invitación por correo: cada persona elige su contraseña.',
    ],
  },
  {
    id: 'facturacion',
    chapter: 'Administración',
    href: '/admin/facturacion',
    title: 'Facturación',
    lead: 'El plan de cada número y cuánto lleva usado en el mes.',
    points: [
      'Se cuenta en tokens: un mensaje es 1, uno de campaña 2 y cada respuesta del asistente del panel 1.',
      'Si un número llega al límite del plan, se lo pasa a uno mayor o queda en pausa.',
    ],
  },
  {
    id: 'configuracion',
    chapter: 'Administración',
    href: '/admin/configuracion',
    title: 'Configuración',
    lead: 'Cómo se presenta y qué responde el asistente, para toda la productora.',
    points: [
      'Asistente: su nombre, las personas de la oficina y los datos de la productora (pagos, denuncias, cotizaciones).',
      'Horarios de atención, el logo y los precios de tus planes propios.',
      'Coberturas: cuáles se ofrecen, en qué orden y con qué texto, para autos y para motos.',
      'Triunfo: el acceso con el que se cotiza y se actualiza la cartera.',
    ],
  },

  // Ayuda
  {
    id: 'mejoras',
    chapter: 'Ayuda',
    href: '/admin/mejoras',
    anchors: ['mejoras-propuestas'],
    title: 'Mejoras',
    lead: 'Lo que se va sumando al asistente y al panel, y el lugar para pedir cambios.',
    points: [
      'Cada novedad trae su paso a paso en la pantalla donde está.',
      'Pestaña Propuestas: pedís un cambio y seguís su estado y la respuesta.',
    ],
  },
  {
    id: 'status',
    chapter: 'Ayuda',
    href: '/admin/status',
    title: 'Status',
    lead: 'Si Triunfo, InfoAuto y tus números de WhatsApp están respondiendo.',
    points: [
      'Cuando algo falla dice desde cuándo, de quién es el problema y qué hace falta para que vuelva.',
      'El historial guarda las fallas de los últimos 30 días.',
    ],
  },

  // Siempre a mano: what is on every screen. They stay on Status, which has the top bar.
  {
    id: 'asistente-arriba',
    chapter: 'Siempre a mano',
    anchors: ['asistente-abrir'],
    assistantOnly: true,
    title: 'Preguntale al asistente',
    lead: 'El mismo asistente de Inicio, desde cualquier pantalla.',
    points: [
      'Se abre al costado con el botón de arriba o con Ctrl K (⌘K en Mac).',
      'Sabe qué pantalla y qué ficha tenés abierta: le podés preguntar por «este cliente».',
    ],
  },
  {
    id: 'proponer',
    chapter: 'Siempre a mano',
    anchors: ['proponer-mejora'],
    title: 'Proponer mejora',
    lead: 'Si algo te falta o se puede hacer mejor, lo pedís desde la pantalla en la que estás.',
    points: ['La propuesta queda en Mejoras, con su estado y la respuesta.'],
  },
  {
    id: 'cuenta',
    chapter: 'Siempre a mano',
    anchors: ['usuario-menu', 'menu-tokens'],
    title: 'Tu cuenta',
    lead: 'Abajo del menú: tu usuario y los tokens del mes.',
    points: [
      'Mi cuenta: tu nombre, correo, contraseña y la verificación en dos pasos.',
      'Apariencia: modo claro u oscuro y los colores del panel.',
      'Tokens del mes: cuánto se usó del plan; lleva a Facturación.',
    ],
  },

  {
    id: 'cierre',
    stage: 'close',
    title: 'Ese es todo el panel',
    lead: 'Para volver a una sección, tocala en el menú. Y si te queda una duda:',
  },
]
