import type { LucideIcon } from 'lucide-react'
import { Bot, CalendarClock, FileText, Mic, ShieldAlert, Wallet } from 'lucide-react'

/**
 * The presentation tour's script: one step per screen of the office's panel, in the order a demo tells it.
 * Each step takes the panel to its screen, rings its entry in the menu (and, if it is there, an element of
 * the screen) and shows what to say about it. A few steps are a stage in the middle of a dimmed page
 * instead (the welcome with real numbers, what the assistant solves, real chats and the close).
 */

export type DemoChapter = 'Bienvenida' | 'Atención' | 'Cartera' | 'Ventas' | 'Administración' | 'Cierre'

export interface DemoStat {
  value: string
  label: string
}

export interface DemoSkill {
  icon: LucideIcon
  title: string
  text: string
}

export interface DemoStep {
  id: string
  chapter: DemoChapter
  /** Screen to show; omitted = stays on the one the step before left. */
  href?: string
  /** `data-help` anchors of the screen to ring as well, when they are there. */
  anchors?: string[]
  title: string
  lead: string
  points?: string[]
  /** A stage in the middle of a dimmed page instead of a card beside the screen. */
  stage?: 'intro' | 'skills' | 'cases' | 'close'
  /** Only for whoever manages the principal (the menu hides the screen from an Admin). */
  manageOnly?: boolean
}

/** Numbers of a productora of Rosario that uses the panel every day: its last 30 days to 3/12/2026. */
export const DEMO_STATS_SOURCE = 'Una productora de Rosario que ya lo usa · últimos 30 días'

export const DEMO_STATS: DemoStat[] = [
  { value: '10.614', label: 'mensajes de asegurados por WhatsApp' },
  { value: '1.054', label: 'pólizas, certificados y tarjetas enviados en PDF por el bot' },
  { value: '2,5 s', label: 'tarda en responder, en la mitad de los mensajes' },
  { value: '28 %', label: 'de los mensajes llegan fuera de horario' },
  { value: '922', label: 'audios entendidos' },
  { value: '70 + 26', label: 'cotizaciones de Triunfo y denuncias con fotos' },
]

export const DEMO_SKILLS: DemoSkill[] = [
  {
    icon: FileText,
    title: 'Documentación',
    text: 'Tarjeta verde, certificado de cobertura, póliza y constancia de pago en PDF, bajados de Triunfo en el momento.',
  },
  {
    icon: Wallet,
    title: 'Pagos',
    text: 'Estado de cuenta, cuotas vencidas, cupón y datos para transferir. Recibe el comprobante y se lo pasa a la oficina.',
  },
  {
    icon: Bot,
    title: 'Cotizaciones',
    text: 'Autos y motos con el precio real de Triunfo, con tarjeta y en efectivo. Si quiere contratar, pide las fotos.',
  },
  {
    icon: ShieldAlert,
    title: 'Siniestros',
    text: 'Toma la denuncia en un solo mensaje, pregunta solo lo que falta y junta las fotos del carnet, la cédula y los daños.',
  },
  {
    icon: Mic,
    title: 'Entiende como escriben',
    text: 'Audios, fotos, mensajes con errores, el DNI como salga. Reconoce al asegurado por su número de teléfono.',
  },
  {
    icon: CalendarClock,
    title: 'Sabe cuándo pasar la posta',
    text: 'Conoce tu horario y los feriados. Bajas, reclamos y lo que necesita una persona van a la oficina con todo el contexto.',
  },
]

