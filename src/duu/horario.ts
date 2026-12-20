// Cuando corre sola una tarea (Tareas/Tarea.swift). Los dias van como en JavaScript: 0 es domingo.
export interface Horario { cada: "dia" | "semana" | "horas" | "manual"; hora: number; minuto: number; dias: number[]; cuantas: number }
export const HORARIO: Horario = { cada: "dia", hora: 8, minuto: 0, dias: [1, 2, 3, 4, 5], cuantas: 2 };

/** La siguiente vez despues de esa fecha. Nada si es a mano. */
export function proxima(h: Horario, desde: number): number | undefined {
  if (h.cada === "manual") return;
  if (h.cada === "horas") return desde + Math.max(1, h.cuantas) * 3600000;
  const d = new Date(desde);
  d.setHours(h.hora, h.minuto, 0, 0);
  for (let i = 0; i < 9; i++) {
    if (d.getTime() > desde && (h.cada === "dia" || h.dias.includes(d.getDay()))) return d.getTime();
    d.setDate(d.getDate() + 1);
    d.setHours(h.hora, h.minuto, 0, 0);
  }
}

export const reloj = (h: Horario) => `${h.hora % 12 || 12}:${String(h.minuto).padStart(2, "0")} ${h.hora < 12 ? "a. m." : "p. m."}`;
const NOMBRES = ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"];

export function textoDeHorario(h: Horario) {
  if (h.cada === "manual") return "A mano";
  if (h.cada === "horas") return h.cuantas === 1 ? "Cada hora" : `Cada ${h.cuantas} horas`;
  if (h.cada === "dia") return `Todos los días, ${reloj(h)}`;
  const dias = [1, 2, 3, 4, 5, 6, 0].filter((d) => h.dias.includes(d));
  return `${dias.join() === "1,2,3,4,5" ? "Lunes a viernes" : dias.map((d) => NOMBRES[d]).join(", ")}, ${reloj(h)}`;
}
