// Un asistente personal (PersonalView e HistorialPersonalView).
import { useCallback, useEffect, useState } from "react";
import { ChevronRight, User } from "lucide-react";
import { Confirmar, LOGOS } from "../bandeja/comunes";
import { Campo, Cargando, Casilla, Falla, Pestanas, Selector, cuando, useApp, useServidor } from "../paginas/comun";
import { Aviso, useAviso } from "./comunes";
import { nombreDeConsulta, type DetallePersonal } from "./datos";

interface Preferencias { name: string; personality?: string; instructions?: string; tone?: string; interactionPreferences?: string; responseMode: string }
interface Consultas { revision: number; available: string[]; selected: string[] }

export function Personal({ id, dueno, volver }: { id: string; dueno: (id: string) => string; volver: () => void }) {
  const { cuenta, puede, bandeja } = useApp();
  const s = useServidor();
  const ruta = `${s.base}/personal-assistants/${id}`;
  const [detalle, setDetalle] = useState<DetallePersonal | null>(null);
  const [preferencias, setPreferencias] = useState<Preferencias | null>(null);
  const [guardadas, setGuardadas] = useState<Preferencias | null>(null);
  const [consultas, setConsultas] = useState<Consultas | null>(null);
  const [telefono, setTelefono] = useState("");
  const [linea, setLinea] = useState("");
  const [quitando, setQuitando] = useState(false);
  const [pestana, setPestana] = useState("configurar");
  const [aviso, setAviso] = useAviso();

  const leer = useCallback(async () => {
    await s.hacer(async () => {
      const d = await s.api<DetallePersonal>(ruta);
      setDetalle(d);
      if (d.assistant.ownerId === cuenta.userId) { const p = await s.api<Preferencias>(`${ruta}/preferences`); setPreferencias(p); setGuardadas(p); }
      setConsultas(await s.api<Consultas>(`${ruta}/tools`).catch(() => null));
    });
  }, [s.api, ruta, cuenta.userId]);
  useEffect(() => { void leer(); }, [leer]);

  /** Despues de cada cambio se vuelve a leer: cambia su revision. */
  const cambiar = async (donde: string, cuerpo: unknown, hecho: string) => {
    if (await s.hacer(() => s.api(ruta + donde, "PUT", cuerpo))) { setAviso(hecho); await leer(); }
    else await s.api<DetallePersonal>(ruta).then(setDetalle).catch(() => {});
  };

  const d = detalle;
  const mio = d?.assistant.ownerId === cuenta.userId;
  const nombre = preferencias?.name || (d ? `Asistente de ${dueno(d.assistant.ownerId)}` : "Asistente personal");
  const lineas = bandeja.canales.filter((c) => ["META", "YCLOUD"].includes(c.provider));
  const lineaElegida = linea || lineas[0]?.id || "";
  const detalleDeLinea = (c: { senderRef?: string; accountRef?: string }) => c.senderRef || c.accountRef || "";
  const encendido = d?.assistant.status === "ACTIVE";
  const conNumero = d?.binding?.status === "ACTIVE";
  const texto = (k: "name" | "personality" | "instructions" | "interactionPreferences") => ({ valor: preferencias?.[k] ?? "", cambiar: (v: string) => setPreferencias((p) => p && { ...p, [k]: v }) });

  return <div className="pagina">
    <header className="cabeza-agente">
      <button className="enlace" onClick={volver}>Agentes</button><ChevronRight size={12} />
      <span className="inicial"><User size={18} /></span>
      <span className="crece columna-chica"><b>{nombre}</b>{d && <small>{mio ? "Personal · tuyo" : `Personal · de ${dueno(d.assistant.ownerId)}`}</small>}</span>
      {d && <>
        <small>{encendido ? "Encendido" : conNumero ? "Apagado" : "Falta autorizar un número"}</small>
        <input type="checkbox" role="switch" className="interruptor" aria-label="Encendido" checked={encendido} disabled={s.cargando || (!encendido && !conNumero) || !puede("PUT_ASISTENTE_AJUSTES")}
          onChange={(e) => void cambiar("/status", { revision: d.assistant.revision, status: e.target.checked ? "ACTIVE" : "SUSPENDED" }, e.target.checked ? "Asistente encendido." : "Asistente apagado.")} />
      </>}
    </header>
    <div className="cuerpo">{!d ? (s.fallo ? <Falla texto={s.fallo} /> : <Cargando />) : <div className="columna angosta">
      {mio && <Pestanas opciones={[["configurar", "Configurar"], ["historial", "Historial"]]} elegida={pestana} elegir={setPestana} />}
      {mio && pestana === "historial" ? <Historial ruta={ruta} /> : <>
        <div className="rotulo"><b>Su WhatsApp</b><small>El número desde el que le vas a escribir, y la línea del negocio que lo recibe.</small>
          {d.binding && d.binding.status !== "REVOKED" ? <div className="fila">
            <img src={LOGOS.whatsapp} alt="" width={28} />
            <span className="crece columna-chica"><b className="copiable">{d.binding.phone}</b><small>{d.binding.status === "ACTIVE" ? "Autorizado" : "En pausa"}</small>
              {lineas.filter((c) => c.id === d.binding!.channelId).map((c) => <small key={c.id}>Escríbele a {detalleDeLinea(c)}</small>)}</span>
            <button className="boton" disabled={s.cargando || !puede("PUT_ASISTENTE_CANALES")}
              onClick={() => void cambiar("/binding/status", { revision: d.assistant.revision, status: d.binding!.status === "ACTIVE" ? "SUSPENDED" : "ACTIVE" }, "Listo.")}>{d.binding.status === "ACTIVE" ? "Pausar" : "Reactivar"}</button>
            <button className="boton" disabled={s.cargando || !puede("DELETE_ASISTENTE_CANALES")} onClick={() => setQuitando(true)}>Quitar</button>
          </div> : !lineas.length ? <small>Primero conecta un número de WhatsApp en Ajustes de la bandeja.</small> : <div className="fila">
            <input className="entrada corta" aria-label="Teléfono" placeholder="+57 300 000 0000" value={telefono} onChange={(e) => setTelefono(e.target.value)} />
            <Selector valor={lineaElegida} cambiar={setLinea} opciones={lineas.map((c) => [c.id, `Línea ${detalleDeLinea(c)}`])} />
            <button className="boton principal" disabled={s.cargando || telefono.replace(/\D/g, "").length < 10 || !lineaElegida || !puede("POST_ASISTENTE_CANALES")}
              onClick={() => void cambiar("/binding", { revision: d.assistant.revision, channelId: lineaElegida, phone: telefono }, "Número autorizado.")}>Autorizar número</button>
          </div>}
        </div>
        {!mio ? <p className="detalle">Su nombre e instrucciones son privados: solo los ve y cambia {dueno(d.assistant.ownerId)}.</p> : preferencias && <>
          <Campo titulo="Nombre" guia="Duu" {...texto("name")} />
          <Campo titulo="Personalidad" guia="Ej.: Amable, directo, con buen humor" {...texto("personality")} />
          <Campo titulo="Instrucciones" ayuda="Solo tú las ves." filas={7} guia="Ej.: Cada mañana quiero saber qué clientes esperan respuesta…" {...texto("instructions")} />
          <Campo titulo="Cómo prefieres que te hable" guia="Ej.: Corto y con listas" {...texto("interactionPreferences")} />
          <div className="botones final"><button className="boton principal" disabled={s.cargando || !preferencias.name.trim() || JSON.stringify(preferencias) === JSON.stringify(guardadas)}
            onClick={() => void cambiar("/preferences", { revision: d.assistant.revision, preferences: { name: preferencias.name, personality: preferencias.personality ?? "", instructions: preferencias.instructions ?? "",
              tone: preferencias.tone ?? "", interactionPreferences: preferencias.interactionPreferences ?? "", responseMode: preferencias.responseMode } }, "Cambios guardados.")}>Guardar cambios</button></div>
        </>}
        {!!consultas?.available.length && <div className="lista"><b>Qué puede consultar</b>
          {[...consultas.available].sort().map((k) => <Casilla key={k} titulo={nombreDeConsulta(k)} puesta={consultas.selected.includes(k)} deshabilitado={s.cargando || (!mio && !puede("PUT_ASISTENTE_AJUSTES"))}
            cambiar={(v) => void cambiar("/tools", { revision: consultas.revision, keys: v ? [...consultas.selected, k] : consultas.selected.filter((x) => x !== k) }, "Listo.")} />)}
        </div>}
      </>}
      <Falla texto={s.fallo} />
    </div>}</div>
    {quitando && d && <Confirmar titulo="¿Quitar este número?" detalle="El asistente dejará de contestarle." accion="Quitar" cerrar={() => setQuitando(false)}
      hacer={() => void cambiar("/binding/status", { revision: d.assistant.revision, status: "REVOKED" }, "Número quitado.")} />}
    <Aviso texto={aviso} cerrar={() => setAviso(null)} />
  </div>;
}

