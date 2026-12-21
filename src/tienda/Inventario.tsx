// Existencias, movimientos, sedes y traslados (CatalogoView, SedesYTraslados y PanelDeExistencias).
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowRight, Cloud, MoreHorizontal, Package, Store, X } from "lucide-react";
import { Confirmar, Desplegable, Ventana } from "../bandeja/comunes";
import { Campo, Cargando, Casilla, Cifra, Falla, Nada, Pestanas, Selector, cuando, useApp, useServidor } from "../paginas/comun";
import type { Producto } from "./datos";
import { Cabeza } from "./comun";
import { Miniatura, POR_PAGINA, Paginador } from "./piezas";
import { EditorDeProducto } from "./Productos";

interface Estado { source?: string; tracked?: number; outOfStock?: number; lowStock?: number; units?: number; locationsEnabled?: boolean; stockControl?: boolean; untrackedSellable?: boolean }
interface Movimiento { occurredAt?: string; product?: string; reason?: string; after?: number; delta?: number }
interface Sede { id: string; nombre: string; tipo: string; sedeId?: string; activa: boolean; principal: boolean; vendeEnLinea: boolean; prioridad?: number; unidades?: number; productos?: number }
interface Sedes { activas: boolean; viejas?: boolean; lista: Sede[] }
interface Traslado { id: string; origen: string; destino: string; unidades: number; nota?: string; creadoPorNombre?: string; creado: string }
interface PorSede { ubicaciones: { ubicacionId: string; ubicacion: string; tipo?: string; activa: boolean; principal?: boolean; vendeEnLinea: boolean; cantidad: number; registrada?: boolean }[]; sedesDeLucia?: { codigo: string; cantidad: number }[] }

const MOTIVOS: Record<string, string> = { INITIAL: "Inicio", IMPORT: "Importación", ADJUSTMENT: "Ajuste", SALE: "Venta", CANCEL_RESTOCK: "Pedido cancelado", RESTOCK: "Entrada", WRITE_OFF: "Salida", COUNT: "Conteo", TRANSFER_OUT: "Traslado", TRANSFER_IN: "Traslado", SHORTFALL_FILL: "Faltante cubierto", LOCATIONS_SPLIT: "Reparto", IMPORT_REVERT: "Importación deshecha" };
const TIPOS: [string, string][] = [["STORE", "Tienda"], ["WAREHOUSE", "Bodega"], ["VIRTUAL", "Virtual"]];
const CAUSAS: Record<string, [string, string][]> = {
  ENTRADA: [["PURCHASE", "Compra"], ["CUSTOMER_RETURN", "Devolución de un cliente"], ["PRODUCTION", "Producción"], ["OTHER_IN", "Otro"]],
  SALIDA: [["DAMAGE", "Se dañó"], ["EXPIRED", "Se venció"], ["SHRINKAGE", "Se perdió"], ["INTERNAL_USE", "Uso propio"], ["WITHDRAWAL", "Retiro"], ["OTHER_OUT", "Otro"]],
};

