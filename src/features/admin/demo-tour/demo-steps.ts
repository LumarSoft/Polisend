import type { LucideIcon } from 'lucide-react'
import { Bot, CalendarClock, FileText, Mic, ShieldAlert, Wallet } from 'lucide-react'
import type { DemoFigure } from './demo-figures'

/**
 * The presentation tour's script, in the order a demo tells it: why (the deck's numbers), then one step per
 * screen of the office's panel, then why trust it and how to start. A screen step takes the panel to its
 * screen, rings its entry in the menu (and, if it is there, an element of the screen) and shows what to say
 * about it. A stage step shows in the middle of a dimmed page instead (see demo-stages).
 */

export type DemoChapter = 'Bienvenida' | 'Los números' | 'Atención' | 'Cartera' | 'Ventas' | 'Administración' | 'Cierre'

export type DemoStage =
  'intro' | 'market' | 'volume' | 'response' | 'manual' | 'skills' | 'cases' | 'live' | 'trust' | 'day' | 'close'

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
  /** A real number of an office that uses it, highlighted on the card. */
  fact?: DemoFigure
  /** A stage in the middle of a dimmed page instead of a card beside the screen. */
  stage?: DemoStage
  /** Only for whoever manages the principal (the menu hides the screen from an Admin). */
  manageOnly?: boolean
}

