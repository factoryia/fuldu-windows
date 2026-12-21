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

/** Saca el horario de lo que se escribió: «todos los días a las 8», «cada lunes», «cada 3 horas» (Horario.leer de Mac). */
export function leerHorario(texto: string, ahora = new Date()): Horario {
  const t = texto.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
  const buscar = (patron: string) => new RegExp(patron).exec(t);
  const h: Horario = { cada: "manual", hora: ahora.getHours(), minuto: ahora.getMinutes(), dias: [], cuantas: 2 };
  let conHora = false;
  const m = buscar("\\ba las? (\\d{1,2})(?:[:.h](\\d{2}))?\\s*(a\\.? ?m\\b|p\\.? ?m\\b|de la manana|de la tarde|de la noche)?");
  if (m && Number(m[1]) < 24) {
    let hora = Number(m[1]);
    const dia = m[3] ?? "";
    if ((dia.startsWith("p") || dia === "de la tarde" || dia === "de la noche") && hora < 12) hora += 12;
    if ((dia.startsWith("a") || dia === "de la manana") && hora === 12) hora = 0;
    h.hora = hora; h.minuto = Math.min(59, Number(m[2] ?? 0)); conHora = true;
  }
  const nombres: [string, number][] = [["domingo", 0], ["lunes", 1], ["martes", 2], ["miercoles", 3], ["jueves", 4], ["viernes", 5], ["sabado", 6]];
  const dichos = nombres.filter(([n]) => buscar(`\\b(cada|todos los|los|el) (\\w+(,| y| e) )*${n}`)).map(([, d]) => d);
  const horas = buscar("\\bcada (\\d{1,2}) horas?\\b");
  if (horas && Number(horas[1]) > 0) { h.cada = "horas"; h.cuantas = Math.min(24, Number(horas[1])); }
  else if (buscar("\\bcada hora\\b")) { h.cada = "horas"; h.cuantas = 1; }
  else if (buscar("\\blunes a viernes\\b")) { h.cada = "semana"; h.dias = [1, 2, 3, 4, 5]; }
  else if (buscar("\\b(todos los dias|cada dia|diari\\w*|cada manana|todas las mananas)\\b")) h.cada = "dia";
  else if (dichos.length) { h.cada = "semana"; h.dias = dichos; }
  else if (buscar("\\b(cada semana|semanal\\w*|todas las semanas)\\b")) { h.cada = "semana"; h.dias = [ahora.getDay()]; }
  else if (conHora) h.cada = "dia";
  return h;
}

export const frecuencia = (h: Horario) => h.cada === "manual" ? "Solo cuando le des a Ejecutar" : textoDeHorario(h);
