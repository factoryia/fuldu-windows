// La lista y la ficha de cada complemento (ComplementosView, ComplementoView y FacturacionViews).
import { useEffect, useRef, useState } from "react";
import { Check, ChevronLeft, Plus, RefreshCw } from "lucide-react";
import { Confirmar, abrirFuera } from "../bandeja/comunes";
import { Campo, Cargando, Falla, Pagina, Pestanas, Selector, coincide, useApp } from "../paginas/comun";
import { Aviso, useAviso } from "../agentes/comunes";
import { COMPLEMENTOS, esCorreo, esFacturacion, useComplementos, type Complemento, type Puesto } from "./datos";

const SITIOS = ["accounts.google.com", "login.microsoftonline.com", "login.live.com"];

export function Complementos() {
  const [abierto, setAbierto] = useState<string | null>(null);
  const [busqueda, setBusqueda] = useState("");
  const [pestana, setPestana] = useState("todos");
  const c = useComplementos();
  useEffect(() => { if (!abierto) void c.cargar(); }, [abierto]);

  const uno = COMPLEMENTOS.find((x) => x.id === abierto);
  if (uno) return <Ficha key={uno.id} que={uno} irA={setAbierto} />;

  const visibles = COMPLEMENTOS.filter((x) => !busqueda || coincide(x.nombre, busqueda));
  const puestos = c.estado?.puestos ?? {};
  const instalados = visibles.filter((x) => puestos[x.id]);
  const disponibles = visibles.filter((x) => !puestos[x.id]);
  const fila = (x: Complemento, p?: Puesto) =>
    <button key={x.id} className="fila-catalogo" onClick={() => setAbierto(x.id)}>
      <span className="logo-caja"><img src={x.logo} alt="" /></span>
      <span className="crece columna-chica"><b>{x.nombre}</b><small>{p?.destino ?? p?.cuenta ?? x.detalle}</small></span>
      {p ? <span className="pastilla">{p.listo ? "Administrar" : "Finalizar configuración"}</span> : <Plus size={15} />}
    </button>;

  return <Pagina titulo="Complementos" busqueda={busqueda} buscar={setBusqueda} guia="Buscar complementos" angosta
    acciones={<button className="icono" title="Actualizar" aria-label="Actualizar" onClick={() => void c.cargar()}><RefreshCw size={14} /></button>}>
    <Pestanas opciones={[["todos", "Todos"], ["instalados", "Instalados"]]} elegida={pestana} elegir={setPestana} />
    {c.falloAlCargar ? <><Falla texto={c.falloAlCargar} /><button className="boton a-la-izquierda" onClick={() => void c.cargar()}>Reintentar</button></>
      : !c.estado ? <Cargando /> : <>
        {instalados.length > 0 ? <section><b>Instalados</b><hr />{instalados.map((x) => fila(x, puestos[x.id]))}</section>
          : pestana === "instalados" && <p className="nada">{busqueda ? "Ninguno coincide." : "Todavía no has instalado ninguno."}</p>}
        {pestana === "todos" && <section><b>Disponibles</b>
          {!disponibles.length && <p className="nada">{busqueda ? "Ninguno coincide." : "Ya los tienes todos."}</p>}
          <div className="dos-columnas">{disponibles.map((x) => fila(x))}</div></section>}
      </>}
  </Pagina>;
}

