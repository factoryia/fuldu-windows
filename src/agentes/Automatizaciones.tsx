// Lo que corre solo en el negocio (AutomatizacionesView.swift).
import { useCallback, useEffect, useState } from "react";
import { Redo2, Send, Sun, Wand2, type LucideIcon } from "lucide-react";
import { Confirmar, Ventana } from "../bandeja/comunes";
import { Casilla, Cargando, Falla, cuando, useApp, useServidor } from "../paginas/comun";
import { SeguimientosDeAgente } from "./Extras";

interface Resumen { enabled: boolean; sendAt: string; selectedAssistantChannelIds: string[]; templateAssistantChannelIds?: string[]; eligibleChannels: { id: string; phone: string; label?: string }[] }
interface Envio { id: string; status: string; templateName: string; nextAt?: string; recipientsTotal: number; createdAt: string }
interface Numero { id: string; phone: string; label?: string; enabled: boolean }
const ESTADOS: Record<string, string> = { SCHEDULED: "Programada", RUNNING: "Enviando", PAUSED: "En pausa", COMPLETED: "Terminada", CANCELLED: "Cancelada" };
const terminado = (e: Envio) => e.status === "COMPLETED" || e.status === "CANCELLED";

export function Automatizaciones({ agente, agenteNuevo, elegirAgente }: { agente?: string; agenteNuevo?: boolean; elegirAgente: () => void }) {
  const { puede, ir } = useApp();
  const s = useServidor();
  const [resumen, setResumen] = useState<Resumen | null>(null);
  const [guardado, setGuardado] = useState<Resumen | null>(null);
  const [envios, setEnvios] = useState<Envio[] | null>(null);
  const [numeros, setNumeros] = useState<Numero[]>([]);
  const [abierta, setAbierta] = useState<"resumen" | "envios" | "seguimientos" | null>(null);
  const [verNumeros, setVerNumeros] = useState(false);
  const [quitando, setQuitando] = useState<Numero | null>(null);
  const [cancelando, setCancelando] = useState<Envio | null>(null);
  const [nuevo, setNuevo] = useState({ nombre: "", telefono: "" });
  const [hecho, setHecho] = useState("");

  const leerResumen = useCallback(async () => { const r = await s.api<Resumen>(`${s.base}/assistant/daily-summary`); setResumen(r); setGuardado(r); }, [s.api, s.base]);
  const leerNumeros = () => s.api<Numero[]>(`${s.base}/assistant/channels`).then(setNumeros).catch(() => {});
  const leerEnvios = () => s.api<Envio[]>(`${s.base}/template-campaigns`).then(setEnvios).catch(() => {});
  useEffect(() => { void leerResumen().catch(() => {}); void leerNumeros(); void leerEnvios(); }, []);

  const cambiarNumeros = async (mensaje: string, f: () => Promise<unknown>) => {
    setHecho("");
    const bien = await s.hacer(f);
    if (bien) { setHecho(mensaje); await leerNumeros(); await leerResumen().catch(() => {}); }
    return bien;
  };
  const guardar = () => void s.hacer(async () => {
    const r = resumen!;
    const nuevoR = await s.api<Resumen>(`${s.base}/assistant/daily-summary`, "PUT", { enabled: r.enabled, sendAt: r.sendAt, selectedAssistantChannelIds: r.selectedAssistantChannelIds,
      // La plantilla solo puede ser de quienes siguen elegidos.
      templateAssistantChannelIds: (r.templateAssistantChannelIds ?? []).filter((x) => r.selectedAssistantChannelIds.includes(x)) });
    setResumen(nuevoR); setGuardado(nuevoR);
    setHecho(nuevoR.enabled ? `Listo: llega todos los días a las ${nuevoR.sendAt}.` : "Resumen diario apagado.");
  });
  const cambiarEnvio = async (id: string, accion: string) => { await s.hacer(() => s.api(`${s.base}/template-campaigns/${id}/${accion}`, "POST")); await leerEnvios(); };
  const pendientes = envios?.filter((e) => !terminado(e)).length ?? 0;

  const fila = (Icono: LucideIcon, titulo: string, detalle: string, estado: string | null, encendida: boolean, boton: string | null, alTocar: () => void) =>
    <div className="tarjeta fila-tarjeta">
      <span className="icono-fila"><Icono size={17} strokeWidth={1.5} /></span>
      <span className="crece columna-chica"><span className="fila"><b>{titulo}</b>{estado && <small className="fila"><i className="punto" style={{ background: encendida ? "#30a46c" : "#8886", width: 6, height: 6 }} />{estado}</small>}</span><small>{detalle}</small></span>
      {boton && <button className="boton" onClick={alTocar}>{boton}</button>}
    </div>;

  return <div className="lista">
    <small>Cosas que fuldu hace solo, sin que tengas que estar pendiente.</small>
    {puede("GET_ASISTENTE_AJUSTES") && fila(Sun, "Resumen diario", "Cada día te llega a tu WhatsApp lo que pasó en tu negocio.",
      resumen ? resumen.enabled ? `Encendido · a las ${resumen.sendAt}` : "Apagado" : "No disponible", !!resumen?.enabled, "Configurar", () => { setHecho(""); setAbierta("resumen"); })}
    {puede("GET_ENVIOS_MASIVOS") && fila(Send, "Envíos programados", "Un mismo mensaje de WhatsApp a muchos clientes, en la fecha que elijas. Se crean desde la web.",
      pendientes ? `${pendientes} por salir` : "Ninguno por salir", pendientes > 0, "Ver", () => setAbierta("envios"))}
    {agente ? puede("GET_SEGUIMIENTOS_AGENTE") && fila(Redo2, "Volver a escribir", "Si el cliente deja de contestar, este agente le escribe otra vez y se despide al cerrar.", null, false, "Configurar", () => setAbierta("seguimientos"))
      : fila(Redo2, "Volver a escribir", agenteNuevo ? "Primero crea el agente y vuelve a abrir esta ventana." : "Si el cliente deja de contestar, el agente le escribe otra vez. Se activa dentro de cada agente.",
        null, false, agenteNuevo ? null : "Elegir agente", elegirAgente)}
    {fila(Wand2, "Tareas a tu medida", "Le pides algo con tus palabras y este computador lo hace a la hora que digas.", null, false, "Ir a Tareas", () => ir("tareas"))}

    {abierta && <Ventana titulo={abierta === "resumen" ? "Resumen diario" : abierta === "envios" ? "Envíos programados" : "Volver a escribir"} cerrar={() => setAbierta(null)}>
      {abierta === "seguimientos" ? <SeguimientosDeAgente agente={agente!} /> : abierta === "resumen" ? (!resumen ? <p>No disponible.</p> : <>
        <p>Cada día, lo que pasó en tu negocio, a tu WhatsApp.</p>
        <div className="fila"><Casilla titulo="Encendido" puesta={resumen.enabled} deshabilitado={!puede("PUT_ASISTENTE_AJUSTES")} cambiar={(v) => setResumen({ ...resumen, enabled: v })} />
          <span>A las</span><input className="entrada corta" type="time" aria-label="Hora de envío" value={resumen.sendAt.slice(0, 5)} disabled={!puede("PUT_ASISTENTE_AJUSTES")} onChange={(e) => setResumen({ ...resumen, sendAt: e.target.value })} /></div>
        {!resumen.eligibleChannels.length && <small>Todavía no hay un número autorizado para recibirlo.</small>}
        {resumen.eligibleChannels.map((n) => <Casilla key={n.id} titulo={[n.label, n.phone].filter(Boolean).join(" · ")} puesta={resumen.selectedAssistantChannelIds.includes(n.id)} deshabilitado={!puede("PUT_ASISTENTE_AJUSTES")}
          cambiar={(v) => setResumen({ ...resumen, selectedAssistantChannelIds: [...resumen.selectedAssistantChannelIds.filter((x) => x !== n.id), ...(v ? [n.id] : [])] })} />)}
        <button className="boton principal a-la-izquierda" disabled={!puede("PUT_ASISTENTE_AJUSTES") || s.cargando || JSON.stringify(resumen) === JSON.stringify(guardado)} onClick={guardar}>Guardar</button>
        {puede("GET_ASISTENTE_CANALES") && <>
          <hr /><button className="enlace a-la-izquierda" aria-expanded={verNumeros} onClick={() => setVerNumeros(!verNumeros)}>{verNumeros ? "▾" : "▸"} Números autorizados para tu asistente</button>
          {verNumeros && <>
            <small>Pueden hablarle a tu asistente por WhatsApp y recibir el resumen.</small>
            {numeros.map((n) => <div key={n.id} className="fila"><span className="crece">{[n.label, n.phone, !n.enabled && "Suspendido"].filter(Boolean).join(" · ")}</span>
              {puede("DELETE_ASISTENTE_CANALES") && <button className="boton" onClick={() => setQuitando(n)}>Quitar</button>}</div>)}
            {puede("POST_ASISTENTE_CANALES") && <div className="fila">
              <input className="entrada corta" aria-label="Nombre" placeholder="Nombre" value={nuevo.nombre} onChange={(e) => setNuevo({ ...nuevo, nombre: e.target.value })} />
              <input className="entrada crece" aria-label="Teléfono" placeholder="+57 300 000 0000" value={nuevo.telefono} onChange={(e) => setNuevo({ ...nuevo, telefono: e.target.value })} />
              <button className="boton" disabled={s.cargando || nuevo.telefono.replace(/\D/g, "").length < 8}
                onClick={async () => { if (await cambiarNumeros("Número autorizado.", () => s.api(`${s.base}/assistant/channels`, "POST", { phone: nuevo.telefono.trim(), label: nuevo.nombre.trim() }))) setNuevo({ nombre: "", telefono: "" }); }}>Autorizar</button>
            </div>}
          </>}
        </>}
      </>) : <>
        <p>Tus campañas de WhatsApp con plantilla. Crear una nueva desde la app todavía no está.</p>
        {!envios ? <Cargando /> : !envios.length ? <small>No hay envíos.</small> : envios.slice(0, 8).map((e) => <div key={e.id} className="fila">
          <span className="crece columna-chica"><b>{e.templateName}</b><small>{ESTADOS[e.status] ?? e.status} · {e.recipientsTotal} destinatarios · {cuando(e.nextAt ?? e.createdAt)}</small></span>
          {puede("PUT_ENVIOS_MASIVOS") && !terminado(e) && <>
            <button className="boton" onClick={() => void cambiarEnvio(e.id, e.status === "PAUSED" ? "resume" : "pause")}>{e.status === "PAUSED" ? "Reanudar" : "Pausar"}</button>
            <button className="boton" onClick={() => setCancelando(e)}>Cancelar</button></>}
        </div>)}
      </>}
      {hecho && <small className="bien">{hecho}</small>}<Falla texto={s.fallo} />
    </Ventana>}
    {quitando && <Confirmar titulo={`¿Quitar ${quitando.label || quitando.phone}?`} detalle="Ese número deja de poder hablarle a tu asistente." accion="Quitar" cerrar={() => setQuitando(null)}
      hacer={() => void cambiarNumeros("Ese número ya no puede hablarle al asistente.", () => s.api(`${s.base}/assistant/channels/${quitando.id}`, "DELETE"))} />}
    {cancelando && <Confirmar titulo="¿Cancelar este envío?" detalle="Lo que falte por enviar ya no sale. No se puede deshacer." accion="Cancelar el envío" cerrar={() => setCancelando(null)}
      hacer={() => void cambiarEnvio(cancelando.id, "cancel")} />}
  </div>;
}
