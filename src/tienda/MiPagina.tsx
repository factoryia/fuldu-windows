// «Mi pagina»: se arma escribiendo, se ve al lado y se publica (Tienda/PaginaView.swift y PaginaModelo.swift).
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowUp, ExternalLink, RefreshCw } from "lucide-react";
import { Confirmar, abrirFuera } from "../bandeja/comunes";
import { Cargando, Falla, Pestanas, Selector, useApp, useServidor } from "../paginas/comun";

interface Proyecto { id: string; working?: boolean }
interface Version { id: string; title?: string; sandboxUrl?: string }
interface Mensaje { id: string; role: string; type?: string; content?: string; model?: string; fragment?: Version }
interface Publicacion { projectId?: string; status: string; error?: string }
interface Estado { live?: Publicacion; latest?: Publicacion; url?: string }
interface Creditos { limit: number; remaining: number }

const enCurso = (p?: Publicacion) => p?.status === "PENDING" || p?.status === "BUILDING";

/** Lo que se le pide a la IA cuando publicar fallo (igual que en la web). */
function arreglo(error: string) {
  const dicho = error.match(/Pidele a la IA: "([^"]+)"/)?.[1];
  return dicho ? dicho[0].toUpperCase() + dicho.slice(1) + "." : `Al publicar la página falló la compilación. Arréglalo sin cambiar el diseño. El error fue:\n${error.slice(-900)}`;
}

