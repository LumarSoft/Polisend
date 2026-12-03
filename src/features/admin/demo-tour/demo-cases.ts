/**
 * Real chats of the bot in a productora that uses the panel, for the presentation tour. Each one keeps what
 * the bot did and when (Argentine time), with every personal datum changed: names, ID numbers, plates,
 * policy numbers, places, amounts and the transfer alias. Long menus are cut to what the chat needs.
 */

export type DemoMessage =
  | { from: 'client' | 'bot'; time: string; text: string; buttons?: string[] }
  | { from: 'client'; time: string; audio: string; seconds: number }
  | { from: 'client'; time: string; photos: number }
  | { from: 'bot'; time: string; document: string }

export interface DemoCase {
  id: string
  /** The tab's name. */
  label: string
  title: string
  /** When it happened, said the way a person would. */
  when: string
  /** What came out of it, in one line. */
  outcome: string
  /** The client's name in the chat's header (made up). */
  contact: string
  messages: DemoMessage[]
}

export const DEMO_CASES: DemoCase[] = [
  {
    id: 'denuncia',
    label: 'Denuncia a la noche',
    title: 'Una denuncia completa, un sábado a la noche',
    when: 'Sábado 21:50, con la oficina cerrada y el lunes feriado',
    outcome:
      '24 minutos, 13 fotos y el relato ordenado, esperando a la oficina en Siniestros. Sabía que el lunes era feriado.',
    contact: 'Carolina',
    messages: [
      { from: 'client', time: '21:50', text: 'Póliza patente KMP318' },
      {
        from: 'bot',
        time: '21:50',
        text: '¡Hola! Soy el asistente de la productora 👋\n✅ ¡Listo, te identifiqué!\nEs sobre tu FIAT PALIO 1.4 5P (Póliza 3581204 · KMP318).\n📄 ¿Qué documento querés que te envíe?\n• Tarjeta verde (Mercosur)\n• Certificado de cobertura\n• Póliza\n• Todos los documentos',
      },
      { from: 'client', time: '21:50', text: 'Póliza' },
      { from: 'bot', time: '21:51', document: 'Póliza - KMP318.pdf' },
      { from: 'client', time: '21:51', text: 'Denuncia de siniestro' },
      {
        from: 'bot',
        time: '21:51',
        text: '📝 Para cargar la denuncia necesito estos datos. *Respondé todo en un solo mensaje*:\n1️⃣ Fecha y hora del hecho\n2️⃣ Localidad\n3️⃣ Calle y altura exacta\n4️⃣ Hacia dónde circulabas\n5️⃣ Cómo ocurrió\n6️⃣ Quién manejaba y cuántos iban\n7️⃣ ¿Hubo lesionados?\n8️⃣ Si hubo otro vehículo: patente, conductor y compañía',
      },
      {
        from: 'client',
        time: '22:04',
        text: 'Hoy 21 de noviembre a las 20:30 en Rosario, Mendoza esquina Castellanos. Venía por Mendoza de este a oeste, frené en la esquina para dar el paso porque hay cartel de Pare y sentí un fuerte impacto atrás que me desplazó a la mitad de la bocacalle. Manejaba yo, iba sola. El otro auto me chocó de atrás. Patente JRT 902, conductor Javier R.',
      },
      {
        from: 'bot',
        time: '22:04',
        text: 'Gracias 🙌. Para completar la denuncia me falta:\n• 🔢 Altura sobre *Mendoza*: me dijiste la esquina con Castellanos. Si no sabés el número, decime *no sé*',
      },
      { from: 'client', time: '22:07', text: 'Mendoza altura 3600' },
      {
        from: 'bot',
        time: '22:07',
        text: 'Revisá la denuncia antes de registrarla:\n• *Póliza:* FIAT PALIO 1.4 5P (KMP318)\n• *Fecha del hecho:* 21/11/2026, 20:30\n• *Lugar:* Mendoza 3600, Rosario (esquina Castellanos)\n• *Sentido:* hacia el oeste · 1 persona en el vehículo\n• *Otro vehículo:* JRT902, conductor Javier R.\n¿Confirmás?',
        buttons: ['Confirmar', 'Cancelar'],
      },
      { from: 'client', time: '22:08', text: 'Confirmar' },
      {
        from: 'bot',
        time: '22:08',
        text: '✅ Registré tu denuncia.\nLa oficina la va a cargar en Triunfo Seguros y te vamos a informar el número de siniestro oficial.\nAhora sumemos algunas *fotos* 📎. Mandame la *tarjeta verde*: una foto del *frente* y otra del *dorso*.',
      },
      { from: 'client', time: '22:09', photos: 2 },
      { from: 'bot', time: '22:09', text: 'Perfecto. Ahora tu *carnet de conducir*: el *frente* y el *dorso*.' },
      { from: 'client', time: '22:11', photos: 2 },
      {
        from: 'bot',
        time: '22:11',
        text: 'Mandame la *tarjeta verde* y el *carnet del tercero*, frente y dorso (si los tenés).',
      },
      { from: 'client', time: '22:13', photos: 4 },
      {
        from: 'bot',
        time: '22:13',
        text: 'Por último, mandame *fotos del siniestro* 📸 (los daños, el lugar, lo que tengas). Cuando termines, escribí *listo*.',
      },
      { from: 'client', time: '22:14', photos: 5 },
      { from: 'bot', time: '22:14', text: '📎 Recibí las 5 fotos y las sumé a tu denuncia.' },
      { from: 'client', time: '22:14', text: 'Listo' },
      {
        from: 'bot',
        time: '22:14',
        text: '¡Listo! 🙌 Sumé todo a tu denuncia. Un asesor le va a dar seguimiento y te escribe por este chat.\n_Ahora estamos fuera de horario; te respondemos al reabrir (el martes a las 8 hs)._',
      },
    ],
  },
  {
    id: 'cotizacion',
    label: 'Cotización por audio',
    title: 'De un audio a la cotización de Triunfo',
    when: 'Viernes 11:10, alguien que todavía no es cliente',
    outcome: 'Un minuto desde el audio hasta los precios de Triunfo, con tarjeta y en efectivo.',
    contact: 'Matías',
    messages: [
      { from: 'client', time: '11:10', text: 'Buenos días' },
      {
        from: 'bot',
        time: '11:10',
        text: '¡Hola! Soy el asistente de la productora 👋 Estoy para darte una mano. Para arrancar, decime: ¿ya sos cliente nuestro?',
        buttons: ['Sí, soy cliente', 'Todavía no', 'Finalizar'],
      },
      { from: 'client', time: '11:10', text: 'Todavía no' },
      {
        from: 'bot',
        time: '11:10',
        text: 'Perfecto, ¿con qué te puedo ayudar?\n• 💰 Cotizar un seguro\n• 📞 Que me llamen\n• 💬 Otras consultas\n• 👤 Ya soy cliente',
      },
      { from: 'client', time: '11:10', text: '💰 Cotizar un seguro' },
      {
        from: 'bot',
        time: '11:10',
        text: '💰 *Cotización*\n¿Qué querés cotizar?\n• 🚗 Auto\n• 🏍️ Moto\n• 🚲 Bici / Monopatín\n• 🏠 Hogar\n• 🏪 Comercio\n• 🧑 Personas',
      },
      { from: 'client', time: '11:11', audio: 'Tengo una Honda Wave 2025.', seconds: 3 },
      {
        from: 'bot',
        time: '11:11',
        text: '¡Genial! Para la Honda Wave 2025 tengo dos versiones:\n1. WAVE 110S C/D\n2. WAVE 110S NEW BASE\n¿Cuál es la tuya? Y pasame tu *localidad o código postal* para cotizarte.',
      },
      { from: 'client', time: '11:11', text: '1' },
      {
        from: 'bot',
        time: '11:11',
        text: '¡Perfecto, la *Wave 110S C/D*! Para cotizarte, ¿me pasás tu *localidad o código postal*?',
      },
      { from: 'client', time: '11:11', text: 'Rosario' },
      {
        from: 'bot',
        time: '11:11',
        text: 'Estas son las coberturas para tu *Honda Wave 110S C/D 2025* en Rosario. La *suma asegurada* es de *$ 3.620.000*.\n\n*A — Responsabilidad civil*\nCon tarjeta: $ 21.339 por mes | En efectivo: $ 22.488 por mes\n\n*B1 — RC + incendio + robo*\nCon tarjeta: $ 65.131 por mes | En efectivo: $ 68.926 por mes\n\n*B — Todo total*\nCon tarjeta: $ 74.709 por mes | En efectivo: $ 79.083 por mes\nIncluye: todo lo de Responsabilidad civil, robo y/o hurto total, incendio total, destrucción total por accidente.\n\nSon valores orientativos, sujetos a inspección y confirmación del asesor. ¿Cuál te interesa?',
      },
    ],
  },
  {
    id: 'documentos',
    label: 'Papeles al instante',
    title: 'Los papeles para circular, sin esperar a la oficina',
    when: 'Jueves 8:19, la app de la compañía no la dejaba entrar',
    outcome: 'Reconocida por su teléfono: certificado, póliza y estado de cuenta en 3 minutos.',
    contact: 'Laura',
    messages: [
      {
        from: 'client',
        time: '08:19',
        text: 'Buenos días. Estoy necesitando la póliza para circular, quiero entrar desde la app y no me permite y desde el mail me dice que no existe más esa página.',
      },
      {
        from: 'bot',
        time: '08:19',
        text: '¡Hola! Soy el asistente de la productora 👋\n¿Hablo con *Laura*? Si sos vos, te identifico con este número y seguimos.',
        buttons: ['Sí, soy Laura', 'No, soy otra persona'],
      },
      { from: 'client', time: '08:19', text: 'Sí, soy Laura' },
      {
        from: 'bot',
        time: '08:19',
        text: '✅ ¡Listo, te identifiqué!\nEs sobre tu FORD FIESTA AMBIENTE (Póliza 1734062 · HZT418).\n📄 ¿Qué documento querés que te envíe?\n• Tarjeta verde (Mercosur)\n• Certificado de cobertura\n• Constancia de pago\n• Póliza\n• Todos los documentos',
      },
      { from: 'client', time: '08:19', text: 'Certificado de cobertura' },
      { from: 'bot', time: '08:19', document: 'Certificado de cobertura - HZT418.pdf' },
      {
        from: 'bot',
        time: '08:19',
        text: 'Ahí te mandé *Certificado de cobertura* de tu FORD FIESTA AMBIENTE 🙌\nLo podés mostrar desde el celular, no hace falta imprimirlo.',
      },
      { from: 'client', time: '08:21', text: 'Póliza' },
      { from: 'bot', time: '08:21', document: 'Póliza - HZT418.pdf' },
      { from: 'bot', time: '08:21', text: 'Ahí te mandé *Póliza* de tu FORD FIESTA AMBIENTE 🙌' },
      { from: 'client', time: '08:22', text: '💳 Pagos y cobranzas' },
      {
        from: 'bot',
        time: '08:22',
        text: '💳 *Estado de cuenta*\n*FORD FIESTA AMBIENTE*\n_Póliza 1734062 · HZT418_\n  • Cuota 1: $ 58.940,00 — vence 27/11/2026 (⏳ en proceso de débito)\n💳 Se paga por *débito automático*.\n_Se debita en estos días: dejá el dinero disponible. Si el banco la rechaza, te avisamos para pagarla con cupón._',
      },
    ],
  },
  {
    id: 'pago',
    label: 'Pago por transferencia',
    title: '«Pasame para transferirte»: de un audio al comprobante',
    when: 'Viernes 10:51, un asegurado con una cuota vencida',
    outcome:
      'Siete minutos. La oficina recibió el comprobante marcado en Asuntos pendientes para pasarlo a la compañía.',
    contact: 'Ricardo',
    messages: [
      {
        from: 'client',
        time: '10:51',
        audio: 'Hola Pablo, buen día. Escuchame, pasame para transferirte el seguro. Gracias.',
        seconds: 5,
      },
      {
        from: 'bot',
        time: '10:51',
        text: '¡Hola! Soy el asistente de la productora 👋 Ya le avisé a Pablo que le escribiste.\nPara acceder a tus datos necesito identificarte. Pasame el *DNI del titular* (o el *CUIT* si es una empresa) o la *patente* del vehículo asegurado.',
      },
      { from: 'client', time: '10:52', text: '30512847' },
      {
        from: 'bot',
        time: '10:52',
        text: '✅ ¡Listo, te identifiqué!\n💳 *Estado de cuenta*\n*CHEVROLET MERIVA GL 1.8*\n_Póliza 3542917 · GTK305_\n  • Cuota 2: $ 47.350,00 — vence 15/11/2026 (⚠️ vencida)\n  • Cuota 3: $ 47.350,00 — vence 15/12/2026 (pendiente)\n🧾 Se paga con *cupón* (no tiene débito automático).\n📌 *Formas de pago:*\n• Débito automático con tarjeta o CBU: la cuota sale un 5 % menos que en efectivo.\n• Transferencia, mandando el comprobante por acá: Alias *ALIAS.DE.TU.OFICINA*\n• En efectivo con el cupón, o por Mercado Pago.',
      },
      { from: 'client', time: '10:57', photos: 1 },
      {
        from: 'bot',
        time: '10:57',
        text: '¡Gracias! 🙌 Recibí tu foto del pago y se lo pasé a la oficina para que lo registre. Si falta algo, te escriben por este chat.',
      },
      { from: 'client', time: '10:58', text: 'Después pasame el comprobante gracias' },
      {
        from: 'bot',
        time: '10:58',
        text: '¡Gracias! 🙌 Le pasé el comprobante a la oficina para que registre el pago. Si falta algo, te escriben por este chat.',
      },
    ],
  },
]
