// Los canales: una casilla por red y todo lo suyo en un modal (Fuldu/Canales).
import { useCallback, useEffect, useState } from "react";
import { ExternalLink, Globe, MoreHorizontal, Plus, RefreshCw, Sparkles, Trash2 } from "lucide-react";
import { Confirmar, Desplegable, LOGOS, Ventana, abrirFuera } from "../bandeja/comunes";
import { Campo, Cargando, Casilla, Falla, Nada, Pagina, Pestanas, Selector, coincide, cuando, useApp, useServidor } from "../paginas/comun";
import { conSonido, ponerSonido } from "../bandeja/local";
import { Fallo } from "../api";
import { abrirMeta, urlDeMeta, type AjustesDeMeta, type Retorno } from "./meta";
import { REDES, type Comentario, type Cuenta, type Numero, type Plantilla, type Publicacion, type Red, type Uso } from "./datos";


const Logo = ({ red, lado = 28 }: { red: Red; lado?: number }) =>
  LOGOS[REDES[red].logo] ? <img src={LOGOS[REDES[red].logo]} alt="" width={lado} height={lado} /> : <Globe size={lado - 4} />;

export function Canales() {
  const { puede, bandeja, ir } = useApp();
  const s = useServidor();
  const [cuentas, setCuentas] = useState<Cuenta[] | null>(null);
  const [abierta, setAbierta] = useState<Red | null>(null);
  const [sonido, setSonido] = useState(conSonido);
  const leer = useCallback(() => s.hacer(async () => { setCuentas(await s.api(`${s.base}/channels`)); bandeja.recargarCanales(); }), [s.api, s.base, bandeja.recargarCanales]);
  // Al volver del navegador, donde se conecta, se ve lo nuevo.
  useEffect(() => { void leer(); addEventListener("focus", leer); return () => removeEventListener("focus", leer); }, [leer]);
  const de = (r: Red) => (cuentas ?? []).filter((c) => REDES[r].proveedores.includes(c.provider));
  const redes = (Object.keys(REDES) as Red[]).filter((r) => r !== "web" || de(r).length > 0);

  return <Pagina titulo="Canales" fallo={s.fallo}
    acciones={<><button className="boton" onClick={() => ir("bandeja")}>Volver a la bandeja</button></>}>
    {!cuentas ? <Cargando /> : <div className="casillas">{redes.map((r) => {
      const suyas = de(r);
      const vencido = suyas.some((c) => c.tokenVencido);
      return <button key={r} className="tarjeta casilla-canal" onClick={() => setAbierta(r)}>
        <Logo red={r} lado={38} /><b>{REDES[r].titulo}</b>
        <span className={"estado" + (vencido ? " mal" : suyas.length ? " bien" : "")}>{vencido ? "Reconectar" : suyas.length ? suyas.length === 1 ? "Conectado" : `${suyas.length} cuentas` : "Conectar"}</span>
      </button>;
    })}</div>}
    <Casilla titulo="Sonido al llegar un mensaje" puesta={sonido} cambiar={(v) => { ponerSonido(v); setSonido(v); }} />
    {abierta && <VentanaDeCanal red={abierta} cuentas={de(abierta)} releer={leer} cerrar={() => setAbierta(null)} puede={puede} />}
  </Pagina>;
}

function VentanaDeCanal({ red, cuentas, releer, cerrar, puede }: { red: Red; cuentas: Cuenta[]; releer: () => Promise<boolean>; cerrar: () => void; puede: (p: string) => boolean }) {
  const [pestana, setPestana] = useState("cuentas");
  return <Ventana titulo={REDES[red].titulo} cerrar={cerrar} ancha>
    {REDES[red].pestanas.length > 1 && <Pestanas opciones={REDES[red].pestanas} elegida={pestana} elegir={setPestana} />}
    {pestana === "plantillas" ? <Plantillas /> : pestana === "publicaciones" ? <Publicaciones red={red} />
      : <Cuentas red={red} cuentas={cuentas} releer={releer} puede={puede} />}
  </Ventana>;
}