export function MiPagina() {
  const { puede } = useApp();
  const s = useServidor();
  const base = `${s.base}/sites`;
  const [cargada, setCargada] = useState(false);
  const [proyecto, setProyecto] = useState<Proyecto | null>(null);
  const [mensajes, setMensajes] = useState<Mensaje[]>([]);
  const [modelos, setModelos] = useState<{ key: string; label: string; available?: boolean }[]>([]);
  const [modelo, setModelo] = useState("");
  const [creditos, setCreditos] = useState<Creditos | null>(null);
  const [publicacion, setPublicacion] = useState<Estado | null>(null);
  const [elegida, setElegida] = useState<string | undefined>(undefined);
  const [vista, setVista] = useState<string>();
  const [preparando, setPreparando] = useState(false);
  const [recarga, setRecarga] = useState(0);
  const [celular, setCelular] = useState("pc");
  const [pedido, setPedido] = useState("");
  const [confirmando, setConfirmando] = useState(false);
  const [copiado, setCopiado] = useState(false);
  const ultimaVista = useRef<string | undefined>(undefined);
  const fin = useRef<HTMLDivElement>(null);

  const versiones = mensajes.filter((m) => m.fragment);
  const generando = proyecto?.working === true || mensajes[mensajes.length - 1]?.role === "USER";
  const numero = (id: string) => versiones.findIndex((m) => m.fragment!.id === id) + 1;

  const leerPublicacion = useCallback(() => s.api<Estado>(`${base}/publication`).then(setPublicacion).catch(() => {}), [s.api, base]);
  const leerCreditos = useCallback(() => s.api<Creditos>(`${base}/usage`).then(setCreditos).catch(() => {}), [s.api, base]);

  /** El chat y como va. Si llego una version nueva, se pasa a verla. */
  const refrescar = useCallback((id: string) => s.hacer(async () => {
    const p = await s.api<Proyecto>(`${base}/projects/${id}`);
    const lista = await s.api<Mensaje[]>(`${base}/projects/${id}/messages`);
    const ultima = [...lista].reverse().find((m) => m.fragment)?.fragment!.id;
    setProyecto(p); setMensajes(lista);
    if (ultima !== ultimaVista.current) { ultimaVista.current = ultima; setElegida(ultima); void leerCreditos(); }
  }), [s.api, base, leerCreditos]);

  useEffect(() => {
    void s.hacer(async () => {
      const estado = await s.api<Estado>(`${base}/publication`).catch(() => null);
      setPublicacion(estado);
      const proyectos = await s.api<Proyecto[]>(`${base}/projects`);
      const disponibles = (await s.api<{ key: string; label: string; available?: boolean }[]>(`${base}/models`)).filter((m) => m.available !== false);
      setModelos(disponibles);
      setModelo(disponibles.find((m) => m.key === "claude-haiku")?.key ?? disponibles[0]?.key ?? "");
      // Una pagina por cuenta: la publicada, y si no, la ultima en la que se trabajo.
      const p = proyectos.find((x) => x.id === estado?.live?.projectId) ?? proyectos[0];
      if (p) { setProyecto(p); await refrescar(p.id); }
      void leerCreditos();
    }).then(() => setCargada(true));
  }, []);

  // Mientras la IA trabaja o se publica, se pregunta cada pocos segundos.
  const publicando = enCurso(publicacion?.latest);
  useEffect(() => {
    if (!proyecto || (!generando && !publicando)) return;
    const r = setInterval(() => { if (generando) void refrescar(proyecto.id); if (publicando) void leerPublicacion(); }, 4000);
    return () => clearInterval(r);
  }, [proyecto?.id, generando, publicando, refrescar, leerPublicacion]);
  useEffect(() => { fin.current?.scrollIntoView({ block: "nearest" }); }, [mensajes.length, generando]);

  // El servidor apaga la vista despues de un rato: hay que despertarla antes de mostrarla.
  useEffect(() => {
    const v = mensajes.find((m) => m.fragment?.id === elegida)?.fragment;
    if (!v) return setVista(undefined);
    let vigente = true;
    setPreparando(true); setVista(undefined);
    void s.hacer(async () => {
      const r = await s.api<{ sandboxUrl?: string }>(`${base}/fragments/${v.id}/sandbox`, "POST", undefined, undefined, 360000);
      const url = r.sandboxUrl ?? v.sandboxUrl;
      if (vigente) setVista(url?.startsWith("https://") ? url : undefined);
    }).then(() => vigente && setPreparando(false));
    return () => { vigente = false; };
  }, [elegida, recarga]);

  const listo = puede(proyecto ? "PUT_SITIOS" : "POST_SITIOS") && !s.cargando && !generando;
  async function enviar(texto = pedido) {
    const limpio = texto.trim();
    if (!limpio || !listo) return;
    if (limpio.length > 4000) return s.setFallo("Es muy largo: máximo 4000 letras.");
    let id = proyecto?.id;
    const bien = await s.hacer(async () => {
      const cuerpo: Record<string, string> = { prompt: limpio, model: modelo };
      if (id) {
        // Solo si se volvio a una version anterior.
        if (elegida && elegida !== versiones[versiones.length - 1]?.fragment!.id) cuerpo.baseFragmentId = elegida;
        const m = await s.api<Mensaje>(`${base}/projects/${id}/messages`, "POST", cuerpo);
        setMensajes((l) => [...l, m]);
        setProyecto((p) => p && { ...p, working: true });
      } else {
        const p = await s.api<Proyecto>(`${base}/projects`, "POST", cuerpo);
        id = p.id; setProyecto(p);
      }
    });
    if (bien) { setPedido(""); await refrescar(id!); void leerCreditos(); }
  }
  const publicar = () => void s.hacer(async () => {
    const p = await s.api<Publicacion>(`${base}/projects/${proyecto!.id}/publish?version=${elegida}`, "POST");
    setPublicacion((e) => ({ ...e, latest: p }));
  });

  const caja = (guia: string, filas: number) => <div className="caja-pedido">
    <textarea rows={filas} aria-label={guia} placeholder={guia} value={pedido} onChange={(e) => setPedido(e.target.value)}
      onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void enviar(); } }} />
    <div className="fila">{modelos.length > 0 && <Selector valor={modelo} cambiar={setModelo} opciones={modelos.map((m) => [m.key, m.label] as [string, string])} />}<span className="crece" />
      {creditos && <small>{creditos.remaining} de {creditos.limit} créditos</small>}
      <button className="boton principal" aria-label="Enviar" disabled={!listo || !pedido.trim()} onClick={() => void enviar()}><ArrowUp size={13} /></button></div>
  </div>;

  if (!cargada) return <Cargando />;
  if (!proyecto) return <div className="columna-chica empezar">
    <h2>¿Cómo quieres tu página?</h2>
    {caja("Una tienda de ropa, clara y elegante, con un botón de WhatsApp…", 4)}
    <div className="botones">{["Tienda de ropa", "Restaurante", "Página de servicios", "Catálogo para mayoristas"].map((idea) =>
      <button key={idea} className="pastilla" onClick={() => setPedido(`Hazme una página de ${idea.toLowerCase()} para mi negocio, con mis productos y un botón de WhatsApp.`)}>{idea}</button>)}</div>
    <Falla texto={s.fallo} />
  </div>;

  const fallida = publicacion?.latest?.status === "FAILED" ? publicacion.latest : null;
  const direccion = publicacion?.live && publicacion.url?.startsWith("https://") ? publicacion.url : null;
  return <div className="mi-pagina">
    <div className="chat-web">
      <div className="mensajes-web">
        {mensajes.map((m) => m.role === "USER" ? <div key={m.id} className="burbuja-plantilla mia">{m.content}</div> : <div key={m.id} className="columna-chica">
          <span className={m.type === "ERROR" ? "rojo" : ""} style={{ whiteSpace: "pre-wrap" }}>{m.content?.replace(/\*\*/g, "")}</span>
          {m.fragment && <button className={"pastilla a-la-izquierda" + (elegida === m.fragment.id ? " puesta" : "")} onClick={() => setElegida(m.fragment!.id)}>Versión {numero(m.fragment.id)}: {m.fragment.title}</button>}
        </div>)}
        {generando && <small>La IA está trabajando. Tarda unos minutos.</small>}
        <div ref={fin} />
      </div>
      <Falla texto={s.fallo} />
      {elegida && elegida !== versiones[versiones.length - 1]?.fragment!.id && <small>Los cambios salen de la versión {numero(elegida)}.</small>}
      {caja("Pide un cambio…", 2)}
    </div>
    <div className="previa-web">
      <div className="fila">
        <Pestanas opciones={[["pc", "Computador"], ["cel", "Celular"]]} elegida={celular} elegir={setCelular} /><span className="crece" />
        <button className="icono" aria-label="Recargar" title="Recargar" onClick={() => setRecarga((n) => n + 1)}><RefreshCw size={14} /></button>
        {vista && <button className="icono" aria-label="Abrir en el navegador" title="Abrir en el navegador" onClick={() => abrirFuera(vista)}><ExternalLink size={14} /></button>}
        {puede("PUBLISH_SITIOS") && <button className="boton principal" disabled={!elegida || generando || publicando} onClick={() => setConfirmando(true)}>{publicando ? "Publicando…" : "Publicar"}</button>}
      </div>
      {fallida ? <div className="fila"><small className="rojo crece">{fallida.error?.split("\n")[0] ?? "No se pudo publicar."}</small>
        <button className="pastilla" disabled={generando} onClick={() => void enviar(arreglo(fallida.error ?? ""))}>Pedir que lo arregle</button></div>
        : direccion && <div className="fila"><small className="crece">● Publicada en {direccion.replace("https://", "")}</small>
          <button className="pastilla" onClick={() => void navigator.clipboard.writeText(direccion).then(() => setCopiado(true))}>{copiado ? "Copiado" : "Copiar"}</button>
          <button className="pastilla" onClick={() => abrirFuera(direccion)}>Abrir</button></div>}
      {vista ? <iframe key={vista + recarga} className="marco-web" style={{ maxWidth: celular === "cel" ? 390 : undefined, alignSelf: "center" }} title="Vista de tu página" src={vista} sandbox="allow-scripts allow-same-origin allow-forms allow-popups" />
        : <div className="marco-vacio">{preparando ? "Preparando la vista…" : generando ? "Armando tu página…" : "Todavía no hay una versión para ver."}</div>}
    </div>
    {confirmando && <Confirmar titulo="¿Publicar esta versión?" detalle={`La verá cualquiera en ${publicacion?.url ?? "tu dirección"} y reemplaza la publicada.`} accion="Publicar" cerrar={() => setConfirmando(false)} hacer={publicar} />}
  </div>;
}
