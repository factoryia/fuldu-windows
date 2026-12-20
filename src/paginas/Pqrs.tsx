// Peticiones, quejas y reclamos (Paginas/PqrsView.swift).
import { useCallback, useEffect, useState } from "react";
import { Trash2 } from "lucide-react";
import { Confirmar, Ventana, abrirFuera } from "../bandeja/comunes";
import { Vacio } from "../piezas";
import type { Mensaje } from "../bandeja/tipos";
import { Campo, Cargando, Casilla, Cifra, Falla, Marca, Nada, Pagina, Pestanas, Selector, coincide, cuando, useApp, useServidor } from "./comun";

interface Caso {
  id: string; conversationId?: string; ticketNumber: string; type: string; reporter: string; moduleLabel?: string; customerName?: string; anonymous: boolean;
  customerEmail?: string; customerPhone?: string; customerCity?: string; subject: string; description: string; status: string; open: boolean; createdAt: string; resolvedAt?: string;
}
interface Area { id: string; key: string; label: string; requiresEmail: boolean; sortOrder: number }
interface Tiempos { count: number; medianSeconds?: number; p90Seconds?: number }
interface Indicadores { resolution: { days: number; resolved: Tiempos }; pending: { total: number; under2Days: number; twoTo7Days: number; over7Days: number } }

const TIPOS: Record<string, string> = { PETICION: "Petición", QUEJA: "Queja", RECLAMO: "Reclamo", SUGERENCIA: "Sugerencia", FELICITACION: "Felicitación" };
const ESTADOS: Record<string, [string, string]> = { ABIERTA: ["Abierta", "#e5484d"], EN_PROCESO: ["En proceso", "#f08c00"], RESUELTA: ["Resuelta", "#30a46c"], CERRADA: ["Cerrada", "#888"] };
const SIGUIENTES: Record<string, string[]> = { ABIERTA: ["EN_PROCESO", "RESUELTA", "CERRADA"], EN_PROCESO: ["RESUELTA", "CERRADA"], RESUELTA: ["ABIERTA"], CERRADA: ["ABIERTA"] };
const MOVER: Record<string, string> = { ABIERTA: "Reabrir", EN_PROCESO: "Poner en proceso", RESUELTA: "Marcar resuelta", CERRADA: "Cerrar sin resolver" };
const REPORTA: [string, string][] = [["CLIENTE", "Cliente"], ["COLABORADOR", "Colaborador"], ["PROVEEDOR", "Proveedor"]];

const quien = (c: Caso) => c.anonymous || !c.customerName ? "Anónimo" : c.customerName;
export function duracion(s?: number) {
  if (s == null) return "—";
  if (s < 3600) return `${Math.max(1, Math.floor(s / 60))} min`;
  if (s < 86400) return `${Math.floor(s / 3600)} h`;
  const dias = s / 86400;
  return dias < 10 ? `${dias.toFixed(1).replace(".", ",")} días` : `${Math.round(dias)} días`;
}

