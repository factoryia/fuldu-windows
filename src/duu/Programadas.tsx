// Tareas programadas (Tareas/TareasView.swift): ideas para empezar, la lista y una caja para decirle qué hacer y cuándo.
import { useEffect, useState } from "react";
import { CalendarCheck, ListFilter, Play, Plus, Search, ArrowUp } from "lucide-react";
import { Confirmar, Desplegable, Ventana } from "../bandeja/comunes";
import { Campo, Casilla, Nada, Selector, cuando } from "../paginas/comun";
import { HORARIO, frecuencia, leerHorario, textoDeHorario, type Horario } from "./horario";
import type { Tarea, Tareas } from "./tareas";
import { AjustesDeIA } from "./AjustesDeIA";
import { Llamadas } from "./Llamadas";
import { claveDeIA, proveedorActual, PROVEEDORES } from "./ia";

const DIAS: [number, string][] = [[1, "L"], [2, "M"], [3, "X"], [4, "J"], [5, "V"], [6, "S"], [0, "D"]];
const SEMANAL: Horario = { ...HORARIO, cada: "semana", dias: [1] };
const IDEAS: { emoji: string; titulo: string; detalle: string; instruccion: string; horario?: Horario }[] = [
  { emoji: "💰", titulo: "Vigilar precios", detalle: "Entra cada día a una página, saca los precios y avísame qué cambió.", instruccion: "Entra a [pon aquí la dirección], saca el nombre y el precio de cada producto, guárdalos en precios.csv con la fecha y dime qué cambió desde la última vez." },
  { emoji: "🗂️", titulo: "Actualizar mi base de datos", detalle: "Lee los datos de una página y pásalos a mi panel sin tocar nada más.", instruccion: "Lee los datos de [dirección de origen] y actualízalos en [dirección de mi panel]. No cambies nada más." },
  { emoji: "📱", titulo: "WhatsApp Business al día", detalle: "Resume cada semana los cambios de Meta que afecten mis chatbots.", instruccion: "Revisa las novedades oficiales de Meta sobre WhatsApp Business Platform en https://developers.facebook.com/docs/whatsapp y resume en español los cambios en API, tarifas, plantillas y políticas que puedan afectar mis chatbots.", horario: SEMANAL },
  { emoji: "🛍️", titulo: "Revisar mi tienda", detalle: "Avísame si hay productos sin foto, sin precio o agotados.", instruccion: "Entra a [dirección de mi tienda], revisa los productos y dime cuáles no tienen foto, no tienen precio o están agotados." },
  { emoji: "🔎", titulo: "Mirar la competencia", detalle: "Cada lunes, las ofertas nuevas de las páginas que me digas.", instruccion: "Revisa [páginas de la competencia] y dime qué ofertas y productos nuevos tienen frente a lo que guardaste la última vez.", horario: SEMANAL },
  { emoji: "📰", titulo: "Noticias de mi sector", detalle: "Explícame cada semana qué está cambiando en lo mío.", instruccion: "Busca las noticias recientes de [mi sector] en [páginas que sigo] y explícame en pocas líneas qué está cambiando y por qué me importa.", horario: SEMANAL },
];
const nueva = (): Tarea => ({ id: crypto.randomUUID(), nombre: "", instruccion: "", horario: HORARIO, activa: true, computador: !!claveDeIA() });
const nombrar = (i: string) => { const n = i.split(/\s+/).filter(Boolean).slice(0, 6).join(" ").replace(/^[\p{P}]+|[\p{P}]+$/gu, ""); return n ? (n[0].toUpperCase() + n.slice(1)).slice(0, 48) : "Tarea"; };
const emojiDe = (t: Tarea) => {
  const x = `${t.nombre} ${t.instruccion}`.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
  return ([["whatsapp|meta\\b|chatbot", "📱"], ["precio|oferta|competencia", "💰"], ["base de datos|actualiza|panel", "🗂️"], ["noticia|sector", "📰"], ["tienda|producto|inventario", "🛍️"], ["correo|email", "✉️"], ["reserva|llegada|cita", "📅"]] as const)
    .find(([r]) => new RegExp(r).test(x))?.[1] ?? "⏰";
};

