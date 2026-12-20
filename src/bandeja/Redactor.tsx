// La caja de respuesta, como Bandeja/Redactor.swift (con notas de voz).
import { useEffect, useRef, useState } from "react";
import { ArrowUp, Mic, Square, FileText, Layers, Paperclip, Pencil, Plus, Sparkles, Trash2, X, Zap, Mail } from "lucide-react";
import { Ventana } from "./comunes";
import type { Bandeja } from "./modelo";
import { grabar } from "./voz";
import { esCorreo, ventana, type Conversacion, type Documento, type Plantilla, type Rapida } from "./tipos";

type Panel = "rapidas" | "plantillas" | "documentos" | null;

export function Redactor({ b, chat, soltado, puede }: { b: Bandeja; chat: Conversacion; soltado: File | null; puede: boolean }) {
  const [borrador, setBorrador] = useState(b.borradores.current.get(chat.id) ?? "");
  const [nota, setNota] = useState(false);
  const [archivo, setArchivo] = useState<File | null>(null);
  const [sugiriendo, setSugiriendo] = useState(false);
  const [panel, setPanel] = useState<Panel>(null);
  const [cabeceras, setCabeceras] = useState(false);
  const [para, setPara] = useState("");
  const [copia, setCopia] = useState("");
  const [asunto, setAsunto] = useState("");
  const eligiendo = useRef<HTMLInputElement>(null);
  const grabadora = useRef<Awaited<ReturnType<typeof grabar>> | null>(null);
  const [segundos, setSegundos] = useState<number | null>(null);
  const grabando = segundos !== null;
  useEffect(() => {
    if (!grabando) return;
    const r = setInterval(() => setSegundos((n) => n === null ? null : n + 1), 1000);
    return () => clearInterval(r);
  }, [grabando]);
  // Al cambiar de chat se suelta el microfono.
  useEffect(() => () => grabadora.current?.cancelar(), []);
  async function empezarAGrabar() {
    try { grabadora.current = await grabar(chat.channel === "whatsapp"); setSegundos(0); }
    catch { b.setAviso("No pude usar el micrófono. Revisa el permiso en Windows."); }
  }
  async function soltarGrabacion(usar: boolean) {
    const g = grabadora.current;
    grabadora.current = null;
    setSegundos(null);
    if (!usar) return g?.cancelar();
    const f = await g?.terminar();
    if (f) setArchivo(f); else b.setAviso("No se grabó nada.");
  }

  useEffect(() => { b.borradores.current.set(chat.id, borrador); }, [borrador]);
  useEffect(() => { if (soltado) { setArchivo(soltado); setNota(false); } }, [soltado]);

  if (!puede) return <p className="solo-lectura">Puedes leer este chat, pero no responder.</p>;

  const minutos = ventana(chat);
  const cerrada = minutos === 0 && !nota;
  const hayAlgo = !!borrador.trim() || (!nota && !!archivo);
  const puedeEnviar = !b.enviando && !cerrada && hayAlgo;

  async function enviar() {
    if (!puedeEnviar) return;
    const texto = borrador.trim();
    if (!nota && archivo) {
      // El archivo se queda a la vista mientras sube.
      if (await b.enviarArchivo(archivo, texto)) { setBorrador(""); setArchivo(null); }
    } else {
      // El texto sale ya; si el servidor lo rechaza, vuelve a la caja.
      setBorrador("");
      if (!(await b.enviar(texto, nota, { to: para, cc: copia, subject: asunto }))) setBorrador((v) => v || texto);
    }
  }
  const boton = (ayuda: string, Icono: typeof Zap, f: () => void, apagado = false) =>
    <button type="button" className="icono" title={ayuda} aria-label={ayuda} disabled={apagado} onClick={f}><Icono size={16} strokeWidth={1.5} /></button>;

  return <div className={nota ? "redactor de-nota" : "redactor"}>
    {minutos === 0 ? <div className="aviso-ventana">
      <span>Pasaron 24 horas: WhatsApp solo deja enviar una plantilla.</span>
      <button className="boton principal" onClick={() => setPanel("plantillas")}>Elegir plantilla</button>
    </div> : minutos !== null && minutos <= 180 && <small className="por-cerrar">La ventana de 24 horas cierra en {Math.floor(minutos / 60)} h {minutos % 60} min.</small>}
    {archivo && !nota && <div className="adjunto-listo">
      <FileText size={20} strokeWidth={1.2} /><span>{archivo.name}<small>{Math.ceil(archivo.size / 1024)} KB</small></span>
      {boton("Quitar", X, () => setArchivo(null))}
    </div>}
    {cabeceras && !nota && <>
      <input className="entrada" placeholder="Para (si cambia)" value={para} onChange={(e) => setPara(e.target.value)} />
      <input className="entrada" placeholder="Copia" value={copia} onChange={(e) => setCopia(e.target.value)} />
      <input className="entrada" placeholder="Asunto (si cambia)" value={asunto} onChange={(e) => setAsunto(e.target.value)} />
    </>}
    <div className="barra">
      <button className={nota ? "pastilla" : "pastilla activa"} onClick={() => setNota(false)}>Responder</button>
      <button className={nota ? "pastilla activa" : "pastilla"} onClick={() => setNota(true)}>Nota interna</button>
      {!nota && <>
        {boton("Grabar nota de voz", Mic, () => void empezarAGrabar(), cerrada || grabando)}
        {boton("Adjuntar foto o archivo", Paperclip, () => eligiendo.current?.click(), cerrada)}
        {boton("Respuestas guardadas", Zap, () => setPanel("rapidas"))}
        {boton("Documentos del negocio", FileText, () => setPanel("documentos"), cerrada)}
        {chat.channel === "whatsapp" && boton("Plantillas de WhatsApp", Layers, () => setPanel("plantillas"))}
        {esCorreo(chat) && boton("Para, copia y asunto", Mail, () => setCabeceras(!cabeceras))}
        {boton("Que la IA sugiera la respuesta", Sparkles, async () => {
          setSugiriendo(true);
          const s = await b.sugerir();
          if (s) setBorrador(s);
          setSugiriendo(false);
        }, sugiriendo)}
        {sugiriendo && <small>Pensando…</small>}
      </>}
    </div>
    <input ref={eligiendo} type="file" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) { setArchivo(f); setNota(false); } e.target.value = ""; }} />
    {segundos !== null && <div className="adjunto-listo grabando">
      <i /><span>Grabando<small>{Math.floor(segundos / 60)}:{String(segundos % 60).padStart(2, "0")}</small></span>
      {boton("Descartar", Trash2, () => void soltarGrabacion(false))}
      {boton("Terminar", Square, () => void soltarGrabacion(true))}
    </div>}
    <div className="escribir">
      <textarea rows={1} disabled={cerrada} value={borrador} onChange={(e) => setBorrador(e.target.value)}
        placeholder={nota ? "Nota para tu equipo (el cliente no la ve)" : archivo ? "Añade un texto (opcional)" : "Escribe tu respuesta"}
        onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void enviar(); } }} />
      <button className={nota ? "redondo naranja" : "redondo"} disabled={!puedeEnviar} aria-label={nota ? "Guardar la nota" : "Enviar"} onClick={enviar}><ArrowUp size={17} strokeWidth={2.5} /></button>
    </div>
    {panel === "rapidas" && <Rapidas b={b} borrador={borrador} usar={(t) => setBorrador(borrador ? `${borrador} ${t}` : t)} cerrar={() => setPanel(null)} />}
    {panel === "plantillas" && <Plantillas b={b} cerrar={() => setPanel(null)} />}
    {panel === "documentos" && <Documentos b={b} cerrar={() => setPanel(null)} />}
  </div>;
}

