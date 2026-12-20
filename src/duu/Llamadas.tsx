// Las llamadas de Duu a una hora fija (movil/Fuldu/LlamadasProgramadas.swift).
// Mismo formato que en el iPhone: dias como el calendario de Apple (1 domingo ... 7 sabado), vacio es todos.
// OJO: por ahora solo se guardan en este computador. El celular no las recibe: falta que el servidor las guarde y las avise.
import { useState } from "react";
import { PhoneCall, Plus } from "lucide-react";
import { Confirmar, Ventana } from "../bandeja/comunes";
import { Campo, Casilla, useApp } from "../paginas/comun";

export interface Llamada { id: string; hora: number; minuto: number; dias: number[]; tema: string; activa: boolean }
const ORDEN = [2, 3, 4, 5, 6, 7, 1];
const LETRAS: Record<number, string> = { 1: "D", 2: "L", 3: "M", 4: "X", 5: "J", 6: "V", 7: "S" };
const NOMBRES: Record<number, string> = { 1: "dom", 2: "lun", 3: "mar", 4: "mié", 5: "jue", 6: "vie", 7: "sáb" };

const horaTexto = (l: Llamada) => `${l.hora % 12 || 12}:${String(l.minuto).padStart(2, "0")} ${l.hora < 12 ? "a. m." : "p. m."}`;
function diasTexto(d: number[]) {
  if (!d.length || d.length === 7) return "Todos los días";
  const o = ORDEN.filter((x) => d.includes(x)).join();
  if (o === "2,3,4,5,6") return "De lunes a viernes";
  if (o === "7,1") return "Fines de semana";
  return ORDEN.filter((x) => d.includes(x)).map((x) => NOMBRES[x]).join(", ");
}

function useLlamadas() {
  const { cuenta } = useApp();
  const llave = `llamadas.${cuenta.userId}`;
  const [lista, poner] = useState<Llamada[]>(() => { try { return JSON.parse(localStorage.getItem(llave)!) ?? []; } catch { return []; } });
  const cambiar = (f: (l: Llamada[]) => Llamada[]) => poner((antes) => { const n = f(antes); localStorage.setItem(llave, JSON.stringify(n)); return n; });
  return { lista, cambiar };
}

export function Llamadas() {
  const { lista, cambiar } = useLlamadas();
  const [editando, setEditando] = useState<Llamada | null>(null);
  const guardar = (x: Llamada) => cambiar((l) => l.some((y) => y.id === x.id) ? l.map((y) => y.id === x.id ? x : y) : [...l, x]);

  return <section className="paquetes">
    <header className="fila">
      <div className="crece columna-chica"><b><PhoneCall size={14} /> Llamadas de Duu</b>
        <small>A la hora que pongas, tu celular te avisa «Duu te está llamando». Por ahora solo quedan guardadas en este computador: el celular todavía no las recibe.</small></div>
      <button className="boton" onClick={() => setEditando({ id: crypto.randomUUID(), hora: 8, minuto: 0, dias: [], tema: "", activa: true })}><Plus size={14} /> Nueva llamada</button>
    </header>
    {lista.length > 0 && <div className="lista">{lista.map((l) => <div key={l.id} className="tarjeta fila-tarjeta" style={{ opacity: l.activa ? 1 : 0.55 }}>
      <button className="crece columna-chica" onClick={() => setEditando(l)}><b style={{ fontSize: 22, fontWeight: 300 }}>{horaTexto(l)}</b>
        <small>{l.tema ? `${diasTexto(l.dias)} · ${l.tema}` : diasTexto(l.dias)}</small></button>
      <Casilla titulo="" puesta={l.activa} cambiar={(v) => guardar({ ...l, activa: v })} />
    </div>)}</div>}
    {editando && <Editor llamada={editando} cerrar={() => setEditando(null)} existe={lista.some((l) => l.id === editando.id)}
      guardar={(x) => { guardar(x); setEditando(null); }} borrar={() => { cambiar((l) => l.filter((y) => y.id !== editando.id)); setEditando(null); }} />}
  </section>;
}

function Editor({ llamada, existe, cerrar, guardar, borrar }: { llamada: Llamada; existe: boolean; cerrar: () => void; guardar: (l: Llamada) => void; borrar: () => void }) {
  const [x, setX] = useState(llamada);
  const [seguro, setSeguro] = useState(false);
  const todos = !x.dias.length || x.dias.length === 7;
  const alternar = (d: number) => setX((y) => {
    const dias = new Set(!y.dias.length || y.dias.length === 7 ? [1, 2, 3, 4, 5, 6, 7] : y.dias);
    if (!dias.delete(d)) dias.add(d);
    // Sin ningun dia no tiene sentido: queda como todos los dias.
    return { ...y, dias: dias.size === 0 || dias.size === 7 ? [] : [...dias].sort() };
  });
  return <Ventana titulo={existe ? "Llamada" : "Nueva llamada"} cerrar={cerrar}>
    <label className="fila">Hora <input type="time" className="entrada" value={`${String(x.hora).padStart(2, "0")}:${String(x.minuto).padStart(2, "0")}`}
      onChange={(e) => { const [hora, minuto] = e.target.value.split(":").map(Number); if (!Number.isNaN(minuto)) setX({ ...x, hora, minuto }); }} /></label>
    <div className="botones">{ORDEN.map((d) => <button key={d} className={"pastilla" + (todos || x.dias.includes(d) ? " puesta" : "")} aria-pressed={todos || x.dias.includes(d)} onClick={() => alternar(d)}>{LETRAS[d]}</button>)}</div>
    <small>{diasTexto(x.dias)}</small>
    <Campo titulo="Qué te cuenta (opcional)" guia="Ej. cómo van las ventas y qué chats esperan" filas={2} valor={x.tema} cambiar={(v) => setX({ ...x, tema: v })} ayuda="Si lo dejas vacío, Duu te da el reporte del día." />
    <footer>{existe && <button className="enlace rojo" onClick={() => setSeguro(true)}>Borrar esta llamada</button>}
      <button className="boton" onClick={cerrar}>Cancelar</button><button className="boton principal" onClick={() => guardar(x)}>Guardar</button></footer>
    {seguro && <Confirmar titulo="¿Borrar la llamada?" detalle="No se puede deshacer." accion="Borrar" cerrar={() => setSeguro(false)} hacer={borrar} />}
  </Ventana>;
}
