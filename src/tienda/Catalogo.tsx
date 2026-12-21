// Categorias, colecciones, promociones, prioridades y condiciones (CatalogoView.swift).
import { useCallback, useEffect, useState } from "react";
import { Pencil, Plus, Trash2, X } from "lucide-react";
import { Confirmar, Ventana } from "../bandeja/comunes";
import { Campo, Cargando, Casilla, Falla, Nada, Pestanas, coincide, useApp, useServidor } from "../paginas/comun";
import { dinero, leerDinero, paraEditar } from "./datos";
import { Cabeza, SelectorDeProductos } from "./comun";

/** Lee una lista y deja volver a leerla despues de cada cambio. */
function useLista<T>(ruta: string) {
  const s = useServidor();
  const [datos, setDatos] = useState<T | null>(null);
  const leer = useCallback(() => s.hacer(async () => setDatos(await s.api<T>(s.base + ruta))), [s.api, s.base, ruta]);
  useEffect(() => { void leer(); }, [leer]);
  const cambiar = async (metodo: string, sufijo: string, cuerpo?: unknown) => {
    const bien = await s.hacer(() => s.api(s.base + sufijo, metodo, cuerpo));
    if (bien) await leer();
    return bien;
  };
  return { s, datos, setDatos, leer, cambiar };
}

interface Categoria { id: string; name: string; parentId?: string; products?: number; children?: Categoria[] }

export function Categorias() {
  const { puede } = useApp();
  const l = useLista<Categoria[]>("/categories");
  const [editando, setEditando] = useState<{ id?: string; padre?: string; nombre: string } | null>(null);
  const [borrar, setBorrar] = useState<Categoria | null>(null);
  const editable = puede("PUT_PRODUCTOS");
  const guardar = async () => {
    const e = editando!;
    const name = e.nombre.trim().slice(0, 100);
    // Sin el padre, el servidor la pasa a principal.
    if (name && await l.cambiar(e.id ? "PUT" : "POST", e.id ? `/categories/${e.id}` : "/categories", { name, ...(e.padre ? { parentId: e.padre } : {}) })) setEditando(null);
  };
  const fila = (c: Categoria, hija: boolean) => <div key={c.id} className="fila-tabla">
    <span><b style={{ paddingLeft: hija ? 24 : 0, fontWeight: hija ? 400 : 500 }}>{c.name}</b></span><span className="apagado">{c.products ?? 0}</span>
    <span className="acciones-fila">{editable && <>{!hija && <button className="icono" aria-label="Añadir dentro" title="Añadir dentro" onClick={() => setEditando({ padre: c.id, nombre: "" })}><Plus size={13} /></button>}
      <button className="icono" aria-label="Cambiar nombre" title="Cambiar nombre" onClick={() => setEditando({ id: c.id, padre: c.parentId, nombre: c.name })}><Pencil size={12} /></button>
      <button className="icono" aria-label="Eliminar" title="Eliminar" onClick={() => setBorrar(c)}><Trash2 size={12} /></button></>}</span>
  </div>;
  return <>
    <Cabeza explica="Cómo se agrupan tus productos en la tienda. Hasta dos niveles." fallo={l.s.fallo} boton={editable && "Nueva categoría"} accion={() => setEditando({ nombre: "" })} />
    {!l.datos ? <Cargando /> : <div className="tabla" style={{ "--columnas": "minmax(160px,1fr) 100px 100px" } as React.CSSProperties}>
      <div className="titulos"><span>Categoría</span><span>Productos</span><span /></div>
      {!l.datos.length && <Nada>Todavía no hay categorías.</Nada>}{l.datos.map((c) => [fila(c, false), ...(c.children ?? []).map((h) => fila(h, true))])}</div>}
    {editando && <Ventana titulo={editando.id ? "Cambiar el nombre" : "Nueva categoría"} cerrar={() => setEditando(null)}>
      <Campo titulo="Nombre" valor={editando.nombre} cambiar={(nombre) => setEditando({ ...editando, nombre })} />
      <Falla texto={l.s.fallo} />
      <footer><button className="boton oscuro" disabled={!editando.nombre.trim() || l.s.cargando} onClick={() => void guardar()}>Guardar</button></footer>
    </Ventana>}
    {borrar && <Confirmar titulo={`¿Eliminar «${borrar.name}»?`} detalle="Los productos no se borran." accion="Eliminar" cerrar={() => setBorrar(null)} hacer={() => void l.cambiar("DELETE", `/categories/${borrar.id}`)} />}
  </>;
}