function Cuentas({ red, cuentas, releer, puede }: { red: Red; cuentas: Cuenta[]; releer: () => Promise<boolean>; puede: (p: string) => boolean }) {
  const { ir } = useApp();
  const s = useServidor();
  const [numeros, setNumeros] = useState<Numero[]>([]);
  const [libres, setLibres] = useState<Numero[]>([]);
  const [uso, setUso] = useState<Uso | null>(null);
  const [encender, setEncender] = useState<Cuenta | null>(null);
  const [soltar, setSoltar] = useState<Cuenta | null>(null);
  const [ycloud, setYCloud] = useState(false);
  const [creando, setCreando] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  const [conectando, setConectando] = useState(false);
  const whatsapp = red === "whatsapp";

  const leerNumeros = useCallback(async () => {
    if (!whatsapp) return;
    // Sin cuenta de Meta vinculada no hay numeros: queda vacio sin avisar.
    setNumeros(await s.api<Numero[]>(`${s.base}/channels/meta/numbers`).catch(() => []));
    setLibres((await s.api<Numero[]>(`${s.base}/channels/meta/numbers/candidates`).catch(() => [] as Numero[])).filter((n) => !n.channelId));
    setUso(await s.api<Uso>(`${s.base}/whatsapp/uso`).catch(() => null));
  }, [s.api, s.base, whatsapp]);
  useEffect(() => { void leerNumeros(); }, [leerNumeros]);

  const enviar = async (metodo: string, ruta: string, cuerpo?: unknown) => {
    if (await s.hacer(() => s.api(s.base + ruta, metodo, cuerpo))) { await releer(); await leerNumeros(); }
  };
  /** Abre la ventana de Meta, y con lo que devuelve conecta lo que se haya elegido alli. */
  const conMeta = async (ruta: string, extras: Record<string, unknown> | undefined, terminar: (r: Retorno) => Promise<void>) => {
    if (conectando) return;
    setConectando(true); setAviso(null); s.setFallo(null);
    try {
      const url = urlDeMeta(await s.api<AjustesDeMeta>(`${s.base}${ruta}`), extras);
      if (!url) return setAviso("Falta configurar la app de Meta en el servidor.");
      const r = await abrirMeta(url);
      if (!r) return setAviso("Se cerró la ventana de Meta antes de terminar.");
      await terminar(r);
    } catch (e) {
      const f = e instanceof Fallo ? e : null;
      setAviso(f && [400, 502].includes(f.estado) && !f.codigo.startsWith("meta_")
        ? "Meta no aceptó la conexión. Casi siempre es porque el permiso caducó: inténtalo otra vez sin hacer pausas."
        : e instanceof Error ? e.message : "No se pudo conectar con Meta.");
    } finally { setConectando(false); }
  };
  const conectarWhatsApp = (coexistencia: boolean) => conMeta("/channels/meta/setup",
    { setup: {}, sessionInfoVersion: "3", ...(coexistencia && { featureType: "whatsapp_business_app_onboarding" }) }, async (r) => {
      try {
        await s.api(`${s.base}/channels/meta`, "POST", { code: r.codigo, wabaId: r.wabaId ?? null, phoneNumberId: r.phoneNumberId ?? null, coexistence: coexistencia });
      } catch (e) {
        if (!(e instanceof Fallo && e.codigo === "meta_number_ambiguous")) throw e;
        setAviso("La cuenta quedó vinculada. Elige abajo el número que quieres conectar.");
        await releer(); return leerNumeros();
      }
      setAviso("Listo: tu WhatsApp quedó conectado.");
      await releer(); await leerNumeros();
    });
  const conectarRedes = () => conMeta("/channels/meta/social/setup", undefined, async (r) => {
    const hechas = await s.api<{ provider: string }[]>(`${s.base}/channels/meta/social`, "POST", { code: r.codigo });
    const nombres = [...new Set(hechas.map((c) => c.provider === "INSTAGRAM" ? "Instagram" : "Messenger"))].sort();
    setAviso(nombres.length ? `Conectado: ${nombres.join(" y ")}.` : "No quedó ninguna cuenta conectada.");
    await releer();
  });
  const nombre = (c: Cuenta) => numeros.find((n) => n.channelId === c.id)?.displayNumber || c.senderRef || c.accountRef || c.name || REDES[red].titulo;

  return <>
    <div className="lista">
      {!cuentas.length && !libres.length && <Nada>Todavía no hay ninguna conectada.</Nada>}
      {cuentas.map((c) => <div key={c.id} className="fila renglon">
        <Logo red={red} />
        <span className="crece columna-chica"><b>{nombre(c)}</b><small>{c.tokenVencido ? "Permiso vencido" : c.diasParaVencer != null && c.diasParaVencer <= 10 ? `Vence en ${c.diasParaVencer} días` : numeros.find((n) => n.channelId === c.id)?.verifiedName ?? "Conectado"}</small></span>
        {red !== "correo" && <label className="fila"><small><Sparkles size={11} /> Agente</small>
          <input type="checkbox" role="switch" className="interruptor" aria-label={`El agente responde en ${nombre(c)}`} checked={c.agentEnabled ?? false} disabled={!puede("PUT_CANALES") || s.cargando}
            onChange={(e) => e.target.checked ? setEncender(c) : void enviar("PUT", `/channels/${c.id}/agent`, { enabled: false })} /></label>}
        {puede("DELETE_CANALES") && <Desplegable titulo={`Opciones de ${nombre(c)}`} opciones={[{ texto: "Desconectar…", peligro: true, hacer: () => setSoltar(c) }]}><MoreHorizontal size={15} /></Desplegable>}
      </div>)}
      {libres.map((n) => <div key={n.phoneNumberId} className="fila renglon">
        <span className="apagado"><Logo red={red} /></span><span className="crece columna-chica"><b>{n.displayNumber || n.phoneNumberId}</b><small>Sin conectar</small></span>
        {puede("POST_CANALES") && <Desplegable className="pastilla" titulo="Conectar" opciones={[
          { texto: "Sigue en el celular (coexistencia)", hacer: () => void enviar("POST", "/channels/meta/numbers", { phoneNumberId: n.phoneNumberId, coexistence: true }) },
          { texto: "Solo por la API", hacer: () => void enviar("POST", "/channels/meta/numbers", { phoneNumberId: n.phoneNumberId, coexistence: false }) },
        ]}>Conectar</Desplegable>}
      </div>)}
    </div>

    {whatsapp && !!uso?.canales.length && uso.canales.map((u) => <div key={u.channelId} className="tarjeta columna-chica">
      <small>{u.numero} · gratis este mes</small>
      <b>{u.respuestas} de {uso.gratisPorMes}</b>
      <span className="medidor"><i style={{ width: `${Math.min(100, (u.respuestas / Math.max(1, uso.gratisPorMes)) * 100)}%` }} /></span>
      {u.faltaDePagoDesde && <small className="rojo">Meta rechazó un envío: falta método de pago.</small>}
    </div>)}

    <Falla texto={s.fallo} />
    {aviso && <p className="aviso-meta">{aviso}</p>}
    {puede("POST_CANALES") && <div className="botones">
      {red === "correo" ? <button className="boton principal" onClick={() => ir("complementos")}><Plus size={13} /> Conectar correo</button>
        : whatsapp ? <button className="boton principal" disabled={conectando} onClick={() => { setAviso(null); setCreando(true); }}><Plus size={13} /> {conectando ? "Conectando…" : "Crear canal"}</button>
        : red !== "web" && <button className="boton principal" disabled={conectando} onClick={() => void conectarRedes()}>{conectando ? "Conectando…" : "Conectar con Meta"} <ExternalLink size={12} /></button>}
    </div>}
    {creando && <CrearCanal cerrar={() => setCreando(false)} elegir={(co) => { setCreando(false); void conectarWhatsApp(co); }} ycloud={() => { setCreando(false); setYCloud(true); }} />}

    {encender && <Confirmar titulo="¿Encender el agente?" detalle="Contestará solo a quien escriba aquí." accion="Encender" cerrar={() => setEncender(null)}
      hacer={() => void enviar("PUT", `/channels/${encender.id}/agent`, { enabled: true })} />}
    {soltar && <Confirmar titulo="¿Desconectar?" detalle={`${nombre(soltar)} dejará de recibir y responder aquí.`} accion="Desconectar" cerrar={() => setSoltar(null)}
      hacer={() => void enviar("DELETE", `/channels/${soltar.id}`)} />}
    {ycloud && <YCloud cerrar={() => setYCloud(false)} conectado={async () => { setYCloud(false); await releer(); }} />}
  </>;
}