function Ficha({ que, irA }: { que: Complemento; irA: (id: string | null) => void }) {
  const { puede, ir } = useApp();
  const { s, estado, cargar, falloAlCargar } = useComplementos();
  const [aviso, setAviso] = useAviso();
  const [quitando, setQuitando] = useState(false);
  const [esperando, setEsperando] = useState(false);
  const [destinos, setDestinos] = useState<{ id: string; name: string; primary?: boolean; editable?: boolean }[] | null>(null);
  const [falloDestinos, setFalloDestinos] = useState<string | null>(null);
  const vivo = useRef(true);
  const seguir = useRef(false);

  const { id, nombre } = que;
  const puesto = estado?.puestos[id];
  const eligeDestino = ["GOOGLE_CALENDAR", "MICROSOFT_CALENDAR", "GOOGLE_DRIVE"].includes(id);
  const puedeConectar = puede(esCorreo(id) ? "POST_CANALES" : "POST_INTEGRACIONES");
  const puedeQuitar = puede(esCorreo(id) ? "DELETE_CANALES" : esFacturacion(id) ? "DELETE_FACTURACION_TIENDA" : "DELETE_INTEGRACIONES");

  useEffect(() => { vivo.current = true; void cargar(); return () => { vivo.current = false; seguir.current = false; }; }, [cargar]);
  useEffect(() => { if (s.fallo) { setAviso(s.fallo); s.setFallo(null); } }, [s.fallo]);
  useEffect(() => {
    if (!eligeDestino || !puesto) return setDestinos(null);
    s.api<typeof destinos>(`${s.base}/integrations/${id}/targets`).then((d) => { setDestinos(d); setFalloDestinos(null); })
      .catch((e) => { setDestinos([]); setFalloDestinos(e.message); });
  }, [!!puesto]);

  /** Un cambio y volver a leer. */
  const hacer = async (metodo: string, ruta: string, hecho: string, cuerpo?: unknown) => {
    const bien = await s.hacer(() => s.api(s.base + ruta, metodo, cuerpo, undefined, 120000));
    if (bien) { await cargar(); setAviso(hecho); }
    return bien;
  };

  /** La entrada de Google o Microsoft se hace en el navegador; aqui se pregunta cada poco si ya quedo. */
  async function conectar() {
    const antes = JSON.stringify(puesto);
    let direccion = "";
    if (!await s.hacer(async () => {
      direccion = (await s.api<{ url: string }>(esCorreo(id) ? `${s.base}/channels/email/oauth/start` : `${s.base}/integrations/${id}/start`, "POST",
        esCorreo(id) ? { provider: id === "outlook" ? "microsoft" : "google" } : undefined)).url;
    })) return;
    let url: URL;
    try { url = new URL(direccion); } catch { return setAviso("No se pudo abrir la entrada."); }
    if (url.protocol !== "https:" || !SITIOS.includes(url.hostname)) return setAviso("No se pudo abrir la entrada.");
    abrirFuera(url.href);
    setEsperando(true);
    seguir.current = true;
    let quedo = false;
    for (let i = 0; i < 120 && seguir.current && !quedo; i++) {
      await new Promise((r) => setTimeout(r, 2500));
      const ahora = (await cargar())?.[id];
      quedo = !!ahora && JSON.stringify(ahora) !== antes;
    }
    if (!vivo.current) return;
    setEsperando(false);
    setAviso(quedo ? `${nombre} quedó conectado.` : "No se completó la conexión.");
  }

  async function desconectar() {
    const ruta = esCorreo(id) ? (puesto?.canalId ? `/channels/${puesto.canalId}` : null) : id === "tienda" ? "/store" : esFacturacion(id) ? `/${id}` : `/integrations/${id}`;
    if (ruta) await hacer("DELETE", ruta, `${nombre} desconectado.`);
  }

  const calendarioListo = estado?.puestos.GOOGLE_CALENDAR?.listo === true;

  return <div className="pagina">
    <div className="cuerpo"><div className="columna angosta ficha-complemento">
      <button className="enlace a-la-izquierda fila" onClick={() => irA(null)}><ChevronLeft size={13} /> Complementos</button>
      <span className="logo-caja grande"><img src={que.logo} alt="" /></span>
      <div className="fila">
        <span className="crece columna-chica"><h1>{nombre}</h1><small>{que.subtitulo}</small>{puesto?.cuenta && <small className="copiable">{puesto.cuenta}</small>}</span>
        {puesto ? <>
          <button className="boton" disabled={!puedeQuitar || s.cargando} onClick={() => setQuitando(true)}>Desconectar</button>
          {esCorreo(id) && <button className="boton principal" onClick={() => ir("bandeja")}>Abrir en la bandeja</button>}
        </> : estado && id === "GOOGLE_MEET" ? <button className="boton principal" disabled={!puedeConectar || s.cargando || !calendarioListo}
          onClick={() => void hacer("POST", "/integrations/meet", "Google Meet activado.")}>Activar</button>
          : estado && id !== "tienda" && !esFacturacion(id) && <button className="boton principal" disabled={!puedeConectar || s.cargando || esperando} onClick={() => void conectar()}>{esperando ? "Esperando…" : "Conectar"}</button>}
      </div>
      {esperando && <div className="tarjeta fila"><span className="crece">Termina de entrar en tu navegador; aquí se actualiza solo.</span>
        <button className="boton" onClick={() => { seguir.current = false; setEsperando(false); }}>Cancelar</button></div>}

      {falloAlCargar ? <Falla texto={falloAlCargar} /> : !estado ? <Cargando /> : <>
        {puesto && !puesto.listo && esCorreo(id) && <div className="fila"><span className="rojo">El permiso venció.</span>
          <button className="boton" disabled={!puedeConectar || s.cargando || esperando} onClick={() => void conectar()}>Volver a conectar</button></div>}
        {id === "GOOGLE_MEET" && !puesto && !calendarioListo && <div className="fila"><span className="crece">Meet usa tu Google Calendar: conéctalo primero.</span>
          <button className="boton" onClick={() => irA("GOOGLE_CALENDAR")}>Ir a Google Calendar</button></div>}
        {eligeDestino && puesto && <div className="rotulo"><b>{id === "GOOGLE_DRIVE" ? "Qué carpeta" : "En qué calendario"}</b>
          <small>{id === "GOOGLE_DRIVE" ? "Todo lo que haya en ella puede acabar en una respuesta al cliente. No se leen subcarpetas." : "Las citas se crean en el que elijas."}</small>
          {falloDestinos ? <Falla texto={falloDestinos} /> : !destinos ? <Cargando /> : !destinos.length && <small>{id === "GOOGLE_DRIVE" ? "No se encontraron carpetas." : "No se encontraron calendarios."}</small>}
          {destinos?.map((d) => <label key={d.id} className="fila">
            <input type="radio" name="destino" checked={puesto.destinoId === d.id} disabled={d.editable === false || s.cargando || !puede("PUT_INTEGRACIONES")}
              onChange={() => void hacer("PUT", `/integrations/${id}/target`, "Guardado.", { target: d.id, name: d.name })} />
            <span>{d.name}</span>{d.primary && <small>Principal</small>}{d.editable === false && <small>Solo lectura</small>}</label>)}
        </div>}
        {id === "tienda" && estado.tienda && <TiendaOnline tienda={estado.tienda} ocupado={s.cargando} hacer={hacer} />}
        {id === "siigo" && <Siigo estado={estado} s={s} hacer={hacer} avisar={setAviso} />}
        {id === "lucia" && <Lucia lucia={estado.lucia} ocupado={s.cargando} hacer={hacer} />}
      </>}

      <div className="lista">{que.puede.map((t) => <div key={t} className="tarjeta fila"><Check size={13} className="azul-texto" />{t}</div>)}</div>
      <p className="detalle">{que.descripcion}</p>
      <div className="informacion"><b>Información</b>{[["Funcionalidades", que.funciones], ["Desarrollador", "fuldu"], ["Categoría", que.categoria], ["Versión", "0.1"]].map(([k, v]) =>
        <div key={k} className="fila"><span className="crece">{k}</span>{v}</div>)}</div>
      <p className="detalle chico">{que.aviso}</p>
    </div></div>
    {quitando && <Confirmar titulo={`¿Desconectar ${nombre}?`} detalle={esCorreo(id) ? "Los correos dejarán de llegar a la bandeja." : "El negocio dejará de usarlo hasta que lo vuelvas a conectar."}
      accion="Desconectar" cerrar={() => setQuitando(false)} hacer={() => void desconectar()} />}
    <Aviso texto={aviso} cerrar={() => setAviso(null)} />
  </div>;
}

