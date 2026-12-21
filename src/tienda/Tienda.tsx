// La tienda (TiendaView.swift): sus pestañas, el resumen y los pedidos.
import { MiPagina } from "./MiPagina";
import { useCallback, useEffect, useState } from "react";
import { Banknote, CheckCircle2, ChevronDown, Clock, FileText, Globe, MapPin, MessageSquare, MessageSquareText, Plus, ShoppingBag, Tag, User, X, type LucideIcon } from "lucide-react";
import { Confirmar, Desplegable, Ventana, abrirFuera } from "../bandeja/comunes";
import { Campo, Cargando, Falla, Nada, Pagina, Pestanas, Selector, cuando, useApp, useServidor } from "../paginas/comun";
import { ESTADOS, MEDIOS, dinero, leerDinero, nombreDePedido, type Pago, type Pedido, type Producto, type Ventas } from "./datos";
import { Miniatura, POR_PAGINA, Paginador, Sello } from "./piezas";
import { Productos } from "./Productos";
import { Categorias, Colecciones, Condiciones, Prioridades, Promociones } from "./Catalogo";
import { Inventario } from "./Inventario";
import { Clientes, Envios } from "./ClientesEnvios";

/** Las secciones del catalogo, con el permiso que pide cada una. */
const SECCIONES: [string, string, string][] = [["productos", "Lista de productos", "GET_PRODUCTOS"], ["categorias", "Categorías", "GET_PRODUCTOS"], ["colecciones", "Colecciones", "GET_COLECCIONES"],
  ["inventario", "Inventario", "GET_INVENTARIO"], ["promociones", "Promociones", "GET_PROMOCIONES"], ["prioridades", "Prioridades", "GET_PRIORIDADES"], ["condiciones", "Condiciones comerciales", "GET_CONDICIONES_COMERCIALES"]];

const PESTANAS: [string, string, string, string?][] = [
  ["resumen", "Resumen", "GET_PEDIDOS"], ["pedidos", "Pedidos", "GET_PEDIDOS", "Buscar por cliente o número"], ["productos", "Productos", "GET_PRODUCTOS", "Buscar productos"],
  ["clientes", "Clientes", "GET_CLIENTES", "Buscar clientes"], ["envios", "Envíos", "GET_ENVIOS"],
];

const FILTROS_DE_PRODUCTOS: [string, string][] = [["", "Todos"], ["published", "Publicados"], ["hidden", "Ocultos"], ["agotado", "Agotados"]];
const FILTROS_DE_INVENTARIO: [string, string][] = [["todos", "Todos"], ["pocas", "Pocas"], ["agotado", "Agotados"], ["sin-control", "Sin contar"], ["movimientos", "Movimientos"], ["sedes", "Sedes"], ["traslados", "Traslados"]];
const FILTROS_DE_PEDIDOS: [string, string][] = [["", "Todos"], ...ESTADOS.map(([e, t]) => [e, t] as [string, string])];
const FILTROS_DE_DIAS: [string, string][] = [["7", "Últimos 7 días"], ["30", "Últimos 30 días"], ["90", "Últimos 90 días"]];

/** Un filtro chico a la derecha de las pestañas, que muestra lo elegido. */
function Filtro({ opciones, valor, cambiar, etiqueta }: { opciones: [string, string][]; valor: string; cambiar: (v: string) => void; etiqueta?: string }) {
  const actual = opciones.find((o) => o[0] === valor)?.[1] ?? "";
  return <Desplegable titulo="Filtrar" className="pastilla filtro" opciones={opciones.map(([v, t]) => ({ texto: t, marcada: v === valor, hacer: () => cambiar(v) }))}>
    {etiqueta ?? actual}<ChevronDown size={12} /></Desplegable>;
}