/** Las dos formas de agregar un número de WhatsApp, como en la web. */
function CrearCanal({ cerrar, elegir, ycloud }: { cerrar: () => void; elegir: (coexistencia: boolean) => void; ycloud: () => void }) {
  const opcion = (emoji: string, titulo: string, detalle: string, coexistencia: boolean) =>
    <button className="tarjeta casilla-canal" onClick={() => elegir(coexistencia)}>
      <span className="emoji">{emoji}</span><b>{titulo}</b><small>{detalle}</small><span className="estado bien">Comenzar</span></button>;
  return <Ventana titulo="Crear canal" cerrar={cerrar} ancha>
    <div className="casillas">
      {opcion("💬", "API de WhatsApp Business", "Para empresas que atienden a muchos clientes desde aquí, con acceso por API al número.", false)}
      {opcion("📱", "Coexistencia", "Usa la cuenta y el número que ya tienes. Tu celular sigue funcionando; tenlo a la mano.", true)}
    </div>
    <small>¿El número está en YCloud? <button className="enlace" onClick={ycloud}>Conéctalo con tu API key</button></small>
  </Ventana>;
}

/** WhatsApp por YCloud: el negocio trae su propia cuenta. La clave la escribe la persona y no se guarda aqui. */
function YCloud({ cerrar, conectado }: { cerrar: () => void; conectado: () => void }) {
  const s = useServidor();
  const [estado, setEstado] = useState<{ provider?: string; connected?: boolean } | null>(null);
  const [clave, setClave] = useState("");
  const [numero, setNumero] = useState("");
  const [confirmar, setConfirmar] = useState(false);
  useEffect(() => { void s.hacer(async () => setEstado(await s.api("/api/integration"))); }, []);
  const reemplaza = estado?.connected === true && estado.provider !== "YCLOUD";
  const conectar = async () => {
    const bien = await s.hacer(() => s.api(estado?.provider !== "YCLOUD" ? "/api/integration/switch" : "/api/integration/connect", "POST",
      { provider: "YCLOUD", choice: "OWN_PROVIDER", apiKey: clave, senderPhone: numero }, undefined, 120000));
    if (bien) conectado();
  };
  return <Ventana titulo="Conectar YCloud" cerrar={cerrar}>
    <Campo titulo="API key de YCloud" tipo="password" valor={clave} cambiar={setClave} />
    <Campo titulo="Número, con indicativo" guia="+573001112233" valor={numero} cambiar={setNumero} />
    {reemplaza && <small className="rojo">Reemplaza tu conexión de WhatsApp actual.</small>}
    <Falla texto={s.fallo} />
    <footer><button className="boton" onClick={cerrar}>Cancelar</button>
      <button className="boton principal" disabled={s.cargando || !estado || !clave || !/^\+[1-9]\d{7,14}$/.test(numero)} onClick={() => reemplaza ? setConfirmar(true) : void conectar()}>Conectar</button></footer>
    {confirmar && <Confirmar titulo="¿Cambiar a YCloud?" detalle="Se desconecta el WhatsApp actual y mientras termina no llegan mensajes." accion="Cambiar" cerrar={() => setConfirmar(false)} hacer={() => void conectar()} />}
  </Ventana>;
}

