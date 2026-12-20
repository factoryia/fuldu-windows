import { Ventana } from "../bandeja/comunes";
// Lo que comparten las paginas: la cuenta a mano, pedir con su aviso de error y las piezas que se repiten.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Info, Search } from "lucide-react";
import { Fallo, pedir } from "../api";
import { vencio, type Cuenta } from "../sesion";
import type { Bandeja } from "../bandeja/modelo";
import type { Seccion } from "../Marco";

export interface App {
  cuenta: Cuenta;
  puede: (permiso: string) => boolean;
  /** Los permisos de quien entró (vacío mientras se leen). */
  permisos: string[];
  bandeja: Bandeja;
  /** `aparte` es la pestaña de la pagina a la que se llega ("pedidos", "plan"). */
  ir: (s: Seccion, aparte?: string) => void;
  aparte?: string;
}
export const AppContext = createContext<App>(null!);
export const useApp = () => useContext(AppContext);

export function useServidor() {
  const { cuenta } = useApp();
  const [fallo, setFallo] = useState<string | null>(null);
  const [enCurso, setEnCurso] = useState(0);
  const api = useCallback(<T,>(ruta: string, metodo = "GET", cuerpo?: unknown, cabeceras?: Record<string, string>, espera?: number) =>
    pedir<T>(ruta, { metodo, cuerpo, cabeceras, espera, token: cuenta.token }), [cuenta.token]);
  /** Corre un pedido; si falla deja el mensaje en `fallo` y devuelve false. */
  const hacer = useCallback(async (f: () => Promise<unknown>) => {
    setFallo(null);
    setEnCurso((n) => n + 1);
    try { await f(); return true; }
    catch (e) {
      if (e instanceof Fallo && e.estado === 401) void vencio();
      setFallo(e instanceof Fallo ? e.message : "No entendí la respuesta del servidor.");
      return false;
    } finally { setEnCurso((n) => n - 1); }
  }, []);
  return useMemo(() => ({ api, hacer, fallo, setFallo, cargando: enCurso > 0, base: `/api/businesses/${cuenta.businessId}` }),
    [api, hacer, fallo, enCurso, cuenta.businessId]);
}

/** Lee una ruta al entrar y cada vez que cambie; `volver` la pide otra vez. */
export function useDato<T>(s: ReturnType<typeof useServidor>, ruta: string | null) {
  const [dato, setDato] = useState<T | null>(null);
  const vuelta = useRef(0);
  const { api, hacer } = s;
  const volver = useCallback(async () => {
    if (!ruta) return;
    const mia = ++vuelta.current;
    await hacer(async () => { const r = await api<T>(ruta); if (mia === vuelta.current) setDato(r); });
  }, [api, hacer, ruta]);
  useEffect(() => { setDato(null); void volver(); }, [volver]);
  return [dato, volver] as const;
}

