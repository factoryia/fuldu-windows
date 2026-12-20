// La conversacion abierta: cabecera, mensajes y caja, como HiloView.swift.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Bot, BotOff, Ellipsis, Flag, Info, Search, Sparkles, X } from "lucide-react";
import { Contacto, Confirmar, Desplegable, Ventana } from "./comunes";
import { explicacion, Ficha, opcionesDeEtiquetas, opcionesDePrioridad } from "./Ficha";
import { Burbuja } from "./Mensaje";
import type { Bandeja } from "./modelo";
import { Redactor } from "./Redactor";
import { archivada, conReacciones, contactoVisible, dia, esCorreo, nombreDelCanal, type Conversacion, type Mensaje } from "./tipos";

export const COLOR_DE_PRIORIDAD: Record<string, string> = { ALTA: "#e5484d", MEDIA: "#f08c00", BAJA: "#888" };

export function Hilo({ b, chat: c, puede }: { b: Bandeja; chat: Conversacion; puede: (p: string) => boolean }) {
  const [conFicha, setConFicha] = useState(false);
  const [buscando, setBuscando] = useState(false);
  const [filtro, setFiltro] = useState("");
  const [resumen, setResumen] = useState<string | null>(null);
  const [nombre, setNombre] = useState<string | null>(null);
  const [confirmar, setConfirmar] = useState<"vaciar" | "eliminar" | null>(null);
  const [soltado, setSoltado] = useState<File | null>(null);
  const [foto, setFoto] = useState<string | null>(null);

  const rollo = useRef<HTMLDivElement>(null);
  const antes = useRef({ primero: "", ultimo: "", alto: 0 });
  const trayendo = useRef(false);

  // Abajo al abrir y con lo nuevo; al traer lo anterior, sin que se mueva lo que se lee.
  useLayoutEffect(() => {
    const el = rollo.current!;
    const primero = b.mensajes[0]?.id ?? "", ultimo = b.mensajes[b.mensajes.length - 1]?.id ?? "";
    const a = antes.current;
    if (ultimo !== a.ultimo) el.scrollTop = el.scrollHeight;
    else if (primero !== a.primero) el.scrollTop += el.scrollHeight - a.alto;
    antes.current = { primero, ultimo, alto: el.scrollHeight };
  }, [b.mensajes]);

  // Esc: sale de la busqueda o del chat.
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => { if (e.key === "Escape") { if (buscando) { setBuscando(false); setFiltro(""); } else b.cerrar(); } };
    addEventListener("keydown", tecla);
    return () => removeEventListener("keydown", tecla);
  }, [buscando]);

  async function alDesplazar() {
    const el = rollo.current!;
    if (el.scrollTop > 240 || trayendo.current || buscando || !b.hayAnteriores) return;
    trayendo.current = true;
    antes.current.alto = el.scrollHeight;
    await b.cargarAnteriores();
    trayendo.current = false;
  }

  const hecho = useMemo(() => conReacciones(b.mensajes), [b.mensajes]);
  const q = filtro.toLocaleLowerCase("es");
  const visibles = !q ? hecho.visibles : hecho.visibles.filter((m) =>
    [m.content, m.subject, m.transcript, m.attachment?.name].some((t) => t?.toLocaleLowerCase("es").includes(q)));
  const autor = (m: Mensaje) => m.authorType === "AI" ? "Agente" : m.authorType === "BUSINESS_APP" ? "Desde el celular"
    : m.authorType === "HUMAN" ? m.authorId === b.miId ? "Tú" : b.equipo.find((p) => p.id === m.authorId)?.name ?? "Equipo" : null;

  const editar = puede("PUT_CHATS"), borrar = puede("DELETE_CHATS");
  const mas = [
    ...(editar ? [
      { texto: "Cambiar nombre…", hacer: () => setNombre(c.displayName) },
      { texto: c.assignedTo === b.miId ? "Soltar el chat" : "Atender yo", hacer: () => void (c.assignedTo === b.miId ? b.soltar(c) : b.tomar(c)) },
      "Prioridad", ...opcionesDePrioridad(b, c), "Etiquetas", ...opcionesDeEtiquetas(b, c), "-",
      { texto: archivada(c) ? "Desarchivar" : "Archivar", hacer: () => void (archivada(c) ? b.reabrir(c) : b.archivar(c)) },
    ] : []),
    ...(borrar ? ["-",
      { texto: "Vaciar conversación…", peligro: true, hacer: () => setConfirmar("vaciar") },
      { texto: "Eliminar…", peligro: true, hacer: () => setConfirmar("eliminar") }] : []),
  ];
  const a = b.agente;

  return <div className="hilo" onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f) setSoltado(f); }}>
    <header>
      <button className="quien" onClick={() => setConFicha(true)}>
        <Contacto chat={c} lado={36} />
        <span>
          <b>{c.displayName}{c.priority && <Flag size={11} fill={COLOR_DE_PRIORIDAD[c.priority]} color={COLOR_DE_PRIORIDAD[c.priority]} />}{archivada(c) && <em>Archivado</em>}</b>
          <small>{[...new Set([nombreDelCanal(c), c.channelLabel, contactoVisible(c)].filter(Boolean))].join(" · ")}</small>
        </span>
      </button>
      {a && !esCorreo(c) && <button className={a.on ? "agente activo" : "agente"} disabled={!editar || a.reason === "CHANNEL"} title={explicacion(a)} onClick={() => b.encenderAgente(!a.on)}>
        {a.on ? <Bot size={15} strokeWidth={1.5} /> : <BotOff size={15} strokeWidth={1.5} />}<span>{a.on ? "Agente activo" : "Agente en pausa"}</span>
      </button>}
      <button className="icono" title="Resumir el chat" aria-label="Resumir el chat" onClick={async () => { setResumen(""); const r = await b.resumir(); setResumen((v) => v === null ? null : r); }}><Sparkles size={16} strokeWidth={1.5} /></button>
      <button className="icono" title="Buscar en el chat" aria-label="Buscar en el chat" onClick={() => { setBuscando(!buscando); setFiltro(""); }}><Search size={16} strokeWidth={1.5} /></button>
      {mas.length > 0 && <Desplegable titulo="Más acciones" opciones={mas}><Ellipsis size={16} /></Desplegable>}
      <button className="icono" title="Información" aria-label="Información" onClick={() => setConFicha(true)}><Info size={16} strokeWidth={1.5} /></button>
    </header>
    {buscando && <div className="buscar-hilo">
      <input className="buscador" autoFocus placeholder="Buscar en los mensajes cargados" value={filtro} onChange={(e) => setFiltro(e.target.value)} />
      {filtro && <small>{visibles.length === 1 ? "1 mensaje" : `${visibles.length} mensajes`}</small>}
      <button className="icono" aria-label="Cerrar la búsqueda" onClick={() => { setBuscando(false); setFiltro(""); }}><X size={14} /></button>
    </div>}
    <div className="rollo" ref={rollo} onScroll={alDesplazar}>
      {b.cargandoHilo && <p className="centrado">Cargando…</p>}
      {!b.cargandoHilo && b.mensajes.length === 0 && <p className="centrado">Este chat no tiene mensajes.</p>}
      {visibles.map((m, i) => <div key={m.id} className="bloque">
        {(i === 0 || new Date(visibles[i - 1].createdAt).toDateString() !== new Date(m.createdAt).toDateString()) && <span className="dia">{dia(m.createdAt)}</span>}
        <Burbuja m={m} autor={autor(m)} correo={esCorreo(c)} reacciones={(hecho.reacciones[m.id] ?? []).map((r) => r.emoji).join("")} verFoto={setFoto} />
      </div>)}
    </div>
    <Redactor b={b} chat={c} soltado={soltado} puede={puede("POST_CHATS")} />

    {resumen !== null && <Ventana titulo="Resumen del chat" cerrar={() => setResumen(null)}><p className="muestra">{resumen || "Resumiendo…"}</p></Ventana>}
    {nombre !== null && <Ventana titulo="Nombre del contacto" cerrar={() => setNombre(null)}>
      <form onSubmit={(e) => { e.preventDefault(); const n = nombre.trim(); setNombre(null); if (n) void b.renombrar(c, n); }}>
        <input className="entrada" autoFocus value={nombre} onChange={(e) => setNombre(e.target.value)} />
        <footer><button className="boton principal">Guardar</button></footer>
      </form>
    </Ventana>}
    {confirmar === "vaciar" && <Confirmar titulo="¿Vaciar esta conversación?" detalle="Se borra el historial y queda el contacto. No se puede deshacer."
      accion="Borrar los mensajes" hacer={() => void b.vaciar(c)} cerrar={() => setConfirmar(null)} />}
    {confirmar === "eliminar" && <Confirmar titulo="¿Eliminar esta conversación?" detalle="Se borra el historial que guarda el servidor. No se puede deshacer."
      accion="Eliminar de la bandeja" hacer={() => void b.eliminar(c)} cerrar={() => setConfirmar(null)} />}
    {conFicha && <Ficha b={b} chat={c} puede={puede} cerrar={() => setConFicha(false)} verFoto={setFoto} />}
    {foto && <Ventana titulo="Foto" cerrar={() => setFoto(null)}><img className="visor" src={foto} alt="Foto" /></Ventana>}
  </div>;
}