export function Pqrs() {
  const { puede } = useApp();
  const s = useServidor();
  const { api, hacer, base } = s;
  const [datos, setDatos] = useState<{ casos: Caso[]; areas: Area[]; indicadores?: Indicadores } | null>(null);
  const [busqueda, setBusqueda] = useState("");
  const [filtro, setFiltro] = useState("pendientes");
  const [abierto, setAbierto] = useState<string | null>(null);
  const [registrando, setRegistrando] = useState(false);
  const [viendoAreas, setViendoAreas] = useState(false);
  const [ticket, setTicket] = useState<string | null>(null);

  const cargar = useCallback(() => hacer(async () => {
    const areas = (await api<Area[]>(`${base}/pqrs/modules`)).sort((a, b) => a.sortOrder - b.sortOrder);
    const casos = await api<Caso[]>(`${base}/pqrs?limit=200`);
    // Sin indicadores la lista sigue sirviendo.
    const indicadores = await api<Indicadores>(`${base}/pqrs/metrics`).catch(() => undefined);
    setDatos({ casos, areas, indicadores });
  }), [api, hacer, base]);
  useEffect(() => { void cargar(); }, [cargar]);

  const casos = datos?.casos ?? [];
  const i = datos?.indicadores;
  const filtros: [string, string][] = [["pendientes", "Pendientes"], ["todas", "Todas"], ...Object.entries(TIPOS).filter(([t]) => casos.some((c) => c.type === t))];
  // Buscando se mira todo: quien llama trae su numero de ticket, este como este.
  const visibles = casos.filter((c) => busqueda.trim() ? [c.ticketNumber, c.subject, quien(c), c.customerPhone ?? ""].some((t) => coincide(t, busqueda))
    : filtro === "pendientes" ? c.open : filtro === "todas" || c.type === filtro);
  const caso = casos.find((c) => c.id === abierto);

  return <Pagina titulo="PQRS" busqueda={busqueda} buscar={setBusqueda} guia="Buscar por ticket, nombre o teléfono" fallo={s.fallo}
    acciones={<><button className="boton" onClick={() => setViendoAreas(true)}>Áreas</button>
      {puede("POST_PQRS") && <button className="boton principal" onClick={() => setRegistrando(true)}>Registrar caso</button>}</>}>
    {i && <div className="cifras">
      <Cifra titulo="Pendientes" valor={i.pending.total} detalle={`${i.pending.under2Days} nuevos · ${i.pending.twoTo7Days} de 2 a 7 días`} />
      <Cifra titulo="Con más de 7 días" valor={i.pending.over7Days} detalle="esperando respuesta" alerta={i.pending.over7Days > 0} />
      <Cifra titulo="Se resuelven en" valor={duracion(i.resolution.resolved.medianSeconds)} detalle={`9 de cada 10 en ${duracion(i.resolution.resolved.p90Seconds)}`} />
      <Cifra titulo="Resueltos" valor={i.resolution.resolved.count} detalle={`últimos ${i.resolution.days} días`} />
    </div>}
    <div className="fila"><Pestanas opciones={filtros} elegida={filtro} elegir={setFiltro} /><span className="crece" />
      {ticket && <small className="copiable">Registrado con el ticket {ticket}</small>}</div>

    {!datos ? !s.fallo && <Cargando /> : !casos.length
      ? <Vacio titulo="Todavía no hay casos" detalle="Registra uno aquí, o deja que tus agentes los registren cuando un cliente ponga una queja por WhatsApp." />
      : <div className="tabla" style={{ "--columnas": "minmax(180px,1fr) 100px 130px 100px 120px" } as React.CSSProperties}>
        <div className="titulos"><span>Caso</span><span>Tipo</span><span>Área</span><span>Estado</span><span>Registrado</span></div>
        {!visibles.length && <Nada>{filtro === "pendientes" && !busqueda ? "Nada pendiente. Todo está resuelto." : "Ninguno coincide."}</Nada>}
        {visibles.map((c) => <button key={c.id} onClick={() => setAbierto(c.id)}>
          <span className="columna-chica"><b>{c.subject}</b><small>{c.ticketNumber} · {quien(c)}</small></span>
          <span>{TIPOS[c.type] ?? c.type}</span><span>{c.moduleLabel ?? "—"}</span>
          <span><Marca texto={(ESTADOS[c.status] ?? ESTADOS.ABIERTA)[0]} color={(ESTADOS[c.status] ?? ESTADOS.ABIERTA)[1]} /></span>
          <span>{cuando(c.createdAt)}</span>
        </button>)}
      </div>}

    {caso && <VentanaDeCaso caso={caso} cerrar={() => setAbierto(null)} recargar={cargar} />}
    {registrando && <CasoNuevo areas={datos?.areas ?? []} cerrar={() => setRegistrando(false)} listo={(t) => { setTicket(t); setRegistrando(false); void cargar(); }} />}
    {viendoAreas && <Areas areas={datos?.areas ?? []} cerrar={() => setViendoAreas(false)} recargar={cargar} />}
  </Pagina>;
}

