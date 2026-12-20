// El primer vistazo, como Inicio/InicioView.swift: Duu saluda, se le pregunta y quedan a mano las cosas del dia.
import { useEffect, useRef, useState, type ReactNode } from "react";
import { leer } from "./preferencias";
import { ArrowUp, History, SquarePen, Trash2 } from "lucide-react";
import { Ventana } from "./bandeja/comunes";
import type { Tarea } from "./duu/tareas";
import { textoDeHorario } from "./duu/horario";
import { detener, usarElComputador, usaElComputadorEnInicio } from "./duu/agente";
import { Fallo, pedir } from "./api";
import { vencio, type Cuenta } from "./sesion";
import { duu, Escribiendo } from "./piezas";
import type { Seccion } from "./Marco";
import type { Conversacion } from "./bandeja/tipos";

interface Turno { deLaPersona: boolean; texto: string }
/** Una conversacion guardada con Duu (Flotante/HistorialDeDuu.swift). */
interface Charla { id: string; titulo: string; fecha: number; turnos: Turno[] }

/** La charla con Duu vive en el marco: cambiar de pagina no la borra. */
export function useCharla(cuenta: Cuenta) {
  const [turnos, setTurnos] = useState<Turno[]>([]);
  const [trabajando, setTrabajando] = useState(false);
  const vuelta = useRef(0);
  const [paso, setPaso] = useState("");
  const actual = useRef<string>(crypto.randomUUID());
  // Cada persona con lo suyo, solo en este computador.
  const llave = `charlas.${cuenta.userId}`;
  const [historial, setHistorial] = useState<Charla[]>(() => { try { return JSON.parse(localStorage.getItem(llave)!) ?? []; } catch { return []; } });
  const escribir = (f: (h: Charla[]) => Charla[]) => setHistorial((h) => { const n = f(h).slice(0, 40); localStorage.setItem(llave, JSON.stringify(n)); return n; });
  const guardar = (id: string, t: Turno[]) => escribir((h) => [{ id, titulo: t[0].texto.slice(0, 70), fecha: Date.now(), turnos: t.slice(-200) }, ...h.filter((c) => c.id !== id)]);

  async function preguntar(texto: string) {
    const pregunta = texto.trim();
    if (!pregunta || trabajando || !cuenta.businessId) return;
    const computador = usaElComputadorEnInicio();
    const mia = vuelta.current;
    const historial = turnos.slice(-40);
    const id = actual.current, conPregunta = [...turnos, { deLaPersona: true, texto: pregunta }];
    setTurnos(conPregunta);
    guardar(id, conPregunta);
    setTrabajando(true);
    let respuesta: string;
    setPaso("");
    try {
      if (computador) respuesta = await usarElComputador(pregunta, setPaso);
      else {
      const r = await pedir<{ respuesta: string }>(`/api/businesses/${cuenta.businessId}/assistant/ask`,
        { metodo: "POST", token: cuenta.token, cuerpo: { pregunta, historial }, espera: 120000 });
      respuesta = r.respuesta || "Listo.";
      }
    } catch (e) {
      const f = e instanceof Fallo ? e : null;
      if (f?.estado === 401) void vencio();
      respuesta = f?.estado === 503 ? "La inteligencia artificial no está disponible en este momento." : f?.message ?? (computador && e instanceof Error ? e.message : "No hay conexión. Inténtalo de nuevo.");
    }
    if (mia !== vuelta.current) return;
    const conRespuesta = [...conPregunta, { deLaPersona: false, texto: respuesta }];
    setTurnos(conRespuesta);
    guardar(id, conRespuesta);
    setTrabajando(false);
  }
  const olvidar = () => { detener(); vuelta.current++; actual.current = crypto.randomUUID(); setTurnos([]); setTrabajando(false); };
  const abrir = (c: Charla) => { olvidar(); actual.current = c.id; setTurnos(c.turnos); };
  const borrar = (c: Charla) => { if (c.id === actual.current) olvidar(); escribir((h) => h.filter((x) => x.id !== c.id)); };
  return { paso, turnos, trabajando, preguntar, olvidar, historial, abrir, borrar };
}

interface Props { tareas: Tarea[]; cuenta: Cuenta; charla: ReturnType<typeof useCharla>; preguntar: boolean; ir: (s: Seccion) => void; abrirChat: (c: Conversacion) => void }