type Hacer = (metodo: string, ruta: string, hecho: string, cuerpo?: unknown) => Promise<boolean>;

function TiendaOnline({ tienda, ocupado, hacer }: { tienda: { conectada?: boolean; error?: string; metaCatalogId?: string }; ocupado: boolean; hacer: Hacer }) {
  const { puede } = useApp();
  const [f, setF] = useState({ direccion: "", clave: "", secreto: "" });
  const [cambiando, setCambiando] = useState(false);
  const [catalogo, setCatalogo] = useState(tienda.metaCatalogId ?? "");
  const pon = (k: keyof typeof f) => (v: string) => setF((x) => ({ ...x, [k]: v }));
  if (tienda.conectada && !cambiando) return <div className="lista">
    <Falla texto={tienda.error ?? null} />
    <div className="botones">
      <button className="boton principal" disabled={ocupado || !puede("SYNC_INTEGRACIONES")} onClick={() => void hacer("POST", "/store/sync", "Catálogo sincronizado.")}>Sincronizar catálogo</button>
      <button className="boton" disabled={!puede("PUT_INTEGRACIONES")} onClick={() => setCambiando(true)}>Cambiar claves</button>
    </div>
    <Campo titulo="Catálogo de Meta" ayuda="El número del catálogo, para mandar productos por WhatsApp." guia="Ej.: 123456789012345" valor={catalogo} cambiar={setCatalogo} />
    <button className="boton a-la-izquierda" disabled={ocupado || catalogo === (tienda.metaCatalogId ?? "") || !puede("PUT_INTEGRACIONES")}
      onClick={() => void hacer("PUT", "/store/meta-catalog-id", "Guardado.", { metaCatalogId: catalogo })}>Guardar</button>
  </div>;
  return <form className="lista" onSubmit={async (e) => {
    e.preventDefault();
    if (await hacer("PUT", "/store", "Tienda conectada.", { provider: "WOOCOMMERCE", baseUrl: f.direccion, consumerKey: f.clave, consumerSecret: f.secreto })) { setF({ direccion: "", clave: "", secreto: "" }); setCambiando(false); }
  }}>
    <small>En tu WordPress: WooCommerce → Ajustes → Avanzado → API REST → Añadir clave, con permiso de Lectura.</small>
    <Campo titulo="Dirección de la tienda" guia="Ej.: https://www.mitienda.com" valor={f.direccion} cambiar={pon("direccion")} />
    <Campo titulo="Clave de cliente" guia="ck_…" valor={f.clave} cambiar={pon("clave")} />
    <Campo titulo="Secreto" tipo="password" guia="cs_…" valor={f.secreto} cambiar={pon("secreto")} />
    <div className="botones">
      <button className="boton principal" disabled={ocupado || !f.direccion || !f.clave || !f.secreto || !puede("PUT_INTEGRACIONES")}>Conectar tienda</button>
      {cambiando && <button type="button" className="boton" onClick={() => setCambiando(false)}>Cancelar</button>}
    </div>
  </form>;
}

