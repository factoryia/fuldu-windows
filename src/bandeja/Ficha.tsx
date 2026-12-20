import { useEffect, useState } from "react";
import { ponerFoto, quitarFoto, useFotoPropia } from "./local";
import { FileText, Pencil, X } from "lucide-react";
import { direccion } from "../api";
import { abrirFuera, Contacto, Desplegable, Ventana } from "./comunes";
import type { Bandeja } from "./modelo";
import { archivada, contactoVisible, corta, esCorreo, hora, type Conversacion, type Mensaje } from "./tipos";

export function explicacion(a: { reason?: string; until?: string }) {
  const hasta = a.until ? ` hasta las ${hora(a.until)}` : "";
  return a.reason === "CHANNEL" ? "El canal está en «Persona»: el agente no responde aquí." : a.reason === "OFF" ? `Apagado en este chat${hasta}.`
    : a.reason === "PERSON" ? "Lo atiende una persona del equipo." : a.reason === "PHONE" ? `En pausa porque contestaron desde el celular${hasta}.`
    : "El agente está respondiendo este chat.";
}

export const opcionesDePrioridad = (b: Bandeja, c: Conversacion) => [
  ...["ALTA", "MEDIA", "BAJA"].map((p) => ({ texto: p[0] + p.slice(1).toLowerCase(), marcada: c.priority === p, hacer: () => void b.prioridad(c, p) })),
  "-", { texto: "Sin prioridad", hacer: () => void b.prioridad(c, null) },
];
export const opcionesDeEtiquetas = (b: Bandeja, c: Conversacion) => b.etiquetas.length
  ? b.etiquetas.map((e) => ({ texto: <><i className="punto" style={{ background: e.color }} />{e.name}</>, marcada: c.tags?.some((t) => t.id === e.id), hacer: () => void b.alternar(e, c) }))
  : ["No hay etiquetas creadas"];