export function Tienda() {
  const { puede } = useApp();
  const s = useServidor();
  const [modulos, setModulos] = useState<string[] | null>(null);
  const [pestana, setPestana] = useState("resumen");
  const [busqueda, setBusqueda] = useState("");
  const [seccion, setSeccion] = useState("productos");
  const [filtroDeProductos, setFiltroDeProductos] = useState("");
  const [vistaDeInventario, setVistaDeInventario] = useState("todos");
  const [estado, setEstado] = useState("");
  const [dias, setDias] = useState("30");
  const [nuevo, setNuevo] = useState(0);
  const [importar, setImportar] = useState(0);
  useEffect(() => { void s.hacer(async () => setModulos((await s.api<{ modules?: string[] }>(s.base)).modules ?? [])); }, []);

  const visibles = PESTANAS.filter((p) => modulos?.includes("CATALOG") && puede(p[2]));
  const conPagina = !!modulos?.includes("SITES") && puede("GET_SITIOS");
  if (conPagina && modulos?.includes("CATALOG")) visibles.push(["pagina", "Mi página", "GET_SITIOS"]);
  const actual = visibles.find((p) => p[0] === pestana) ?? visibles[0];

  if (!modulos) return <Pagina titulo="Tienda">{s.fallo ? <Falla texto={s.fallo} /> : <Cargando />}</Pagina>;
  if (!modulos.includes("CATALOG")) return <Pagina titulo={conPagina ? "Mi página" : "Tienda"}>{conPagina ? <MiPagina />
    : <Nada>La tienda no está activa en tu cuenta. Escríbenos y la encendemos.</Nada>}</Pagina>;
  if (!actual) return <Pagina titulo="Tienda"><Nada>No tienes permiso para ver la tienda.</Nada></Pagina>;

  const secciones = SECCIONES.filter((x) => puede(x[2]));
  const sinBusqueda = actual[0] === "productos" && ["categorias", "prioridades", "condiciones"].includes(seccion);
  const enLista = actual[0] === "productos" && seccion === "productos";
  const anadir = enLista && puede("POST_PRODUCTOS") ? "Nuevo producto" : actual[0] === "clientes" && puede("POST_CLIENTES") ? "Nuevo cliente" : actual[0] === "envios" && puede("POST_ENVIOS") ? "Nuevo envío" : null;
  const acciones = <>
    {enLista && puede("POST_PRODUCTOS") && <button className="boton" onClick={() => setImportar((n) => n + 1)}>Importar</button>}
    {anadir && <button className="boton oscuro" onClick={() => setNuevo((n) => n + 1)}><Plus size={14} /> {anadir}</button>}
  </>;

  return <Pagina titulo="Tienda" busqueda={busqueda} buscar={actual[3] && !sinBusqueda ? setBusqueda : undefined} guia={actual[0] === "productos" ? `Buscar ${seccion === "colecciones" || seccion === "promociones" ? seccion : "productos"}` : actual[3]}
    acciones={acciones}>
    <div className="fila pestanas-tienda">
      <span className="crece"><Pestanas opciones={visibles.map((p) => [p[0], p[1]] as [string, string])} elegida={actual[0]} elegir={(v) => { setBusqueda(""); setPestana(v); }} /></span>
      {s.cargando && <small>Cargando…</small>}
      {actual[0] === "resumen" && <Filtro opciones={FILTROS_DE_DIAS} valor={dias} cambiar={setDias} />}
      {actual[0] === "pedidos" && <Filtro opciones={FILTROS_DE_PEDIDOS} valor={estado} cambiar={setEstado} />}
      {actual[0] === "productos" && seccion === "productos" && <Filtro opciones={FILTROS_DE_PRODUCTOS} valor={filtroDeProductos} cambiar={setFiltroDeProductos} />}
      {actual[0] === "productos" && seccion === "inventario" && <Filtro opciones={FILTROS_DE_INVENTARIO} valor={vistaDeInventario} cambiar={setVistaDeInventario} />}
      {actual[0] === "productos" && secciones.length > 1 && <Filtro opciones={secciones.map((x) => [x[0], x[0] === "productos" ? "Lista de productos" : x[1]] as [string, string])} valor={seccion}
        cambiar={(v) => { setBusqueda(""); setSeccion(v); }} etiqueta={seccion === "productos" ? "Organizar" : undefined} />}
    </div>
    {actual[0] === "resumen" ? <Resumen ir={setPestana} dias={dias} nuevo={() => { setPestana("productos"); setSeccion("productos"); setNuevo((n) => n + 1); }} />
      : actual[0] === "pedidos" ? <Pedidos busqueda={busqueda} estado={estado} />
      : actual[0] === "productos" ? (seccion === "categorias" ? <Categorias /> : seccion === "colecciones" ? <Colecciones busqueda={busqueda} />
        : seccion === "inventario" ? <Inventario busqueda={busqueda} vista={vistaDeInventario} /> : seccion === "promociones" ? <Promociones busqueda={busqueda} />
        : seccion === "prioridades" ? <Prioridades /> : seccion === "condiciones" ? <Condiciones /> : <Productos busqueda={busqueda} filtro={filtroDeProductos} nuevo={nuevo} importar={importar} />)
      : actual[0] === "clientes" ? <Clientes busqueda={busqueda} nuevo={nuevo} />
      : actual[0] === "pagina" ? <MiPagina /> : <Envios nuevo={nuevo} />}
  </Pagina>;
}