export function Inicio({ tareas, cuenta, charla, preguntar, ir, abrirChat }: Props) {
  const [hoy, setHoy] = useState<{ waitingReply: number; repliedToday: number } | null>(null);
  const [chats, setChats] = useState<Conversacion[]>([]);
  const [leido, setLeido] = useState(false);
  const fin = useRef<HTMLDivElement>(null);
  const [verHistorial, setVerHistorial] = useState(false);

  useEffect(() => {
    let vivo = true;
    async function cargar() {
      const token = cuenta.token, n = cuenta.businessId;
      if (!n) return setLeido(true);
      const [h, p] = await Promise.all([
        pedir<{ waitingReply: number; repliedToday: number }>(`/api/businesses/${n}/metrics/inbox`, { token }).catch(() => null),
        pedir<{ items: Conversacion[] }>("/api/inbox/conversations?estado=abiertas&limit=30", { token }).catch(() => null),
      ]);
      if (!vivo) return;
      if (h) setHoy(h);
      if (p) setChats(p.items.filter((c) => c.lastMessageDirection === "INBOUND").slice(0, 3));
      setLeido(true);
    }
    void cargar();
    const reloj = setInterval(cargar, 60000);
    addEventListener("focus", cargar);
    return () => { vivo = false; clearInterval(reloj); removeEventListener("focus", cargar); };
  }, [cuenta.token, cuenta.businessId]);

  useEffect(() => { fin.current?.scrollIntoView({ behavior: "smooth" }); }, [charla.turnos.length, charla.trabajando]);

  const ventana = verHistorial && <Ventana titulo="Conversaciones con Duu" cerrar={() => setVerHistorial(false)}>
    <div className="lista alta">{!charla.historial.length && <p>Todavía no hay conversaciones guardadas.</p>}
      {charla.historial.map((c) => <div key={c.id} className="fila renglon">
        <button className="crece columna-chica" onClick={() => { charla.abrir(c); setVerHistorial(false); }}><b>{c.titulo}</b><small>{new Date(c.fecha).toLocaleString("es-CO", { dateStyle: "medium", timeStyle: "short" })}</small></button>
        <button className="icono" aria-label="Borrar conversación" title="Borrar conversación" onClick={() => charla.borrar(c)}><Trash2 size={13} /></button>
      </div>)}</div>
  </Ventana>;

  if (charla.turnos.length) return <div className="conversacion">
    <header>
      <img src={duu} alt="" /><h3>Duu</h3>
      <button className="boton" onClick={() => setVerHistorial(true)}><History size={15} /> Historial</button>
      <button className="boton" onClick={charla.olvidar}><SquarePen size={15} /> Nueva charla</button>
    </header>
    <div className="mensajes"><div>
      {charla.turnos.map((t, i) => <div key={i} className={t.deLaPersona ? "burbuja mia" : "burbuja"}><Formato texto={t.texto} /></div>)}
      {charla.trabajando && <p className="pensando">{charla.paso || "Duu está pensando…"} {usaElComputadorEnInicio() && <button className="enlace" onClick={detener}>Detener</button>}</p>}
      <div ref={fin} />
    </div></div>
    <Caja charla={charla} />
    {ventana}
  </div>;

  const hora = new Date().getHours();
  const saludo = hora < 12 ? "Buenos días" : hora < 19 ? "Buenas tardes" : "Buenas noches";
  const primero = leer("saludo.nombre", "").trim() || cuenta.name.split(" ")[0];
  const titulo = !primero || primero.includes("@") ? saludo : `${saludo}, ${primero}`;
  let estado = leido ? "Abre tu bandeja." : "Mirando tus chats…";
  if (hoy) {
    if (hoy.waitingReply === 0) estado = "Nadie está esperando respuesta.";
    else {
      estado = hoy.waitingReply === 1 ? "1 chat espera respuesta" : `${hoy.waitingReply} chats esperan respuesta`;
      if (hoy.repliedToday > 0) estado += ` · hoy van ${hoy.repliedToday} respondidos`;
    }
  }
  const atajo = (emoji: string, t: string, detalle: string, f: () => void) =>
    <button className="atajo" onClick={f}><span>{emoji}</span><div><b>{t}</b><small>{detalle}</small></div></button>;

  return <div className="portada"><div className="centro">
    <div className="mascota"><img src={duu} alt="" /><span /></div>
    <h1>{titulo}</h1>
    <Escribiendo texto={hoy?.waitingReply === 0 ? "Todo al día. ¿Qué hacemos ahora?" : "¿En qué te ayudo?"} />
    {preguntar && <Caja charla={charla} />}
    {preguntar && charla.historial.length > 0 && <button className="pastilla" onClick={() => setVerHistorial(true)}><History size={12} /> Historial</button>}
    {ventana}
    <div className="atajos">
      {atajo("💬", "Ponerme al día", estado, () => ir("bandeja"))}
      {preguntar && atajo("📋", "Resumen del día", "Qué pasó hoy y qué quedó pendiente.",
        () => void charla.preguntar("Hazme un resumen corto de lo que pasó hoy y de lo que quedó pendiente."))}
      {atajo("⏰", "Programar una tarea", "Dime qué repetir y lo hago por ti.", () => ir("tareas"))}
      {atajo("🤖", "Mis agentes", "Cambia cómo responden o crea uno nuevo.", () => ir("agentes"))}
    </div>
    <div className="columnas">
      <Columna titulo="Te están esperando" ver="Ver bandeja" ir={() => ir("bandeja")}>
        {chats.length === 0 ? <p>{leido ? "Nadie por ahora." : "Cargando…"}</p> : chats.map((c) =>
          <button key={c.id} className="pendiente" onClick={() => abrirChat(c)}>
            <Avatar texto={c.displayName} />
            <div><b>{c.displayName}</b><small>{c.lastMessagePreview ?? "Archivo adjunto"}</small></div>
          </button>)}
      </Columna>
      <Columna titulo="Tus tareas" ver="Ver todas" ir={() => ir("tareas")}>
        {tareas.length === 0 ? <p>Todavía no tienes tareas.</p> : tareas.slice(0, 3).map((t) =>
          <button key={t.id} className="pendiente" onClick={() => ir("tareas")}><span className="emoji">⏰</span><div><b>{t.nombre}</b><small>{textoDeHorario(t.horario)}</small></div></button>)}
      </Columna>
    </div>
  </div></div>;
}