export function Inventario({ busqueda, vista }: { busqueda: string; vista: string }) {
  const { puede } = useApp();
  const s = useServidor();
  const [estado, setEstado] = useState<Estado | null>(null);
  const [lista, setLista] = useState<{ items: Producto[]; total: number } | null>(null);
  const [movimientos, setMovimientos] = useState<Movimiento[] | null>(null);
  const [pagina, setPagina] = useState(0);
  const [viendo, setViendo] = useState<Producto | null>(null);
  const [moviendo, setMoviendo] = useState<Producto | null>(null);
  const [vuelta, setVuelta] = useState(0);
  const [ficha, setFicha] = useState<Producto | null>(null);
  const deProductos = ["todos", "pocas", "agotado", "sin-control"].includes(vista);
  useEffect(() => { setPagina(0); }, [busqueda, vista]);
  useEffect(() => {
    const r = setTimeout(() => void s.hacer(async () => {
      setEstado(await s.api<Estado>(`${s.base}/inventory`));
      if (vista === "movimientos") setMovimientos((await s.api<{ items: Movimiento[] }>(`${s.base}/inventory/movements?page=0&size=50`)).items);
      if (!deProductos) return;
      const q = new URLSearchParams({ page: String(pagina), size: String(POR_PAGINA), orden: "name-asc" });
      if (busqueda) q.set("q", busqueda);
      if (vista !== "todos") q.set("stock", vista);
      setLista(await s.api(`${s.base}/products/page?${q}`));
    }), busqueda ? 300 : 0);
    return () => clearTimeout(r);
  }, [busqueda, vista, pagina, vuelta]);

  const deLucia = estado?.source === "LUCIA";
  const mover = puede("PUT_INVENTARIO") && !deLucia;
  const cifra = (t: string, v?: number) => <div className="cifra-simple"><small>{t}</small><b>{v ?? "—"}</b></div>;
  return <>
    <Cabeza explica={deLucia ? "Las existencias las manda tu sistema de facturación: aquí solo se ven." : "Cuánto hay de cada cosa, y lo que entra y sale."} fallo={s.fallo} />
    <div className="cuatro-cifras">{cifra("Unidades", estado?.units)}{cifra("Con control", estado?.tracked)}{cifra("Por acabarse", estado?.lowStock)}{cifra("Agotados", estado?.outOfStock)}</div>
    {vista === "sedes" ? <SedesDeInventario /> : vista === "traslados" ? <Traslados /> : vista === "movimientos" ? (!movimientos ? <Cargando /> :
      <div className="tabla" style={{ "--columnas": "minmax(160px,1fr) 130px 110px 130px" } as React.CSSProperties}>
        <div className="titulos"><span>Producto</span><span>Qué pasó</span><span>Quedó</span><span>Cuándo</span></div>
        {!movimientos.length && <Nada>Todavía no hay movimientos.</Nada>}
        {movimientos.map((x, i) => <div key={i} className="fila-tabla"><span>{x.product}</span><span className="apagado">{MOTIVOS[x.reason ?? ""] ?? x.reason}</span>
          <span>{x.after ?? "—"} ({(x.delta ?? 0) > 0 ? "+" : ""}{x.delta ?? 0})</span><span className="apagado">{x.occurredAt && cuando(x.occurredAt)}</span></div>)}
      </div>) : !lista ? <Cargando /> : <>
      <div className="tabla" style={{ "--columnas": "minmax(160px,1fr) 130px 100px 80px" } as React.CSSProperties}>
        <div className="titulos"><span>Producto</span><span>Código</span><span>Existencias</span><span /></div>
        {!lista.items.length && <Nada>Nada por aquí.</Nada>}
        {lista.items.map((p) => <div key={p.id} className="fila-tabla clicable" role="button" tabIndex={0} title="Ver cuánto hay en cada sede" onClick={() => setViendo(p)} onKeyDown={(e) => { if (e.key === "Enter") setViendo(p); }}>
          <span><b>{p.title}</b></span><span className="apagado codigo">{p.sku || "—"}</span>
          <span className={p.stockQuantity === 0 ? "rojo" : ""}>{p.stockQuantity ?? "Sin contar"}</span>
          <span className="acciones-fila">{mover && <button className="boton chico" onClick={(e) => { e.stopPropagation(); setMoviendo(p); }}>Mover</button>}</span></div>)}
      </div>
      <Paginador pagina={pagina} total={lista.total} que="productos" ir={setPagina} />
    </>}
    {viendo && <Existencias producto={viendo} estado={estado} cerrar={() => setViendo(null)} verFicha={() => { const p = viendo; setViendo(null); void s.hacer(async () => setFicha(await s.api<Producto>(`${s.base}/products/${p.id}`))); }}
      registrar={mover && !viendo.kitKind ? () => { setMoviendo(viendo); setViendo(null); } : undefined} />}
    {moviendo && <VentanaDeStock producto={moviendo} cerrar={() => setMoviendo(null)} hecho={() => { setMoviendo(null); setVuelta((v) => v + 1); }} />}
    {ficha && <EditorDeProducto original={ficha} cerrar={() => { setFicha(null); setVuelta((v) => v + 1); }} />}
  </>;
}

