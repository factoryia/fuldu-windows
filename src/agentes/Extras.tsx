// Lo demas de un agente: habilidades, archivos, memoria, datos, seguimientos y la prueba (VentanasDeAgente y ExtrasDeAgenteView).
import { useCallback, useEffect, useRef, useState } from "react";
import { Check, ChevronDown, ChevronUp, FileText, Pencil, StickyNote, Trash2, Upload } from "lucide-react";
import { Confirmar } from "../bandeja/comunes";
import { Campo, Cargando, Casilla, Falla, Pestanas, coincide, useApp, useServidor } from "../paginas/comun";

export interface Herramienta { key: string; label: string; description?: string; mandatory?: boolean; derived?: boolean; assigned: boolean; selectable?: boolean; removable?: boolean }
interface Herramientas { editable?: boolean; version?: string; tools: Herramienta[]; governanceMode?: string }

export function Habilidades({ ruta }: { ruta: string }) {
  const { puede } = useApp();
  const s = useServidor();
  const [h, setH] = useState<Herramientas | null>(null);
  const [busqueda, setBusqueda] = useState("");
  const [elegida, setElegida] = useState("");
  const [hecho, setHecho] = useState("");
  useEffect(() => { void s.hacer(async () => setH(await s.api(`${ruta}/tools`))); }, []);
  const visibles = (h?.tools ?? []).filter((t) => (t.assigned || t.selectable || t.mandatory) && (!busqueda || coincide(`${t.label} ${t.description ?? ""}`, busqueda)));
  const actual = visibles.find((t) => t.key === elegida) ?? visibles[0];
  const editable = h?.editable !== false && puede("PUT_HERRAMIENTAS_AGENTE") && !s.cargando;
  const cambiar = (k: string, si: boolean) => { setElegida(k); setHecho(""); void s.hacer(async () => {
    setH(await s.api(`${ruta}/tools`, "PATCH", { agregar: si ? [k] : [], quitar: si ? [] : [k], ...(h?.version ? { version: h.version } : {}) }));
    setHecho("Herramientas guardadas.");
  }); };

  return <>
    <input className="entrada" placeholder="Buscar habilidad" aria-label="Buscar habilidad" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
    <div className="habilidades">
      <div>{visibles.map((t) => <button key={t.key} className={"fila-menu" + (actual?.key === t.key ? " elegida" : "")} onClick={() => setElegida(t.key)}>
        <span className="crece">{t.label}</span>{t.assigned && <Check size={12} />}</button>)}</div>
      <section>
        {actual ? <>
          <h3>{actual.label}</h3><p>{actual.description}</p>
          {actual.mandatory || actual.derived ? <small>Siempre activa</small>
            : actual.assigned ? <button className="boton a-la-izquierda" disabled={!editable || actual.removable === false} onClick={() => cambiar(actual.key, false)}>Quitar</button>
            : <button className="boton principal a-la-izquierda" disabled={!editable || !actual.selectable} onClick={() => cambiar(actual.key, true)}>Añadir al agente</button>}
        </> : !h && !s.fallo ? <Cargando /> : <p>No hay habilidades para mostrar.</p>}
      </section>
    </div>
    {hecho && <small className="bien">{hecho}</small>}
    <Falla texto={s.fallo} />
    {h?.governanceMode && h.governanceMode !== "GOBERNADO" && <small>Ojo: tu negocio sigue en el modo anterior y este agente puede usar todo lo que el negocio tiene, esté marcado o no.</small>}
    <small>Subir habilidades propias todavía no se puede: falta construirlo en el servidor.</small>
  </>;
}

interface Documento { id: string; title: string; source: string; status: string; failureReason?: string; agentId?: string }