function Resumen({ ir, dias, nuevo }: { ir: (p: string) => void; dias: string; nuevo: () => void }) {
  const s = useServidor();
  const [datos, setDatos] = useState<{ total: number; publicados: number; ventas: Ventas; recientes: Pedido[] } | null>(null);
  const [pagina, setPagina] = useState<string | null>(null);
  const [copiado, setCopiado] = useState(false);
  useEffect(() => {
    void s.hacer(async () => {
      const c = await s.api<{ total: number; published: number }>(`${s.base}/products/summary`);
      const ventas = await s.api<Ventas>(`${s.base}/orders/sales?days=${dias}`);
      setDatos({ total: c.total, publicados: c.published, ventas, recientes: await s.api<Pedido[]>(`${s.base}/orders`) });
    });
    s.api<{ url?: string; direccion?: string }>(`${s.base}/sites/publication`).then((p) => setPagina(p.direccion ?? p.url ?? null)).catch(() => {});
  }, [dias]);
  if (!datos) return s.fallo ? <Falla texto={s.fallo} /> : <Cargando />;
  const v = datos.ventas;

  // Cada dia del periodo, tambien los que no vendieron.
  const fin = v.toDay ? new Date(v.toDay + "T12:00:00") : new Date();
  const serie = Array.from({ length: +dias }, (_, i) => {
    const d = new Date(fin); d.setDate(d.getDate() - (+dias - 1 - i));
    const clave = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    return { d, centavos: v.byDay.find((x) => x.day === clave)?.paidTotalCents ?? 0 };
  });
  const tope = Math.max(...serie.map((x) => x.centavos), 1);
  const corto = (d: Date) => d.toLocaleDateString("es-CO", { day: "numeric", month: "short" });

  const partes = ESTADOS.map(([e, t, color]) => ({ t, color, n: datos.recientes.filter((p) => p.status === e).length }));
  const total = datos.recientes.length;
  let grados = 0;
  const anillo = total ? `conic-gradient(${partes.map((p) => `${p.color} ${grados}deg ${(grados += p.n / total * 360)}deg`).join(", ")})` : "rgb(var(--tinta) / .08)";

  const cifra = (titulo: string, valor: string, Icono: LucideIcon, color: string) =>
    <div className="cifra-tienda"><span className="icono-fila" style={{ color, background: `color-mix(in srgb, ${color} 11%, transparent)`, borderRadius: "50%" }}><Icono size={17} strokeWidth={1.5} /></span>
      <span className="columna-chica"><small>{titulo}</small><b className="cifra-grande">{valor}</b></span></div>;

  return <div className="resumen-tienda">
    {pagina && <div className="fila enlace-pagina"><span className="crece" /><Globe size={13} /><small className="copiable">{pagina.replace("https://", "")}</small>
      <button className="boton chico" onClick={() => { void navigator.clipboard.writeText(pagina); setCopiado(true); }}>{copiado ? "Copiado" : "Copiar"}</button>
      <button className="boton chico" onClick={() => abrirFuera(pagina)}>Ver mi página</button></div>}
    {datos.total === 0 && <div className="bloque"><div className="renglon-bloque"><Tag size={16} strokeWidth={1.5} /><span className="crece columna-chica"><span>Añade tu primer producto</span><small>Con foto y precio; después lo publicas.</small></span>
      <button className="boton oscuro" onClick={nuevo}>Nuevo producto</button></div></div>}
    <div className="cuatro-cifras">
      {cifra("Vendido", dinero(v.paidTotalCents), Banknote, "#30a46c")}{cifra("Pedidos pagados", String(v.paidCount), CheckCircle2, "#3b7ae0")}
      {cifra("Por cobrar", String(v.pendingCount), Clock, "#e8850c")}{cifra("Compra promedio", dinero(v.averageTicketCents), ShoppingBag, "#8b5cf6")}
    </div>
    <div className="dos-y-lado">
      <div className="caja-resumen columna-chica"><b>Ventas por día</b>
        <div className="barras" role="img" aria-label={`Ventas de los últimos ${dias} días`}>{tope <= 1 ? <small className="sin-ventas">Sin ventas pagadas en estos {dias} días</small> : serie.map((x) =>
          <span key={+x.d} title={`${corto(x.d)}: ${dinero(x.centavos)}`}><i style={{ height: `${x.centavos / tope * 100}%` }} /></span>)}</div>
        <div className="fila"><small className="crece">{corto(serie[0].d)}</small>{tope > 1 && <small>Más alto: {dinero(tope)}</small>}<small className="crece" style={{ textAlign: "right" }}>{corto(serie[serie.length - 1].d)}</small></div>
      </div>
      <div className="caja-resumen columna-chica"><div className="fila"><b className="crece">Pedidos por estado</b><small>Desde el comienzo</small></div>
        <span className="anillo centrado" style={{ background: anillo }}><span><b>{total}</b><small>{total === 1 ? "pedido" : "pedidos"}</small></span></span>
        <div className="leyenda">{partes.map((p) => <small key={p.t} className="fila"><i className="punto" style={{ background: p.color }} />{p.t} · {p.n}</small>)}</div></div>
    </div>
    <div className="dos-y-lado">
      <div className="caja-resumen columna-chica"><div className="fila"><b className="crece">Últimos pedidos</b><button className="boton chico" onClick={() => ir("pedidos")}>Ver todos</button></div>
        {!datos.recientes.length && <small className="vacio-chico">Todavía no hay pedidos.</small>}
        {datos.recientes.slice(0, 6).map((p) => <div key={p.id} className="fila fila-ultimo"><span className="crece columna-chica"><span>{p.customer.name || "Sin nombre"}</span><small>{nombreDePedido(p)} · {p.createdAt && cuando(p.createdAt)}</small></span><Sello pedido={p} /><span className="valor">{dinero(p.totalCents)}</span></div>)}
      </div>
      <div className="columna-chica">
        <div className="caja-resumen columna-chica"><div className="fila"><b className="crece">Tu catálogo</b><button className="boton chico" onClick={() => ir("productos")}>Ver</button></div>
          <progress value={datos.publicados} max={Math.max(1, datos.total)} /><small>{datos.publicados} publicados de {datos.total}</small></div>
        <div className="caja-resumen columna-chica"><b>Lo más vendido</b>{!v.top.length && <small>Aparece con las primeras ventas.</small>}
          {v.top.slice(0, 5).map((p, i) => <div key={i} className="fila"><small className="crece">{p.title}</small><b>{p.quantity}</b></div>)}</div>
      </div>
    </div>
    <Falla texto={s.fallo} />
  </div>;
}