interface Opcion { id: number; nombre: string }

/** Siigo en tres pasos: entrar, elegir como se factura y encender. */
function Siigo({ estado, s, hacer, avisar }: { estado: NonNullable<ReturnType<typeof useComplementos>["estado"]>; s: ReturnType<typeof useComplementos>["s"]; hacer: Hacer; avisar: (t: string) => void }) {
  const { puede } = useApp();
  const c = estado.siigo;
  const [usuario, setUsuario] = useState(c?.usuario ?? "");
  const [clave, setClave] = useState("");
  const [f, setF] = useState({ comprobante: "0", vendedor: "0", pago: "0", envio: "" });
  const [opciones, setOpciones] = useState<{ comprobantes: Opcion[]; vendedores: Opcion[]; formasDePago: Opcion[] } | null>(null);
  useEffect(() => {
    if (!c) return;
    setUsuario(c.usuario);
    setF({ comprobante: String(c.comprobanteId ?? 0), vendedor: String(c.vendedorId ?? 0), pago: String(c.formaDePagoId ?? 0), envio: c.codigoDeEnvio ?? "" });
  }, [JSON.stringify(c)]);
  useEffect(() => { if (c) void s.hacer(async () => setOpciones(await s.api(`${s.base}/siigo/options`, "GET", undefined, undefined, 90000))); }, [!!c]);

  if (estado.siigoSinPublicar) return <p className="detalle">Siigo todavía no está publicado en el servidor. Aparecerá aquí cuando se publique.</p>;
  const editable = puede("PUT_FACTURACION_TIENDA") && !s.cargando;
  const lista = (titulo: string, o: Opcion[] | undefined, k: "comprobante" | "vendedor" | "pago") =>
    <Selector titulo={titulo} valor={f[k]} cambiar={(v) => setF((x) => ({ ...x, [k]: v }))} deshabilitado={!o}
      opciones={[["0", o ? "Elige…" : "Leyendo Siigo…"], ...(o ?? []).map((x) => [String(x.id), x.nombre] as [string, string])]} />;
  const traer = () => void s.hacer(async () => {
    const t = await s.api<{ creados: number; yaEstaban: number; sinPrecio: number; errores: string[] }>(`${s.base}/siigo/products?stock=false`, "POST", undefined, undefined, 600000);
    avisar(`${t.creados} productos nuevos, ${t.yaEstaban} ya estaban.${t.sinPrecio ? ` ${t.sinPrecio} sin precio en Siigo.` : ""}${t.errores.length ? " No entraron: " + t.errores.slice(0, 3).join(" ") : ""}`);
  });

  return <>
    <form className="lista" onSubmit={async (e) => { e.preventDefault(); if (await hacer("PUT", "/siigo/credentials", "Siigo conectado.", { username: usuario, accessKey: clave })) setClave(""); }}>
      <b>1. Entra a tu Siigo</b>
      <small>En Siigo Nube, en la parte de API o integraciones, un administrador encuentra el usuario y la clave de acceso.</small>
      <Campo titulo="Usuario de API" guia="correo@tuempresa.com" valor={usuario} cambiar={setUsuario} />
      <Campo titulo="Clave de acceso" tipo="password" guia={c ? `Guardada (${c.pistaDeLaClave ?? ""})` : "Access key"} valor={clave} cambiar={setClave} />
      <button className="boton principal a-la-izquierda" disabled={!editable || !usuario || (!c && !clave)}>{c ? "Actualizar" : "Conectar"}</button>
    </form>
    {c && <>
      <div className="lista"><b>2. Cómo se factura</b>
        {lista("Tipo de factura", opciones?.comprobantes, "comprobante")}{lista("Vendedor", opciones?.vendedores, "vendedor")}{lista("Forma de pago", opciones?.formasDePago, "pago")}
        <Campo titulo="Código del envío en Siigo (opcional)" ayuda="Sin él, el envío va en las observaciones y no en el total." guia="ENVIO" valor={f.envio} cambiar={(v) => setF((x) => ({ ...x, envio: v }))} />
        <button className="boton a-la-izquierda" disabled={!editable || f.comprobante === "0" || f.vendedor === "0" || f.pago === "0"}
          onClick={() => void hacer("PUT", "/siigo", "Guardado.", { documentTypeId: +f.comprobante, sellerId: +f.vendedor, paymentTypeId: +f.pago, shippingCode: f.envio })}>Guardar</button>
      </div>
      <div className="lista"><b>3. Productos y encendido</b>
        <small>{c.activo ? "Encendido: cada pedido pagado queda como factura en borrador." : c.completa ? "Listo para encender." : "Guarda el paso 2 para poder encender."}</small>
        <div className="botones">
          <button className="boton principal" disabled={!editable || !c.completa} onClick={() => void hacer("POST", `/siigo/enabled?value=${!c.activo}`, c.activo ? "Siigo apagado." : "Los pedidos pagados se facturan en Siigo.")}>{c.activo ? "Apagar" : "Encender"}</button>
          <button className="boton" disabled={s.cargando || !puede("IMPORT_PRODUCTOS")} onClick={traer}>Traer productos de Siigo</button>
        </div>
        <small>Traer productos crea solo los que faltan; no cambia los que ya tienes.</small>
      </div>
    </>}
  </>;
}