/** Lo que el agente usa para responder. Lo nuevo se crea y queda solo para el. */
function useConocimiento(agente: string) {
  const s = useServidor();
  const ruta = `${s.base}/knowledge`;
  const [docs, setDocs] = useState<Documento[] | null>(null);
  const [aviso, setAviso] = useState("");
  const cargar = useCallback(() => s.hacer(async () => setDocs((await s.api<Documento[]>(ruta)).filter((d) => !d.agentId || d.agentId === agente))), [s.api, ruta, agente]);
  useEffect(() => { void cargar(); }, [cargar]);
  const soloParaEste = async (hecho: string, crear: () => Promise<string>) => {
    setAviso("");
    const bien = await s.hacer(async () => {
      const id = await crear();
      try { await s.api(`${ruta}/${id}/agent`, "POST", { agentId: agente }); setAviso(hecho); }
      catch (e) { setAviso("Se guardó, pero quedó para todos los agentes."); throw e; }
    });
    await cargar();
    return bien;
  };
  return { s, ruta, docs, aviso, cargar, soloParaEste };
}

function Documentos({ c, notas }: { c: ReturnType<typeof useConocimiento>; notas: boolean }) {
  const { puede } = useApp();
  const [borrando, setBorrando] = useState<Documento | null>(null);
  const lista = c.docs?.filter((d) => (d.source === "NOTE") === notas && d.source !== "CONVERSATION");
  if (!lista) return c.s.fallo ? <Falla texto={c.s.fallo} /> : <Cargando />;
  return <div className="documentos">
    {!lista.length && <small>{notas ? "Todavía no recuerda nada aparte de sus instrucciones." : "Todavía no hay archivos."}</small>}
    {lista.map((d) => <div key={d.id} className="fila">
      {notas ? <StickyNote size={14} /> : <FileText size={14} />}
      <span className="crece columna-chica">{d.title}<small className={d.status === "FAILED" ? "rojo" : ""}>
        {d.status === "FAILED" ? d.failureReason ?? "No se pudo leer" : (d.agentId ? "Solo este agente" : "Todos los agentes") + (d.status === "INDEXED" ? "" : " · Procesando…")}</small></span>
      {/* Lo de todos los agentes no se borra desde uno. */}
      {d.agentId && puede("DELETE_CONOCIMIENTO") && <button className="icono" aria-label={`Borrar ${d.title}`} onClick={() => setBorrando(d)}><Trash2 size={12} /></button>}
    </div>)}
    {borrando && <Confirmar titulo={`¿Borrar «${borrando.title}»?`} detalle="El agente deja de usarlo. No se puede deshacer." accion="Borrar" cerrar={() => setBorrando(null)}
      hacer={async () => { await c.s.hacer(() => c.s.api(`${c.ruta}/${borrando.id}`, "DELETE")); await c.cargar(); }} />}
  </div>;
}

export function Archivos({ agente }: { agente: string }) {
  const { puede } = useApp();
  const c = useConocimiento(agente);
  const archivo = useRef<HTMLInputElement>(null);
  const subir = (f: File) => void c.soloParaEste("Archivo añadido.", async () => {
    const datos = new FormData();
    datos.append("file", f);
    return (await c.s.api<Documento>(`${c.ruta}/files`, "POST", datos, undefined, 120000)).id;
  });
  return <>
    <p>Lo que suba aquí lo usa este agente para responder: catálogo, precios, políticas. PDF, Word o texto.</p>
    <Documentos c={c} notas={false} />
    <button className="boton principal a-la-izquierda" disabled={c.s.cargando || !puede("POST_CONOCIMIENTO")} onClick={() => archivo.current?.click()}><Upload size={13} /> Subir archivo</button>
    <input ref={archivo} type="file" hidden accept=".pdf,.txt,.csv,.docx,.xlsx,.pptx,image/*" onChange={(e) => { const f = e.target.files?.[0]; if (f) subir(f); e.target.value = ""; }} />
    {c.aviso && <small>{c.aviso}</small>}<Falla texto={c.s.fallo} />
  </>;
}