/** El panel de la web: cuanto hay de un producto en cada sede. "Sin registro" no es lo mismo que cero. */
export function Existencias({ producto, estado, cerrar, registrar, verFicha }: { producto: Producto; estado?: Estado | null; cerrar: () => void; registrar?: () => void; verFicha?: () => void }) {
  const s = useServidor();
  const [datos, setDatos] = useState<PorSede | null>(null);
  const [general, setGeneral] = useState<Estado | null>(estado ?? null);
  useEffect(() => { void s.hacer(async () => {
    if (!estado) setGeneral(await s.api(`${s.base}/inventory`));
    setDatos(await s.api(`${s.base}/inventory/products/${producto.id}/locations`));
  }); }, []);
  const n = producto.stockQuantity;
  const sinControlSeVende = general?.untrackedSellable ?? !(general?.locationsEnabled || general?.source === "LUCIA" || general?.stockControl);
  const [tono, texto, detalle] = !producto.published ? ["#888", "No publicado", "No se muestra ni se vende."]
    : !producto.available ? ["#888", "No disponible", "Está publicado pero marcado como no disponible."]
    : producto.priceCents <= 0 ? ["#888", "Sin precio", "No se vende hasta tener precio."]
    : n == null ? sinControlSeVende ? ["#30a46c", "Disponible", "Sin control de existencias: se vende sin contar unidades."] : ["#e5484d", "Agotado", "Sin control de existencias: no se vende hasta registrarle unidades."]
    : n <= 0 ? ["#e5484d", "Agotado", "No tiene unidades para vender en línea."] : ["#30a46c", "Disponible", `${n} unidades para vender en línea.`];
  const filas = datos ? [...datos.ubicaciones.filter((u) => u.activa), ...datos.ubicaciones.filter((u) => !u.activa && u.cantidad !== 0)] : [];
  const conSedes = !!general?.locationsEnabled && filas.length > 0;
  const total = !conSedes ? n : n == null && filas.every((u) => u.registrada === false) ? null : datos!.ubicaciones.filter((u) => u.activa).reduce((a, u) => a + u.cantidad, 0);
  const enLinea = datos?.ubicaciones.filter((u) => u.activa && u.vendeEnLinea).reduce((a, u) => a + u.cantidad, 0) ?? 0;

  useEffect(() => {
    const tecla = (e: KeyboardEvent) => { if (e.key === "Escape") { e.stopPropagation(); cerrar(); } };
    addEventListener("keydown", tecla, true);
    return () => removeEventListener("keydown", tecla, true);
  }, [cerrar]);
  const control = producto.kitKind ? "Unidades calculadas" : n == null ? "Sin control" : "Con control";
  const cifra = (t: string, v: number | null | undefined) => <div className="cifra-simple chica"><small>{t}</small><b>{v ?? "—"}</b></div>;
  const panel = <aside className="panel-existencias" aria-label="Existencias del producto">
    <header><b>Existencias del producto</b><button className="icono" aria-label="Cerrar" onClick={cerrar}><X size={15} /></button></header>
    <div className="cuerpo-panel">
      <div className="fila arriba"><Miniatura url={producto.imageUrl} lado={62} /><span className="crece columna-chica"><b>{producto.title}</b><small className="codigo">{producto.sku || "Sin referencia"}</small>
        <span className="fila"><span className="sello" style={{ color: tono, background: `color-mix(in srgb, ${tono} 13%, transparent)` }}>{texto}</span>
          <span className="sello" style={{ color: "#888", background: "color-mix(in srgb, #888 13%, transparent)" }}>{control}</span></span></span></div>
      <small>{detalle}</small>
      {producto.kitKind ? <small>Un {producto.kitKind === "COMBO" ? "combo" : "kit"} no tiene existencias propias: sus unidades salen de las de sus componentes, sede por sede.</small>
        : !datos ? (s.fallo ? <Falla texto={s.fallo} /> : <Cargando />) : <>
          <div className="fila">{cifra("Existencias totales", total)}{cifra("Para vender en línea", n)}</div>
          {conSedes ? <>
            <div className="bloque">{filas.map((u) => <div key={u.ubicacionId} className="renglon-bloque" style={{ opacity: u.activa ? 1 : 0.55 }}>
              <span className="crece columna-chica"><span>{u.ubicacion}</span><small>{[u.principal && "Principal", u.tipo === "WAREHOUSE" && "Bodega", u.tipo === "VIRTUAL" && "Virtual", !u.vendeEnLinea && "No vende en línea", !u.activa && "Inactiva"].filter(Boolean).join(" · ")}</small></span>
              {u.registrada === false ? <small>Sin registro</small> : <b className={u.cantidad <= 0 ? "rojo" : ""}>{u.cantidad}</b>}</div>)}</div>
            {n != null && n !== enLinea && <small>⚠ Las cifras no cuadran: en línea hay {n} y las sedes que venden en línea suman {enLinea}. Registra un conteo.</small>}
          </> : datos.sedesDeLucia?.length ? <><b>Por sede, según Lucía</b><div className="bloque">{datos.sedesDeLucia.map((x) => <div key={x.codigo} className="renglon-bloque"><span className="crece codigo">{x.codigo}</span><b>{x.cantidad}</b></div>)}</div></>
            : <small>Este negocio no lleva sus existencias por sede: el stock es uno solo. Las sedes de inventario se activan en la web, en Inventario &gt; Ubicaciones.</small>}
        </>}
    </div>
    <footer>{verFicha && <button className="boton" onClick={verFicha}>Ver ficha</button>}{registrar && <button className="boton oscuro" onClick={registrar}>{n == null ? "Empezar a llevar" : "Registrar"}</button>}</footer>
  </aside>;
  const pagina = document.querySelector(".pagina");
  return pagina ? createPortal(panel, pagina) : panel;
}

