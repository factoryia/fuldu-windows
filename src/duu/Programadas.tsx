// Tareas programadas (Tareas/TareasView.swift), en casillas: se toca una y se abre su ventana.
import { useEffect, useState } from "react";
import { Play, Plus } from "lucide-react";
import { Confirmar, Ventana } from "../bandeja/comunes";
import { Campo, Casilla, Nada, Pagina, Selector, cuando } from "../paginas/comun";
import { HORARIO, textoDeHorario, type Horario } from "./horario";
import type { Tarea, Tareas } from "./tareas";
import { Llamadas } from "./Llamadas";
import { AjustesDeIA } from "./AjustesDeIA";
import { claveDeIA } from "./agente";

const DIAS: [number, string][] = [[1, "L"], [2, "M"], [3, "X"], [4, "J"], [5, "V"], [6, "S"], [0, "D"]];
const IDEAS = ["Resume lo que pasó hoy en mis chats", "¿Qué clientes siguen esperando respuesta?", "Dime cómo van las ventas de la semana"];
const nueva = (): Tarea => ({ id: crypto.randomUUID(), nombre: "", instruccion: "", horario: HORARIO, activa: true });

export function Programadas({ t, puede }: { t: Tareas; puede: boolean }) {
  const [abierta, setAbierta] = useState<string | null>(null);
  const [editando, setEditando] = useState<Tarea | null>(null);
  const tarea = t.tareas.find((x) => x.id === abierta);

  return <Pagina titulo="Tareas programadas" detalle="Corren mientras fuldu esté abierto."
    acciones={puede && <button className="boton principal" onClick={() => setEditando(nueva())}><Plus size={13} /> Nueva</button>}>
    {!puede ? <Nada>No tienes permiso para preguntarle a Duu.</Nada> : !t.tareas.length ? <>
      <Nada>Todavía no tienes tareas.</Nada>
      <div className="botones">{IDEAS.map((i) => <button key={i} className="pastilla" onClick={() => setEditando({ ...nueva(), instruccion: i })}>{i}</button>)}</div>
    </> : <div className="casillas">{t.tareas.map((x) => {
      const ultima = t.corridas.find((c) => c.tarea === x.id);
      return <button key={x.id} className="tarjeta casilla-canal" onClick={() => setAbierta(x.id)}>
        <span className="emoji">⏰</span><b>{x.nombre}</b><small>{textoDeHorario(x.horario)}</small>
        <span className={"estado" + (ultima?.estado === "fallo" ? " mal" : ultima && !ultima.vista ? " bien" : "")}>
          {!x.activa ? "Pausada" : ultima?.estado === "corriendo" ? "Trabajando" : ultima?.estado === "fallo" ? "No pudo" : ultima && !ultima.vista ? "Nuevo" : "Activa"}</span>
      </button>;
    })}</div>}
    <Llamadas />
    <AjustesDeIA />
    {tarea && !editando && <Detalle t={t} tarea={tarea} cerrar={() => setAbierta(null)} editar={() => setEditando(tarea)} />}
    {editando && <Editor tarea={editando} cerrar={() => setEditando(null)} guardar={(x) => { t.guardar(x); setEditando(null); }} />}
  </Pagina>;
}