export const DEMO_SKILLS: DemoSkill[] = [
  {
    icon: FileText,
    title: 'Documentación',
    text: 'Tarjeta de circulación, certificado de cobertura, póliza y constancia de pago en PDF, bajados de Triunfo en el momento.',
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
    title: 'Tu WhatsApp atiende solo. En 2 segundos. A cualquier hora.',
    lead: 'Bot de WhatsApp con IA y panel de gestión para productores de Triunfo: tu WhatsApp de siempre, conectado a Triunfo y a tu equipo.',
  },
  {
    id: 'contexto',
    chapter: 'Los números',
    stage: 'market',
    title: 'El asegurado ya no llama: escribe, y espera respuesta en el momento',
    lead: 'Lo que cambió alrededor de la productora.',
  },
  {
    id: 'volumen',
    chapter: 'Los números',
    stage: 'volume',
    title: 'El WhatsApp ya es la ventanilla de la productora',
    lead: 'Casi 3 de cada 10 consultas llegan con la oficina cerrada.',
  },
  {
    id: 'respuesta',
    chapter: 'Los números',
    stage: 'response',
    title: 'El bot responde en 2 segundos. Una persona, cuando se desocupa.',
    lead: 'Tiempo entre el mensaje del asegurado y la primera respuesta.',
  },
  {
    id: 'a-mano',
    chapter: 'Los números',
    stage: 'manual',
    title: 'Buena parte del día se va en reenviar lo mismo',
    lead: 'Lo que el equipo hizo a mano por WhatsApp en esos 30 días.',
  },
  {
    id: 'inicio',
    chapter: 'Atención',
    href: '/admin/metricas',
    title: 'Métricas: la oficina de un vistazo',
    lead: 'Cómo está la cartera y qué está esperando a alguien.',
    points: [
      'Asegurados activos, solicitudes nuevas, deuda por cobrar y siniestros abiertos.',
      'Uso del bot: cuántos chats del mes se resolvieron sin pedir una persona.',
      'Filtrás por número, sucursal o productor: cada uno ve lo suyo.',
    ],
  },
  {
    id: 'asistente',
    chapter: 'Atención',
    stage: 'skills',
    title: 'Lo que el asistente resuelve sin pasar por la oficina',
    lead: 'Identifica al asegurado por su teléfono, su DNI, el CUIT o la patente y trabaja directo contra Triunfo.',
  },
  {
    id: 'casos',
    chapter: 'Atención',
    stage: 'cases',
    title: 'Casos reales',
    lead: 'Charlas de las últimas semanas en una productora que ya lo usa. Cambiamos nombres, patentes y números.',
  },
  {
    id: 'demo-en-vivo',
    chapter: 'Atención',
    stage: 'live',
    title: 'Saquen el celular. Escríbanle ustedes.',
    lead: 'Las conversaciones de la demo se ven acá mismo, en Whatsapp y en Asuntos pendientes.',
  },
  {
    id: 'whatsapp',
    chapter: 'Atención',
    href: '/admin/inbox',
    anchors: ['chat-nuevo'],
    title: 'Whatsapp: el número de siempre, ahora con asistente',
    lead: 'Tus clientes escriben al número que ya conocen. El asistente contesta al instante y la oficina ve todo como en WhatsApp Web.',
    fact: { value: '2 s', label: 'tarda el bot en dar la primera respuesta; el 88 % sale en menos de 10 segundos.' },
    points: [
      'Todo el equipo ve cada chat. Si alguien toma la conversación, el bot se calla.',
      'La app de WhatsApp Business del celular sigue andando: el panel y la app se sincronizan.',
      'Audios, fotos, PDFs y ubicaciones, con tildes de entregado y leído.',
      'Iniciás o retomás un chat desde el panel con un mensaje aprobado por Meta.',
    ],
  },
  {
    id: 'asuntos',
    chapter: 'Atención',
    href: '/admin/novedades',
    anchors: ['novedades-comprobantes'],
    title: 'Asuntos pendientes: lo que necesita a una persona',
    lead: 'Cuando el asistente no puede o no debe resolver algo, lo deja acá con todo lo que pidió el cliente. Si alguien de la demo pidió hablar con una persona, ya está acá.',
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
    lead: 'Se sincroniza sola con Triunfo a las 7 y a las 20, con todos tus códigos. Nadie pasa datos a mano.',
    fact: { value: '123.000', label: 'pólizas de Triunfo sincronizadas en la plataforma, todos los días.' },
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
    lead: 'Cada cotización que el cliente quiere contratar llega lista para que un asesor la cierre.',
    fact: {
      value: '48 %',
      label:
        'de las cotizaciones del bot salieron con la oficina cerrada: 23 de 48 en tres semanas, 9 en fin de semana.',
    },
    points: [
      'En esas tres semanas, 25 solicitudes de auto y moto quedaron cargadas con los datos del interesado.',
      'Vehículo, cobertura elegida, precio de Triunfo y las fotos que pidió el bot.',
      'El estado de la gestión y el chat de WhatsApp dentro de la misma solicitud.',
    ],
  },
  {
    id: 'siniestros',
    chapter: 'Cartera',
    href: '/admin/siniestros',
    anchors: ['siniestro-fila'],
    title: 'Siniestros: denuncias ordenadas y con fotos',
    lead: 'Lo que el cliente contó por WhatsApp, prolijo y listo para presentar en Triunfo.',
    fact: {
      value: '9 de cada 10',
      label: 'denuncias llegaron con fotos, 4 en promedio. Fueron 27 en 30 días, y el 37 % con la oficina cerrada.',
    },
    points: [
      'Relato, fecha, lugar, tercero y lesionados, sin preguntas repetidas.',
      'Patente y fecha del hecho a la vista, y si la póliza cubría ese día: vigencia y pagos.',
      'La oficina carga el número de siniestro y el asegurado consulta el estado por WhatsApp.',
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
    lead: 'Subís el Excel de rechazos de Triunfo y cada asegurado recibe su aviso por WhatsApp.',
    fact: { value: '60 %', label: 'de los 97 avisos de rechazo enviados ya se leyó.' },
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
    title: 'Balance del mes',
    lead: 'Pólizas nuevas contra perdidas, cobranzas y atención, comparadas con el mes anterior.',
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
    title: 'Le preguntás a tu cartera, y te responde',
    lead: '«¿Qué pólizas vencen esta semana?», «Cargá el feriado del 8 de diciembre en mis números». Un asistente con IA arriba de cada pantalla, con los datos de tu cartera al día.',
    fact: { value: '5 s', label: 'tarda en responder: mediana de 85 preguntas reales.' },
    points: [
      'Deuda vencida, pólizas que vencen, cuotas rechazadas, siniestros sin número: lo busca en tu cartera.',
      'No escribe una cifra sin respaldo: si no tiene el dato, no lo dice.',
      'Prepara el cambio y vos confirmás: horarios, feriados, tareas, datos de pago.',
      'Nunca le escribe a un asegurado. También lee fotos y PDF. Se abre con Ctrl K (⌘K en Mac).',
    ],
  },
  {
    id: 'numeros',
    chapter: 'Administración',
    href: '/admin/numeros',
    title: 'Números: tu WhatsApp conectado a la API oficial',
    lead: 'El número de tu productora, sin cambiarlo y sin que tus asegurados instalen nada.',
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
    title: 'Configuración: con tu nombre y tu tono',
    lead: 'Vos elegís cómo se llama, cómo habla y en qué horario atiende tu equipo.',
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
      'Se cuenta en tokens: un mensaje es 1, uno de campaña 2 y cada respuesta del asistente 1.',
      'El uso del mes también aparece abajo, en el menú.',
    ],
  },
  {
    id: 'mejoras',
    chapter: 'Administración',
    href: '/admin/mejoras',
    anchors: ['proponer-mejora'],
    title: 'Un producto que mejora todas las semanas',
    lead: 'Más de 200 mejoras publicadas en los últimos dos meses, muchas pedidas por las oficinas que lo usan.',
    points: [
      'Cada novedad trae su paso a paso en la pantalla donde está.',
      '«Proponer mejora» desde cualquier pantalla: lo leemos y te contestamos.',
      'En Status ves si Triunfo, InfoAuto y WhatsApp andan, y qué hacer si algo falla.',
    ],
  },
  {
    id: 'confianza',
    chapter: 'Cierre',
    stage: 'trust',
    title: 'La IA no inventa, y la última palabra es tuya',
    lead: 'Por qué podés confiar.',
  },
  {
    id: 'un-dia',
    chapter: 'Cierre',
    stage: 'day',
    title: 'La misma situación, hoy y con Polisend',
    lead: 'Un día cualquiera en la productora. Cada fila es algo que el sistema hace hoy, con Triunfo.',
  },
  {
    id: 'cierre',
    chapter: 'Cierre',
    stage: 'close',
    title: '¿Cuántos mensajes contestaste hoy',
    lead: 'que podían contestarse solos?',
  },
]
