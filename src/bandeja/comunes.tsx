import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { useFotoPropia } from "./local";
import { Check, CheckCheck, CircleAlert, Clock, X } from "lucide-react";
import { openUrl } from "@tauri-apps/plugin-opener";
import { direccion } from "../api";
import whatsapp from "../recursos/LogoWhatsApp.png";
import instagram from "../recursos/LogoInstagram.png";
import facebook from "../recursos/LogoFacebook.png";
import gmail from "../recursos/LogoGmail.png";
import type { Conversacion } from "./tipos";

export const LOGOS: Record<string, string> = { whatsapp, instagram, messenger: facebook, facebook, gmail };

/** Abre en el navegador; solo direcciones web o de correo. */
export function abrirFuera(url: string) {
  if (!/^(https?|mailto):/i.test(url)) return;
  if ("__TAURI_INTERNALS__" in window) void openUrl(url); else window.open(url, "_blank", "noopener,noreferrer");
}

export function Contacto({ chat, lado, conCanal = true }: { chat: Conversacion; lado: number; conCanal?: boolean }) {
  const foto = chat.contactPhotoUrl ? direccion(chat.contactPhotoUrl) : null;
  const [fallo, setFallo] = useState(false);
  const mia = useFotoPropia(chat);
  const logo = LOGOS[chat.channel ?? ""];
  return <span className="contacto" style={{ width: lado, height: lado }}>
    {mia ? <img className="foto" src={mia} alt="" /> : foto && !fallo ? <img className="foto" src={foto} alt="" onError={() => setFallo(true)} />
      : <svg viewBox="0 0 40 40" className="silueta"><circle cx="20" cy="15" r="7" /><path d="M6 40c0-9 6-14 14-14s14 5 14 14z" /></svg>}
    {conCanal && logo && <img className="insignia-canal" src={logo} alt="" />}
  </span>;
}

export function Palomitas({ estado }: { estado?: string }) {
  if (estado === "FAILED") return <CircleAlert size={12} color="#e5484d" aria-label="No se envió" />;
  if (estado === "PENDING") return <Clock size={11} aria-label="Enviando" />;
  if (estado === "READ" || estado === "DELIVERED")
    return <CheckCheck size={14} color={estado === "READ" ? "#33ade8" : undefined} aria-label={estado === "READ" ? "Leído" : "Entregado"} />;
  return <Check size={13} aria-label="Enviado" />;
}

export interface Opcion { texto: ReactNode; marcada?: boolean; peligro?: boolean; hacer: () => void }

function Flotante({ x, y, cerrar, children }: { x: number; y: number; cerrar: () => void; children: ReactNode }) {
  const caja = useRef<HTMLDivElement>(null);
  const [sitio, setSitio] = useState({ left: x, top: y });
  useLayoutEffect(() => {
    const r = caja.current!.getBoundingClientRect();
    setSitio({ left: Math.max(8, Math.min(x, innerWidth - r.width - 8)), top: Math.max(8, Math.min(y, innerHeight - r.height - 8)) });
  }, [x, y]);
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => { if (e.key === "Escape") { e.stopPropagation(); cerrar(); } };
    addEventListener("keydown", tecla, true);
    return () => removeEventListener("keydown", tecla, true);
  }, [cerrar]);
  return <div className="velo-menu" onClick={(e) => { e.stopPropagation(); cerrar(); }} onContextMenu={(e) => { e.preventDefault(); cerrar(); }}>
    <div ref={caja} className="menu-flotante" style={sitio} onClick={(e) => e.stopPropagation()}>{children}</div>
  </div>;
}

export function Opciones({ x, y, opciones, cerrar }: { x: number; y: number; opciones: (Opcion | "-" | string)[]; cerrar: () => void }) {
  return <Flotante x={x} y={y} cerrar={cerrar}>
    {opciones.map((o, i) => o === "-" ? <hr key={i} /> : typeof o === "string" ? <small key={i}>{o}</small>
      : <button key={i} className={o.peligro ? "peligro" : ""} onClick={() => { cerrar(); o.hacer(); }}>{o.texto}{o.marcada && <Check size={13} />}</button>)}
  </Flotante>;
}

/** Un boton que abre opciones debajo. */
export function Desplegable({ children, opciones, className = "icono", titulo }: { children: ReactNode; opciones: (Opcion | "-" | string)[]; className?: string; titulo: string }) {
  const [en, setEn] = useState<{ x: number; y: number } | null>(null);
  return <>
    <button type="button" className={className} title={titulo} aria-label={titulo} onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); setEn({ x: r.left, y: r.bottom + 4 }); }}>{children}</button>
    {en && <Opciones {...en} opciones={opciones} cerrar={() => setEn(null)} />}
  </>;
}

/** Las ventanas abiertas: Escape solo cierra la de arriba. */
const PILA: object[] = [];

export function Ventana({ titulo, cerrar, ancha, children }: { titulo: string; cerrar: () => void; ancha?: boolean | "mucho"; children: ReactNode }) {
  const [yo] = useState(() => ({}));
  useEffect(() => { PILA.push(yo); return () => { PILA.splice(PILA.indexOf(yo), 1); }; }, [yo]);
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => { if (e.key === "Escape" && PILA[PILA.length - 1] === yo) { e.stopPropagation(); cerrar(); } };
    addEventListener("keydown", tecla, true);
    return () => removeEventListener("keydown", tecla, true);
  }, [cerrar, yo]);
  return <div className="velo" onMouseDown={cerrar}>
    <div className={ancha === "mucho" ? "ventana ancha mucho" : ancha ? "ventana ancha" : "ventana"} role="dialog" aria-label={titulo} onMouseDown={(e) => e.stopPropagation()}>
      <header><b>{titulo}</b><button className="icono" aria-label="Cerrar" onClick={cerrar}><X size={15} /></button></header>
      <div>{children}</div>
    </div>
  </div>;
}

export function Confirmar({ titulo, detalle, accion, hacer, cerrar }: { titulo: string; detalle: string; accion: string; hacer: () => void; cerrar: () => void }) {
  return <Ventana titulo={titulo} cerrar={cerrar}>
    <p>{detalle}</p>
    <footer><button className="boton" onClick={cerrar}>Cancelar</button><button className="boton peligro" onClick={() => { cerrar(); hacer(); }}>{accion}</button></footer>
  </Ventana>;
}
