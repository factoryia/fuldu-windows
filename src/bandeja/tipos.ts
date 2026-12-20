// Los mismos nombres que manda el servidor (API/Modelos.swift).
export interface Etiqueta { id: string; name: string; color: string }
export interface Conversacion {
  id: string; contactRef: string; displayName: string; status: string; assignedTo?: string | null;
  lastMessageAt?: string; lastMessagePreview?: string; lastMessageDirection?: string; lastMessageStatus?: string;
  unread: boolean; unreadCount?: number; followUpAt?: string | null; followUpNote?: string | null; priority?: string | null;
  channel?: string; channelLabel?: string; contactPhotoUrl?: string | null; contactUsername?: string | null;
  lastInboundAt?: string; tags?: Etiqueta[];
}
export interface Adjunto { type: string; url: string; name?: string; mime?: string }
export interface Mensaje {
  id: string; direction: string; authorType: string; authorId?: string; content?: string; subject?: string; htmlBody?: string;
  transcript?: string; attachment?: Adjunto | null; internal: boolean; createdAt: string; status?: string;
}
export interface Agente { on: boolean; reason?: string; until?: string }
export interface Canal { id: string; provider: string; accountRef?: string; senderRef?: string }
export interface Plantilla { name: string; language: string; body: string; usable: boolean; parameters: number }
export interface Rapida { id: string; title: string; body: string }
export interface Documento { id: string; title: string; sendable: boolean; hasFile: boolean; sendDescription?: string }
export interface Conteos { todas: number; sinLeer: number; archivadas: number }

export const archivada = (c: Conversacion) => c.status !== "OPEN";
export const esCorreo = (c: Conversacion) => c.channel === "gmail";
const NOMBRES: Record<string, string> = { whatsapp: "WhatsApp", instagram: "Instagram", messenger: "Messenger", facebook: "Messenger", gmail: "Correo", web: "Chat web", prueba: "Prueba" };
export const nombreDelCanal = (c: Conversacion) => NOMBRES[c.channel ?? ""] ?? "Chat";
export const contactoVisible = (c: Conversacion) =>
  c.contactUsername ? "@" + c.contactUsername : c.channel === "whatsapp" || c.channel === "gmail" ? c.contactRef : nombreDelCanal(c);
/** Minutos que quedan de las 24 horas de WhatsApp; 0 si ya cerro, null si no aplica. */
export function ventana(c: Conversacion): number | null {
  if (c.channel !== "whatsapp") return null;
  if (!c.lastInboundAt) return 0;
  return Math.max(0, Math.floor((24 * 3600000 - (Date.now() - Date.parse(c.lastInboundAt))) / 60000));
}

const esHoy = (d: Date, atras = 0) => { const h = new Date(); h.setDate(h.getDate() - atras); return d.toDateString() === h.toDateString(); };
export const hora = (t: string) => new Date(t).toLocaleTimeString("es-CO", { hour: "numeric", minute: "2-digit" });
export const corta = (t: string) => { const d = new Date(t); return esHoy(d) ? hora(t) : esHoy(d, 1) ? "Ayer" : d.toLocaleDateString("es-CO", { day: "numeric", month: "short" }); };
export const dia = (t: string) => { const d = new Date(t); return esHoy(d) ? "Hoy" : esHoy(d, 1) ? "Ayer" : d.toLocaleDateString("es-CO", { weekday: "long", day: "numeric", month: "long" }); };

/** El servidor guarda cada reaccion como un texto: se pega al ultimo mensaje de la otra persona. */
export function conReacciones(mensajes: Mensaje[]) {
  const visibles: Mensaje[] = [];
  const puestas: Record<string, { entrante: boolean; emoji: string }[]> = {};
  for (const m of mensajes) {
    const texto = m.content ?? "";
    const quita = texto === "Quito su reaccion";
    const emoji = texto.startsWith("Reacciono con ") ? texto.slice(14) : "";
    const entrante = m.direction === "INBOUND";
    const destino = !m.internal && !m.attachment && (quita || (emoji && [...emoji].length <= 4))
      ? [...visibles].reverse().find((v) => !v.internal && (v.direction === "INBOUND") !== entrante) : undefined;
    if (!destino) { visibles.push(m); continue; }
    const lista = (puestas[destino.id] ?? []).filter((r) => r.entrante !== entrante);
    if (!quita) lista.push({ entrante, emoji });
    puestas[destino.id] = lista;
  }
  return { visibles, reacciones: puestas };
}