const ESTADOS: Record<string, string> = { APPROVED: "Aprobada", PENDING: "En revisión", REJECTED: "Rechazada", PAUSED: "Pausada", DISABLED: "Desactivada" };
const CATEGORIAS: [string, string][] = [["UTILITY", "Utilidad"], ["MARKETING", "Marketing"], ["AUTHENTICATION", "Autenticación"]];
const IDIOMAS: [string, string][] = [["es_CO", "Español (Colombia)"], ["es", "Español"], ["en_US", "Inglés"]];

function Plantillas() {
  const { puede } = useApp();
  const s = useServidor();
  const [lista, setLista] = useState<Plantilla[] | null>(null);
  const [busqueda, setBusqueda] = useState("");
  const [creando, setCreando] = useState(false);
  const [viendo, setViendo] = useState<Plantilla | null>(null);
  const [borrar, setBorrar] = useState<Plantilla | null>(null);
  const leer = useCallback(() => s.hacer(async () => setLista(await s.api(`${s.base}/templates`))), [s.api, s.base]);
  useEffect(() => { void leer(); }, [leer]);
  const visibles = lista?.filter((p) => !busqueda || coincide(p.name + " " + p.body, busqueda));
  return <>
    <div className="fila"><input className="entrada crece" aria-label="Buscar plantilla" placeholder="Buscar plantilla" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
      <button className="icono" aria-label="Actualizar" title="Volver a leer el estado" onClick={() => void leer()}><RefreshCw size={14} /></button>
      {puede("POST_PLANTILLAS") && <button className="boton principal" onClick={() => setCreando(true)}><Plus size={13} /> Nueva</button>}</div>
    <Falla texto={s.fallo} />
    {!visibles ? !s.fallo && <Cargando /> : <div className="lista">{!visibles.length && <Nada>Sin plantillas.</Nada>}
      {visibles.map((p) => <button key={p.name + p.language} className="fila renglon" onClick={() => setViendo(p)}>
        <b className="crece">{p.name}</b><small>{p.language}</small><span className={"estado" + (p.status === "APPROVED" ? " bien" : p.status === "REJECTED" ? " mal" : "")}>{ESTADOS[p.status ?? ""] ?? "Sin estado"}</span></button>)}
    </div>}
    {viendo && <Ventana titulo={viendo.name} cerrar={() => setViendo(null)}>
      <div className="burbuja-plantilla">{viendo.body}</div>
      <small>{CATEGORIAS.find((c) => c[0] === viendo.category)?.[1] ?? viendo.category} · {viendo.language}</small>
      <footer>{puede("DELETE_PLANTILLAS") && <button className="boton" onClick={() => setBorrar(viendo)}><Trash2 size={12} /> Borrar</button>}<button className="boton principal" onClick={() => setViendo(null)}>Listo</button></footer>
    </Ventana>}
    {borrar && <Confirmar titulo={`¿Borrar «${borrar.name}»?`} detalle="Se borra en Meta, en todos sus idiomas. No se puede deshacer." accion="Borrar" cerrar={() => setBorrar(null)}
      hacer={async () => { if (await s.hacer(() => s.api(`${s.base}/templates/${borrar.name}`, "DELETE"))) { setViendo(null); await leer(); } }} />}
    {creando && <NuevaPlantilla cerrar={() => setCreando(false)} creada={() => { setCreando(false); void leer(); }} />}
  </>;
}