/** Pide una lista al abrir la ventana. */
function useLista<T>(cargar: () => Promise<T[]>) {
  const [lista, setLista] = useState<T[] | null>(null);
  const [error, setError] = useState("");
  const otraVez = () => cargar().then(setLista).catch((e) => { setError(e.message); setLista([]); });
  useEffect(() => { void otraVez(); }, []);
  return { lista, error, otraVez };
}

function Rapidas({ b, borrador, usar, cerrar }: { b: Bandeja; borrador: string; usar: (t: string) => void; cerrar: () => void }) {
  const { lista, error, otraVez } = useLista<Rapida>(b.cargarRapidas);
  const [edita, setEdita] = useState<{ id?: string; title: string; body: string } | null>(null);
  const [fallo, setFallo] = useState("");
  const ruta = `/api/businesses/${b.negocio}/quick-replies`;
  async function hacer(f: () => Promise<unknown>) {
    try { await f(); setEdita(null); await otraVez(); } catch (e) { setFallo((e as Error).message); }
  }
  return <Ventana titulo={!edita ? "Respuestas guardadas" : edita.id ? "Cambiar respuesta" : "Nueva respuesta"} cerrar={cerrar}>
    {edita ? <>
      <input className="entrada" autoFocus placeholder="Por ejemplo: Saludo" value={edita.title} onChange={(e) => setEdita({ ...edita, title: e.target.value })} />
      <textarea className="entrada" rows={6} placeholder="Mensaje" value={edita.body} onChange={(e) => setEdita({ ...edita, body: e.target.value })} />
      <footer>
        <button className="boton" onClick={() => setEdita(null)}>Volver</button>
        <button className="boton principal" disabled={!edita.title.trim() || !edita.body.trim()} onClick={() => hacer(() =>
          b.api(edita.id ? `${ruta}/${edita.id}` : ruta, edita.id ? "PUT" : "POST", { scope: "INBOX", title: edita.title, body: edita.body }))}>Guardar</button>
      </footer>
    </> : <>
      <button className="boton principal" onClick={() => setEdita({ title: "", body: borrador })}><Plus size={14} /> Nueva respuesta</button>
      {lista?.length === 0 && <p>Todavía no hay ninguna. Crea la primera: un saludo, los precios, la dirección…</p>}
      {lista?.map((r) => <div key={r.id} className="renglon">
        <button onClick={() => { usar(r.body); cerrar(); }}><b>{r.title}</b><small>{r.body}</small></button>
        <button className="icono" aria-label="Cambiar" onClick={() => setEdita(r)}><Pencil size={14} /></button>
        <button className="icono" aria-label="Borrar" onClick={() => hacer(() => b.api(`${ruta}/${r.id}`, "DELETE"))}><Trash2 size={14} /></button>
      </div>)}
    </>}
    {(error || fallo) && <p className="error">{error || fallo}</p>}
  </Ventana>;
}

