import type { LucideIcon } from 'lucide-react'
import { Building2, MessageCircle, ShieldCheck, Sparkles, UsersRound } from 'lucide-react'

/**
 * The figures of the presentation tour, the same as the deck «Polisend para productores» (3/12/2026) so the
 * talk and the screen say the same thing. The office ones are a productora of Rosario that uses the panel
 * every day, from 27/10 to 26/11/2026; the market ones cite their source.
 */

export interface DemoFigure {
  value: string
  label: string
  detail?: string
  source?: string
}

export const OFFICE_SOURCE = 'Una productora de Rosario con 4 sucursales y más de 8.000 pólizas · 27/10 al 26/11/2026'

/** What Polisend is, left to right: from the client's message to the office's panel. */
export const FLOW: { icon: LucideIcon; who: string; title: string; text: string }[] = [
  {
    icon: MessageCircle,
    who: 'El asegurado',
    title: 'Escribe como siempre',
    text: 'Texto, audio o foto, al número de tu productora.',
  },
  {
    icon: Sparkles,
    who: 'Polisend',
    title: 'Lo reconoce y resuelve',
    text: 'Por DNI, CUIT o patente. Responde en segundos, a cualquier hora.',
  },
  {
    icon: Building2,
    who: 'Triunfo',
    title: 'Con datos reales',
    text: 'Cartera, cuotas, documentos y cotizador, directo de la compañía.',
  },
  {
    icon: UsersRound,
    who: 'Tu equipo',
    title: 'Ve todo en el panel',
    text: 'Lo que necesita una persona llega ordenado, con un asistente con IA.',
  },
]

export const PILLARS: DemoFigure[] = [
  {
    value: 'El mismo número',
    label: 'Tus asegurados no cambian nada. Funciona sobre la API oficial de WhatsApp.',
  },
  { value: 'La cartera se carga sola', label: 'Se sincroniza con Triunfo dos veces por día. Nadie pasa datos a mano.' },
  {
    value: 'Con tu nombre y tu tono',
    label: 'Vos elegís cómo se llama, cómo habla y en qué horario atiende tu equipo.',
  },
]

export const MARKET: DemoFigure[] = [
  {
    value: '93,5 %',
    label: 'de los usuarios de internet de 16 años o más usó WhatsApp en el último mes.',
    source: 'DataReportal, Digital 2027: Argentina.',
  },
  {
    value: '82 %',
    label: 'de los ejecutivos del seguro pone la velocidad de respuesta entre las tres demandas nuevas del asegurado.',
    source: 'Radar EY y CIDeS 2026, 72 ejecutivos.',
  },
  {
    value: '−2,5 puntos',
    label:
      'de la producción cedieron productores y sociedades en un año: de 72,4 % a 69,9 %. Crecen la venta directa y los bancos.',
    source: 'SSN, Canales de Venta al 30/6/2025.',
  },
]

export const VOLUME: DemoFigure[] = [
  { value: '10.186', label: 'mensajes de asegurados', detail: '413 por día hábil. El día más cargado, 686.' },
  { value: '840', label: 'personas distintas escribieron', detail: '65 conversaciones por día hábil.' },
  { value: '2.221', label: 'fotos recibidas', detail: 'Tarjetas, registros, comprobantes y daños.' },
  { value: '902', label: 'audios recibidos', detail: 'Y 182 archivos adjuntos.' },
]

/** Clients' messages by hour, Monday to Friday (relative heights read off the deck's chart). */
export const BY_HOUR = [
  8, 3, 3, 3, 3, 3, 8, 38, 189, 318, 354, 375, 371, 294, 277, 232, 182, 160, 122, 92, 47, 13, 9, 8,
]
export const OFFICE_HOURS = { from: 8, to: 16 }

export const CLOSED: DemoFigure[] = [
  { value: '2.067', label: 'consultas fuera de horario en 30 días.' },
  { value: '1.929', label: 'mensajes de lunes a viernes después de las 16.' },
  { value: '689', label: 'mensajes en sábado y domingo.' },
]

export const RESPONSE = {
  bot: {
    value: '2 s',
    label: 'Mediana de la primera respuesta.',
    detail: '88 % en menos de 10 segundos. Sobre 4.352 consultas: de día, de noche y en fin de semana.',
  },
  person: [
    { value: '1 de cada 4', label: 'espera más de 5 minutos.' },
    { value: '1 de cada 10', label: 'espera más de media hora.' },
    { value: '1 de cada 13', label: 'espera más de una hora.' },
  ],
  personDetail: 'Sobre 2.392 consultas. Y es un equipo que responde rápido: su mediana es de 90 segundos.',
}

export const MANUAL_DOCUMENTS = [
  { label: 'Certificados', value: 166 },
  { label: 'Tarjetas de circulación', value: 135 },
  { label: 'Cuponeras', value: 120 },
  { label: 'Constancias de pago', value: 69 },
  { label: 'Pólizas', value: 36 },
]

