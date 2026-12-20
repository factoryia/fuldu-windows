// Configurar y probar un agente de la empresa. Con el id vacio es uno nuevo (AgenteView.swift).
import { useEffect, useRef, useState } from "react";
import { ArrowUp, Brain, CheckCircle2, ChevronRight, Clock, Globe, List, MoreHorizontal, Package, Pencil, Play, Upload } from "lucide-react";
import { Confirmar, Desplegable, LOGOS, Opciones, Ventana } from "../bandeja/comunes";
import { Campo, Cargando, Casilla, Falla, Pestanas, useApp, useServidor } from "../paginas/comun";
import { Aviso, CARAS, Mascota, caraSegun, useAviso } from "./comunes";
import { FICHA, fichaDe, type Agente, type Ficha } from "./datos";
import { Archivos, DatosDeAgente, Habilidades, Memoria, VistaPrevia, type Herramienta } from "./Extras";
import { Automatizaciones } from "./Automatizaciones";

const TONOS: [string, string, string][] = [
  ["CERCANO", "Cercano", "¡Hola! Claro que sí, te lo miro ahora mismo y te cuento."],
  ["PROFESIONAL", "Profesional", "Buenas tardes. Con gusto reviso su solicitud y le confirmo enseguida."],
  ["BREVE", "Breve", "Sí, tenemos. 18.000 la libra."],
  ["DETALLADO", "Detallado", "Sí, lo tenemos. Cuesta 18.000 la libra y el envío es gratis desde 50.000."],
];
const CANALES: [string, string, string, string?][] = [["", "Todos", "Donde te escriban"], ["META", "WhatsApp", "Tus números", "whatsapp"], ["INSTAGRAM", "Instagram", "Tus mensajes", "instagram"], ["FACEBOOK", "Messenger", "Tu página", "messenger"]];

