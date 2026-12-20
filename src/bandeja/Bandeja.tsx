// Lista de chats y la conversacion, como BandejaView.swift.
import { useEffect, useState } from "react";
import { Archive, ChevronDown, ChevronLeft, CircleEllipsis, Clock, Flag, ListFilter, Search } from "lucide-react";
import { Vacio } from "../piezas";
import { Confirmar, Contacto, Desplegable, LOGOS, Opciones, Palomitas } from "./comunes";
import { opcionesDeEtiquetas, opcionesDePrioridad } from "./Ficha";
import { COLOR_DE_PRIORIDAD, Hilo } from "./Hilo";
import type { Bandeja as Modelo, Filtro } from "./modelo";
import { archivada, corta, type Canal, type Conversacion } from "./tipos";

const NOMBRE_DE_CANAL: Record<string, [string, string?]> = {
  META: ["WhatsApp", "whatsapp"], YCLOUD: ["WhatsApp", "whatsapp"], INSTAGRAM: ["Instagram", "instagram"],
  FACEBOOK: ["Messenger", "messenger"], EMAIL: ["Correo", "gmail"], WEB: ["Chat web"],
};

export function Bandeja({ b, puede }: { b: Modelo; puede: (p: string) => boolean }) {
  const [menu, setMenu] = useState<{ x: number; y: number; chat: Conversacion } | null>(null);
  const [borrar, setBorrar] = useState<Conversacion | null>(null);
  const f = b.filtro;
  const poner = (cambio: Partial<Filtro>) => b.setFiltro({ ...f, ...cambio });
  const visibles = f.soloNoLeidos ? b.chats.filter((c) => c.unread || c.id === b.abierta?.id) : b.chats;
  const etiqueta = b.etiquetas.find((e) => e.id === f.etiqueta);
  const nombreDe = (c: Canal) => NOMBRE_DE_CANAL[c.provider]?.[0] ?? "Pruebas";

  // "No leidos" se filtra aqui: se sigue pidiendo hasta completar los que hay.
  useEffect(() => {
    if (f.soloNoLeidos && b.hayMas && !b.cargandoLista && b.chats.filter((c) => c.unread).length < b.conteos.sinLeer) void b.cargarMas();
  }, [f.soloNoLeidos, b.chats, b.cargandoLista]);

  useEffect(() => {
    if (!b.aviso) return;
    const t = setTimeout(() => b.setAviso(null), 5000);
    return () => clearTimeout(t);
  }, [b.aviso]);

  const opciones = (c: Conversacion) => [
    ...(puede("PUT_CHATS") ? [
      ...(c.unread ? [{ texto: "Marcar como leído", hacer: () => void b.marcarLeidas([c.id]) }] : []),
      { texto: archivada(c) ? "Desarchivar" : "Archivar", hacer: () => void (archivada(c) ? b.reabrir(c) : b.archivar(c)) },
      { texto: c.assignedTo === b.miId ? "Soltar el chat" : "Atender yo", hacer: () => void (c.assignedTo === b.miId ? b.soltar(c) : b.tomar(c)) },
      "Prioridad", ...opcionesDePrioridad(b, c), "Etiquetas", ...opcionesDeEtiquetas(b, c),
    ] : []),
    ...(puede("DELETE_CHATS") ? ["-", { texto: "Eliminar…", peligro: true, hacer: () => setBorrar(c) }] : []),
  ];

  return <div className="bandeja">
    <aside>
      <header>
        {f.archivadas && <button className="icono" aria-label="Volver a los chats" onClick={() => poner({ archivadas: false })}><ChevronLeft size={16} /></button>}
        <h2>{f.archivadas ? "Archivados" : "Mensajes"}</h2>
        <span className={b.enVivo ? "vivo si" : "vivo"} title={b.enVivo ? "En vivo" : "Sin conexión en vivo: se actualiza cada minuto"} />
        <span className="espacio" />
        {b.canales.length > 1 && <Desplegable titulo="Filtrar por canal" opciones={[
          { texto: "Todos los canales", marcada: !f.canal, hacer: () => { b.cerrar(); poner({ canal: null }); } },
          ...b.canales.map((c) => {
            const logo = LOGOS[NOMBRE_DE_CANAL[c.provider]?.[1] ?? ""];
            return { texto: <>{logo && <img className="logo-menu" src={logo} alt="" />}<span>{nombreDe(c)}<small>{c.senderRef || c.accountRef}</small></span></>,
              marcada: f.canal === c.id, hacer: () => { b.cerrar(); poner({ canal: c.id }); } };
          })]}><ListFilter size={16} strokeWidth={1.5} /></Desplegable>}
        <Desplegable titulo="Opciones de la bandeja" opciones={[{ texto: "Actualizar", hacer: () => void b.refrescar() }]}><CircleEllipsis size={17} strokeWidth={1.5} /></Desplegable>
      </header>
      <label className="buscador"><Search size={14} />
        <input placeholder="Buscar en todo el historial" value={f.busqueda} onChange={(e) => poner({ busqueda: e.target.value })} />
      </label>
      <div className="filtros">
        <button className={!f.soloNoLeidos && !f.etiqueta ? "pastilla activa" : "pastilla"} onClick={() => poner({ soloNoLeidos: false, etiqueta: null })}>Todos</button>
        <button className={f.soloNoLeidos ? "pastilla activa" : "pastilla"} onClick={() => poner({ soloNoLeidos: !f.soloNoLeidos })}>No leídos {b.conteos.sinLeer > 0 && <i>{b.conteos.sinLeer}</i>}</button>
        {b.etiquetas.length > 0 && <Desplegable className={etiqueta ? "pastilla elegida" : "pastilla"} titulo="Etiquetas"
          opciones={b.etiquetas.map((e) => ({ texto: <><i className="punto" style={{ background: e.color }} />{e.name}</>, marcada: f.etiqueta === e.id, hacer: () => poner({ etiqueta: f.etiqueta === e.id ? null : e.id }) }))}>
          {etiqueta?.name ?? "Etiquetas"} <ChevronDown size={11} />
        </Desplegable>}
      </div>
      <div className="chats" onScroll={(e) => { const el = e.currentTarget; if (el.scrollHeight - el.scrollTop - el.clientHeight < 200) void b.cargarMas(); }}>
        {!f.archivadas && !f.soloNoLeidos && !f.etiqueta && !f.busqueda && b.conteos.archivadas > 0 &&
          <button className="archivados" onClick={() => poner({ archivadas: true })}><Archive size={16} strokeWidth={1.4} /><span>Archivados</span><small>{b.conteos.archivadas}</small></button>}
        {visibles.map((c) => <button key={c.id} className={b.abierta?.id === c.id ? "chat abierto" : c.unread ? "chat nuevo" : "chat"}
          onClick={() => void b.abrir(c)} onContextMenu={(e) => { e.preventDefault(); setMenu({ x: e.clientX, y: e.clientY, chat: c }); }}>
          <Contacto chat={c} lado={40} />
          <span className="datos">
            <span className="renglon1">
              <b>{c.displayName}</b>
              {c.priority && <Flag size={10} fill={COLOR_DE_PRIORIDAD[c.priority]} color={COLOR_DE_PRIORIDAD[c.priority]} />}
              {c.followUpAt && <Clock size={10} color={Date.parse(c.followUpAt) < Date.now() ? "#e5484d" : "currentColor"} />}
              <time>{c.lastMessageAt && corta(c.lastMessageAt)}</time>
            </span>
            <span className="renglon2">
              {c.lastMessageDirection === "OUTBOUND" && <Palomitas estado={c.lastMessageStatus} />}
              <span>{c.lastMessagePreview ?? "Sin mensajes"}</span>
              {c.unread && <i className="sin-leer">{c.unreadCount || ""}</i>}
            </span>
            {!!c.tags?.length && <span className="etiquetas">{c.tags.slice(0, 3).map((e) => <span key={e.id} className="etiqueta" style={{ color: e.color }}>{e.name}</span>)}</span>}
          </span>
        </button>)}
        {visibles.length === 0 && <p className="centrado">{b.cargandoLista ? "Cargando…" : "No hay conversaciones con este filtro."}</p>}
      </div>
    </aside>
    {b.abierta ? <Hilo key={b.abierta.id} b={b} chat={b.abierta} puede={puede} />
      : <Vacio titulo="Elige una conversación" detalle="Escoge un chat de la lista para empezar a atender." />}
    {b.aviso && <div className="aviso" role="status">{b.aviso}<button aria-label="Cerrar aviso" onClick={() => b.setAviso(null)}>✕</button></div>}
    {menu && <Opciones x={menu.x} y={menu.y} opciones={opciones(menu.chat)} cerrar={() => setMenu(null)} />}
    {borrar && <Confirmar titulo={`¿Eliminar la conversación de ${borrar.displayName}?`} detalle="Se borra el historial que guarda el servidor. No se puede deshacer."
      accion="Eliminar de la bandeja" hacer={() => void b.eliminar(borrar)} cerrar={() => setBorrar(null)} />}
    {b.protegido && <Confirmar titulo="Este chat tiene una etiqueta «No archivar»" detalle="Para archivarlo hay que quitarle esa etiqueta."
      accion="Quitar la etiqueta y archivar" hacer={() => void b.archivar(b.protegido!, true)} cerrar={() => b.setProtegido(null)} />}
  </div>;
}