interface Mensaje { id: string; role: string; content?: string; transcript?: string; mediaType?: string; createdAt: string }
const ESTADOS: Record<string, string> = { QUEUED: "Pendiente de procesamiento", RUNNING: "Procesando solicitud", SENDING: "Enviando respuesta", ACCEPTED: "Aceptada por el proveedor", FAILED: "No se pudo completar", DENIED: "Acceso denegado", UNCERTAIN: "Revisa en WhatsApp si se envió" };

/** Es privado: solo lo ve su dueño, y no se guarda en el equipo. */
function Historial({ ruta }: { ruta: string }) {
  const s = useServidor();
  const [h, setH] = useState<{ conversaciones: { id: string; createdAt: string }[]; confirmaciones: { id: string; tool: string; exactContent: string; expiresAt: string }[]; actividad: { id: string; status: string; receivedAt: string }[] } | null>(null);
  const [elegida, setElegida] = useState<string | null>(null);
  const [mensajes, setMensajes] = useState<Mensaje[]>([]);
  const pagina = async <T,>(r: string) => (await s.api<{ items: T[] }>(`${ruta}/${r}?limit=30`)).items;
  useEffect(() => { void s.hacer(async () => setH({ conversaciones: await pagina("conversations"), confirmaciones: await pagina("confirmations"), actividad: await pagina("executions") })); }, []);
  async function abrir(id: string) {
    if (elegida === id) return setElegida(null);
    setMensajes([]); setElegida(id);
    // Llegan del mas nuevo al mas viejo; se muestran como una charla.
    await s.hacer(async () => setMensajes((await pagina<Mensaje>(`conversations/${id}/messages`)).sort((a, b) => a.createdAt.localeCompare(b.createdAt))));
  }
  if (!h) return s.fallo ? <Falla texto={s.fallo} /> : <Cargando />;
  return <>
    {h.confirmaciones.length > 0 && <div className="lista"><b>Esperan tu confirmación</b><small>Se confirman respondiéndole al asistente por WhatsApp.</small>
      {h.confirmaciones.map((c) => <div key={c.id} className="tarjeta columna-chica"><b>{nombreDeConsulta(c.tool)}</b><span className="copiable">{c.exactContent}</span><small>Vence {cuando(c.expiresAt)}</small></div>)}</div>}
    <div className="lista"><b>Conversaciones</b>
      {!h.conversaciones.length && <small>Todavía no has conversado con tu asistente.</small>}
      {h.conversaciones.map((c) => <div key={c.id} className="lista">
        <button className="fila-menu" aria-expanded={elegida === c.id} onClick={() => void abrir(c.id)}><span className="crece">Conversación del {cuando(c.createdAt)}</span><ChevronRight size={13} /></button>
        {elegida === c.id && <div className="charla-prueba">{mensajes.map((m) => <div key={m.id} className={m.role === "USER" ? "burbuja mia" : "burbuja"}>
          {m.mediaType?.startsWith("audio/") && <small>Nota de voz<br /></small>}{m.content || m.transcript}</div>)}</div>}
      </div>)}
    </div>
    <div className="lista"><b>Actividad reciente</b>{!h.actividad.length && <small>Sin actividad.</small>}
      {h.actividad.map((e) => <div key={e.id} className="fila"><span className="crece">{ESTADOS[e.status] ?? "Estado no disponible"}</span><small>{cuando(e.receivedAt)}</small></div>)}</div>
    <Falla texto={s.fallo} />
  </>;
}