interface Coleccion { id: string; name: string; description?: string; published?: boolean; productIds?: string[] }

export function Colecciones({ busqueda }: { busqueda: string }) {
  const { puede } = useApp();
  const l = useLista<Coleccion[]>("/collections");
  const [abierta, setAbierta] = useState<{ original?: Coleccion } | null>(null);
  const lista = l.datos?.filter((c) => !busqueda || coincide(c.name, busqueda));
  return <>
    <Cabeza explica="Grupos que armas a mano: novedades, regalos, lo de temporada." fallo={l.s.fallo} boton={puede("POST_COLECCIONES") && "Nueva colección"} accion={() => setAbierta({})} />
    {!lista ? <Cargando /> : <div className="tabla" style={{ "--columnas": "minmax(160px,1fr) 100px 110px" } as React.CSSProperties}>
      <div className="titulos"><span>Colección</span><span>Productos</span><span>En la tienda</span></div>
      {!lista.length && <Nada>Todavía no hay colecciones.</Nada>}
      {lista.map((c) => <button key={c.id} onClick={() => setAbierta({ original: c })}>
        <span className="columna-chica"><b>{c.name}</b>{c.description && <small>{c.description}</small>}</span><span className="apagado">{c.productIds?.length ?? 0}</span><span className="apagado">{c.published === false ? "Oculta" : "Visible"}</span></button>)}
    </div>}
    {abierta && <EditorDeColeccion original={abierta.original} cerrar={() => { setAbierta(null); void l.leer(); }} />}
  </>;
}

function EditorDeColeccion({ original, cerrar }: { original?: Coleccion; cerrar: () => void }) {
  const { puede } = useApp();
  const s = useServidor();
  const [nombre, setNombre] = useState(original?.name ?? "");
  const [descripcion, setDescripcion] = useState(original?.description ?? "");
  const [visible, setVisible] = useState(original?.published ?? true);
  const [elegidos, setElegidos] = useState<string[]>(original?.productIds ?? []);
  const [borrar, setBorrar] = useState(false);
  const guardar = async () => {
    const bien = await s.hacer(async () => {
      const c = await s.api<Coleccion>(`${s.base}/collections${original ? "/" + original.id : ""}`, original ? "PUT" : "POST", { name: nombre.slice(0, 80), description: descripcion.slice(0, 500), published: visible });
      await s.api(`${s.base}/collections/${c.id}/products`, "PUT", { productIds: elegidos });
    });
    if (bien) cerrar();
  };
  return <>
    <Ventana titulo={original ? "Editar colección" : "Nueva colección"} cerrar={cerrar}>
      <Campo titulo="Nombre" guia="Novedades" valor={nombre} cambiar={setNombre} />
      <Campo titulo="Descripción (opcional)" valor={descripcion} cambiar={setDescripcion} />
      <Casilla titulo="Visible en la tienda" puesta={visible} cambiar={setVisible} />
      <SelectorDeProductos elegidos={elegidos} cambiar={setElegidos} />
      <Falla texto={s.fallo} />
      <footer>{original && puede("DELETE_COLECCIONES") && <button className="enlace rojo" onClick={() => setBorrar(true)}>Eliminar</button>}<span className="crece" />
        <button className="boton oscuro" disabled={s.cargando || !nombre.trim() || !puede(original ? "PUT_COLECCIONES" : "POST_COLECCIONES")} onClick={() => void guardar()}>Guardar</button></footer>
    </Ventana>
    {borrar && <Confirmar titulo="¿Eliminar la colección?" detalle="Los productos no se borran." accion="Eliminar" cerrar={() => setBorrar(false)}
      hacer={async () => { if (await s.hacer(() => s.api(`${s.base}/collections/${original!.id}`, "DELETE"))) cerrar(); }} />}
  </>;
}