function VentanaDeCaso({ caso, cerrar, recargar }: { caso: Caso; cerrar: () => void; recargar: () => unknown }) {
  const { puede, bandeja, ir } = useApp();
  const s = useServidor();
  const [correo, setCorreo] = useState("");
  const [adjuntos, setAdjuntos] = useState<Mensaje[]>([]);
  const [hecho, setHecho] = useState("");
  const [porBorrar, setPorBorrar] = useState(false);
  const ruta = `${s.base}/pqrs/${caso.id}`;
  // Los enlaces de los archivos caducan: se piden al abrir.
  useEffect(() => { if (caso.conversationId) s.api<Mensaje[]>(`${ruta}/attachments`).then(setAdjuntos).catch(() => {}); }, [caso.id]);

  const enviar = async (r: string, metodo: string, cuerpo?: unknown) => { const bien = await s.hacer(() => s.api(r, metodo, cuerpo)); if (bien) await recargar(); return bien; };
  const [estado, color] = ESTADOS[caso.status] ?? ESTADOS.ABIERTA;
  const datos: [string, string | undefined][] = [
    ["Reporta", `${quien(caso)} · ${REPORTA.find((r) => r[0] === caso.reporter)?.[1] ?? caso.reporter}`], ["Teléfono", caso.customerPhone ?? "—"],
    ["Ciudad", caso.customerCity], ["Correo", caso.customerEmail ?? "sin correo"], ["Registrado", cuando(caso.createdAt)], ["Cerrado", caso.resolvedAt && cuando(caso.resolvedAt)],
  ];

  return <Ventana titulo={caso.subject} cerrar={cerrar}>
    <div className="fila"><Marca texto={estado} color={color} /><Marca texto={TIPOS[caso.type] ?? caso.type} />{caso.moduleLabel && <Marca texto={caso.moduleLabel} />}<span className="crece" /><b className="copiable">{caso.ticketNumber}</b></div>
    <div className="muestra">{caso.description}</div>
    <div className="tarjeta datos-caso">{datos.filter(([, v]) => v).map(([n, v]) => <div key={n}><small>{n}</small><span className="copiable">{v}</span></div>)}</div>
    {adjuntos.some((a) => a.attachment) && <><small>Archivos del chat</small>{adjuntos.map((a, n) => a.attachment &&
      <button key={a.id} className="enlace a-la-izquierda" onClick={() => abrirFuera(a.attachment!.url)}>{a.attachment.name ?? `Archivo ${n + 1}`}</button>)}</>}
    {!caso.customerEmail && puede("PUT_PQRS") && <div className="fila">
      <input className="entrada crece" type="email" placeholder="Correo del cliente" value={correo} onChange={(e) => setCorreo(e.target.value)} />
      <button className="boton" disabled={!/.+@.+\..+/.test(correo.trim())} onClick={async () => { if (await enviar(`${ruta}/email`, "POST", { email: correo.trim() })) setCorreo(""); }}>Añadir correo</button>
    </div>}
    <div className="fila">
      {caso.conversationId && <button className="enlace" onClick={async () => { if (await bandeja.abrirPorId(caso.conversationId!)) ir("bandeja"); }}>Ir al chat</button>}
      {puede("RESEND_PQRS") && <button className="enlace" onClick={async () => setHecho(await s.hacer(() => s.api(`${ruta}/resend`, "POST")) ? "Aviso reenviado." : "")}>Reenviar el aviso al área</button>}
      <span className="crece" />
      {puede("DELETE_PQRS") && <button className="enlace rojo" onClick={() => setPorBorrar(true)}>Borrar caso</button>}
    </div>
    {hecho && <small className="bien">{hecho}</small>}
    <Falla texto={s.fallo} />
    {puede("PUT_PQRS") && <footer>{(SIGUIENTES[caso.status] ?? []).map((e) =>
      <button key={e} className="boton" disabled={s.cargando} onClick={() => { setHecho(""); void enviar(`${ruta}/status`, "POST", { status: e }); }}>{MOVER[e]}</button>)}</footer>}
    {porBorrar && <Confirmar titulo={`¿Borrar el caso ${caso.ticketNumber}?`} detalle="No se puede deshacer." accion="Borrar" cerrar={() => setPorBorrar(false)}
      hacer={async () => { if (await enviar(ruta, "DELETE")) cerrar(); }} />}
  </Ventana>;
}

