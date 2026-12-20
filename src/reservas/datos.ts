// Las reservas de mesa. El negocio vive en hora de Colombia (Reservas/DatosDeReservas.swift).
const ZONA = "America/Bogota";

export interface Reserva {
  id: string; conversationId?: string; contactRef: string; guestName?: string; displayName?: string; startsAt: string; partySize: number; decoration?: boolean;
  notes?: string; status: string; source?: string; eventId?: string; exceptionAuthorized?: boolean; occasion?: string; decorationPackageId?: string;
  decorationName?: string; decorationPriceCents?: number; decorationDepositCents?: number; table?: string;
}
export interface Decoracion { id: string; name: string; items?: string[]; priceCents?: number; depositPercent?: number; active?: boolean; photos?: { key: string; url?: string }[] }
export interface Evento { id: string; name: string; startsAt: string; published?: boolean }
export interface Horario { semana: { dia: string; abre: string; cierra: string }[]; bloqueos: { fecha: string; tipo: string; motivo?: string }[] }
export interface Reglas { lastBookingTime?: string | null; maxDaysAhead?: number | null; maxPartySize?: number | null; sameDayLimits?: Record<string, string> }
export interface Resumen { durationMinutes?: number | null; paymentInstructions?: string | null; policies?: string | null }
export interface Desenlace { total?: number; cancelled?: number; noShow?: number; arrived?: number; unclosed?: number; cancellationRate?: number; noShowRate?: number }
export interface Indicadores {
  past?: Desenlace; pastPreviousPeriod?: Desenlace; bySource?: { key: string; outcome: Desenlace }[]; byWeekday?: { key: string; outcome: Desenlace }[];
  agent?: { registered?: number; byAgent?: number };
}
export interface Formulario {
  url?: string; activa?: boolean; ultimaLectura?: string; ultimoError?: string;
  filas?: { nombre?: string; telefono?: string; inicio?: string; personas?: number; resultado?: string; detalle?: string }[];
}

export const DIAS: [string, string][] = [["MONDAY", "Lunes"], ["TUESDAY", "Martes"], ["WEDNESDAY", "Miércoles"], ["THURSDAY", "Jueves"], ["FRIDAY", "Viernes"], ["SATURDAY", "Sábado"], ["SUNDAY", "Domingo"]];
export const ORIGENES: Record<string, string> = { AGENT: "Agente", MANUAL: "Manual", CALL: "Llamada", WALK_IN: "Presencial", COURTESY: "Cortesía", FORM: "Formulario" };
/** Los que puede poner una persona: Agente y Formulario los pone el sistema. */
export const PROPIOS = ["MANUAL", "CALL", "WALK_IN", "COURTESY"];
export const MOVER: Record<string, string> = { CONFIRMED: "Volver a «Por llegar»", ARRIVED: "Llegó", NO_SHOW: "No vino", CANCELLED: "Cancelar reserva" };

export const diaDe = (t: string | number | Date) => new Date(t).toLocaleDateString("en-CA", { timeZone: ZONA });
export const horaDe = (t: string | Date) => new Date(t).toLocaleTimeString("es-CO", { timeZone: ZONA, hour: "numeric", minute: "2-digit" });
/** La hora en formato de casilla: 19:00. */
export const reloj = (t: string | Date) => new Date(t).toLocaleTimeString("en-GB", { timeZone: ZONA, hour: "2-digit", minute: "2-digit" });
/** Colombia no cambia de hora: siempre -05:00. */
export const instante = (dia: string, hora: string) => new Date(`${dia}T${hora}:00-05:00`);
const mediodia = (dia: string) => new Date(`${dia}T12:00:00-05:00`);
export const escrito = (dia: string, formato: Intl.DateTimeFormatOptions) => mediodia(dia).toLocaleDateString("es-CO", { timeZone: ZONA, ...formato });
export const mayuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
export const mover = (dia: string, dias: number) => diaDe(mediodia(dia).getTime() + dias * 86400000);
export const moverMes = (mes: string, n: number) => {
  const [a, m] = mes.split("-").map(Number);
  return new Date(Date.UTC(a, m - 1 + n, 15)).toISOString().slice(0, 7);
};
/** Las semanas completas que tocan el mes, empezando en lunes. */
export function diasDelMes(mes: string) {
  const [a, m] = mes.split("-").map(Number);
  const primero = new Date(Date.UTC(a, m - 1, 1));
  const antes = (primero.getUTCDay() + 6) % 7;
  const total = Math.ceil((antes + new Date(Date.UTC(a, m, 0)).getUTCDate()) / 7) * 7;
  return Array.from({ length: total }, (_, i) => new Date(Date.UTC(a, m - 1, 1 - antes + i)).toISOString().slice(0, 10));
}
export const nombreDe = (r: Reserva) => r.displayName || r.guestName || r.contactRef;
export const activa = (r: Reserva) => r.status === "CONFIRMED" || r.status === "ARRIVED";
/** "120.000" o "120000" -> centavos; null si no es una cifra. */
export const centavos = (t: string) => { const limpio = t.replace(/[$.\s]/g, "").replace(",", "."); return limpio && !isNaN(Number(limpio)) && Number(limpio) >= 0 ? Math.round(Number(limpio) * 100) : null; };