function VentanaDeStock({ producto, cerrar, hecho }: { producto: Producto; cerrar: () => void; hecho: () => void }) {
  const s = useServidor();
  const [o, setO] = useState({ tipo: producto.stockQuantity == null ? "CONTEO" : "ENTRADA", cantidad: "", motivo: "PURCHASE", nota: "" });
  const [aviso, setAviso] = useState<string | null>(null);
  // La llave evita que un doble clic cuente dos veces; si se cambia lo escrito, es otra operacion.
  const llave = useRef(crypto.randomUUID());
  const pon = (k: keyof typeof o) => (v: string) => { llave.current = crypto.randomUUID(); setO((x) => ({ ...x, [k]: v, ...(k === "tipo" ? { motivo: CAUSAS[v]?.[0][0] ?? "" } : {}) })); };
  const guardar = () => {
    const n = Number(o.cantidad);
    if (!/^\d+$/.test(o.cantidad) || n < (o.tipo === "CONTEO" ? 0 : 1) || n > 1_000_000) return setAviso("Escribe la cantidad.");
    setAviso(null);
    void s.hacer(async () => {
      await s.api(`${s.base}/inventory/operations`, "POST", { type: o.tipo, productId: producto.id, quantity: n,
        ...(o.tipo === "CONTEO" ? producto.stockQuantity == null ? {} : { seenStock: producto.stockQuantity } : { cause: o.motivo }), ...(o.nota.trim() ? { note: o.nota.slice(0, 500) } : {}) },
        { "Idempotency-Key": llave.current });
      hecho();
    });
  };
  return <Ventana titulo={producto.title} cerrar={cerrar}>
    <p>Ahora hay: {producto.stockQuantity ?? "sin contar"}</p>
    <Pestanas opciones={producto.stockQuantity == null ? [["CONTEO", "Conté lo que hay"]] : [["ENTRADA", "Llegó mercancía"], ["SALIDA", "Salió sin venderse"], ["CONTEO", "Conté lo que hay"]]} elegida={o.tipo} elegir={pon("tipo")} />
    <Campo titulo={o.tipo === "CONTEO" ? "Cuántas hay" : "Cuántas"} valor={o.cantidad} cambiar={pon("cantidad")} />
    {CAUSAS[o.tipo] && <Selector titulo="Por qué" valor={o.motivo} cambiar={pon("motivo")} opciones={CAUSAS[o.tipo]} />}
    <Campo titulo="Nota (opcional)" valor={o.nota} cambiar={pon("nota")} />
    <Falla texto={aviso ?? s.fallo} />
    <footer><button className="boton oscuro" disabled={s.cargando} onClick={guardar}>Guardar</button></footer>
  </Ventana>;
}