function CasoNuevo({ areas, cerrar, listo }: { areas: Area[]; cerrar: () => void; listo: (ticket: string) => void }) {
  const s = useServidor();
  const [c, setC] = useState({ type: "QUEJA", reporter: "CLIENTE", moduleKey: "", customerName: "", customerEmail: "", customerPhone: "", customerCity: "", subject: "", description: "" });
  const [falta, setFalta] = useState("");
  const pon = (k: keyof typeof c) => (v: string) => setC((x) => ({ ...x, [k]: v }));

  async function registrar() {
    // Lo mismo que exige el servidor, dicho para quien esta escribiendo.
    const mal = !c.customerPhone.trim() ? "Falta el teléfono de quien reporta." : c.subject.trim().length < 5 ? "El asunto debe tener al menos 5 letras."
      : c.description.trim().length < 10 ? "Cuenta qué pasó (al menos 10 letras)."
      : areas.find((a) => a.key === c.moduleKey)?.requiresEmail && !c.customerEmail.trim() ? "Esa área necesita el correo." : "";
    setFalta(mal);
    if (mal) return;
    const cuerpo = Object.fromEntries(Object.entries(c).map(([k, v]) => [k, v.trim()]).filter(([, v]) => v));
    await s.hacer(async () => listo((await s.api<Caso>(`${s.base}/pqrs`, "POST", { ...cuerpo, source: "PRESENCIAL" })).ticketNumber));
  }

  return <Ventana titulo="Registrar caso" cerrar={cerrar}>
    <div className="fila">
      <Selector valor={c.type} cambiar={pon("type")} opciones={Object.entries(TIPOS)} />
      <Selector valor={c.reporter} cambiar={pon("reporter")} opciones={REPORTA} />
      {areas.length > 0 && <Selector valor={c.moduleKey} cambiar={pon("moduleKey")} opciones={[["", "Sin área"], ...areas.map((a) => [a.key, a.label] as [string, string])]} />}
    </div>
    <Campo titulo="Asunto" guia="El pedido llegó incompleto" valor={c.subject} cambiar={pon("subject")} />
    <Campo titulo="Qué pasó, con las palabras del cliente" filas={4} valor={c.description} cambiar={pon("description")} />
    <div className="par"><Campo titulo="Teléfono" guia="573001112233" valor={c.customerPhone} cambiar={pon("customerPhone")} />
      <Campo titulo="Nombre (vacío si es anónimo)" valor={c.customerName} cambiar={pon("customerName")} /></div>
    <div className="par"><Campo titulo="Correo" valor={c.customerEmail} cambiar={pon("customerEmail")} />
      <Campo titulo="Ciudad o sede" valor={c.customerCity} cambiar={pon("customerCity")} /></div>
    <Falla texto={falta || s.fallo} />
    <footer><button className="boton principal" disabled={s.cargando} onClick={() => void registrar()}>Registrar</button></footer>
  </Ventana>;
}

function Areas({ areas, cerrar, recargar }: { areas: Area[]; cerrar: () => void; recargar: () => unknown }) {
  const { puede } = useApp();
  const s = useServidor();
  const [nueva, setNueva] = useState("");
  const [conCorreo, setConCorreo] = useState(false);
  const ruta = `${s.base}/pqrs/modules`;
  const enviar = async (r: string, metodo: string, cuerpo?: unknown) => { const bien = await s.hacer(() => s.api(r, metodo, cuerpo)); if (bien) await recargar(); return bien; };

  return <Ventana titulo="Áreas de PQRS" cerrar={cerrar}>
    <p>A qué área le toca cada caso. Son tuyas: añade o borra las que quieras.</p>
    {!areas.length && <button className="boton" disabled={!puede("POST_AREAS_PQRS") || s.cargando} onClick={() => void enviar(`${ruta}/suggestions`, "POST")}>Cargar las de mi tipo de negocio</button>}
    {areas.map((a) => <div key={a.id} className="renglon">
      <span>{a.label}</span>
      <Casilla titulo="Exige correo" puesta={a.requiresEmail} deshabilitado={!puede("PUT_AREAS_PQRS")}
        cambiar={(v) => void enviar(`${ruta}/${a.id}`, "PUT", { label: a.label, requiresEmail: v, sortOrder: a.sortOrder })} />
      <button className="icono" title="Borrar (los casos ya registrados no se borran)" aria-label={`Borrar ${a.label}`} disabled={!puede("DELETE_AREAS_PQRS")}
        onClick={() => void enviar(`${ruta}/${a.id}`, "DELETE")}><Trash2 size={13} /></button>
    </div>)}
    <Falla texto={s.fallo} />
    <div className="fila">
      <input className="entrada crece" placeholder="Nombre del área nueva" value={nueva} onChange={(e) => setNueva(e.target.value)} />
      <Casilla titulo="Exige correo" puesta={conCorreo} cambiar={setConCorreo} />
      <button className="boton principal" disabled={!nueva.trim() || !puede("POST_AREAS_PQRS")}
        onClick={async () => { if (await enviar(ruta, "POST", { label: nueva.trim(), requiresEmail: conCorreo })) { setNueva(""); setConCorreo(false); } }}>Añadir</button>
    </div>
  </Ventana>;
}