/** El producto de cada línea: la foto no viene en el pedido, se busca en el catálogo por su nombre. */
const FOTOS = new Map<string, string | null>();
function useFotos(items: Pedido["items"]) {
  const s = useServidor();
  const [, otra] = useState(0);
  useEffect(() => {
    let vivo = true;
    void (async () => {
      for (const l of items) {
        const clave = `${s.base}|${l.productId ?? l.title}`;
        if (l.imageUrl || FOTOS.has(clave)) continue;
        FOTOS.set(clave, null);
        try {
          if (l.productId) FOTOS.set(clave, (await s.api<Producto>(`${s.base}/products/${l.productId}`)).imageUrl ?? null);
          else FOTOS.set(clave, (await s.api<{ items: Producto[] }>(`${s.base}/products/page?page=0&size=5&q=${encodeURIComponent(l.title)}`)).items.find((p) => p.title === l.title)?.imageUrl ?? null);
        } catch { /* sin foto */ }
        if (vivo) otra((n) => n + 1);
      }
    })();
    return () => { vivo = false; };
  }, [items]);
  return (l: Pedido["items"][number]) => l.imageUrl ?? FOTOS.get(`${s.base}|${l.productId ?? l.title}`) ?? undefined;
}

function Pedidos({ busqueda, estado }: { busqueda: string; estado: string }) {
  const s = useServidor();
  const [pedidos, setPedidos] = useState<Pedido[] | null>(null);
  const [pagina, setPagina] = useState(0);
  const [elegido, setElegido] = useState<string | null>(null);
  useEffect(() => {
    let vigente = true;
    const r = setTimeout(() => {
      const q = new URLSearchParams();
      if (busqueda) q.set("q", busqueda);
      if (estado) q.set("status", estado);
      void s.hacer(async () => { const l = await s.api<Pedido[]>(`${s.base}/orders?${q}`); if (vigente) setPedidos(l); });
    }, busqueda ? 300 : 0);
    setPagina(0);
    return () => { vigente = false; clearTimeout(r); };
  }, [busqueda, estado]);
  const pedido = pedidos?.find((p) => p.id === elegido);
  return <div className="pedidos-con-lado">
    <div className="columna-chica pedidos-tabla">
      <Falla texto={s.fallo} />
      {!pedidos ? <Cargando /> : <>
        <div className="tabla" style={{ "--columnas": pedido ? "minmax(130px,1fr) 96px 90px" : "minmax(180px,1fr) 150px 100px 110px" } as React.CSSProperties}>
          <div className="titulos"><span>Cliente</span>{!pedido && <span>Fecha</span>}<span>Estado</span><span>Total</span></div>
          {!pedidos.length && <Nada>{busqueda || estado ? "Ninguno coincide." : "Cuando alguien compre en tu tienda, aparece aquí."}</Nada>}
          {pedidos.slice(pagina * POR_PAGINA, (pagina + 1) * POR_PAGINA).map((p) => <button key={p.id} className={p.id === elegido ? "elegida" : ""} onClick={() => setElegido(p.id)}>
            <span className="columna-chica"><b>{p.customer.name || "Sin nombre"}</b><small>{nombreDePedido(p)}</small></span>
            {!pedido && <span className="apagado">{p.createdAt && cuando(p.createdAt)}</span>}<span><Sello pedido={p} /></span><span>{dinero(p.totalCents)}</span></button>)}
        </div>
        <Paginador pagina={pagina} total={pedidos.length} que="pedidos" ir={setPagina} />
      </>}
    </div>
    {pedido && <Detalle key={pedido.id} pedido={pedido} cerrar={() => setElegido(null)} poner={(n) => setPedidos((l) => l?.map((x) => x.id === n.id ? n : x) ?? null)} />}
  </div>;
}