interface Promocion { id: string; name: string; type?: string; percent?: number; amountCents?: number; minQuantity?: number; startsOn?: string; endsOn?: string; active?: boolean; status?: string; productCount?: number }
const ESTADOS_DE_PROMO: Record<string, string> = { ACTIVE: "Activa", SCHEDULED: "Programada", EXPIRED: "Terminó", DISABLED: "Apagada" };
const descuento = (p: Promocion) => {
  const cuanto = p.type === "PORCENTAJE" ? `${p.percent ?? 0}%` : `${dinero(p.amountCents ?? 0)} por unidad`;
  return (p.minQuantity ?? 0) > 1 ? `${cuanto} llevando ${p.minQuantity} o más` : cuanto;
};

export function Promociones({ busqueda }: { busqueda: string }) {
  const { puede } = useApp();
  const l = useLista<Promocion[]>(`/promotions${busqueda ? "?q=" + encodeURIComponent(busqueda) : ""}`);
  const [creando, setCreando] = useState(false);
  const [borrar, setBorrar] = useState<Promocion | null>(null);
  return <>
    <Cabeza explica="Descuentos por porcentaje o por valor, con fechas." fallo={l.s.fallo} boton={puede("POST_PROMOCIONES") && "Nueva promoción"} accion={() => setCreando(true)} />
    {!l.datos ? <Cargando /> : <div className="tabla" style={{ "--columnas": "minmax(160px,1fr) 80px 150px 80px 80px" } as React.CSSProperties}>
      <div className="titulos"><span>Promoción</span><span>Productos</span><span>Vigencia</span><span>Estado</span><span /></div>
      {!l.datos.length && <Nada>Todavía no hay promociones.</Nada>}
      {l.datos.map((p) => { const estado = ESTADOS_DE_PROMO[p.status ?? ""] ?? (p.active ? "Activa" : "Apagada"); return <div key={p.id} className="fila-tabla">
        <span className="columna-chica"><b>{p.name}</b><small>{descuento(p)}</small></span><span className="apagado">{p.productCount ?? 0}</span>
        <span className="apagado">{p.startsOn ?? "ya"} → {p.endsOn ?? "sin fin"}</span><span className={estado === "Activa" ? "bien" : "apagado"}>{estado}</span>
        <span className="acciones-fila">{puede("PUT_PROMOCIONES") && <input type="checkbox" role="switch" className="interruptor" aria-label="Activa" checked={p.active ?? false} onChange={(e) => void l.cambiar("PUT", `/promotions/${p.id}`, { change: { active: e.target.checked } })} />}
          {puede("DELETE_PROMOCIONES") && <button className="icono" aria-label="Eliminar" title="Eliminar" onClick={() => setBorrar(p)}><Trash2 size={12} /></button>}</span></div>; })}
    </div>}
    {creando && <NuevaPromocion cerrar={() => { setCreando(false); void l.leer(); }} />}
    {borrar && <Confirmar titulo={`¿Eliminar «${borrar.name}»?`} detalle="Los productos vuelven a su precio." accion="Eliminar" cerrar={() => setBorrar(null)} hacer={() => void l.cambiar("DELETE", `/promotions/${borrar.id}`)} />}
  </>;
}

interface Revision { review: string; version?: string; requiresDecision?: boolean; counts?: { total?: number; conflicting?: number } }