function NuevaPlantilla({ cerrar, creada }: { cerrar: () => void; creada: () => void }) {
  const s = useServidor();
  const [nombre, setNombre] = useState("");
  const [categoria, setCategoria] = useState("UTILITY");
  const [idioma, setIdioma] = useState("es_CO");
  const [cuerpo, setCuerpo] = useState("");
  const [ejemplos, setEjemplos] = useState<string[]>([]);
  // Cuantos datos {{1}}, {{2}}... lleva el texto.
  const variables = [...Array(20).keys()].map((i) => i + 1).filter((n) => cuerpo.includes(`{{${n}}}`)).pop() ?? 0;
  const datos = Array.from({ length: variables }, (_, i) => ejemplos[i] ?? "");
  const lista = !!nombre && !!cuerpo.trim() && cuerpo.length <= 1024 && datos.every((x) => x.trim());
  // Meta solo acepta minusculas, numeros y guion bajo.
  const limpiar = (t: string) => t.toLowerCase().replaceAll(" ", "_").normalize("NFD").replace(/[^a-z0-9_]/g, "");
  return <Ventana titulo="Nueva plantilla" cerrar={cerrar}>
    <Campo titulo="Nombre" guia="confirmacion_de_pedido" valor={nombre} cambiar={(t) => setNombre(limpiar(t))} />
    <div className="fila arriba"><Selector titulo="Tipo" valor={categoria} cambiar={setCategoria} opciones={CATEGORIAS} /><Selector titulo="Idioma" valor={idioma} cambiar={setIdioma} opciones={IDIOMAS} /></div>
    <Campo titulo={`Mensaje (${cuerpo.length}/1024)`} filas={4} valor={cuerpo} cambiar={setCuerpo} />
    <button className="pastilla a-la-izquierda" onClick={() => setCuerpo(`${cuerpo}{{${variables + 1}}}`)}>Añadir dato {`{{${variables + 1}}}`}</button>
    {datos.map((x, i) => <Campo key={i} titulo={`Ejemplo para {{${i + 1}}}`} valor={x} cambiar={(v) => setEjemplos(datos.map((y, j) => j === i ? v : y))} />)}
    <Falla texto={s.fallo} />
    <footer><button className="boton" onClick={cerrar}>Cancelar</button><button className="boton principal" disabled={!lista || s.cargando}
      onClick={async () => { if (await s.hacer(() => s.api(`${s.base}/templates`, "POST", { name: nombre, category: categoria, language: idioma, body: cuerpo, examples: datos }))) creada(); }}>Enviar a revisión</button></footer>
  </Ventana>;
}