function Plantillas({ b, cerrar }: { b: Bandeja; cerrar: () => void }) {
  const { lista, error } = useLista<Plantilla>(b.cargarPlantillas);
  const [elegida, setElegida] = useState<Plantilla | null>(null);
  const [valores, setValores] = useState<string[]>([]);
  return <Ventana titulo="Plantillas de WhatsApp" cerrar={cerrar}>
    {elegida ? <>
      <p className="muestra">{valores.reduce((t, v, i) => v ? t.split(`{{${i + 1}}}`).join(v) : t, elegida.body)}</p>
      {valores.map((v, i) => <input key={i} className="entrada" placeholder={`Dato {{${i + 1}}}`} value={v}
        onChange={(e) => setValores(valores.map((x, j) => j === i ? e.target.value : x))} />)}
      <footer>
        <button className="boton" onClick={() => setElegida(null)}>Otra plantilla</button>
        <button className="boton principal" disabled={b.enviando || valores.some((v) => !v.trim())}
          onClick={async () => { if (await b.enviarPlantilla(elegida, valores)) cerrar(); }}>Enviar</button>
      </footer>
    </> : <>
      {lista?.length === 0 && <p>No hay plantillas aprobadas.</p>}
      {lista?.map((p) => <div key={p.name + p.language} className="renglon">
        <button onClick={() => { setValores(Array(p.parameters).fill("")); setElegida(p); }}><b>{p.name}</b><small>{p.body}</small></button>
      </div>)}
    </>}
    {(error || b.aviso) && <p className="error">{error || b.aviso}</p>}
  </Ventana>;
}

function Documentos({ b, cerrar }: { b: Bandeja; cerrar: () => void }) {
  const { lista, error } = useLista<Documento>(b.cargarDocumentos);
  const [texto, setTexto] = useState("");
  return <Ventana titulo="Documentos del negocio" cerrar={cerrar}>
    <input className="entrada" placeholder="Texto que acompaña (opcional)" value={texto} onChange={(e) => setTexto(e.target.value)} />
    {lista?.length === 0 && <p>No hay documentos marcados para enviar.</p>}
    {lista?.map((d) => <div key={d.id} className="renglon">
      <span><b>{d.title}</b><small>{d.sendDescription}</small></span>
      <button className="boton" disabled={b.enviando} onClick={async () => { if (await b.enviarDocumento(d, texto)) cerrar(); }}>Enviar</button>
    </div>)}
    {(error || b.aviso) && <p className="error">{error || b.aviso}</p>}
  </Ventana>;
}
