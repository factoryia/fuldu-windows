export interface Agente { id: string; name: string; role?: string; instructions?: string; tone?: string; topics?: string; autoReply: boolean; enabled: boolean; reception: boolean; channel?: string }
export interface Ficha { name: string; role: string; instructions: string; tone: string; topics: string; channel: string; autoReply: boolean }
export const FICHA: Ficha = { name: "", role: "", instructions: "", tone: "CERCANO", topics: "", channel: "", autoReply: false };
export const fichaDe = (a: Agente): Ficha => ({ name: a.name, role: a.role ?? "", instructions: a.instructions ?? "", tone: a.tone ?? "CERCANO", topics: a.topics ?? "", channel: a.channel ?? "", autoReply: a.autoReply });

export interface Perfil { id: string; ownerId: string; status: string; revision: number }
export interface DetallePersonal { assistant: Perfil; binding?: { channelId: string; phone: string; status: string } | null }

export const PLANTILLAS: { titulo: string; detalle: string; instrucciones: string; temas: string }[] = [
  { titulo: "Ventas", detalle: "Muestra productos, resuelve dudas y toma el pedido.", temas: "precios, productos, pedidos, envíos",
    instrucciones: "Saluda por el nombre si lo sabes. Pregunta qué busca y ofrece máximo tres opciones con su precio. Antes de cerrar el pedido confirma producto, cantidad, ciudad y forma de pago. Si piden un descuento o algo que no sabes, pasa la conversación a una persona." },
  { titulo: "Soporte", detalle: "Atiende quejas, garantías y estado de pedidos.", temas: "quejas, garantías, cambios, estado del pedido",
    instrucciones: "Escucha primero y reconoce el problema. Pide el número de pedido y una foto si hace falta. Explica el siguiente paso con un plazo claro. No prometas devoluciones de dinero: eso lo decide una persona." },
  { titulo: "Citas", detalle: "Agenda, cambia y recuerda citas.", temas: "citas, horarios, reservas",
    instrucciones: "Pregunta qué servicio quiere y qué día le sirve. Ofrece dos horarios libres. Confirma nombre, teléfono, día y hora antes de dar la cita por agendada." },
  { titulo: "Cobros", detalle: "Recuerda pagos pendientes con respeto.", temas: "pagos, facturas, comprobantes",
    instrucciones: "Recuerda el pago con amabilidad y sin presionar. Indica el valor y la fecha, y cómo pagar. Si dice que ya pagó, pide el comprobante y pasa a una persona para confirmarlo." },
  { titulo: "Preguntas frecuentes", detalle: "Horarios, direcciones y lo que preguntan siempre.", temas: "horarios, ubicación, información general",
    instrucciones: "Responde corto y exacto usando solo la información que tienes. Si no sabes algo, dilo y ofrece pasar con una persona." },
];

export const CONSULTAS: Record<string, string> = {
  consultar_conocimiento: "Consultar el conocimiento del negocio", buscar_en_la_tienda: "Buscar productos en la tienda", consultar_bandeja: "Consultar la bandeja comercial",
  leer_conversacion: "Leer una conversación con un cliente", responder_conversacion: "Proponer una respuesta a un cliente", consultar_notas: "Consultar notas comerciales",
  consultar_sedes: "Consultar sedes", consultar_envio: "Consultar costos de envío", consultar_eventos: "Consultar eventos",
};
export const nombreDeConsulta = (k: string) => CONSULTAS[k] ?? k.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());