/** La ficha en una ventana encima, como la informacion del contacto en WhatsApp. */
export function Ficha({ b, chat: c, cerrar, puede, verFoto }: { b: Bandeja; chat: Conversacion; cerrar: () => void; puede: (p: string) => boolean; verFoto: (u: string) => void }) {
  const [archivos, setArchivos] = useState<Mensaje[]>([]);
  const [programando, setProgramando] = useState(false);
  const [cuando, setCuando] = useState(() => {
    const d = new Date(Date.now() + 86400000);
    return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  });
  const [nota, setNota] = useState("");
  const [nombre, setNombre] = useState<string | null>(null);
  const foto = useFotoPropia(c);

  // El servidor no tiene lista de archivos: se recorren los mensajes (con tope).
  useEffect(() => {
    b.api<{ items: Mensaje[] }>(`/api/inbox/conversations/${c.id}/messages?limit=200`).then((p) => setArchivos(p.items.filter((m) => m.attachment))).catch(() => {});
  }, [c.id]);

  const todos = [...new Map([...archivos, ...b.mensajes.filter((m) => m.attachment)].map((m) => [m.id, m])).values()]
    .sort((x, y) => Date.parse(y.createdAt) - Date.parse(x.createdAt));
  const fotos = todos.filter((m) => ["IMAGE", "STICKER"].includes(m.attachment!.type));
  const otros = todos.filter((m) => !["IMAGE", "STICKER"].includes(m.attachment!.type));
  const notas = b.mensajes.filter((m) => m.internal).reverse();
  const atiende = !c.assignedTo ? "Nadie" : c.assignedTo === b.miId ? "Tú" : b.equipo.find((p) => p.id === c.assignedTo)?.name ?? "Alguien del equipo";
  const guardarNombre = () => { const n = nombre?.trim(); setNombre(null); if (n && n !== c.displayName) void b.renombrar(c, n); };

  return <Ventana titulo="Información del contacto" cerrar={cerrar}>
    <div className="ficha-cabeza">
      <label className="cambiar-foto" title="Elegir foto (solo se ve en este computador)"><Contacto chat={c} lado={84} conCanal={false} />
        <input type="file" hidden accept="image/*" aria-label="Elegir foto" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) ponerFoto(c, f).catch(() => b.setAviso("No se pudo leer esa imagen.")); }} /></label>
      {foto && <button className="enlace" onClick={() => quitarFoto(c)}>Quitar mi foto</button>}
      {nombre === null ? <h3>{c.displayName}{puede("PUT_CHATS") && <button className="icono" aria-label="Cambiar el nombre" onClick={() => setNombre(c.displayName)}><Pencil size={13} /></button>}</h3>
        : <input className="entrada" autoFocus value={nombre} onChange={(e) => setNombre(e.target.value)} onBlur={guardarNombre} onKeyDown={(e) => e.key === "Enter" && guardarNombre()} />}
      <small>{contactoVisible(c)}</small>
      {c.channelLabel && <small>Entra por {c.channelLabel}</small>}
    </div>
    <h4>Fotos y archivos</h4>
    {todos.length === 0 && <p>Todavía no se han compartido fotos ni archivos.</p>}
    <div className="galeria">{fotos.slice(0, 12).map((m) => { const u = direccion(m.attachment!.url); return u && <img key={m.id} src={u} alt="Foto" onClick={() => verFoto(u)} />; })}</div>
    {otros.slice(0, 6).map((m) => <button key={m.id} className="archivo-ficha" onClick={() => { const u = direccion(m.attachment!.url); if (u) abrirFuera(u); }}>
      <FileText size={13} />{m.attachment!.type === "AUDIO" ? "Audio" : m.attachment!.name ?? "Archivo"}<small>{corta(m.createdAt)}</small>
    </button>)}
    <h4>Etiquetas</h4>
    {c.tags?.map((e) => <div key={e.id} className="fila-ficha">
      <span className="etiqueta" style={{ color: e.color }}>{e.name}</span>
      <button className="icono" aria-label={`Quitar ${e.name}`} onClick={() => b.alternar(e, c)}><X size={13} /></button>
    </div>)}
    {puede("PUT_CHATS") && <Desplegable className="boton" titulo="Añadir etiqueta" opciones={opcionesDeEtiquetas(b, c)}>Añadir etiqueta</Desplegable>}
    <h4>Atención</h4>
    <div className="fila-ficha"><span>Atiende</span><span>{atiende}</span></div>
    {puede("PUT_CHATS") && <div className="botones">
      <button className="boton" onClick={() => c.assignedTo === b.miId ? b.soltar(c) : b.tomar(c)}>{c.assignedTo === b.miId ? "Soltar el chat" : "Atender yo"}</button>
      <Desplegable className="boton" titulo="Prioridad" opciones={opcionesDePrioridad(b, c)}>Prioridad{c.priority ? `: ${c.priority.toLowerCase()}` : ""}</Desplegable>
    </div>}
    {b.agente && !esCorreo(c) && <p>{explicacion(b.agente)}</p>}
    <h4>Seguimiento</h4>
    {c.followUpAt ? <>
      <b>{new Date(c.followUpAt).toLocaleString("es-CO", { dateStyle: "medium", timeStyle: "short" })}</b>
      {c.followUpNote && <p>{c.followUpNote}</p>}
      <button className="boton" onClick={() => b.quitarSeguimiento(c)}>Quitar seguimiento</button>
    </> : programando ? <>
      <input className="entrada" type="datetime-local" value={cuando} onChange={(e) => setCuando(e.target.value)} />
      <input className="entrada" placeholder="Para qué" value={nota} onChange={(e) => setNota(e.target.value)} />
      <div className="botones">
        <button className="boton principal" disabled={!(Date.parse(cuando) > Date.now())} onClick={() => { setProgramando(false); void b.seguimiento(c, new Date(cuando), nota); }}>Guardar</button>
        <button className="boton" onClick={() => setProgramando(false)}>Cancelar</button>
      </div>
    </> : puede("POST_SEGUIMIENTO") && <button className="boton" onClick={() => setProgramando(true)}>Programar seguimiento</button>}
    <h4>Notas internas</h4>
    {notas.length === 0 && <p>Escríbelas desde «Nota interna» en la caja de respuesta.</p>}
    {notas.map((n) => <div key={n.id} className="nota"><p>{n.content}</p><small>{corta(n.createdAt)}</small></div>)}
    {puede("PUT_CHATS") && <button className="boton ancho" onClick={() => archivada(c) ? b.reabrir(c) : b.archivar(c)}>{archivada(c) ? "Desarchivar" : "Archivar"}</button>}
  </Ventana>;
}
