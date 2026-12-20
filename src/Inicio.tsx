// El primer vistazo, como Inicio/InicioView.swift: Duu saluda, se le pregunta y quedan a mano las cosas del dia.
import { useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowUp, SquarePen } from "lucide-react";
import { Fallo, pedir } from "./api";
import { vencio, type Cuenta } from "./sesion";
import { duu, Escribiendo } from "./piezas";
import type { Seccion } from "./Marco";
import type { Conversacion } from "./bandeja/tipos";

interface Turno { deLaPersona: boolean; texto: string }

/** La charla con Duu vive en el marco: cambiar de pagina no la borra. */
export function useCharla(cuenta: Cuenta) {
  const [turnos, setTurnos] = useState<Turno[]>([]);
  const [trabajando, setTrabajando] = useState(false);
  const vuelta = useRef(0);

  async function preguntar(texto: string) {
    const pregunta = texto.trim();
    if (!pregunta || trabajando || !cuenta.businessId) return;
    const mia = vuelta.current;
    const historial = turnos.slice(-40);
    setTurnos((t) => [...t, { deLaPersona: true, texto: pregunta }]);
    setTrabajando(true);
    let respuesta: string;
    try {
      const r = await pedir<{ respuesta: string }>(`/api/businesses/${cuenta.businessId}/assistant/ask`,
        { metodo: "POST", token: cuenta.token, cuerpo: { pregunta, historial }, espera: 120000 });
      respuesta = r.respuesta || "Listo.";
    } catch (e) {
      const f = e instanceof Fallo ? e : null;
      if (f?.estado === 401) void vencio();
      respuesta = f?.estado === 503 ? "La inteligencia artificial no está disponible en este momento." : f?.message ?? "No hay conexión. Inténtalo de nuevo.";
    }
    if (mia !== vuelta.current) return;
    setTurnos((t) => [...t, { deLaPersona: false, texto: respuesta }]);
    setTrabajando(false);
  }
  const olvidar = () => { vuelta.current++; setTurnos([]); setTrabajando(false); };
  return { turnos, trabajando, preguntar, olvidar };
}

interface Props { cuenta: Cuenta; charla: ReturnType<typeof useCharla>; preguntar: boolean; ir: (s: Seccion) => void; abrirChat: (c: Conversacion) => void }

export function Inicio({ cuenta, charla, preguntar, ir, abrirChat }: Props) {
  const [hoy, setHoy] = useState<{ waitingReply: number; repliedToday: number } | null>(null);
  const [chats, setChats] = useState<Conversacion[]>([]);
  const [leido, setLeido] = useState(false);
  const fin = useRef<HTMLDivElement>(null);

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

  if (charla.turnos.length) return <div className="conversacion">
    <header>
      <img src={duu} alt="" /><h3>Duu</h3>
      <button className="boton" onClick={charla.olvidar}><SquarePen size={15} /> Nueva charla</button>
    </header>
    <div className="mensajes"><div>
      {charla.turnos.map((t, i) => <div key={i} className={t.deLaPersona ? "burbuja mia" : "burbuja"}><Formato texto={t.texto} /></div>)}
      {charla.trabajando && <p className="pensando">Duu está pensando…</p>}
      <div ref={fin} />
    </div></div>
    <Caja charla={charla} />
  </div>;

  const hora = new Date().getHours();
  const saludo = hora < 12 ? "Buenos días" : hora < 19 ? "Buenas tardes" : "Buenas noches";
  const primero = cuenta.name.split(" ")[0];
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
        <p>Las tareas programadas todavía no están en Windows.</p>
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