const cuerpoDeSede = (b: { nombre: string; tipo: string; sedeId?: string; vendeEnLinea: boolean; prioridad?: number | string; activa: boolean }) => ({
  name: b.nombre.trim(), kind: b.tipo, sellsOnline: b.vendeEnLinea, dispatchPriority: Number(b.prioridad ?? 100), active: b.activa,
  // La sede comercial se respeta: la app no la cambia.
  ...(b.sedeId ? { branchId: b.sedeId } : {}),
});

function useSedes() {
  const s = useServidor();
  const [sedes, setSedes] = useState<Sedes | null>(null);
  const leer = useCallback(() => s.hacer(async () => setSedes(await s.api(`${s.base}/inventory/locations`))), [s.api, s.base]);
  useEffect(() => { void leer(); }, [leer]);
  const enviar = async (metodo: string, sufijo: string, cuerpo?: unknown) => {
    const bien = await s.hacer(() => s.api(`${s.base}/inventory/locations${sufijo}`, metodo, cuerpo));
    if (bien) await leer();
    return bien;
  };
  return { s, sedes, enviar };
}

function SedesDeInventario() {
  const { puede } = useApp();
  const { s, sedes, enviar } = useSedes();
  const [editando, setEditando] = useState<{ id?: string; nombre: string; tipo: string; sedeId?: string; vendeEnLinea: boolean; prioridad: string; activa: boolean } | null>(null);
  const [principal, setPrincipal] = useState("Principal");
  const [tipo, setTipo] = useState("STORE");
  const [confirmando, setConfirmando] = useState(false);
  if (!sedes) return s.fallo ? <Falla texto={s.fallo} /> : <Cargando />;
  const borrador = (x?: Sede) => ({ id: x?.id, nombre: x?.nombre ?? "", tipo: x?.tipo ?? "STORE", sedeId: x?.sedeId, vendeEnLinea: x?.vendeEnLinea ?? true, prioridad: String(x?.prioridad ?? 100), activa: x?.activa ?? true });

  if (!sedes.activas) return <div className="tarjeta columna-chica">
    <b>Llevar el inventario por sede</b>
    <small>{sedes.viejas ? "Activaste las sedes antes, pero tu sistema de facturación mandó el inventario después. Al activarlas de nuevo, lo que hay hoy queda en la principal."
      : "Hoy tienes un solo inventario. Al activarlo, todo lo que hay pasa a tu sede principal y después puedes crear las demás y trasladar entre ellas."}</small>
    {puede("POST_UBICACIONES") && <><Campo titulo="Nombre de la principal" valor={principal} cambiar={setPrincipal} /><Selector titulo="Tipo" valor={tipo} cambiar={setTipo} opciones={TIPOS} />
      <button className="boton oscuro a-la-izquierda" disabled={!principal.trim() || s.cargando} onClick={() => setConfirmando(true)}>Activar sedes</button></>}
    <Falla texto={s.fallo} />
    {confirmando && <Confirmar titulo="¿Activar el inventario por sede?" detalle={`Todo tu inventario quedará en «${principal}».`} accion="Activar" cerrar={() => setConfirmando(false)}
      hacer={() => void enviar("POST", "/enable", cuerpoDeSede({ nombre: principal, tipo, vendeEnLinea: true, activa: true }))} />}
  </div>;

  return <>
    <Cabeza explica="Cada sede lleva sus propias unidades. Las ventas en línea salen primero de la principal." fallo={s.fallo} boton={puede("POST_UBICACIONES") && "Nueva sede"} accion={() => setEditando(borrador())} />
    {sedes.lista.map((x) => <div key={x.id} className="tarjeta fila" style={{ opacity: x.activa ? 1 : 0.6 }}>
      <span className="icono-fila">{x.tipo === "WAREHOUSE" ? <Package size={17} /> : x.tipo === "VIRTUAL" ? <Cloud size={17} /> : <Store size={17} />}</span>
      <span className="crece columna-chica"><b>{x.nombre}</b><small>{[TIPOS.find((t) => t[0] === x.tipo)?.[1] ?? x.tipo, x.principal && "Principal", x.vendeEnLinea ? "Vende en línea" : "No vende en línea", !x.activa && "Apagada"].filter(Boolean).join(" · ")}</small></span>
      <span className="columna-chica valor"><b>{x.unidades ?? 0}</b><small>unidades en {x.productos ?? 0} productos</small></span>
      {puede("PUT_UBICACIONES") && <Desplegable titulo={`Opciones de ${x.nombre}`} opciones={[{ texto: "Editar", hacer: () => setEditando(borrador(x)) },
        ...(!x.principal && x.activa ? [{ texto: "Hacerla principal", hacer: () => void enviar("POST", `/${x.id}/principal`) }] : []),
        ...(!x.principal ? [{ texto: x.activa ? "Apagar" : "Encender", hacer: () => void enviar("PUT", `/${x.id}`, cuerpoDeSede({ ...x, activa: !x.activa })) }] : [])]}><MoreHorizontal size={15} /></Desplegable>}
    </div>)}
    {editando && <Ventana titulo={editando.id ? "Editar sede" : "Nueva sede"} cerrar={() => setEditando(null)}>
      <Campo titulo="Nombre" guia="Bodega norte" valor={editando.nombre} cambiar={(nombre) => setEditando({ ...editando, nombre })} />
      <Selector titulo="Tipo" valor={editando.tipo} cambiar={(t) => setEditando({ ...editando, tipo: t })} opciones={TIPOS} />
      <Casilla titulo="Sus unidades se pueden vender en línea" puesta={editando.vendeEnLinea} cambiar={(v) => setEditando({ ...editando, vendeEnLinea: v })} />
      <Campo titulo="Prioridad de despacho (menor sale primero)" valor={editando.prioridad} cambiar={(prioridad) => setEditando({ ...editando, prioridad })} />
      <Falla texto={s.fallo} />
      <footer><button className="boton oscuro" disabled={s.cargando || !editando.nombre.trim() || !/^\d+$/.test(editando.prioridad)}
        onClick={async () => { if (await enviar(editando.id ? "PUT" : "POST", editando.id ? `/${editando.id}` : "", cuerpoDeSede(editando))) setEditando(null); }}>Guardar</button></footer>
    </Ventana>}
  </>;
}