export const DEMO_STEPS: DemoStep[] = [
  {
    id: 'bienvenida',
    chapter: 'Bienvenida',
    href: '/admin',
    stage: 'intro',
    title: 'Tu oficina de seguros, atendida las 24 horas',
    lead: 'Polisend junta en un solo lugar el WhatsApp de la oficina, tu cartera de Triunfo y un asistente que atiende a tus asegurados solo, de día y de noche.',
  },
  {
    id: 'inicio',
    chapter: 'Atención',
    href: '/admin',
    title: 'Inicio: la oficina de un vistazo',
    lead: 'Lo primero que ves al entrar: cómo está la cartera y qué está esperando a alguien.',
    points: [
      'Asegurados activos, solicitudes nuevas, deuda por cobrar y siniestros abiertos.',
      'Uso del bot: cuántos chats del mes se resolvieron sin pedir una persona.',
      'Filtrás por número, sucursal o productor: cada uno ve lo suyo.',
    ],
  },
  {
    id: 'whatsapp',
    chapter: 'Atención',
    href: '/admin/inbox',
    anchors: ['chat-nuevo'],
    title: 'Whatsapp: el número de siempre, ahora con asistente',
    lead: 'Tus clientes escriben al número que ya conocen. El asistente contesta al instante y la oficina ve todo como en WhatsApp Web.',
    points: [
      'La app de WhatsApp Business del celular sigue andando: el panel y la app se sincronizan.',
      'Cuando alguien de la oficina escribe, el bot se corre solo y no interrumpe.',
      'Audios, fotos, PDFs y ubicaciones, con tildes de entregado y leído.',
      'Iniciás o retomás un chat desde el panel con un mensaje aprobado por Meta.',
    ],
  },
  {
    id: 'asistente',
    chapter: 'Atención',
    stage: 'skills',
    title: 'Lo que el asistente resuelve sin pasar por la oficina',
    lead: 'Identifica al asegurado por su teléfono, su DNI o la patente y trabaja directo contra Triunfo.',
  },
  {
    id: 'casos',
    chapter: 'Atención',
    stage: 'cases',
    title: 'Casos reales',
    lead: 'Charlas de las últimas semanas en una productora que ya lo usa. Cambiamos nombres, patentes y números.',
  },
  {
    id: 'asuntos',
    chapter: 'Atención',
    href: '/admin/novedades',
    anchors: ['novedades-comprobantes'],
    title: 'Asuntos pendientes: lo que necesita a una persona',
    lead: 'Cuando el asistente no puede o no debe resolver algo, lo deja acá con todo lo que pidió el cliente.',
    points: [
      'Pedidos de asesor, bajas, contrataciones, denuncias y reclamos, por categoría y estado.',
      'Los comprobantes de pago aparte, para pasárselos a la compañía.',
      'De cada asunto vas directo al chat: al contestar queda En curso y al volver el bot, Resuelta.',
      'Se actualiza solo cada 5 segundos.',
    ],
  },
  {
    id: 'tareas',
    chapter: 'Atención',
    href: '/admin/tareas',
    anchors: ['tareas-nueva'],
    title: 'Tareas del equipo',
    lead: 'Los pendientes internos de la oficina, fuera del WhatsApp y sin papelitos.',
    points: [
      'Le asignás la tarea a alguien, con fecha, el contacto a llamar y comentarios.',
      'Se crean desde una campaña o te las prepara el asistente con IA.',
      'El menú muestra cuántas quedan abiertas.',
    ],
  },
  {
    id: 'asegurados',
    chapter: 'Cartera',
    href: '/admin/asegurados',
    anchors: ['asegurados-buscar'],
    title: 'Asegurados: toda tu cartera de Triunfo',
    lead: 'Se sincroniza sola con Triunfo a las 7 y a las 20, con todos tus códigos.',
    points: [
      'Buscás por nombre, DNI, email o patente.',
      'La ficha muestra cada póliza con su vigencia real, de qué productor es y sus cuotas: lo vencido y rechazado, arriba.',
      'Descargás los documentos de Triunfo sin entrar a la web de la compañía.',
    ],
  },
  {
    id: 'solicitudes',
    chapter: 'Cartera',
    href: '/admin/solicitudes',
    anchors: ['solicitud-fila'],
    title: 'Solicitudes: las ventas que trae el bot',
    lead: 'Cada cotización que el cliente quiere contratar llega lista para emitir.',
    points: [
      'Vehículo, cobertura elegida y precio de Triunfo.',
      'Las fotos del DNI, la cédula y el vehículo que le pidió el bot.',
      'El estado de la gestión y el chat de WhatsApp dentro de la misma solicitud.',
    ],
  },
  {
    id: 'siniestros',
    chapter: 'Cartera',
    href: '/admin/siniestros',
    anchors: ['siniestro-fila'],
    title: 'Siniestros: denuncias ordenadas y con fotos',
    lead: 'Lo que el cliente contó por WhatsApp, prolijo y listo para cargar en Triunfo.',
    points: [
      'Relato, fecha, lugar, tercero y lesionados, sin preguntas repetidas.',
      'Patente y fecha del hecho a la vista, y si la póliza cubría ese día: vigencia y pagos.',
      'Cargás el número de siniestro de Triunfo y seguís el estado de cada denuncia.',
    ],
  },
  {
    id: 'cobranzas',
    chapter: 'Cartera',
    href: '/admin/cobranzas',
    anchors: ['cobranzas-vencidas'],
    title: 'Cobranzas: la deuda real, cuota por cuota',
    lead: 'Qué se debe, desde cuándo y cómo paga cada asegurado.',
    points: [
      'Lo que venció hace menos, primero; filtrás por medio de pago o productor.',
      'Solo la deuda real: lo que está en proceso de débito no figura como vencido.',
      'Con un clic le recordás por WhatsApp la cuota que debe.',
    ],
  },
  {
    id: 'rechazos',
    chapter: 'Cartera',
    href: '/admin/rechazos',
    anchors: ['rechazos-cargar'],
    title: 'Rechazos de débito: el aviso a todos en un clic',
    lead: 'Subís el Excel de rechazos de Triunfo y cada asegurado recibe el aviso por WhatsApp.',
    points: [
      'Sale desde tu número y con tu texto.',
      'Ves a quién le llegó, quién lo leyó y quién contestó.',
      'El bot le explica cómo pagar, recibe el comprobante y le ofrece pasar el débito a otra tarjeta o a un CBU.',
    ],
  },
  {
    id: 'balance',
    chapter: 'Cartera',
    href: '/admin/balance',
    manageOnly: true,
    title: 'Balance mensual',
    lead: 'Los números de cada mes de tu organización, uno contra otro.',
    points: [
      'Pólizas en vigor, nuevas y perdidas; prima y deuda.',
      'Siniestros, cotizaciones del bot y pedidos de contacto.',
      'Solo para quien dirige: el Admin de una sucursal no lo ve.',
    ],
  },
  {
    id: 'campanas',
    chapter: 'Ventas',
    href: '/admin/campanas/mejora-de-coberturas',
    title: 'Campañas: venderle más a la cartera que ya tenés',
    lead: 'El sistema busca en tu cartera a quién ofrecerle algo y la oficina elige a quién escribirle.',
    points: [
      'Mejora de coberturas, cotizaciones sin cerrar, renovaciones, bajas y anulaciones, y venta cruzada.',
      'Mensajes aprobados por Meta, desde tu número. Si alguien pide que no le escriban más, sale de la lista solo.',
      'Cada cliente es una oportunidad con asesor, estado y motivo, con segundo contacto y recordatorios.',
      'Resultados de cada campaña: respuestas, cotizaciones, ventas y prima generada.',
    ],
  },
  {
    id: 'asistente-ia',
    chapter: 'Ventas',
    anchors: ['asistente-abrir'],
    title: 'Preguntale a tu cartera',
    lead: 'Un asistente con IA arriba de cada pantalla, que conoce tu cartera y el trabajo pendiente.',
    points: [
      '«¿Quiénes tienen solo Responsabilidad Civil?», «¿qué cuotas vencen esta semana?»: contesta con listas y gráficos.',
      'Te prepara tareas, cambios de configuración y estados para que los confirmes.',
      'Le adjuntás fotos y PDFs. Se abre con Ctrl K (⌘K en Mac).',
    ],
  },
  {
    id: 'numeros',
    chapter: 'Administración',
    href: '/admin/numeros',
    title: 'Números: tu WhatsApp conectado en minutos',
    lead: 'Conectás el número de la oficina desde el panel, sin cambiar de número ni dejar de usar la app.',
    points: [
      'Cada sucursal con su número, su asistente y su horario.',
      'Al conectarlo, el panel pide lo que el bot necesita: sucursal, nombre del asistente, personas, horario y alias.',
      'Apagás el bot de un número cuando quieras, y queda registrado quién lo hizo.',
    ],
  },
  {
    id: 'configuracion',
    chapter: 'Administración',
    href: '/admin/configuracion',
    anchors: ['config-bot'],
    title: 'Configuración: un asistente con tu nombre',
    lead: 'Cómo se presenta el bot, qué ofrece y qué dice, sin pedirle nada a nadie.',
    points: [
      'El nombre del asistente, de quién es y las personas de la oficina que nombran los clientes.',
      'Horarios, feriados y cierres; los datos para transferir, o no dar datos.',
      'Qué coberturas ofrecés y cuál recomendás, para autos y para motos, y un texto tuyo al final de cada cotización.',
    ],
  },
  {
    id: 'usuarios',
    chapter: 'Administración',
    href: '/admin/usuarios',
    manageOnly: true,
    title: 'Usuarios y permisos',
    lead: 'Cada persona de la oficina entra con su propio usuario.',
    points: [
      'El SuperAdmin ve toda la organización; un Admin, solo sus códigos y su sucursal.',
      'Invitación por mail, verificación en dos pasos y registro de quién cambió qué.',
    ],
  },
  {
    id: 'facturacion',
    chapter: 'Administración',
    href: '/admin/facturacion',
    title: 'Facturación clara',
    lead: 'Cada número tiene su plan y el consumo del mes está siempre a la vista.',
    points: [
      'Se cuenta en tokens: un mensaje es 1 y uno de campaña, 2.',
      'El uso del mes también aparece abajo, en el menú.',
    ],
  },
  {
    id: 'mejoras',
    chapter: 'Administración',
    href: '/admin/mejoras',
    anchors: ['proponer-mejora'],
    title: 'Un producto que mejora todas las semanas',
    lead: 'Desde octubre publicamos 228 mejoras, muchas pedidas por las oficinas que lo usan.',
    points: [
      'Cada novedad trae su paso a paso en la pantalla donde está.',
      '«Proponer mejora» desde cualquier pantalla: lo leemos y te contestamos.',
      'En Status ves si Triunfo, InfoAuto y WhatsApp andan, y qué hacer si algo falla.',
    ],
  },
  {
    id: 'cierre',
    chapter: 'Cierre',
    stage: 'close',
    title: '¿Lo ponemos a trabajar con tu cartera?',
    lead: 'Así arrancamos, con vos al lado.',
    points: [
      'Conectamos tu número de WhatsApp desde el panel.',
      'Cargamos tus códigos de Triunfo y la cartera se sincroniza sola.',
      'Configurás el asistente: nombre, horarios y coberturas.',
      'Desde ese momento, tus asegurados tienen respuesta las 24 horas.',
    ],
  },
]