function NuevaPromocion({ cerrar }: { cerrar: () => void }) {
  const s = useServidor();
  const [b, setB] = useState({ nombre: "", condiciones: "", tipo: "PORCENTAJE", valor: "", minimo: "", desde: "", hasta: "", productos: [] as string[] });
  const [aviso, setAviso] = useState<string | null>(null);
  const [revision, setRevision] = useState<Revision | null>(null);
  const pon = <K extends keyof typeof b>(k: K) => (v: (typeof b)[K]) => { setB((x) => ({ ...x, [k]: v })); setRevision(null); };
  const porcentaje = b.tipo === "PORCENTAJE";

  function falta() {
    if (!b.nombre.trim()) return "Ponle un nombre.";
    if (!b.condiciones.trim()) return "Escribe las condiciones que verá el cliente.";
    if (porcentaje ? !(/^\d+$/.test(b.valor) && +b.valor >= 1 && +b.valor <= 99) : !((leerDinero(b.valor) ?? 0) > 0 && leerDinero(b.valor)! % 100 === 0))
      return porcentaje ? "El descuento va de 1 a 99 por ciento." : "Escribe cuántos pesos se descuentan.";
    if (b.minimo && !(+b.minimo >= 2)) return "La cantidad mínima es 2 o más (o déjala vacía).";
    if (b.desde && b.hasta && b.hasta < b.desde) return "Termina antes de empezar.";
    if (!b.productos.length) return "Elige al menos un producto.";
    return null;
  }
  const cambio = (version?: string) => ({
    promotion: { name: b.nombre.trim().slice(0, 60), description: b.condiciones.slice(0, 500), type: porcentaje ? "PORCENTAJE" : "IMPORTE_POR_UNIDAD", active: true, audience: { all: true },
      ...(porcentaje ? { percent: +b.valor } : { amountCents: leerDinero(b.valor) }), ...(b.minimo ? { minQuantity: +b.minimo } : {}), ...(b.desde ? { startsOn: b.desde } : {}), ...(b.hasta ? { endsOn: b.hasta } : {}),
      ...(version ? { acceptance: { accepted: true, version } } : {}) },
    add: { productIds: b.productos }, active: true,
  });
  /** `conflictos`: "EXCLUDE" deja fuera los que chocan; "REPLACE" les quita la otra. */
  const crear = async (r: Revision, conflictos: string) => {
    if (await s.hacer(() => s.api(`${s.base}/promotions`, "POST", { change: cambio(r.version), resolution: { conflicts: conflictos, excludeCompatible: false, excludeNotApplicable: true, review: r.review } }))) cerrar();
  };
  const revisar = () => {
    const f = falta();
    setAviso(f);
    // Antes de guardar, el servidor dice con que choca.
    if (!f) void s.hacer(async () => {
      const r = await s.api<Revision>(`${s.base}/promotions/review`, "POST", { change: cambio() });
      if (r.requiresDecision && (r.counts?.conflicting ?? 0) > 0) setRevision(r); else await crear(r, "EXCLUDE");
    });
  };
  return <Ventana titulo="Nueva promoción" cerrar={cerrar}>
    <Campo titulo="Nombre" guia="Fin de semana" valor={b.nombre} cambiar={pon("nombre")} />
    <Campo titulo="Condiciones que verá el cliente" guia="Válido hasta agotar existencias" valor={b.condiciones} cambiar={pon("condiciones")} />
    <Pestanas opciones={[["PORCENTAJE", "Porcentaje"], ["PESOS", "Pesos por unidad"]]} elegida={b.tipo} elegir={pon("tipo")} />
    <div className="fila arriba"><Campo titulo={porcentaje ? "Descuento (%)" : "Descuento en pesos"} guia={porcentaje ? "15" : "5.000"} valor={b.valor} cambiar={pon("valor")} />
      <Campo titulo="Desde cuántas unidades" guia="Cualquiera" valor={b.minimo} cambiar={pon("minimo")} /></div>
    <div className="fila arriba"><Campo titulo="Empieza (opcional)" tipo="date" valor={b.desde} cambiar={pon("desde")} /><Campo titulo="Termina (opcional)" tipo="date" valor={b.hasta} cambiar={pon("hasta")} /></div>
    <SelectorDeProductos elegidos={b.productos} cambiar={pon("productos")} />
    {revision && <div className="tarjeta columna-chica"><b>{revision.counts?.conflicting ?? 0} de {revision.counts?.total ?? 0} productos ya tienen otra promoción.</b>
      <div className="botones"><button className="boton" onClick={() => void crear(revision, "EXCLUDE")}>Dejar esos como están</button><button className="boton" onClick={() => void crear(revision, "REPLACE")}>Cambiarles a esta</button></div></div>}
    <Falla texto={aviso ?? s.fallo} />
    <footer><button className="boton oscuro" disabled={s.cargando} onClick={revisar}>Crear y activar</button></footer>
  </Ventana>;
}

interface Marca { key: string; label: string; products?: number; prioritized: boolean }