export const MANUAL: DemoFigure[] = [
  { value: '7.031', label: 'mensajes escritos por el equipo desde el celular de la oficina.' },
  { value: '968', label: 'archivos adjuntados a mano en el chat.' },
  { value: '526', label: 'eran papeles que Triunfo ya tiene listos para descargar.' },
]

/** What to ask the audience to try on their own phones. */
export const LIVE_CHALLENGES: DemoFigure[] = [
  { value: 'Pedí un documento', label: 'Como asegurado: «Necesito la tarjeta de circulación».' },
  { value: 'Cotizá tu auto', label: 'Marca, modelo, año y código postal. Probá mandarlo por audio.' },
  { value: 'Pedí hablar con alguien', label: 'Y mirá en la pantalla cómo llega el pedido al panel.' },
]

export const TRUST: { icon: LucideIcon; kicker: string; title: string; text: string }[] = [
  {
    icon: ShieldCheck,
    kicker: 'No inventa',
    title: 'Los datos salen de Triunfo',
    text: 'Cuotas, documentos y cotizaciones se consultan en el momento. Los trámites van por pasos guiados. Si no sabe, lo dice y deriva.',
  },
  {
    icon: UsersRound,
    kicker: 'Vos mandás',
    title: 'El bot se calla cuando entra tu equipo',
    text: 'Elegís nombre, tono, horarios y feriados. Si el asegurado pide una persona, la tiene.',
  },
  {
    icon: MessageCircle,
    kicker: 'Oficial',
    title: 'Sobre la API de WhatsApp Business',
    text: 'El canal oficial de Meta, con el número de tu productora. Tus asegurados no instalan ni cambian nada.',
  },
]

export const TRUST_FIGURES: DemoFigure[] = [
  { value: '123.000', label: 'pólizas de Triunfo sincronizadas en la plataforma, todos los días.' },
  { value: '+200', label: 'mejoras publicadas en los últimos dos meses.' },
  { value: '207', label: 'conversaciones de prueba, la mayoría tomadas de chats reales, antes de cada cambio.' },
]

export const DAY: { when: string; what: string; today: string; withPolisend: string }[] = [
  {
    when: 'Domingo, 22:47',
    what: 'Piden la tarjeta de circulación',
    today: 'Espera hasta el lunes, cuando alguien lo vea.',
    withPolisend: 'Recibe el PDF de Triunfo en el chat, en segundos.',
  },
  {
    when: 'Martes, 7:40',
    what: 'Un choque camino al trabajo',
    today: 'Audios, fotos sueltas y llamadas para completar datos.',
    withPolisend: 'La denuncia llega completa al panel, con las fotos.',
  },
  {
    when: 'Sábado a la tarde',
    what: 'Alguien quiere cotizar su auto',
    today: 'Se entera el lunes, si no cotizó antes en otro lado.',
    withPolisend: 'Cotiza en la charla y deja la solicitud lista para cerrar.',
  },
  {
    when: 'Día 10 del mes',
    what: 'Vuelven los débitos rechazados',
    today: 'Avisar uno por uno, por teléfono o por chat.',
    withPolisend: 'Subís el Excel de Triunfo y todos reciben su aviso.',
  },
  {
    when: 'Cualquier lunes',
    what: '¿Cuánta deuda vencida tengo?',
    today: 'Planillas y el sitio de la compañía.',
    withPolisend: 'Se lo preguntás al asistente y te contesta.',
  },
]

/** Under the comparison: what a month of waiting costs. */
export const WAITING: DemoFigure[] = [
  { value: '2.067', label: 'consultas llegaron con la oficina cerrada en un mes, en una sola productora.' },
  { value: '7 de cada 10', label: 'de esas consultas tuvieron su primera respuesta en el momento.' },
  {
    value: '76 %',
    label: 'de las organizaciones del sector ya prueba o usa IA en la atención al cliente.',
    source: 'Radar EY y CIDeS 2026.',
  },
]

export const LAUNCH: DemoFigure[] = [
  {
    value: 'Hablamos',
    label: 'Vemos cómo trabaja tu productora, cuántos asegurados atendés y con qué números de WhatsApp.',
  },
  {
    value: 'Conectamos',
    label:
      'Tu WhatsApp a la API oficial de Meta, tus códigos de productor y tu cartera de Triunfo. Lo dejamos andando nosotros.',
  },
  {
    value: 'Sale a atender',
    label: 'Con tu nombre, tu tono y tus horarios. Tus asegurados siguen escribiendo al número de siempre.',
  },
]

/** The message the closing QR opens WhatsApp with, to the sales line. */
export const CONTACT_MESSAGE = '¡Hola! Vi la presentación de Polisend y lo quiero para mi productora.'