export function Memoria({ agente }: { agente: string }) {
  const { puede } = useApp();
  const c = useConocimiento(agente);
  const [titulo, setTitulo] = useState("");
  const [texto, setTexto] = useState("");
  const recordar = async () => {
    const cuerpo = texto.trim();
    if (await c.soloParaEste("Lo va a recordar.", async () => (await c.s.api<Documento>(`${c.ruta}/notes`, "POST", { title: titulo.trim() || cuerpo.slice(0, 60), text: cuerpo })).id)) { setTitulo(""); setTexto(""); }
  };
  return <>
    <p>Cosas que debe recordar siempre. Ej.: «Los domingos no hay envíos».</p>
    <Documentos c={c} notas />
    <Campo titulo="Título (opcional)" valor={titulo} cambiar={setTitulo} />
    <Campo titulo="Lo que debe recordar" filas={3} valor={texto} cambiar={setTexto} />
    <button className="boton principal a-la-izquierda" disabled={!texto.trim() || c.s.cargando || !puede("POST_CONOCIMIENTO")} onClick={() => void recordar()}>Que lo recuerde</button>
    {c.aviso && <small>{c.aviso}</small>}<Falla texto={c.s.fallo} />
  </>;
}

interface Dato { fieldId: string; key: string; label: string; instructions?: string; required: boolean; enabled: boolean; followUpMessage?: string; clarificationMessage?: string }
interface Sugerido { key: string; label: string; instructions?: string; required?: boolean }
/** La clave como la guarda el servidor: minusculas, sin tildes y con guiones bajos. */
const clave = (nombre: string) => nombre.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().split(/[^a-z0-9]+/).filter(Boolean).join("_").replace(/^[^a-z]+/, "").slice(0, 48);