const Columna = ({ titulo, ver, ir, children }: { titulo: string; ver: string; ir: () => void; children: ReactNode }) =>
  <section><header><b>{titulo}</b><button className="ver" onClick={ir}>{ver}</button></header>{children}</section>;

function Avatar({ texto }: { texto: string }) {
  const partes = texto.split(" ").filter(Boolean);
  const iniciales = (partes.length > 1 ? partes[0][0] + partes[1][0] : texto.slice(0, 2)).toUpperCase();
  const tonos = [209, 169, 259, 14, 335, 130];
  const suma = [...texto].reduce((a, c) => a + c.codePointAt(0)!, 0);
  return <span className="avatar" style={{ background: `hsl(${tonos[suma % tonos.length]} 45% 55%)` }}>{iniciales}</span>;
}

function Caja({ charla }: { charla: ReturnType<typeof useCharla> }) {
  const [borrador, setBorrador] = useState("");
  const vacia = !borrador.trim();
  const enviar = () => { if (vacia || charla.trabajando) return; void charla.preguntar(borrador); setBorrador(""); };
  return <div className="caja">
    <textarea rows={1} placeholder="Pregúntame o pídeme algo…" value={borrador} onChange={(e) => setBorrador(e.target.value)}
      onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); enviar(); } }} />
    <button aria-label="Preguntar" disabled={vacia || charla.trabajando} onClick={enviar}><ArrowUp size={17} strokeWidth={2.5} /></button>
  </div>;
}

/** Negritas y vinetas, sin meter HTML: la respuesta puede citar textos de terceros. */
function Formato({ texto }: { texto: string }) {
  const limpio = texto.replace(/^(\s*)[-*] /gm, "$1• ").replace(/^#{1,4} (.+)$/gm, "**$1**");
  return <>{limpio.split(/\*\*([^*\n]+)\*\*/).map((t, i) => i % 2 ? <b key={i}>{t}</b> : t)}</>;
}