export function Programadas({ t, puede }: { t: Tareas; puede: boolean }) {
  const [abierta, setAbierta] = useState<string | null>(null);
  const [editando, setEditando] = useState<Tarea | null>(null);
  const [filtro, setFiltro] = useState<"todas" | "activas" | "pausadas">("todas");
  const [busqueda, setBusqueda] = useState("");
  const [mensaje, setMensaje] = useState("");
  const [ajustes, setAjustes] = useState(false);
  const [llamadas, setLlamadas] = useState(false);
  const tarea = t.tareas.find((x) => x.id === abierta);
  const q = busqueda.trim().toLowerCase();
  const visibles = t.tareas.filter((x) => (filtro === "todas" || x.activa === (filtro === "activas")) && (!q || `${x.nombre} ${x.instruccion}`.toLowerCase().includes(q)));
  const sinClave = !claveDeIA();
  const listo = mensaje.trim().length >= 8;
  const horarioDicho = mensaje ? leerHorario(mensaje) : null;
  const marca = (f: typeof filtro, texto: string) => ({ texto: `${filtro === f ? "✓ " : ""}${texto}`, hacer: () => setFiltro(f) });

  // Como en un chat: se le dice y queda programada.
  const enviar = () => {
    if (!listo) return;
    if (sinClave) return setAjustes(true);
    const x: Tarea = { ...nueva(), nombre: nombrar(mensaje), instruccion: mensaje.trim(), horario: leerHorario(mensaje), computador: true };
    t.guardar(x); setMensaje(""); setAbierta(x.id); void t.ejecutar(x.id);
  };

  return <div className="pagina-tareas">
    <header className="cabeza-tareas">
      <h1>Tareas programadas</h1>
      <Desplegable titulo="Filtrar y ajustes" opciones={[marca("todas", "Todas"), marca("activas", "Activas"), marca("pausadas", "En pausa"), "-",
        { texto: "Llamadas de Duu", hacer: () => setLlamadas(true) }, { texto: "Ajustes de la IA", hacer: () => setAjustes(true) }]}><ListFilter size={16} /></Desplegable>
      <label className="buscador"><Search size={14} /><input placeholder="Buscar" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} /></label>
      {puede && <button className="boton oscuro" onClick={() => setEditando(nueva())}><Plus size={14} /> Añadir</button>}
    </header>

    <div className="cuerpo-tareas">
      {!puede ? <Nada>No tienes permiso para preguntarle a Duu.</Nada> : !t.tareas.length ? <div className="vacio-tareas">
        <CalendarCheck size={46} strokeWidth={1.3} />
        <h2>Programar una tarea</h2>
        <p>fuldu puede encargarse de las tareas que se repiten para que no tengas que hacerlas tú.</p>
        <div className="ideas">{IDEAS.map((i) => <button key={i.titulo} className="idea" onClick={() => setEditando({ ...nueva(), nombre: i.titulo, instruccion: i.instruccion, horario: i.horario ?? HORARIO })}>
          <span>{i.emoji}</span><div><b>{i.titulo}</b><small>{i.detalle}</small></div></button>)}</div>
      </div> : <div className="lista-tareas">
        {visibles.map((x) => {
          const ultima = t.corridas.find((c) => c.tarea === x.id);
          const segunda = ultima?.estado === "corriendo" ? "Trabajando…" : !x.activa ? `En pausa · ${frecuencia(x.horario)}` : [x.proxima ? cuando(new Date(x.proxima).toISOString()) : "", frecuencia(x.horario)].filter(Boolean).join(" · ");
          return <button key={x.id} className={"fila-tarea" + (abierta === x.id ? " elegida" : "")} onClick={() => setAbierta(x.id)}>
            <span className="emoji">{emojiDe(x)}</span><span className="columna-chica crece"><b>{x.nombre}</b><small>{segunda}</small></span>
            {ultima?.estado === "fallo" ? <span className="rojo">!</span> : ultima && !ultima.vista && ultima.estado === "lista" ? <span className="punto" /> : null}
          </button>;
        })}
        {!visibles.length && <small>No hay tareas con ese filtro.</small>}
      </div>}
    </div>

    {puede && <footer className="pie-tareas">
      {sinClave && <div className="aviso-ia"><span>Para que las tareas funcionen falta conectar la IA.</span><button className="boton oscuro" onClick={() => setAjustes(true)}>Conectar</button></div>}
      <div className="caja">
        <textarea rows={2} placeholder="Dile a fuldu qué hacer y cuándo: «todos los días a las 8 entra a…»" value={mensaje} onChange={(e) => setMensaje(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); enviar(); } }} />
        <div className="fila">
          <button className="icono" title="Configurar a mano" aria-label="Configurar a mano" onClick={() => { setEditando({ ...nueva(), instruccion: mensaje, horario: leerHorario(mensaje) }); setMensaje(""); }}><Plus size={16} /></button>
          <small className="crece">{horarioDicho ? frecuencia(horarioDicho) : ""}</small>
          <button aria-label="Programar" disabled={!listo} onClick={enviar}><ArrowUp size={17} strokeWidth={2.5} /></button>
        </div>
      </div>
    </footer>}

    {tarea && !editando && <Detalle t={t} tarea={tarea} cerrar={() => setAbierta(null)} editar={() => setEditando(tarea)} />}
    {editando && <Editor tarea={editando} cerrar={() => setEditando(null)} guardar={(x) => { t.guardar(x); setEditando(null); }} />}
    {ajustes && <AjustesDeIA cerrar={() => setAjustes(false)} />}
    {llamadas && <Ventana titulo="Llamadas de Duu" cerrar={() => setLlamadas(false)} ancha><Llamadas /></Ventana>}
  </div>;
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
