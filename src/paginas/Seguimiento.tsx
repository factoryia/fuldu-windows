// Lo que sigue pendiente, por temas: cada tema es una etiqueta con sus chats abiertos (Paginas/SeguimientoView.swift).
import { useCallback, useEffect, useState } from "react";
import { ChevronRight, Hand, Sparkles } from "lucide-react";
import { Confirmar, Contacto, Ventana } from "../bandeja/comunes";
import { Vacio } from "../piezas";
import type { Conversacion } from "../bandeja/tipos";
import { Campo, Cargando, Casilla, Falla, Pagina, cuando, useApp, useServidor } from "./comun";

interface Tema { id: string; name: string; color: string; aiEnabled?: boolean; inboxFilter?: boolean }

const COLORES = ["#4F6BFF", "#16A34A", "#F59E0B", "#EF4444", "#8B5CF6", "#0EA5E9", "#EC4899", "#6B7280"];

export function Seguimiento() {
  const { puede, bandeja, ir } = useApp();
  const s = useServidor();
  const [temas, setTemas] = useState<Tema[] | null>(null);
  const [chats, setChats] = useState<Record<string, Conversacion[]>>({});
  const [creando, setCreando] = useState(false);
  const [elegida, setElegida] = useState<string | null>(null);
  const [borrando, setBorrando] = useState<Tema | null>(null);
  const [nueva, setNueva] = useState({ nombre: "", color: COLORES[0] });
  const { api, hacer } = s;

  const cargar = useCallback(() => hacer(async () => {
    const t = await api<Tema[]>("/api/tags");
    const porTema = await Promise.all(t.map(async (e) =>
      [e.id, (await api<{ items: Conversacion[] }>(`/api/inbox/conversations?estado=abiertas&tagId=${e.id}&limit=100&counts=false`)).items] as const));
    setChats(Object.fromEntries(porTema));
    setTemas(t);
  }), [api, hacer]);
  useEffect(() => { void cargar(); }, [cargar]);

  const cambiar = async (f: () => Promise<unknown>) => {
    const bien = await hacer(f);
    if (bien) { await cargar(); bandeja.recargarEtiquetas(); }
    return bien;
  };
  const crear = async () => {
    if (await cambiar(() => api("/api/tags", "POST", { name: nueva.nombre.trim(), color: nueva.color }))) { setCreando(false); setNueva({ nombre: "", color: COLORES[0] }); }
  };

  // Primero lo que mas pendiente tiene.
  const ordenados = [...(temas ?? [])].sort((a, b) => (chats[b.id]?.length ?? 0) - (chats[a.id]?.length ?? 0) || a.name.localeCompare(b.name));
  const tema = temas?.find((t) => t.id === elegida);

  return <Pagina titulo="Seguimiento" detalle="Lo que falta por atender, ordenado por tema. Cada tema es una etiqueta; toca una para ver sus chats." fallo={s.fallo}
    acciones={puede("POST_ETIQUETAS") && <button className="boton principal" onClick={() => setCreando(true)}>Nueva etiqueta</button>}>
    {!temas ? !s.fallo && <Cargando /> : !temas.length
      ? <Vacio titulo="Sin etiquetas todavía" detalle="Crea una para agrupar lo que se repite: reclamos, pedidos, cotizaciones. El agente las pondrá solo." />
      : <div className="rejilla">
        {ordenados.map((e) => {
          const c = chats[e.id] ?? [];
          return <button key={e.id} className="tarjeta tema" onClick={() => setElegida(e.id)}>
            <span className="fila"><i className="punto" style={{ background: e.color }} /><b className="crece">{e.name}</b><ChevronRight size={14} /></span>
            <span className="fila base"><strong>{c.length}{c.length >= 100 && "+"}</strong><small>{c.length === 1 ? "chat pendiente" : "chats pendientes"}</small></span>
            <small className="dos-renglones">{c.length ? c.slice(0, 3).map((x) => x.displayName).join(", ") + (c.length > 3 ? " y más" : "") : "Nada por atender."}</small>
            <small className="fila">{e.aiEnabled !== false ? <><Sparkles size={11} /> La pone el agente</> : <><Hand size={11} /> La pones tú</>}</small>
          </button>;
        })}
      </div>}

    {tema && <Ventana titulo={tema.name} cerrar={() => setElegida(null)}>
      <b>Chats pendientes</b>
      {!chats[tema.id]?.length && <p>Nada por atender con esta etiqueta.</p>}
      <div>{chats[tema.id]?.map((c) => <button key={c.id} className="pendiente" title="Abrir el chat" onClick={() => { ir("bandeja"); void bandeja.abrir(c); }}>
        <Contacto chat={c} lado={36} />
        <div className="crece"><b>{c.displayName}</b><small>{c.lastMessagePreview}</small></div>
        {c.lastMessageAt && <small>{cuando(c.lastMessageAt)}</small>}
      </button>)}</div>
      {puede("PUT_ETIQUETAS") && <>
        <hr /><b>Cómo funciona</b>
        <Casilla titulo="La pone el agente" detalle="Cuando un chat trate de este tema, lo marca sin que hagas nada." puesta={tema.aiEnabled !== false}
          cambiar={(v) => void cambiar(() => api(`/api/tags/${tema.id}/ia`, "PUT", { enabled: v }))} />
        <Casilla titulo="Mostrar como botón en la bandeja" detalle="Sale arriba de la lista de chats para ver solo los de este tema." puesta={tema.inboxFilter === true}
          cambiar={(v) => void cambiar(() => api(`/api/tags/${tema.id}/filtro`, "PUT", { enabled: v }))} />
      </>}
      <Falla texto={s.fallo} />
      <footer>
        {puede("DELETE_ETIQUETAS") && <button className="boton peligro izquierda" onClick={() => setBorrando(tema)}>Borrar etiqueta</button>}
        <button className="boton principal" onClick={() => setElegida(null)}>Listo</button>
      </footer>
    </Ventana>}

    {borrando && <Confirmar titulo={`¿Borrar la etiqueta ${borrando.name}?`} detalle="Se quita de todos los chats. Los chats no se borran." accion="Borrar" cerrar={() => setBorrando(null)}
      hacer={() => { setElegida(null); void cambiar(() => api(`/api/tags/${borrando.id}`, "DELETE")); }} />}

    {creando && <Ventana titulo="Nueva etiqueta" cerrar={() => setCreando(false)}>
      <Campo titulo="Nombre" guia="Reclamos" valor={nueva.nombre} cambiar={(v) => setNueva({ ...nueva, nombre: v })} />
      <div className="colores">{COLORES.map((c) => <button key={c} aria-label={`Color ${c}`} aria-pressed={nueva.color === c} style={{ background: c }} onClick={() => setNueva({ ...nueva, color: c })} />)}</div>
      <Falla texto={s.fallo} />
      <footer><button className="boton principal" disabled={!nueva.nombre.trim() || s.cargando} onClick={() => void crear()}>Crear</button></footer>
    </Ventana>}
  </Pagina>;
}
