// Las tareas de este computador: se guardan aqui y corren de a una mientras la app esta abierta.
// Cada tarea es una pregunta a Duu sobre el negocio o, si se marca, algo que hace en el computador.
import { useCallback, useEffect, useRef, useState } from "react";
import { Fallo, pedir } from "../api";
import type { Cuenta } from "../sesion";
import { proxima, type Horario } from "./horario";
import { usarElComputador } from "./agente";

export interface Tarea { id: string; nombre: string; instruccion: string; horario: Horario; activa: boolean; computador?: boolean; proxima?: number }
export interface Corrida { id: string; tarea: string; inicio: number; estado: "corriendo" | "lista" | "fallo"; resultado: string; vista?: boolean }
interface Guardado { tareas: Tarea[]; corridas: Corrida[] }

export function useTareas(cuenta: Cuenta, activo: boolean) {
  const llave = `tareas.${cuenta.userId}.${cuenta.businessId}`;
  const [datos, setDatos] = useState<Guardado>(() => {
    try {
      const g: Guardado = JSON.parse(localStorage.getItem(llave)!);
      // Lo que quedo a medias cuando se cerro la app.
      return { tareas: g.tareas, corridas: g.corridas.map((c) => c.estado === "corriendo" ? { ...c, estado: "fallo" as const, resultado: "Se cerró la app antes de terminar." } : c) };
    } catch { return { tareas: [], corridas: [] }; }
  });
  const actual = useRef(datos);
  const cambiar = useCallback((f: (g: Guardado) => Guardado) => {
    actual.current = f(actual.current);
    localStorage.setItem(llave, JSON.stringify(actual.current));
    setDatos(actual.current);
  }, [llave]);
  const enCurso = useRef(new Set<string>());

  const ejecutar = useCallback(async (id: string) => {
    const t = actual.current.tareas.find((x) => x.id === id);
    if (!t || enCurso.current.has(id) || !cuenta.businessId) return;
    enCurso.current.add(id);
    const corrida: Corrida = { id: crypto.randomUUID(), tarea: id, inicio: Date.now(), estado: "corriendo", resultado: "" };
    cambiar((g) => {
      const cuantas: Record<string, number> = {};
      return { ...g, corridas: [corrida, ...g.corridas].filter((c) => (cuantas[c.tarea] = (cuantas[c.tarea] ?? 0) + 1) <= 15) };
    });
    let fin: Partial<Corrida>;
    try {
      if (t.computador) fin = { estado: "lista", resultado: await usarElComputador(t.instruccion, () => {}) };
      else {
      const r = await pedir<{ respuesta: string }>(`/api/businesses/${cuenta.businessId}/assistant/ask`,
        { metodo: "POST", token: cuenta.token, cuerpo: { pregunta: t.instruccion, historial: [] }, espera: 120000 });
      fin = { estado: "lista", resultado: r.respuesta || "Listo." };
      }
    } catch (e) { fin = { estado: "fallo", resultado: e instanceof Fallo || (t.computador && e instanceof Error) ? e.message : "No hay conexión." }; }
    enCurso.current.delete(id);
    cambiar((g) => ({ ...g, corridas: g.corridas.map((c) => c.id === corrida.id ? { ...c, ...fin } : c) }));
  }, [cuenta.token, cuenta.businessId, cambiar]);

  // Lo que ya toca. Si el computador estuvo apagado, corre una sola vez.
  useEffect(() => {
    if (!activo) return;
    const revisar = () => {
      for (const t of actual.current.tareas) {
        if (!t.activa || !t.proxima || t.proxima > Date.now()) continue;
        cambiar((g) => ({ ...g, tareas: g.tareas.map((x) => x.id === t.id ? { ...x, proxima: proxima(x.horario, Date.now()) } : x) }));
        void ejecutar(t.id);
      }
    };
    revisar();
    const r = setInterval(revisar, 20000);
    return () => clearInterval(r);
  }, [activo, ejecutar, cambiar]);

  const guardar = (t: Tarea) => cambiar((g) => {
    const nueva = { ...t, nombre: t.nombre.trim() || t.instruccion.split(/\s+/).slice(0, 6).join(" ").slice(0, 48), proxima: t.activa ? proxima(t.horario, Date.now()) : undefined };
    return { ...g, tareas: g.tareas.some((x) => x.id === t.id) ? g.tareas.map((x) => x.id === t.id ? nueva : x) : [nueva, ...g.tareas] };
  });
  const borrar = (id: string) => cambiar((g) => ({ tareas: g.tareas.filter((t) => t.id !== id), corridas: g.corridas.filter((c) => c.tarea !== id) }));
  const ver = useCallback((id: string) => cambiar((g) => ({ ...g, corridas: g.corridas.map((c) => c.tarea === id && c.estado !== "corriendo" ? { ...c, vista: true } : c) })), [cambiar]);
  const sinVer = datos.corridas.filter((c) => !c.vista && c.estado !== "corriendo").length;

  return { ...datos, sinVer, guardar, borrar, ejecutar, ver };
}
export type Tareas = ReturnType<typeof useTareas>;