export function DatosDeAgente({ agente }: { agente: string }) {
  const { puede } = useApp();
  const s = useServidor();
  const ruta = `${s.base}/agents/${agente}/data-fields`;
  const [datos, setDatos] = useState<Dato[] | null>(null);
  const [sugeridos, setSugeridos] = useState<Sugerido[]>([]);
  const [editando, setEditando] = useState<Dato | null>(null);
  const [quitando, setQuitando] = useState<Dato | null>(null);
  const [nuevo, setNuevo] = useState({ nombre: "", instrucciones: "", obligatorio: true });

  useEffect(() => {
    void s.hacer(async () => setDatos((await s.api<{ fields: Dato[] }>(ruta)).fields));
    // Las sugerencias son un extra: si fallan, la lista se ve igual.
    s.api<{ suggestions?: Sugerido[] }>(`${s.base}/agents/data-fields`).then((r) => setSugeridos(r.suggestions ?? [])).catch(() => {});
  }, []);
  const cambiar = (metodo: string, sufijo: string, cuerpo?: unknown) => s.hacer(async () => setDatos((await s.api<{ fields: Dato[] }>(ruta + sufijo, metodo, cuerpo)).fields));
  const mover = (i: number, salto: number) => {
    const ids = datos!.map((d) => d.fieldId);
    [ids[i], ids[i + salto]] = [ids[i + salto], ids[i]];
    void cambiar("PUT", "/order", { fieldIds: ids });
  };
  if (!datos) return s.fallo ? <Falla texto={s.fallo} /> : <Cargando />;
  const libres = sugeridos.filter((x) => !datos.some((d) => d.key === x.key));
  const ed = (k: "label" | "instructions" | "followUpMessage" | "clarificationMessage") => ({ valor: editando![k] ?? "", cambiar: (v: string) => setEditando({ ...editando!, [k]: v }) });

  return <>
    <p>Lo que el agente le pide al cliente durante la conversación, en este orden.</p>
    {!datos.length && <small>Todavía no pide ningún dato.</small>}
    <div className="documentos">{datos.map((d, i) => editando?.fieldId === d.fieldId ? <div key={d.fieldId} className="lista">
      <Campo titulo="Nombre" guia="Ej.: Ciudad" {...ed("label")} />
      <Campo titulo="Cómo entenderlo" filas={2} guia="Ej.: solo la ciudad del envío" {...ed("instructions")} />
      <Campo titulo="Cómo lo pide si el cliente no contesta" guia="Ej.: ¿Me cuentas tu ciudad?" {...ed("followUpMessage")} />
      <Campo titulo="Cómo pide que lo aclare" guia="Ej.: ¿Me confirmas ese dato?" {...ed("clarificationMessage")} />
      <Casilla titulo="Obligatorio" puesta={editando.required} cambiar={(v) => setEditando({ ...editando, required: v })} />
      <Casilla titulo="Activo" puesta={editando.enabled} cambiar={(v) => setEditando({ ...editando, enabled: v })} />
      <div className="botones">
        <button className="boton principal" disabled={s.cargando || !editando.label.trim()} onClick={async () => {
          const { label, instructions, required, enabled, followUpMessage, clarificationMessage } = editando;
          if (await cambiar("PUT", `/${d.fieldId}`, { label, instructions: instructions ?? "", required, enabled, followUpMessage: followUpMessage ?? "", clarificationMessage: clarificationMessage ?? "" })) setEditando(null);
        }}>Guardar</button>
        <button className="boton" onClick={() => setEditando(null)}>Cancelar</button>
      </div>
    </div> : <div key={d.fieldId} className="fila">
      <span className="crece columna-chica"><b>{d.label}</b><small>{[d.required ? "Obligatorio" : "Opcional", !d.enabled && "Apagado"].filter(Boolean).join(" · ")}</small></span>
      {puede("PUT_CAMPOS_AGENTE") && <>
        <button className="icono" aria-label="Subir" disabled={i === 0 || s.cargando} onClick={() => mover(i, -1)}><ChevronUp size={13} /></button>
        <button className="icono" aria-label="Bajar" disabled={i === datos.length - 1 || s.cargando} onClick={() => mover(i, 1)}><ChevronDown size={13} /></button>
        <button className="icono" aria-label="Editar" onClick={() => setEditando(d)}><Pencil size={12} /></button>
      </>}
      {puede("DELETE_CAMPOS_AGENTE") && <button className="icono" aria-label="Quitar" onClick={() => setQuitando(d)}><Trash2 size={12} /></button>}
    </div>)}</div>
    {puede("POST_CAMPOS_AGENTE") && <>
      <b>Añadir un dato</b>
      {libres.length > 0 && <div className="botones">{libres.map((x) => <button key={x.key} className="pastilla" disabled={s.cargando}
        onClick={() => void cambiar("POST", "", { key: x.key, label: x.label, instructions: x.instructions ?? "", required: x.required ?? true })}>+ {x.label}</button>)}</div>}
      <Campo titulo="Nombre del dato" guia="Ej.: Ciudad" valor={nuevo.nombre} cambiar={(v) => setNuevo({ ...nuevo, nombre: v })} />
      <Campo titulo="Cómo entenderlo (opcional)" valor={nuevo.instrucciones} cambiar={(v) => setNuevo({ ...nuevo, instrucciones: v })} />
      <Casilla titulo="Obligatorio" puesta={nuevo.obligatorio} cambiar={(v) => setNuevo({ ...nuevo, obligatorio: v })} />
      <button className="boton principal a-la-izquierda" disabled={s.cargando || clave(nuevo.nombre).length < 2} onClick={async () => {
        if (await cambiar("POST", "", { key: clave(nuevo.nombre), label: nuevo.nombre, instructions: nuevo.instrucciones, required: nuevo.obligatorio })) setNuevo({ nombre: "", instrucciones: "", obligatorio: true });
      }}>Añadir</button>
    </>}
    <Falla texto={s.fallo} />
    {quitando && <Confirmar titulo={`¿Dejar de pedir “${quitando.label}”?`} detalle="El agente ya no lo preguntará." accion="Quitar" cerrar={() => setQuitando(null)} hacer={() => void cambiar("DELETE", `/${quitando.fieldId}`)} />}
  </>;
}

interface Seguimientos { followUp: string; followUpMessage?: string; farewell: string; farewellMessage?: string; completeMessage?: string }
const MODOS: [string, string][] = [["INHERIT", "Como el negocio"], ["ON", "Activo"], ["OFF", "Apagado"]];