function Lucia({ lucia, ocupado, hacer }: { lucia?: { baseUrl: string; luciaBusinessId: string; subsidiaryId?: number; codigoDeEnvio?: string; activo: boolean; pistaDelToken?: string }; ocupado: boolean; hacer: Hacer }) {
  const { puede } = useApp();
  const inicial = () => ({ direccion: lucia?.baseUrl ?? "", negocio: lucia?.luciaBusinessId ?? "", token: "", sucursal: lucia?.subsidiaryId ? String(lucia.subsidiaryId) : "", envio: lucia?.codigoDeEnvio ?? "" });
  const [f, setF] = useState(inicial);
  useEffect(() => setF(inicial()), [JSON.stringify(lucia)]);
  const pon = (k: keyof typeof f) => (v: string) => setF((x) => ({ ...x, [k]: v }));
  const editable = puede("PUT_FACTURACION_TIENDA") && !ocupado;
  const sucursalMala = !!f.sucursal && !(Number.isInteger(+f.sucursal) && +f.sucursal > 0);
  return <form className="lista" onSubmit={async (e) => {
    e.preventDefault();
    if (await hacer("PUT", "/lucia", "Conexión con Lucía guardada.", { baseUrl: f.direccion, luciaBusinessId: f.negocio, token: f.token, shippingCode: f.envio, ...(f.sucursal ? { subsidiaryId: +f.sucursal } : {}) })) pon("token")("");
  }}>
    <Campo titulo="Dirección de su Lucía" guia="https://su-lucia.com" valor={f.direccion} cambiar={pon("direccion")} />
    <Campo titulo="Business-Id" guia="30" valor={f.negocio} cambiar={pon("negocio")} />
    <Campo titulo="Token" tipo="password" guia={lucia ? `Guardado (${lucia.pistaDelToken ?? ""})` : "El token de Lucía"} valor={f.token} cambiar={pon("token")} />
    <Campo titulo="Sucursal (opcional)" ayuda="En blanco, la principal." guia="12" valor={f.sucursal} cambiar={pon("sucursal")} />
    <Campo titulo="Código del envío en Lucía (opcional)" guia="ENVIO" valor={f.envio} cambiar={pon("envio")} />
    <div className="botones">
      <button className="boton principal" disabled={!editable || !f.direccion || !f.negocio || sucursalMala || (!lucia && !f.token)}>Guardar</button>
      {lucia && <button type="button" className="boton" disabled={!editable} onClick={() => void hacer("POST", `/lucia/encendido?activo=${!lucia.activo}`, lucia.activo ? "Lucía apagada." : "Los pedidos pagados se mandan a Lucía.")}>{lucia.activo ? "Apagar" : "Encender"}</button>}
    </div>
    <small>El Excel de productos de Lucía se carga por ahora desde la web.</small>
  </form>;
}