export function Prioridades() {
  const { puede } = useApp();
  const l = useLista<{ brands: Marca[] }>("/catalog-priorities");
  return <>
    <Cabeza explica="Las marcas que tu agente y tu tienda muestran primero." fallo={l.s.fallo} />
    {!l.datos ? <Cargando /> : <div className="tabla" style={{ "--columnas": "minmax(160px,1fr) 100px 70px" } as React.CSSProperties}>
      <div className="titulos"><span>Marca</span><span>Productos</span><span>Primero</span></div>
      {!l.datos.brands.length && <Nada>Aparecen cuando tus productos tengan marca.</Nada>}
      {l.datos.brands.map((m) => <div key={m.key} className="fila-tabla"><span><b>{m.label}</b></span><span className="apagado">{m.products ?? 0}</span>
        <span><input type="checkbox" role="switch" className="interruptor" aria-label={`${m.label} primero`} checked={m.prioritized} disabled={!puede("PUT_PRIORIDADES")}
          onChange={(e) => void l.s.hacer(async () => l.setDatos(await l.s.api(`${l.s.base}/catalog-priorities/brands`, "PUT", { brand: m.label, prioritized: e.target.checked })))} /></span></div>)}
    </div>}
  </>;
}

interface Condicion {
  id: string; name: string; description?: string; audience?: string; customerTypeIds?: string[]; includeUntyped?: boolean; includeNew?: boolean; priceMode?: string; priceAdjustmentBasisPoints?: number;
  initialMinimumCents?: number; repurchaseMinimumCents?: number; tiers?: { name: string; fromCents: number; discountBasisPoints: number }[]; promotionPolicy?: string; priority?: number; active?: boolean; startsOn?: string; endsOn?: string; version?: number;
}

export function Condiciones() {
  const { puede } = useApp();
  const l = useLista<Condicion[]>("/commercial-conditions");
  const [abierta, setAbierta] = useState<{ original?: Condicion } | null>(null);
  return <>
    <Cabeza explica="Mínimos de compra y descuentos por volumen." fallo={l.s.fallo} boton={puede("POST_CONDICIONES_COMERCIALES") && "Nueva condición"} accion={() => setAbierta({})} />
    {!l.datos ? <Cargando /> : <div className="tabla" style={{ "--columnas": "minmax(160px,1fr) 120px 80px 60px" } as React.CSSProperties}>
      <div className="titulos"><span>Condición</span><span>Primera compra</span><span>Escalones</span><span>Activa</span></div>
      {!l.datos.length && <Nada>Todavía no hay condiciones.</Nada>}
      {l.datos.map((c) => <div key={c.id} className="fila-tabla clicable" role="button" tabIndex={0} onClick={() => setAbierta({ original: c })} onKeyDown={(e) => { if (e.key === "Enter") setAbierta({ original: c }); }}>
        <span><b>{c.name}</b></span><span className="apagado">{dinero(c.initialMinimumCents ?? 0)}</span><span className="apagado">{c.tiers?.length ?? 0}</span>
        <span onClick={(e) => e.stopPropagation()}><input type="checkbox" role="switch" className="interruptor" aria-label="Activa" checked={c.active ?? false} disabled={!puede("STATUS_CONDICIONES_COMERCIALES")}
          onChange={(e) => void l.cambiar("POST", `/commercial-conditions/${c.id}/status`, { active: e.target.checked, version: c.version ?? 1 })} /></span></div>)}
    </div>}
    {abierta && <EditorDeCondicion original={abierta.original} cerrar={() => { setAbierta(null); void l.leer(); }} />}
  </>;
}