function Traslados() {
  const { puede } = useApp();
  const { s, sedes } = useSedes();
  const [lista, setLista] = useState<Traslado[] | null>(null);
  const [abierto, setAbierto] = useState(false);
  const leer = () => s.hacer(async () => setLista((await s.api<{ elementos: Traslado[] }>(`${s.base}/inventory/transfers?page=0&size=50`)).elementos));
  useEffect(() => { void leer(); }, []);
  const activas = sedes?.lista.filter((x) => x.activa) ?? [];
  return <>
    <Cabeza explica={!sedes || activas.length > 1 ? "Mercancía que pasó de una sede a otra." : "Para trasladar necesitas al menos dos sedes (se crean en «Sedes»)."} fallo={s.fallo}
      boton={activas.length > 1 && puede("TRANSFER_INVENTARIO") && "Trasladar"} accion={() => setAbierto(true)} />
    {!lista ? <Cargando /> : <div className="tabla" style={{ "--columnas": "minmax(160px,1fr) 90px 140px 140px" } as React.CSSProperties}>
      <div className="titulos"><span>De dónde a dónde</span><span>Unidades</span><span>Quién</span><span>Cuándo</span></div>
      {!lista.length && <Nada>Todavía no hay traslados.</Nada>}
      {lista.map((t) => <div key={t.id} className="fila-tabla"><span className="columna-chica"><b>{t.origen} → {t.destino}</b>{t.nota && <small>{t.nota}</small>}</span><span>{t.unidades}</span>
        <span className="apagado">{t.creadoPorNombre ?? "—"}</span><span className="apagado">{cuando(t.creado)}</span></div>)}
    </div>}
    {abierto && <VentanaDeTraslado sedes={activas} cerrar={() => setAbierto(false)} hecho={() => { setAbierto(false); void leer(); }} />}
  </>;
}