function Detalle({ t, tarea, cerrar, editar }: { t: Tareas; tarea: Tarea; cerrar: () => void; editar: () => void }) {
  const [borrar, setBorrar] = useState(false);
  const corridas = t.corridas.filter((c) => c.tarea === tarea.id);
  const pendiente = corridas.some((c) => !c.vista && c.estado !== "corriendo");
  useEffect(() => { if (pendiente) t.ver(tarea.id); }, [pendiente]);
  return <Ventana titulo={tarea.nombre} cerrar={cerrar} ancha>
    <div className="fila"><small className="crece">{textoDeHorario(tarea.horario)}{tarea.activa && tarea.proxima ? ` · sigue ${cuando(new Date(tarea.proxima).toISOString())}` : ""}</small>
      <button className="boton" onClick={editar}>Editar</button>
      <button className="boton principal" disabled={corridas[0]?.estado === "corriendo"} onClick={() => void t.ejecutar(tarea.id)}><Play size={12} /> Ejecutar</button></div>
    <div className="lista alta">{!corridas.length && <Nada>Todavía no ha corrido.</Nada>}
      {corridas.map((c) => <div key={c.id} className="tarjeta columna-chica"><small>{cuando(new Date(c.inicio).toISOString())}</small>
        <span className={c.estado === "fallo" ? "rojo" : ""} style={{ whiteSpace: "pre-wrap" }}>{c.estado === "corriendo" ? "Trabajando…" : c.resultado.replace(/\*\*/g, "")}</span></div>)}</div>
    <footer><button className="enlace rojo" onClick={() => setBorrar(true)}>Eliminar</button></footer>
    {borrar && <Confirmar titulo="¿Eliminar la tarea?" detalle="Se borra con sus resultados." accion="Eliminar" cerrar={() => setBorrar(false)} hacer={() => { t.borrar(tarea.id); cerrar(); }} />}
  </Ventana>;
}

function Editor({ tarea, cerrar, guardar }: { tarea: Tarea; cerrar: () => void; guardar: (t: Tarea) => void }) {
  const [x, setX] = useState(tarea);
  const h = x.horario;
  const pon = (v: Partial<Horario>) => setX({ ...x, horario: { ...h, ...v } });
  return <Ventana titulo={tarea.instruccion && tarea.nombre ? "Editar tarea" : "Nueva tarea"} cerrar={cerrar}>
    <Campo titulo="¿Qué quieres que haga?" filas={3} valor={x.instruccion} cambiar={(v) => setX({ ...x, instruccion: v })} />
    <Campo titulo="Nombre (opcional)" valor={x.nombre} cambiar={(v) => setX({ ...x, nombre: v })} />
    <Selector titulo="Se repite" valor={h.cada} cambiar={(v) => pon({ cada: v as Horario["cada"] })} opciones={[["dia", "Todos los días"], ["semana", "Algunos días"], ["horas", "Cada tantas horas"], ["manual", "Solo a mano"]]} />
    {h.cada === "semana" && <div className="botones">{DIAS.map(([d, l]) => <button key={d} className={"pastilla" + (h.dias.includes(d) ? " puesta" : "")} aria-pressed={h.dias.includes(d)}
      onClick={() => pon({ dias: h.dias.includes(d) ? h.dias.filter((y) => y !== d) : [...h.dias, d] })}>{l}</button>)}</div>}
    {(h.cada === "dia" || h.cada === "semana") && <label className="fila">Hora <input type="time" className="entrada" value={`${String(h.hora).padStart(2, "0")}:${String(h.minuto).padStart(2, "0")}`}
      onChange={(e) => { const [hora, minuto] = e.target.value.split(":").map(Number); if (!Number.isNaN(minuto)) pon({ hora, minuto }); }} /></label>}
    {h.cada === "horas" && <Selector titulo="Cada" valor={String(h.cuantas)} cambiar={(v) => pon({ cuantas: Number(v) })} opciones={[1, 2, 3, 4, 6, 8, 12, 24].map((n) => [String(n), n === 1 ? "1 hora" : `${n} horas`] as [string, string])} />}
    {(claveDeIA() || x.computador) && <Casilla titulo="Usa el computador" puesta={!!x.computador} cambiar={(v) => setX({ ...x, computador: v })} />}
    <Casilla titulo="Activa" puesta={x.activa} cambiar={(v) => setX({ ...x, activa: v })} />
    <footer><button className="boton" onClick={cerrar}>Cancelar</button>
      <button className="boton principal" disabled={!x.instruccion.trim() || (h.cada === "semana" && !h.dias.length)} onClick={() => guardar(x)}>Guardar</button></footer>
  </Ventana>;
}