function Publicaciones({ red }: { red: Red }) {
  const { puede } = useApp();
  const s = useServidor();
  const [lista, setLista] = useState<Publicacion[] | null>(null);
  const [auto, setAuto] = useState<{ provider: string; enabled: boolean } | null>(null);
  const [abierta, setAbierta] = useState<Publicacion | null>(null);
  const [soloPendientes, setSoloPendientes] = useState("todas");
  const [confirmar, setConfirmar] = useState(false);
  const proveedor = REDES[red].proveedores[0];
  const leer = useCallback(() => s.hacer(async () => {
    const todas = await s.api<Publicacion[]>(`${s.base}/comments`);
    setLista(todas.filter((p) => p.provider === proveedor).sort((a, b) => (b.lastCommentAt ?? "").localeCompare(a.lastCommentAt ?? "")));
    setAuto(await s.api<{ provider: string; enabled: boolean }[]>(`${s.base}/instagram-auto-reply/redes`).then((r) => r.find((x) => x.provider === proveedor) ?? null).catch(() => null));
  }), [s.api, s.base, proveedor]);
  useEffect(() => { void leer(); }, [leer]);
  const responderSolo = (enabled: boolean) => void s.hacer(async () => setAuto(await s.api(`${s.base}/instagram-auto-reply/redes/${proveedor}`, "PUT", { enabled })));
  const visibles = lista?.filter((p) => soloPendientes === "todas" || p.pending > 0);
  return <>
    {auto && <Casilla titulo="Responder comentarios solo" puesta={auto.enabled} deshabilitado={!puede("PUT_RESPUESTA_AUTOMATICA")} cambiar={(v) => v ? setConfirmar(true) : responderSolo(false)} />}
    <div className="fila"><Pestanas opciones={[["todas", "Todas"], ["pendientes", "Sin responder"]]} elegida={soloPendientes} elegir={setSoloPendientes} /><span className="crece" />
      <button className="boton" disabled={s.cargando} onClick={async () => { if (await s.hacer(() => s.api(`${s.base}/comments/import`, "POST"))) await leer(); }}><RefreshCw size={12} /> Traer</button></div>
    <Falla texto={s.fallo} />
    {!visibles ? !s.fallo && <Cargando /> : <div className="lista">{!visibles.length && <Nada>Nada por aquí.</Nada>}
      {visibles.map((p) => <button key={p.postRef} className="fila renglon" onClick={() => setAbierta(p)}>
        {p.mediaUrl && /^https?:/.test(p.mediaUrl) ? <img className="miniatura-post" src={p.mediaUrl} alt="" /> : <span className="miniatura-post" />}
        <span className="crece columna-chica"><b>{p.postTitle || "Publicación sin texto"}</b><small>{p.total} comentarios{p.lastCommentAt && ` · ${cuando(p.lastCommentAt)}`}</small></span>
        {p.pending > 0 && <span className="contador">{p.pending}</span>}</button>)}
    </div>}
    {abierta && <Comentarios publicacion={abierta} cerrar={() => { setAbierta(null); void leer(); }} />}
    {confirmar && <Confirmar titulo="¿Responder comentarios automáticamente?" detalle="El agente publicará sin que nadie revise." accion="Encender" cerrar={() => setConfirmar(false)} hacer={() => responderSolo(true)} />}
  </>;
}