function VentanaDeTraslado({ sedes, cerrar, hecho }: { sedes: Sede[]; cerrar: () => void; hecho: () => void }) {
  const s = useServidor();
  const [destino, setDestino] = useState(sedes.find((x) => x.principal)?.id ?? "");
  const [origen, setOrigen] = useState(sedes.find((x) => !x.principal)?.id ?? "");
  const [lineas, setLineas] = useState<{ producto: Producto; cantidad: string; hay: number }[]>([]);
  const [nota, setNota] = useState("");
  const [busqueda, setBusqueda] = useState("");
  const [hallados, setHallados] = useState<Producto[]>([]);
  const llave = useRef(crypto.randomUUID());
  useEffect(() => { llave.current = crypto.randomUUID(); }, [origen, destino, lineas, nota]);
  useEffect(() => {
    if (busqueda.trim().length < 2) return setHallados([]);
    const r = setTimeout(() => void s.hacer(async () => setHallados((await s.api<{ items: Producto[] }>(`${s.base}/products/page?page=0&size=8&q=${encodeURIComponent(busqueda)}`)).items)), 300);
    return () => clearTimeout(r);
  }, [busqueda]);
  const problema = (l: (typeof lineas)[number]) => !(+l.cantidad > 0 && /^\d+$/.test(l.cantidad)) ? "Escribe cuántas" : +l.cantidad > l.hay ? `Solo hay ${l.hay}` : null;
  const mala = lineas.find(problema);
  const falta = !origen || !destino ? "Elige de dónde sale y a dónde entra." : origen === destino ? "Elige dos sedes distintas."
    : !lineas.length ? "Agrega al menos un producto." : mala ? `${mala.producto.title}: ${problema(mala)!.toLowerCase()}.` : null;
  const agregar = (p: Producto) => void s.hacer(async () => {
    const d = await s.api<PorSede>(`${s.base}/inventory/products/${p.id}/locations`);
    setLineas((l) => [...l, { producto: p, cantidad: "1", hay: d.ubicaciones.find((u) => u.ubicacionId === origen)?.cantidad ?? 0 }]);
    setBusqueda("");
  });
  const trasladar = () => void s.hacer(async () => {
    await s.api(`${s.base}/inventory/transfers`, "POST", { fromLocationId: origen, toLocationId: destino, lines: lineas.map((l) => ({ productId: l.producto.id, quantity: +l.cantidad })), ...(nota.trim() ? { note: nota } : {}) },
      { "Idempotency-Key": llave.current });
    hecho();
  });
  const opciones = sedes.map((x) => [x.id, x.nombre] as [string, string]);
  return <Ventana titulo="Trasladar mercancía" cerrar={cerrar}>
    {/* Cambiar de origen cambia lo que hay: se vuelve a elegir. */}
    <div className="fila arriba"><Selector titulo="Sale de" valor={origen} cambiar={(v) => { setOrigen(v); setLineas([]); }} opciones={opciones} /><ArrowRight size={14} /><Selector titulo="Entra a" valor={destino} cambiar={setDestino} opciones={opciones} /></div>
    <Campo titulo="Agregar producto" guia="Nombre o código" valor={busqueda} cambiar={setBusqueda} />
    {hallados.filter((p) => !lineas.some((l) => l.producto.id === p.id)).map((p) => <button key={p.id} className="fila-menu" disabled={s.cargando} onClick={() => agregar(p)}><span className="crece">{p.title}</span>+</button>)}
    {lineas.map((l, i) => <div key={l.producto.id} className="fila">
      <span className="crece columna-chica"><b>{l.producto.title}</b><small className={problema(l) ? "rojo" : ""}>{problema(l) ?? `Hay ${l.hay} en la sede de origen`}</small></span>
      <input className="entrada corta" aria-label={`Cuántas de ${l.producto.title}`} value={l.cantidad} onChange={(e) => setLineas(lineas.map((x, j) => j === i ? { ...x, cantidad: e.target.value } : x))} />
      <button className="icono" aria-label={`Quitar ${l.producto.title}`} onClick={() => setLineas(lineas.filter((_, j) => j !== i))}><X size={12} /></button></div>)}
    <Campo titulo="Observaciones (opcional)" guia="Quién lo lleva" valor={nota} cambiar={setNota} />
    <Falla texto={s.fallo} />
    <footer><small className="crece">{falta ?? `${lineas.reduce((a, l) => a + +l.cantidad, 0)} unidades`}</small><button className="boton oscuro" disabled={!!falta || s.cargando} onClick={trasladar}>Trasladar</button></footer>
  </Ventana>;
}