export function SeguimientosDeAgente({ agente }: { agente: string }) {
  const { puede } = useApp();
  const s = useServidor();
  const ruta = `${s.base}/agents/${agente}/follow-ups`;
  const [guardados, setGuardados] = useState<Seguimientos | null>(null);
  const [b, setB] = useState<Seguimientos | null>(null);
  const [hecho, setHecho] = useState("");
  const recibir = (r: Seguimientos) => { setGuardados(r); setB(r); };
  useEffect(() => { void s.hacer(async () => recibir(await s.api(ruta))); }, []);
  if (!b) return s.fallo ? <Falla texto={s.fallo} /> : <Cargando />;
  const texto = (k: "followUpMessage" | "farewellMessage" | "completeMessage") => ({ valor: b[k] ?? "", cambiar: (v: string) => { setB({ ...b, [k]: v }); setHecho(""); } });
  return <>
    <div className="rotulo"><span>Si el cliente deja de contestar (un mensaje antes de cerrar)</span><Pestanas opciones={MODOS} elegida={b.followUp} elegir={(v) => setB({ ...b, followUp: v })} /></div>
    {b.followUp === "ON" && <Campo titulo="Mensaje" filas={2} guia="Ej.: ¿Sigues ahí? Con gusto te ayudo." {...texto("followUpMessage")} />}
    <div className="rotulo"><span>Despedida al cerrar</span><Pestanas opciones={MODOS} elegida={b.farewell} elegir={(v) => setB({ ...b, farewell: v })} /></div>
    {b.farewell === "ON" && <Campo titulo="Despedida" filas={2} guia="Ej.: Gracias por escribirnos." {...texto("farewellMessage")} />}
    <Campo titulo="Cuando ya tiene todos los datos (opcional)" filas={2} guia="Ej.: ¡Listo! Un asesor te confirma enseguida." {...texto("completeMessage")} />
    <button className="boton principal a-la-izquierda" disabled={s.cargando || !puede("PUT_SEGUIMIENTOS_AGENTE") || JSON.stringify(b) === JSON.stringify(guardados)}
      onClick={() => void s.hacer(async () => { recibir(await s.api(ruta, "PUT", { followUp: b.followUp, followUpMessage: b.followUpMessage ?? "", farewell: b.farewell, farewellMessage: b.farewellMessage ?? "", completeMessage: b.completeMessage ?? "" })); setHecho("Seguimientos guardados."); })}>Guardar seguimientos</button>
    {hecho && <small className="bien">{hecho}</small>}<Falla texto={s.fallo} />
  </>;
}

/** Probar lo guardado, como si se fuera un cliente. No le llega a nadie. */
export function VistaPrevia({ ruta, cambiado }: { ruta: string; cambiado: boolean }) {
  const { puede } = useApp();
  const s = useServidor();
  const [charla, setCharla] = useState<{ mio: boolean; texto: string }[]>([]);
  const [pregunta, setPregunta] = useState("");
  const fin = useRef<HTMLDivElement>(null);
  useEffect(() => { fin.current?.scrollIntoView({ block: "nearest" }); }, [charla.length]);
  const preguntar = async () => {
    const texto = pregunta.trim();
    if (!texto || s.cargando) return;
    setPregunta("");
    setCharla((c) => [...c, { mio: true, texto }]);
    await s.hacer(async () => {
      const { reply } = await s.api<{ reply: string }>(`${ruta}/preview`, "POST", { message: texto }, undefined, 120000);
      setCharla((c) => [...c, { mio: false, texto: reply }]);
    });
  };
  return <>
    <small className={cambiado ? "naranja-texto" : ""}>{cambiado ? "Hay cambios sin guardar: se prueba lo último que guardaste." : "Escribe como si fueras un cliente. Nada de esto se le envía a nadie."}</small>
    <div className="charla-prueba">{charla.map((t, i) => <div key={i} className={t.mio ? "burbuja mia" : "burbuja"}>{t.texto}</div>)}
      {s.cargando && <small>…</small>}<div ref={fin} /></div>
    <Falla texto={s.fallo} />
    <form onSubmit={(e) => { e.preventDefault(); void preguntar(); }}><div className="fila">
      <input className="entrada crece" aria-label="Mensaje de prueba" placeholder="Ej.: ¿Tienen envíos a Medellín?" value={pregunta} onChange={(e) => setPregunta(e.target.value)} />
      <button className="boton principal" disabled={s.cargando || !pregunta.trim() || !puede("PUT_AGENTES")}>Enviar</button></div></form>
  </>;
}