function Comentarios({ publicacion: p, cerrar }: { publicacion: Publicacion; cerrar: () => void }) {
  const s = useServidor();
  const [lista, setLista] = useState<Comentario[] | null>(null);
  const leer = useCallback(() => s.hacer(async () => setLista(await s.api(`${s.base}/comments/${p.postRef}`))), [s.api, s.base, p.postRef]);
  useEffect(() => { void leer(); }, [leer]);
  return <Ventana titulo={p.postTitle || "Publicación"} cerrar={cerrar}>
    {p.permalink?.startsWith("https://") && <button className="enlace a-la-izquierda" onClick={() => abrirFuera(p.permalink!)}>Ver publicación <ExternalLink size={11} /></button>}
    <Falla texto={s.fallo} />
    {!lista ? !s.fallo && <Cargando /> : lista.map((c) => <FilaDeComentario key={c.id} c={c} leer={leer} />)}
  </Ventana>;
}

function FilaDeComentario({ c, leer }: { c: Comentario; leer: () => Promise<boolean> }) {
  const { puede } = useApp();
  const s = useServidor();
  const [modo, setModo] = useState<"publico" | "privado" | null>(null);
  const [texto, setTexto] = useState("");
  const [confirmar, setConfirmar] = useState(false);
  const privado = modo === "privado";
  const enviar = async (confirmed: boolean) => {
    if (await s.hacer(() => s.api(`${s.base}/comments/${c.id}/${privado ? "private-reply" : "reply"}`, "POST", { text: texto, confirmed }))) { setModo(null); setTexto(""); await leer(); }
  };
  const sugerir = () => void s.hacer(async () => {
    const r = await s.api<{ publica?: string; privado?: string }>(`${s.base}/comments/${c.id}/sugerir`, "POST");
    const t = privado ? r.privado : r.publica;
    if (t) setTexto(t); else s.setFallo("No hubo sugerencia para este comentario.");
  });
  return <div className="tarjeta columna-chica">
    <div className="fila"><b className="crece">{c.fromBusiness ? "Tu página" : c.authorName ?? "Alguien"}</b>
      {c.needsReview ? <span className="estado mal">Revisar</span> : c.pending && <span className="estado">Sin responder</span>}<small>{c.createdAt && cuando(c.createdAt)}</small></div>
    <span>{c.text}</span>
    {c.reply && <div className="burbuja-plantilla"><small>En público</small><br />{c.reply}</div>}
    {c.privateReply && <div className="burbuja-plantilla"><small>En privado</small><br />{c.privateReply}</div>}
    {puede("POST_PUBLICACIONES") && !c.fromBusiness && (modo ? <>
      <textarea className="entrada" rows={2} autoFocus aria-label={privado ? "Mensaje privado" : "Respuesta pública"} placeholder={privado ? "Mensaje privado" : "Respuesta pública"} value={texto} onChange={(e) => setTexto(e.target.value)} />
      <div className="fila"><button className="pastilla" onClick={sugerir}><Sparkles size={11} /> Sugerir</button><span className="crece" />
        <button className="boton" onClick={() => setModo(null)}>Cancelar</button>
        <button className="boton principal" disabled={!texto.trim() || s.cargando} onClick={() => (privado ? c.dmNeedsConfirmation : c.replyNeedsConfirmation) ? setConfirmar(true) : void enviar(false)}>{privado ? "Enviar" : "Publicar"}</button></div>
    </> : <div className="botones">
      <button className="pastilla" onClick={() => setModo("publico")}>Responder</button>
      {c.canWritePrivately && <button className="pastilla" onClick={() => setModo("privado")}>En privado</button>}
      {c.needsReview && <button className="pastilla" onClick={async () => { if (await s.hacer(() => s.api(`${s.base}/comments/${c.id}/revisado`, "POST"))) await leer(); }}>Revisado</button>}
    </div>)}
    <Falla texto={s.fallo} />
    {confirmar && <Confirmar titulo="Puede que ya se haya enviado" detalle="Un intento anterior quedó sin confirmar. Revisa para no repetirlo." accion="Enviar de todas formas" cerrar={() => setConfirmar(false)} hacer={() => void enviar(true)} />}
  </div>;
}