export function PantallaDeAgente({ id, agentes, ficha: borrador, abrirYa, volver, poner, recargar, irA, verTodos }: {
  id: string; agentes: Agente[] | null; ficha?: Ficha; abrirYa?: string; volver: () => void; poner: (a: Agente) => void;
  recargar: () => Promise<void>; irA: (id: string, abrir?: string) => void; verTodos: () => void;
}) {
  const { puede } = useApp();
  const s = useServidor();
  const ruta = `${s.base}/agents/${id}`;
  const nuevo = !id;
  const actual = agentes?.find((a) => a.id === id);
  const [ficha, setFicha] = useState<Ficha>(borrador ?? (actual ? fichaDe(actual) : FICHA));
  const guardada = useRef<Ficha>(actual ? fichaDe(actual) : FICHA);
  const [ventana, setVentana] = useState<string | null>(abrirYa ?? null);
  const [mascota, setMascota] = useState(nuevo ? null : localStorage.getItem(`mascota.${id}`));
  const [escogiendo, setEscogiendo] = useState<{ x: number; y: number } | null>(null);
  const [pedido, setPedido] = useState("");
  const [anterior, setAnterior] = useState<Ficha | null>(null);
  const [redactando, setRedactando] = useState(false);
  const [confirmar, setConfirmar] = useState<"solo" | "encender" | "borrar" | null>(null);
  const [herramientas, setHerramientas] = useState<Herramienta[] | null>(null);
  const [aviso, setAviso] = useAviso();

  const releerHerramientas = () => { if (!nuevo && puede("GET_HERRAMIENTAS_AGENTE")) s.api<{ tools: Herramienta[] }>(`${ruta}/tools`).then((r) => setHerramientas(r.tools)).catch(() => {}); };
  useEffect(releerHerramientas, []);
  // Lo que llega despues no pisa lo que se esta escribiendo.
  useEffect(() => {
    if (!actual) return;
    const fresca = fichaDe(actual);
    setFicha((f) => JSON.stringify(f) === JSON.stringify(guardada.current) ? fresca : f);
    guardada.current = fresca;
  }, [actual]);
  useEffect(() => { if (s.fallo) { setAviso(s.fallo); s.setFallo(null); } }, [s.fallo]);

  const cambiado = nuevo || JSON.stringify(ficha) !== JSON.stringify(guardada.current);
  // Sin permiso de ver los agentes llegan sin instrucciones: guardar las borraria.
  const puedeGuardar = puede("GET_AGENTES") && puede(nuevo ? "POST_AGENTES" : "PUT_AGENTES");
  const listo = puedeGuardar && cambiado && !s.cargando && !!ficha.name.trim();
  const pon = <K extends keyof Ficha>(k: K) => (v: Ficha[K]) => setFicha((f) => ({ ...f, [k]: v }));

  async function guardar(abrir?: string) {
    await s.hacer(async () => {
      const a = await s.api<Agente>(nuevo ? `${s.base}/agents` : ruta, nuevo ? "POST" : "PUT", { ...ficha, name: ficha.name.trim() });
      poner(a);
      if (nuevo) { if (mascota) localStorage.setItem(`mascota.${a.id}`, mascota); irA(a.id, abrir); }
      else { guardada.current = fichaDe(a); setFicha(fichaDe(a)); setAviso("Cambios guardados."); }
    });
  }
  /** Con un agente nuevo, primero hay que crearlo: lo de adentro cuelga de el. */
  function abrir(cual: string) {
    if (!nuevo) return setVentana(cual);
    if (!ficha.name.trim()) setAviso("Ponle un nombre al agente primero.");
    // Crearlo asi lo pone a contestar: eso se decide con el boton «Crear».
    else if (ficha.autoReply) setAviso("Está en «Responde solo»: dale a «Crear» y después abre esto.");
    else if (listo) void guardar(cual);
    else setAviso("No tienes permiso para crear agentes.");
  }
  const encender = async (si: boolean) => { await s.hacer(async () => poner(await s.api<Agente>(`${ruta}/${si ? "enable" : "disable"}`, "POST"))); };
  const recepcion = async (si: boolean) => {
    // Solo uno puede ser la recepcion.
    if (await s.hacer(async () => poner(await s.api<Agente>(`${ruta}/recepcion`, si ? "POST" : "DELETE"))) && si) await recargar();
  };

  async function redactar() {
    const texto = pedido.trim();
    if (redactando || !puede("POST_AGENTES") || texto.length < (nuevo ? 10 : 5)) return;
    const antes = ficha;
    // Para cambiar uno que ya existe, la IA necesita saber como esta.
    const descripcion = !antes.instructions ? texto : `Este es un agente que ya existe.\nNombre: ${antes.name}\nQué hace: ${antes.role}\nTemas: ${antes.topics}\nInstrucciones actuales:\n${antes.instructions}\n\nAplica este cambio y conserva todo lo demás: ${texto}`;
    const solo = "\n\nIMPORTANTE: escribe únicamente sobre lo que cuento aquí. No agregues temas, servicios, módulos ni acciones que yo no haya mencionado, aunque aparezcan como disponibles.";
    setRedactando(true);
    await s.hacer(async () => {
      const b = await s.api<{ name?: string; role?: string; topics?: string; tone?: string; instructions?: string }>(`${s.base}/agents/draft`, "POST",
        // Las herramientas van siempre: sin la lista el servidor supone todas las del negocio.
        { description: descripcion + solo, tools: herramientas?.filter((h) => h.assigned).map((h) => h.key) ?? [], ...(antes.channel ? { channel: antes.channel } : {}) }, undefined, 120000);
      setFicha({ ...antes, name: antes.name || (b.name ?? ""), role: b.role ?? "", topics: b.topics ?? "", tone: b.tone ?? "CERCANO", instructions: b.instructions ?? "" });
      setAnterior(antes);
      setPedido("");
    });
    setRedactando(false);
  }

  const cara = mascota ?? caraSegun(ficha.name, ficha.role);
  const habilidades = herramientas?.filter((h) => h.assigned).length;
  const anadido = (titulo: string, Icono: typeof Package, cual: string, permiso: string) =>
    <button className="boton" disabled={!puede(permiso)} onClick={() => abrir(cual)}><Icono size={13} /> {titulo}</button>;

  return <div className="pagina">
    <header className="cabeza-agente">
      <button className="enlace" onClick={volver}>Agentes</button><ChevronRight size={12} />
      <b className="crece">{ficha.name || "Agente sin nombre"}</b>
      {!nuevo && cambiado && <small>Sin guardar</small>}
      <button className="boton principal" disabled={!listo} onClick={() => void guardar()}>{s.cargando ? "Guardando…" : nuevo ? "Crear" : "Guardar"}</button>
      <button className="boton" onClick={() => setVentana("Automatizaciones")}><Clock size={13} /> Automatizaciones</button>
      <button className="boton" disabled={nuevo} onClick={() => setVentana("Vista previa")}><Play size={13} /> Vista previa</button>
      {actual && <>
        <input type="checkbox" role="switch" className="interruptor" aria-label="Activo" title={actual.enabled ? "Activo: clic para apagarlo" : "Apagado: clic para encenderlo"}
          checked={actual.enabled} disabled={!puede("PUT_AGENTES")} onChange={(e) => e.target.checked && actual.autoReply ? setConfirmar("encender") : void encender(e.target.checked)} />
        <Desplegable titulo="Más opciones" opciones={puede("DELETE_AGENTES") ? [{ texto: "Eliminar…", peligro: true, hacer: () => setConfirmar("borrar") }] : ["No tienes permiso para eliminarlo"]}><MoreHorizontal size={15} /></Desplegable>
      </>}
    </header>
    <div className="cuerpo">
      {!nuevo && !actual ? (agentes ? <p className="nada">Ese agente ya no está.</p> : <Cargando />) : <div className="columna angosta formulario-agente">
        <button className="escoger-mascota" title="Cambiar la mascota" aria-label="Cambiar la mascota" onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); setEscogiendo({ x: r.left, y: r.bottom + 4 }); }}>
          <Mascota cara={cara} alto={84} /><Pencil size={11} /></button>
        <input className="titulo-agente" aria-label="Nombre del agente" placeholder="Nombre del agente" value={ficha.name} onChange={(e) => pon("name")(e.target.value)} />
        <form className="caja pedir-ia" onSubmit={(e) => { e.preventDefault(); void redactar(); }}>
          <textarea rows={1} aria-label="Cuéntale a la IA" placeholder={nuevo ? "Cuéntale qué quieres que haga y lo armo…" : "Pídele un cambio: «que no ofrezca descuentos»…"} value={pedido}
            onChange={(e) => setPedido(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void redactar(); } }} />
          <button aria-label="Armar con IA" disabled={redactando || pedido.trim().length < (nuevo ? 10 : 5) || !puede("POST_AGENTES")}>{redactando ? "…" : <ArrowUp size={14} />}</button>
        </form>
        {anterior && <small>Listo, revísalo abajo y guarda. <button className="enlace" onClick={() => { setFicha(anterior); setAnterior(null); }}>Deshacer</button></small>}

        <div className="rotulo"><span>Canales</span><div className="opciones">{CANALES.map(([v, t, d, logo]) =>
          <button key={v} className={"opcion canal" + (ficha.channel === v ? " elegida" : "")} aria-pressed={ficha.channel === v} onClick={() => pon("channel")(v)}>
            <span className="fila">{logo ? <img className="logo-menu" src={LOGOS[logo]} alt="" /> : <Globe size={17} strokeWidth={1.5} />}<span className="crece" />{ficha.channel === v && <CheckCircle2 size={14} />}</span>
            <b>{t}</b><small>{d}</small>
          </button>)}</div></div>

        <div className="botones">
          {anadido(`Habilidades${habilidades === undefined ? "" : ` · ${habilidades}`}`, Package, "Habilidades", "GET_HERRAMIENTAS_AGENTE")}
          {anadido("Subir archivos", Upload, "Archivos", "GET_CONOCIMIENTO")}
          {anadido("Memoria", Brain, "Memoria", "GET_CONOCIMIENTO")}
          {anadido("Datos que pide", List, "Datos que pide", "GET_CAMPOS_AGENTE")}
        </div>
        {nuevo && <small>Al abrir cualquiera, el agente se crea y sigues ahí.</small>}

        <Campo titulo="Instrucciones" filas={11} guia="Dale instrucciones a tu agente sobre cómo actuar" valor={ficha.instructions} cambiar={pon("instructions")} />
        <div className="rotulo"><span>Cómo responde</span>
          {([[false, "Solo sugiere", "Deja la respuesta lista; una persona la revisa y la envía."], [true, "Responde solo", "Contesta a los clientes sin que nadie revise."]] as const).map(([v, t, d]) =>
            <label key={t} className={"modo" + (ficha.autoReply === v ? " elegido" : "")}>
              <input type="radio" name="modo" checked={ficha.autoReply === v} onChange={() => v ? setConfirmar("solo") : pon("autoReply")(false)} />
              <span className="columna-chica"><b>{t}</b><small>{d}</small></span></label>)}
        </div>
        <Campo titulo="Qué hace" guia="Ej.: Vende y resuelve dudas de productos" valor={ficha.role} cambiar={pon("role")} />
        <Campo titulo="Temas que atiende" ayuda="Sirve para escoger quién contesta cuando hay varios agentes." guia="Ej.: precios, pedidos, envíos" valor={ficha.topics} cambiar={pon("topics")} />
        <div className="rotulo"><span>Tono</span><Pestanas opciones={TONOS.map((t) => [t[0], t[1]] as [string, string])} elegida={ficha.tone} elegir={pon("tone")} />
          <small>“{TONOS.find((t) => t[0] === ficha.tone)?.[2]}”</small></div>
        {actual && <Casilla titulo="Recibe los saludos" detalle="Atiende lo primero que llega y lo que no es de otro agente." puesta={actual.reception} deshabilitado={!puede("PUT_AGENTES")} cambiar={(v) => void recepcion(v)} />}
      </div>}
    </div>

    {escogiendo && <Opciones {...escogiendo} cerrar={() => setEscogiendo(null)} opciones={[
      ...Object.entries(CARAS).map(([k, [, t]]) => ({ texto: <><Mascota cara={k} alto={28} /> {t}</>, marcada: k === cara, hacer: () => { setMascota(k); if (id) localStorage.setItem(`mascota.${id}`, k); } })),
      ...(mascota ? ["-" as const, { texto: "Que se escoja sola", hacer: () => { setMascota(null); if (id) localStorage.removeItem(`mascota.${id}`); } }] : []),
    ]} />}
    {ventana && <Ventana titulo={ventana} cerrar={() => { setVentana(null); releerHerramientas(); }}>
      {ventana === "Habilidades" ? <Habilidades ruta={ruta} />
        : ventana === "Archivos" ? <Archivos agente={id} />
        : ventana === "Memoria" ? <Memoria agente={id} />
        : ventana === "Datos que pide" ? <DatosDeAgente agente={id} />
        : ventana === "Vista previa" ? <VistaPrevia ruta={ruta} cambiado={cambiado} />
        : <Automatizaciones agente={nuevo ? undefined : id} agenteNuevo={nuevo} elegirAgente={verTodos} />}
    </Ventana>}
    {confirmar === "solo" && <Confirmar titulo="¿Dejar que responda solo?" detalle="Al guardar, contestará a tus clientes sin que nadie revise la respuesta." accion="Sí, responder solo" cerrar={() => setConfirmar(null)} hacer={() => pon("autoReply")(true)} />}
    {confirmar === "encender" && <Confirmar titulo="¿Encender este agente?" detalle="Está en “Responde solo”: empezará a contestar a tus clientes." accion="Encender" cerrar={() => setConfirmar(null)} hacer={() => void encender(true)} />}
    {confirmar === "borrar" && <Confirmar titulo="¿Eliminar este agente?" detalle="Se pierden sus instrucciones. No se puede deshacer." accion="Eliminar" cerrar={() => setConfirmar(null)}
      hacer={async () => { if (await s.hacer(() => s.api(ruta, "DELETE"))) volver(); }} />}
    <Aviso texto={aviso} cerrar={() => setAviso(null)} />
  </div>;
}