function Detalle({ pedido, cerrar, poner }: { pedido: Pedido; cerrar: () => void; poner: (p: Pedido) => void }) {
  const { puede, ir, bandeja } = useApp();
  const s = useServidor();
  const ruta = `${s.base}/orders/${pedido.id}`;
  const [pago, setPago] = useState<Pago | null>(null);
  const [envio, setEnvio] = useState("");
  const [confirmando, setConfirmando] = useState(false);
  const [cancelar, setCancelar] = useState(false);
  const foto = useFotos(pedido.items);
  const leerPago = useCallback(() => s.api<Pago>(`${ruta}/payment`).then(setPago).catch(() => {}), [s.api, ruta]);
  useEffect(() => { void leerPago(); }, [leerPago]);
  const estado = (e: string) => void s.hacer(async () => poner(await s.api<Pedido>(`${ruta}/status`, "POST", { status: e })));
  const c = pedido.customer;
  const centavosDeEnvio = leerDinero(envio);
  const pendiente = pedido.status === "PENDING", pagado = pedido.status === "PAID";
  const contacto = [c.phone, c.email].filter(Boolean).join(" · ");

  return <aside className="detalle-pedido">
    <div className="fila"><b className="titulo-pedido">{nombreDePedido(pedido)}</b><Sello pedido={pedido} /><span className="crece" />
      <button className="icono" aria-label="Cerrar" onClick={cerrar}><X size={13} /></button></div>

    <div className="bloque">
      {pedido.items.map((l, i) => <div key={i} className="renglon-bloque"><Miniatura url={foto(l)} lado={44} />
        <span className="crece columna-chica"><span>{l.title}</span><small>{l.quantity} × {dinero(l.unitPriceCents)}</small></span><span>{dinero(l.lineCents)}</span></div>)}
      <div className="renglon-bloque"><span className="crece columna-chica"><span>Envío</span>{pedido.shippingDestination && <small>{pedido.shippingDestination}</small>}</span>
        <span>{pedido.shippingCents == null ? "Por confirmar" : dinero(pedido.shippingCents)}</span></div>
      <div className="renglon-bloque"><span className="crece">Total</span><b className="total-pedido">{dinero(pedido.totalCents)}</b></div>
    </div>

    {pendiente && pedido.shippingCents == null && puede("PUT_PEDIDOS") && <div className="fila">
      <input className="entrada crece" aria-label="Valor del envío" placeholder="Valor del envío" value={envio} onChange={(e) => setEnvio(e.target.value)} />
      <button className="boton oscuro" disabled={centavosDeEnvio == null || s.cargando}
        onClick={() => void s.hacer(async () => { poner(await s.api<Pedido>(`${ruta}/shipping`, "POST", { shippingCents: centavosDeEnvio })); await leerPago(); })}>Poner envío</button></div>}

    <div className="bloque"><small className="titulo-bloque">Cliente</small>
      <div className="renglon-bloque"><User size={15} strokeWidth={1.5} /><span className="crece columna-chica"><span>{c.name || "Sin nombre"}</span>{contacto && <small>{contacto}</small>}</span></div>
      {c.address && <div className="renglon-bloque"><MapPin size={15} strokeWidth={1.5} /><span className="crece">{c.address}</span></div>}
      {c.notes && <div className="renglon-bloque"><MessageSquareText size={15} strokeWidth={1.5} /><span className="crece">{c.notes}</span></div>}
      {pedido.conversationId && <div className="renglon-bloque"><MessageSquare size={15} strokeWidth={1.5} /><span className="crece">Este pedido tiene un chat</span>
        <button className="boton chico" onClick={async () => { if (await bandeja.abrirPorId(pedido.conversationId!)) ir("bandeja"); }}>Ir al chat</button></div>}
    </div>

    {!!pago?.proofs?.length && <div className="bloque"><small className="titulo-bloque">Comprobantes de pago</small>
      {pago.proofs.map((x) => <div key={x.id} className="renglon-bloque"><FileText size={15} strokeWidth={1.5} />
        <span className="crece columna-chica"><span>{x.fileName ?? "Comprobante"}</span><small>{[x.declaredAmountCents != null && dinero(x.declaredAmountCents), x.reference].filter(Boolean).join(" · ")}</small></span>
        {puede("CONFIRM_PAGO_PEDIDOS") && <button className="boton chico" onClick={() => void s.hacer(async () => abrirFuera((await s.api<{ url: string }>(`${ruta}/payment/proofs/${x.id}/file`)).url))}>Ver</button>}</div>)}</div>}

    <Falla texto={s.fallo} />
    <div className="botones">
      {pendiente && puede("CONFIRM_PAGO_PEDIDOS") && <button className="boton oscuro" disabled={!!pago?.shippingPending} onClick={() => setConfirmando(true)}>Confirmar pago</button>}
      {pagado && puede("STATUS_PEDIDOS") && <button className="boton oscuro" disabled={s.cargando} onClick={() => estado("FULFILLED")}>Marcar entregado</button>}
      {(pendiente || pagado) && puede("STATUS_PEDIDOS") && <button className="boton" onClick={() => setCancelar(true)}>Cancelar pedido</button>}
    </div>
    {(pendiente || pagado) && <small>El servidor puede avisarle al cliente cuando cambia el pedido.</small>}
    {confirmando && <ConfirmarPago pedido={pedido} pago={pago} cerrar={() => setConfirmando(false)} listo={async (p) => { setPago(p); await s.hacer(async () => poner(await s.api<Pedido>(ruta))); }} />}
    {cancelar && <Confirmar titulo={`¿Cancelar el pedido ${nombreDePedido(pedido)}?`} detalle="El pedido queda cancelado." accion="Cancelar el pedido" cerrar={() => setCancelar(false)} hacer={() => estado("CANCELLED")} />}
  </aside>;
}

