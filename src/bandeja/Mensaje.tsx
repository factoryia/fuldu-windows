import { memo, useState } from "react";
import { ChevronDown, FileText, StickyNote } from "lucide-react";
import { direccion } from "../api";
import { abrirFuera, Opciones, Palomitas, Ventana, type Opcion } from "./comunes";
import { hora, type Mensaje } from "./tipos";

/** Los enlaces del texto se pueden abrir; nunca se mete HTML. */
function Enlazado({ texto }: { texto: string }) {
  return <>{texto.split(/(https?:\/\/[^\s<>"']+)/).map((t, i) => i % 2
    ? <a key={i} href={t} onClick={(e) => { e.preventDefault(); abrirFuera(t); }}>{t}</a> : t)}</>;
}

interface Props { m: Mensaje; autor: string | null; correo: boolean; reacciones: string; verFoto: (url: string) => void }

export const Burbuja = memo(function Burbuja({ m, autor, correo, reacciones, verFoto }: Props) {
  const [verLeido, setVerLeido] = useState(false);
  const [verCorreo, setVerCorreo] = useState(false);
  const [menu, setMenu] = useState<{ x: number; y: number } | null>(null);
  const entrante = m.direction === "INBOUND";
  const a = m.attachment, url = a ? direccion(a.url) : null;
  const foto = a?.type === "IMAGE" || a?.type === "STICKER";

  if (m.internal) return <div className="nota">
    <b><StickyNote size={11} /> Nota interna{autor ? ` · ${autor}` : ""}</b><p>{m.content}</p><small>{hora(m.createdAt)}</small>
  </div>;

  const copiar = (t: string) => void navigator.clipboard.writeText(t);
  const opciones: Opcion[] = [];
  if (m.content) opciones.push({ texto: "Copiar texto", hacer: () => copiar(m.content!) });
  if (m.transcript) opciones.push({ texto: foto ? "Copiar la descripción" : "Copiar la transcripción", hacer: () => copiar(m.transcript!) });
  if (url) {
    if (foto) opciones.push({ texto: "Ver la foto", hacer: () => verFoto(url) });
    opciones.push({ texto: "Abrir en el navegador", hacer: () => abrirFuera(url) }, { texto: "Copiar el enlace", hacer: () => copiar(url) });
  }

  return <div className={entrante ? "linea" : "linea mia"}>
    {autor && !entrante && <small className="autor">{autor}</small>}
    <div className={`globo ${a?.type.toLowerCase() ?? ""}`} onContextMenu={(e) => { e.preventDefault(); setMenu({ x: e.clientX, y: e.clientY }); }}>
      {opciones.length > 0 && <button className="flechita" aria-label="Opciones del mensaje" onClick={(e) => setMenu({ x: e.clientX, y: e.clientY })}><ChevronDown size={12} /></button>}
      {m.subject && <b className="asunto">{m.subject}</b>}
      {a && url && (foto ? <img className="media" src={url} alt="Foto" onClick={() => verFoto(url)} />
        : a.type === "AUDIO" ? <audio controls preload="metadata" src={url} />
        : a.type === "VIDEO" ? <video className="media" controls preload="metadata" src={url} />
        : <button className="archivo" onClick={() => abrirFuera(url)}><FileText size={15} />{a.name ?? "Archivo"}</button>)}
      {m.content && <span className="texto"><Enlazado texto={m.content} /></span>}
      {verLeido && m.transcript && <span className="leido">{m.transcript}</span>}
      {correo && m.htmlBody && <button className="enlace" onClick={() => setVerCorreo(true)}>Ver el correo original</button>}
      <span className="hora">{hora(m.createdAt)}{!entrante && <Palomitas estado={m.status} />}</span>
      {reacciones && <span className="reaccion">{reacciones}</span>}
    </div>
    {(m.transcript || m.status === "FAILED") && <small className="pie-mensaje">
      {m.transcript && <button onClick={() => setVerLeido(!verLeido)}>{verLeido ? "Ocultar" : foto ? "Ver descripción" : "Ver transcripción"}</button>}
      {m.status === "FAILED" && <span className="error">No se envió</span>}
    </small>}
    {menu && <Opciones {...menu} opciones={opciones} cerrar={() => setMenu(null)} />}
    {verCorreo && <Ventana titulo="Correo original" cerrar={() => setVerCorreo(false)}>
      {/* sandbox vacio: sin scripts, sin formularios y sin salir de la ventana */}
      <iframe className="correo" sandbox="" title="Correo original" srcDoc={m.htmlBody} />
    </Ventana>}
  </div>;
});