export const cuando = (t: string) => new Date(t).toLocaleString("es-CO", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
export const pesos = (n: number) => "$" + Math.round(n).toLocaleString("es-CO");
export const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;
export const coincide = (texto: string, busqueda: string) => {
  const limpio = (t: string) => t.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
  return limpio(texto).includes(limpio(busqueda.trim()));
};

export function Pagina({ titulo, detalle, busqueda, buscar, guia, acciones, angosta, children, pie, fallo }: {
  titulo: string; detalle?: string; busqueda?: string; buscar?: (t: string) => void; guia?: string;
  acciones?: ReactNode; angosta?: boolean; children: ReactNode; pie?: ReactNode; fallo?: string | null;
}) {
  return <div className="pagina">
    <header>
      <div><h2>{titulo}{detalle && detalle.length > 60 && <Ayuda titulo={titulo} texto={detalle} />}</h2>{detalle && detalle.length <= 60 && <p>{detalle}</p>}</div>
      {buscar && <label className="buscador"><Search size={14} /><input placeholder={guia ?? "Buscar"} value={busqueda} onChange={(e) => buscar(e.target.value)} /></label>}
      {acciones}
    </header>
    <div className="cuerpo"><div className={angosta ? "columna angosta" : "columna"}>{children}</div></div>
    <Falla texto={fallo} />
    {pie}
  </div>;
}

/** Una explicacion larga guardada tras un icono: se lee solo si se pide. */
function Ayuda({ titulo, texto }: { titulo: string; texto: string }) {
  const [abierta, setAbierta] = useState(false);
  return <>
    <button className="icono ayuda" aria-label={`Qué es ${titulo}`} title={texto} onClick={() => setAbierta(true)}><Info size={14} /></button>
    {abierta && <Ventana titulo={titulo} cerrar={() => setAbierta(false)}><p>{texto}</p></Ventana>}
  </>;
}

export const Falla = ({ texto }: { texto?: string | null }) => texto ? <div className="falla" role="alert">{texto}</div> : null;
export const Cargando = () => <div className="cargando" aria-label="Cargando"><i /><i /><i /></div>;
export const Nada = ({ children }: { children: ReactNode }) => <p className="nada">{children}</p>;

export function Cifra({ titulo, valor, detalle, alerta }: { titulo: string; valor: ReactNode; detalle?: string; alerta?: boolean }) {
  return <div className="tarjeta cifra"><small>{titulo}</small><strong className={alerta ? "alerta" : ""}>{valor}</strong><small>{detalle || " "}</small></div>;
}

export function Campo({ titulo, valor, cambiar, guia, tipo, filas, ayuda }: {
  titulo: string; valor: string; cambiar: (v: string) => void; guia?: string; tipo?: string; filas?: number; ayuda?: string;
}) {
  return <label className="rotulo"><span>{titulo}</span>
    {filas ? <textarea className="entrada" rows={filas} placeholder={guia} value={valor} onChange={(e) => cambiar(e.target.value)} />
      : <input className="entrada" type={tipo ?? "text"} placeholder={guia} value={valor} onChange={(e) => cambiar(e.target.value)} />}
    {ayuda && <small>{ayuda}</small>}
  </label>;
}

export function Selector({ titulo, valor, cambiar, opciones, deshabilitado }: {
  titulo?: string; valor: string; cambiar: (v: string) => void; opciones: [string, string][]; deshabilitado?: boolean;
}) {
  const lista = <select className="selector" disabled={deshabilitado} aria-label={titulo} value={valor} onChange={(e) => cambiar(e.target.value)}>
    {opciones.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
  </select>;
  return titulo ? <label className="rotulo"><span>{titulo}</span>{lista}</label> : lista;
}

export function Casilla({ titulo, detalle, puesta, cambiar, deshabilitado }: {
  titulo: string; detalle?: string; puesta: boolean; cambiar: (v: boolean) => void; deshabilitado?: boolean;
}) {
  return <label className="casilla">
    <input type="checkbox" role="switch" checked={puesta} disabled={deshabilitado} onChange={(e) => cambiar(e.target.checked)} />
    <span><span>{titulo}</span>{detalle && <small>{detalle}</small>}</span>
  </label>;
}

export function Pestanas<T extends string>({ opciones, elegida, elegir }: { opciones: [T, string][]; elegida: T; elegir: (v: T) => void }) {
  return <div className="pestanas" role="tablist">
    {opciones.map(([v, t]) => <button key={v} role="tab" aria-selected={v === elegida} className={v === elegida ? "pastilla activa" : "pastilla"} onClick={() => elegir(v)}>{t}</button>)}
  </div>;
}

export const Marca = ({ texto, color }: { texto: string; color?: string }) => <span className="etiqueta" style={{ color }}>{texto}</span>;

/** Un numero con menos y mas. Lo que se escribe a mano se manda al salir de la casilla. */
export function Contador({ valor, cambiar, que, deshabilitado, max = 999 }: { valor: number; cambiar: (n: number) => void; que: string; deshabilitado?: boolean; max?: number }) {
  const [texto, setTexto] = useState(String(valor));
  useEffect(() => setTexto(String(valor)), [valor]);
  const poner = (n: number) => { const limpio = Math.min(max, Math.max(0, Math.round(n) || 0)); setTexto(String(limpio)); if (limpio !== valor) cambiar(limpio); };
  return <span className="contador-caja">
    <button type="button" aria-label={`Menos ${que}`} disabled={deshabilitado || valor <= 0} onClick={() => poner(valor - 1)}>−</button>
    <input aria-label={que} inputMode="numeric" disabled={deshabilitado} value={texto} onChange={(e) => setTexto(e.target.value.replace(/\D/g, ""))}
      onBlur={() => poner(Number(texto))} onKeyDown={(e) => { if (e.key === "Enter") poner(Number(texto)); }} />
    <button type="button" aria-label={`Más ${que}`} disabled={deshabilitado || valor >= max} onClick={() => poner(valor + 1)}>+</button>
  </span>;
}