function ConfirmarPago({ pedido, pago, cerrar, listo }: { pedido: Pedido; pago: Pago | null; cerrar: () => void; listo: (p: Pago) => void }) {
  const s = useServidor();
  const comprobantes = pago?.proofs?.filter((x) => x.status !== "RECHAZADO" && x.status !== "REJECTED") ?? [];
  const [c, setC] = useState({ medio: "TRANSFERENCIA", valor: "", referencia: "", comprobante: comprobantes[comprobantes.length - 1]?.id ?? "", como: "", nota: "", verificado: false, revisada: false });
  const [aviso, setAviso] = useState<string | null>(null);
  const pon = <K extends keyof typeof c>(k: K) => (v: (typeof c)[K]) => setC((x) => ({ ...x, [k]: v }));
  const falta = () => leerDinero(c.valor) == null ? "Escribe cuánto recibiste."
    : !c.comprobante && !c.referencia.trim() ? "Sin comprobante, escribe la referencia."
    : !c.comprobante && c.como.trim().length < 15 ? "Sin comprobante, cuenta cómo lo verificaste (15 letras o más)."
    : !c.verificado ? "Marca que verificaste que el dinero llegó." : null;
  const confirmar = () => {
    const f = falta();
    setAviso(f);
    if (!f) void s.hacer(async () => {
      listo(await s.api<Pago>(`${s.base}/orders/${pedido.id}/payment/confirm`, "POST", { method: c.medio, amountReceivedCents: leerDinero(c.valor), verified: c.verificado,
        referenceReuseReviewed: c.revisada, reference: c.referencia, alternativeEvidence: c.como, note: c.nota, ...(c.comprobante ? { proofId: c.comprobante } : {}) }));
      cerrar();
    });
  };
  return <Ventana titulo={`Confirmar pago de ${nombreDePedido(pedido)}`} cerrar={cerrar}>
    <p>El total es {dinero(pago?.totalCents ?? pedido.totalCents)}. Confirma solo si ya viste el dinero en tu cuenta.</p>
    <Selector titulo="Cómo pagó" valor={c.medio} cambiar={pon("medio")} opciones={MEDIOS} />
    <Campo titulo="Cuánto recibiste" valor={c.valor} cambiar={pon("valor")} />
    {!!comprobantes.length && <Selector titulo="Comprobante" valor={c.comprobante} cambiar={pon("comprobante")} opciones={[["", "Sin comprobante"], ...comprobantes.map((x) => [x.id, x.fileName ?? "Comprobante"] as [string, string])]} />}
    <Campo titulo="Referencia de la transacción" valor={c.referencia} cambiar={pon("referencia")} />
    {!c.comprobante && <Campo titulo="Cómo lo verificaste" guia="Lo vi en el banco hoy a las 3 p. m." valor={c.como} cambiar={pon("como")} />}
    <Campo titulo="Observaciones (opcional)" valor={c.nota} cambiar={pon("nota")} />
    <label className="fila"><input type="checkbox" checked={c.verificado} onChange={(e) => pon("verificado")(e.target.checked)} />Verifiqué que el dinero llegó a la cuenta del negocio</label>
    {(s.fallo?.includes("ya se uso") || c.revisada) && <label className="fila"><input type="checkbox" checked={c.revisada} onChange={(e) => pon("revisada")(e.target.checked)} />Revisé que es otra transacción (explícalo en observaciones)</label>}
    <Falla texto={aviso ?? s.fallo} />
    <footer><button className="boton" onClick={cerrar}>Cancelar</button><button className="boton principal" disabled={s.cargando} onClick={confirmar}>Confirmar pago</button></footer>
  </Ventana>;
}