function EditorDeCondicion({ original: o, cerrar }: { original?: Condicion; cerrar: () => void }) {
  const { puede } = useApp();
  const s = useServidor();
  const [b, setB] = useState({
    nombre: o?.name ?? "", descripcion: o?.description ?? "", primera: o ? paraEditar(o.initialMinimumCents ?? 0) : "", recompra: o ? paraEditar(o.repurchaseMinimumCents ?? 0) : "",
    suma: o?.promotionPolicy !== "EXCLUIDAS", escalones: (o?.tiers ?? []).map((t) => ({ nombre: t.name, desde: paraEditar(t.fromCents), porcentaje: String(t.discountBasisPoints / 100).replace(".", ",") })),
  });
  const [aviso, setAviso] = useState<string | null>(null);
  const pon = <K extends keyof typeof b>(k: K) => (v: (typeof b)[K]) => setB((x) => ({ ...x, [k]: v }));
  const puntos = (t: string) => { const n = Number(t.replace(",", ".")); return t.trim() && n >= 0 && n <= 100 ? Math.round(n * 100) : null; };
  const escalon = (i: number, k: "nombre" | "desde" | "porcentaje", guia: string) =>
    <input className="entrada crece" aria-label={guia} placeholder={guia} value={b.escalones[i][k]} onChange={(e) => pon("escalones")(b.escalones.map((x, j) => j === i ? { ...x, [k]: e.target.value } : x))} />;

  function guardar() {
    const f = !b.nombre.trim() ? "Ponle un nombre."
      : (b.primera && leerDinero(b.primera) == null) || (b.recompra && leerDinero(b.recompra) == null) ? "Los mínimos son valores en pesos."
      : b.escalones.some((x) => !x.nombre || leerDinero(x.desde) == null || puntos(x.porcentaje) == null) ? "Cada escalón lleva nombre, desde cuánto y qué descuento." : null;
    setAviso(f);
    if (f) return;
    // Editar reemplaza toda la condicion: lo que aqui no se muestra vuelve igual.
    const c = {
      name: b.nombre.trim().slice(0, 80), description: b.descripcion.slice(0, 500), audience: o?.audience ?? "TODOS", customerTypeIds: o?.customerTypeIds ?? [],
      includeUntyped: o?.includeUntyped ?? false, includeNew: o?.includeNew ?? false, priceMode: o?.priceMode ?? "GENERAL",
      initialMinimumCents: leerDinero(b.primera) ?? 0, repurchaseMinimumCents: leerDinero(b.recompra) ?? 0,
      tiers: b.escalones.map((x) => ({ name: x.nombre, fromCents: leerDinero(x.desde), discountBasisPoints: puntos(x.porcentaje) })),
      promotionPolicy: b.suma ? "SUMAN" : "EXCLUIDAS", priority: o?.priority ?? 100, active: o?.active ?? false,
      ...(o?.priceMode === "AJUSTE" && o.priceAdjustmentBasisPoints != null ? { priceAdjustmentBasisPoints: o.priceAdjustmentBasisPoints } : {}),
      ...(o?.startsOn ? { startsOn: o.startsOn } : {}), ...(o?.endsOn ? { endsOn: o.endsOn } : {}),
    };
    void s.hacer(async () => {
      await s.api(`${s.base}/commercial-conditions${o ? "/" + o.id : ""}`, o ? "PUT" : "POST", o ? { condition: c, version: o.version ?? 1 } : c);
      cerrar();
    });
  }
  return <Ventana titulo={o ? "Editar condición" : "Nueva condición"} cerrar={cerrar}>
    <Campo titulo="Nombre" guia="Mayoristas" valor={b.nombre} cambiar={pon("nombre")} />
    <Campo titulo="Descripción (opcional)" valor={b.descripcion} cambiar={pon("descripcion")} />
    <div className="fila arriba"><Campo titulo="Mínimo de la primera compra" guia="0" valor={b.primera} cambiar={pon("primera")} /><Campo titulo="Mínimo al volver a comprar" guia="0" valor={b.recompra} cambiar={pon("recompra")} /></div>
    <Casilla titulo="Se suma con las promociones" puesta={b.suma} cambiar={pon("suma")} />
    <small>Descuentos por volumen</small>
    {b.escalones.map((_, i) => <div key={i} className="fila">{escalon(i, "nombre", "Nombre")}{escalon(i, "desde", "Desde $")}{escalon(i, "porcentaje", "% de descuento")}
      <button className="icono" aria-label="Quitar escalón" onClick={() => pon("escalones")(b.escalones.filter((_, j) => j !== i))}><X size={12} /></button></div>)}
    {b.escalones.length < 10 && <button className="pastilla a-la-izquierda" onClick={() => pon("escalones")([...b.escalones, { nombre: "", desde: "", porcentaje: "" }])}>Añadir escalón</button>}
    <Falla texto={aviso ?? s.fallo} />
    <footer><button className="boton oscuro" disabled={s.cargando || !puede(o ? "PUT_CONDICIONES_COMERCIALES" : "POST_CONDICIONES_COMERCIALES")} onClick={guardar}>Guardar</button></footer>
  </Ventana>;
}
