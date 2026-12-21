// La lista de productos y su ficha (ProductosDeTienda.swift).
import { useCallback, useEffect, useRef, useState } from "react";
import { ImagePlus, X } from "lucide-react";
import { Confirmar, Ventana } from "../bandeja/comunes";
import { Campo, Cargando, Casilla, Falla, Nada, Selector, useApp, useServidor } from "../paginas/comun";
import { UNIDADES, dinero, leerDinero, leerPeso, paraEditar, pesoEnKilos, textoPlano, type Producto } from "./datos";
import { Miniatura, POR_PAGINA, Paginador, useSenal } from "./piezas";
import { Existencias } from "./Inventario";
import { Importar } from "./Importar";

export function Productos({ busqueda, filtro, nuevo = 0, importar = 0 }: { busqueda: string; filtro: string; nuevo?: number; importar?: number }) {
  const { puede } = useApp();
  const s = useServidor();
  const [pagina, setPagina] = useState(0);
  const [lista, setLista] = useState<{ items: Producto[]; total: number } | null>(null);
  const [abierto, setAbierto] = useState<{ producto?: Producto } | null>(null);
  const [viendo, setViendo] = useState<Producto | null>(null);
  const turno = useRef(0);
  const [importando, setImportando] = useState(false);
  useSenal(nuevo, () => setAbierto({}));
  useSenal(importar, () => setImportando(true));

  const cargar = useCallback(async () => {
    const mio = ++turno.current;
    const q = new URLSearchParams({ page: String(pagina), size: String(POR_PAGINA) });
    if (busqueda) q.set("q", busqueda);
    if (filtro === "published" || filtro === "hidden") q.set("publicacion", filtro);
    if (filtro === "agotado") q.set("stock", "agotado");
    await s.hacer(async () => {
      const r = await s.api<{ items: Producto[]; total: number }>(`${s.base}/products/page?${q}`);
      if (mio !== turno.current) return;
      // La pagina dejo de existir (se borro algo): a la ultima que si.
      const ultima = Math.max(0, Math.ceil(r.total / POR_PAGINA) - 1);
      if (pagina > ultima) setPagina(ultima); else setLista(r);
    });
  }, [s.api, s.base, busqueda, filtro, pagina]);
  useEffect(() => { setPagina(0); }, [busqueda, filtro]);
  useEffect(() => { const r = setTimeout(() => void cargar(), busqueda ? 300 : 0); return () => clearTimeout(r); }, [cargar]);

  const publicar = (p: Producto, si: boolean) => void s.hacer(async () => {
    const n = await s.api<Producto>(`${s.base}/products/${p.id}/published`, "PUT", { published: si });
    setLista((l) => l && { ...l, items: l.items.map((x) => x.id === n.id ? n : x) });
  });
  /** La ficha entera antes de editar: la lista no trae el peso. */
  const abrir = (p: Producto) => void s.hacer(async () => setAbierto({ producto: await s.api<Producto>(`${s.base}/products/${p.id}`) }));
  const detalle = (p: Producto) => [...(p.attributes ?? []).map((a) => `${a.name}: ${a.value}`), ...(p.available ? [] : ["No disponible"])].join(" · ");

  return <>
    <Falla texto={s.fallo} />
    {!lista ? <Cargando /> : <>
      <div className="tabla" style={{ "--columnas": "minmax(180px,1fr) 130px 110px 96px 70px" } as React.CSSProperties}>
        <div className="titulos"><span>Producto</span><span>Categoría</span><span>Precio</span><span>Existencias</span><span>Publicado</span></div>
        {!lista.items.length && <Nada>{busqueda || filtro ? "Ninguno coincide." : "Todavía no hay productos. Crea el primero con «Nuevo producto»."}</Nada>}
        {lista.items.map((p) => <div key={p.id} className="fila-producto">
          <button className="producto" onClick={() => abrir(p)}><Miniatura url={p.imageUrl} lado={40} />
            <span className="columna-chica"><b>{p.title}</b>{detalle(p) && <small>{detalle(p)}</small>}</span></button>
          <span className="apagado">{p.category || "—"}</span>
          <span className="columna-chica"><span>{dinero(p.effectivePriceCents ?? p.priceCents)}</span>{p.effectivePriceCents != null && p.effectivePriceCents < p.priceCents && <small><s>{dinero(p.priceCents)}</s></small>}</span>
          <button className={"enlace-suave" + (p.stockQuantity === 0 ? " rojo" : "")} title="Ver cuánto hay en cada sede" onClick={() => setViendo(p)}>{p.stockQuantity == null ? "Sin contar" : p.stockQuantity === 0 ? "Agotado" : p.stockQuantity} ›</button>
          <span><input type="checkbox" role="switch" className="interruptor" aria-label="Publicado" title={p.published ? "Se ve en tu tienda" : "Oculto"} checked={p.published} disabled={!puede("PUT_PRODUCTOS")} onChange={(e) => publicar(p, e.target.checked)} /></span>
        </div>)}
      </div>
      <Paginador pagina={pagina} total={lista.total} que="productos" ir={setPagina} />
    </>}
    {importando && <Importar cerrar={() => { setImportando(false); void cargar(); }} />}
    {viendo && <Existencias producto={viendo} cerrar={() => setViendo(null)} verFicha={() => { const p = viendo; setViendo(null); abrir(p); }} />}
    {abierto && <EditorDeProducto original={abierto.producto} cerrar={() => { setAbierto(null); void cargar(); }} />}
  </>;
}

const borrador = (p?: Producto) => ({
  titulo: p?.title ?? "", precio: paraEditar(p?.priceCents), oferta: paraEditar(p?.salePriceCents), categoria: p?.category ?? "", existencias: p?.stockQuantity == null ? "" : String(p.stockQuantity),
  codigo: p?.sku ?? "", descripcion: textoPlano(p?.description ?? ""), disponible: p?.available ?? true, atributos: p?.attributes ?? [], marca: p?.brand ?? "",
  unidad: p?.unit ?? "UNIDAD", peso: pesoEnKilos(p?.weightGrams), modoDeUso: textoPlano(p?.usageInstructions ?? ""), costo: paraEditar(p?.unitCostCents),
});
type Borrador = ReturnType<typeof borrador>;

function falta(b: Borrador) {
  if (!b.titulo.trim()) return "Ponle un nombre.";
  if (leerDinero(b.precio) == null) return "Escribe el precio.";
  if (b.oferta && leerDinero(b.oferta) == null) return "El precio de oferta no se entiende.";
  if (b.existencias && !/^\d+$/.test(b.existencias)) return "Las existencias son un número, o vacío si no las cuentas.";
  if (b.peso && leerPeso(b.peso) == null) return "El peso va en kilos, por ejemplo 0,5.";
  if (b.costo && leerDinero(b.costo) == null) return "El costo no se entiende.";
  return null;
}

/** Editar manda la ficha entera: lo que aqui no se muestra vuelve como estaba. */
function cuerpo(b: Borrador, o?: Producto) {
  const c: Record<string, unknown> = {
    title: b.titulo.trim(),
    // Un precio que no se toco conserva sus centavos.
    priceCents: o && paraEditar(o.priceCents) === b.precio ? o.priceCents : leerDinero(b.precio),
    available: b.disponible,
    // El texto que no se toco conserva su formato.
    description: o?.description && textoPlano(o.description) === b.descripcion ? o.description : b.descripcion,
    brand: b.marca.trim(), unit: b.unidad, category: b.categoria.trim(),
    attributes: b.atributos.filter((a) => a.name.trim() && a.value.trim()),
  };
  const oferta = o?.salePriceCents != null && paraEditar(o.salePriceCents) === b.oferta ? o.salePriceCents : leerDinero(b.oferta);
  if (oferta != null) c.salePriceCents = oferta;
  if (b.existencias) c.stockQuantity = Number(b.existencias);
  const peso = o?.weightGrams != null && pesoEnKilos(o.weightGrams) === b.peso ? o.weightGrams : leerPeso(b.peso);
  if (peso != null) c.weightGrams = peso;
  // Sin enviarlo, el modo de uso queda como estaba; el costo, igual.
  if (b.modoDeUso !== textoPlano(o?.usageInstructions ?? "")) c.usageInstructions = b.modoDeUso;
  if (b.costo !== paraEditar(o?.unitCostCents)) { c.unitCostProvided = true; c.unitCostCents = leerDinero(b.costo); }
  if (o) {
    c.sku = o.sku ?? "";
    // La promocion no se toca, y el stock solo si aqui se cambio.
    c.promotionAction = "KEEP";
    c.previousStockProvided = true;
    if (o.stockQuantity != null) c.previousStockQuantity = o.stockQuantity;
  } else if (b.codigo.trim()) c.sku = b.codigo.trim();
  return c;
}

export function EditorDeProducto({ original: inicial, cerrar }: { original?: Producto; cerrar: () => void }) {
  const { puede } = useApp();
  const s = useServidor();
  const [original, setOriginal] = useState(inicial);
  const [b, setB] = useState(() => borrador(inicial));
  const [porSubir, setPorSubir] = useState<{ archivo: File; url: string }[]>([]);
  const [aviso, setAviso] = useState<string | null>(null);
  const [borrar, setBorrar] = useState(false);
  const [categorias, setCategorias] = useState<string[]>([]);
  const elegir = useRef<HTMLInputElement>(null);
  const [colecciones, setColecciones] = useState<{ id: string; name: string }[]>([]);
  const [marcadas, setMarcadas] = useState<string[]>([]);
  /** Como estaban; null mientras no se sepa, para no borrarlas sin querer. */
  const antes = useRef<string[] | null>(inicial ? null : []);
  useEffect(() => {
    s.api<{ id: string; name: string }[]>(`${s.base}/collections`).then(setColecciones).catch(() => {});
    if (inicial) s.api<string[]>(`${s.base}/products/${inicial.id}/collections`).then((ids) => { antes.current = ids; setMarcadas(ids); }).catch(() => {});
  }, []);
  const editable = puede(original ? "PUT_PRODUCTOS" : "POST_PRODUCTOS");
  useEffect(() => { s.api<{ categories: string[] }>(`${s.base}/products/facets`).then((f) => setCategorias(f.categories)).catch(() => {}); }, []);
  const pon = <K extends keyof Borrador>(k: K) => (v: Borrador[K]) => setB((x) => ({ ...x, [k]: v }));

  /** Sube las fotos una a una; devuelve las que no entraron. */
  async function subir(id: string, cola: typeof porSubir) {
    const quedan = [...cola];
    await s.hacer(async () => {
      while (quedan.length) {
        const datos = new FormData();
        datos.append("file", quedan[0].archivo);
        setOriginal(await s.api<Producto>(`${s.base}/products/${id}/images`, "POST", datos, undefined, 120000));
        URL.revokeObjectURL(quedan.shift()!.url);
      }
    });
    setPorSubir(quedan);
    return quedan;
  }
  function escogidas(archivos: File[]) {
    const buenas = archivos.filter((f) => f.size <= 5 * 1024 * 1024).map((archivo) => ({ archivo, url: URL.createObjectURL(archivo) }));
    setAviso(buenas.length < archivos.length ? "Las fotos pueden pesar hasta 5 MB." : null);
    const cola = [...porSubir, ...buenas];
    setPorSubir(cola);
    if (original) void subir(original.id, cola);
  }
  async function guardar() {
    const f = falta(b);
    setAviso(f);
    if (f) return;
    let p: Producto | undefined;
    await s.hacer(async () => { p = await s.api<Producto>(original ? `${s.base}/products/${original.id}` : `${s.base}/products`, original ? "PUT" : "POST", cuerpo(b, original)); });
    if (!p) return;
    setOriginal(p); setB(borrador(p));
    const id = p.id;
    if (antes.current && [...antes.current].sort().join() !== [...marcadas].sort().join()) {
      if (!(await s.hacer(() => s.api(`${s.base}/products/${id}/collections`, "PUT", { collectionIds: marcadas })))) return;
      antes.current = marcadas;
    }
    // Si una foto fallo, la ventana se queda para reintentar.
    if (!(await subir(p.id, porSubir)).length) cerrar();
  }
  const atributo = (i: number, k: "name" | "value", v: string) => pon("atributos")(b.atributos.map((a, j) => j === i ? { ...a, [k]: v } : a));

  return <>
    <Ventana titulo={original ? "Editar producto" : "Nuevo producto"} cerrar={cerrar} ancha="mucho">
      <div className="fila fotos">
        {original?.images?.map((f) => <span key={f.key} className="foto-producto"><Miniatura url={f.url} lado={72} /><button aria-label="Quitar foto" disabled={!editable}
          onClick={() => void s.hacer(async () => setOriginal(await s.api<Producto>(`${s.base}/products/${original.id}/images`, "PUT", { keys: original.images!.map((x) => x.key).filter((k) => k !== f.key) })))}><X size={11} /></button></span>)}
        {porSubir.map((f) => <span key={f.url} className="foto-producto"><img src={f.url} alt="" /><button aria-label="Quitar foto" onClick={() => setPorSubir(porSubir.filter((x) => x !== f))}><X size={11} /></button></span>)}
        <button className="anadir-foto" disabled={!editable} onClick={() => elegir.current?.click()}><ImagePlus size={17} /><small>Foto</small></button>
        <input ref={elegir} type="file" hidden multiple accept="image/png,image/jpeg,image/webp" onChange={(e) => { escogidas([...(e.target.files ?? [])]); e.target.value = ""; }} />
      </div>
      <div className="dos-lados">
        <div className="lado-izquierdo">
          <Campo titulo="Nombre" guia="Camiseta básica" valor={b.titulo} cambiar={pon("titulo")} />
          <Campo titulo="Descripción" filas={5} valor={b.descripcion} cambiar={pon("descripcion")} />
          <Campo titulo="Modo de uso (opcional)" filas={3} valor={b.modoDeUso} cambiar={pon("modoDeUso")} />
          <div className="columna-chica"><small>Detalles (talla, color, material…)</small>
            {b.atributos.map((a, i) => <div key={i} className="fila">
              <input className="entrada crece" aria-label="Detalle" placeholder="Talla" value={a.name} onChange={(e) => atributo(i, "name", e.target.value)} />
              <input className="entrada crece" aria-label="Valor" placeholder="M" value={a.value} onChange={(e) => atributo(i, "value", e.target.value)} />
              <button className="icono" aria-label="Quitar detalle" onClick={() => pon("atributos")(b.atributos.filter((_, j) => j !== i))}><X size={12} /></button></div>)}
            <button className="pastilla a-la-izquierda" onClick={() => pon("atributos")([...b.atributos, { name: "", value: "" }])}>Añadir detalle</button></div>
        </div>
        <div className="lado-derecho">
          <div className="fila arriba"><Campo titulo="Precio" guia="45.000" valor={b.precio} cambiar={pon("precio")} /><Campo titulo="Precio de oferta" valor={b.oferta} cambiar={pon("oferta")} /></div>
          {puede("GET_COSTOS_PRODUCTOS") && <Campo titulo="Costo (solo lo ves tú)" valor={b.costo} cambiar={puede("PUT_COSTOS_PRODUCTOS") ? pon("costo") : () => {}} />}
          <div className="fila abajo"><Campo titulo="Categoría" guia="Ropa" valor={b.categoria} cambiar={pon("categoria")} />
            {categorias.length > 0 && <Selector titulo="" valor="" cambiar={(v) => v && pon("categoria")(v)} opciones={[["", "Elegir"], ...categorias.map((c) => [c, c] as [string, string])]} />}</div>
          <Campo titulo="Marca" valor={b.marca} cambiar={pon("marca")} />
          <div className="fila arriba"><Campo titulo="Existencias" guia="Sin contar" valor={b.existencias} cambiar={original && !puede("PUT_INVENTARIO") ? () => {} : pon("existencias")} />
            <Campo titulo="Peso para envío (kg)" guia="0,5" valor={b.peso} cambiar={pon("peso")} /></div>
          <div className="fila"><small className="crece">Se vende por</small><Selector valor={b.unidad} cambiar={pon("unidad")} opciones={UNIDADES} /></div>
          {!original && <Campo titulo="Código (opcional)" valor={b.codigo} cambiar={pon("codigo")} />}
          {colecciones.length > 0 && antes.current && <div className="columna-chica"><small>Colecciones</small>
            {colecciones.map((c) => <Casilla key={c.id} titulo={c.name} puesta={marcadas.includes(c.id)} cambiar={(si) => setMarcadas(si ? [...marcadas, c.id] : marcadas.filter((x) => x !== c.id))} />)}</div>}
          <Casilla titulo="Disponible para pedir" puesta={b.disponible} cambiar={pon("disponible")} />
        </div>
      </div>
      <Falla texto={aviso ?? s.fallo} />
      <footer>
        {original && puede("DELETE_PRODUCTOS") && <button className="enlace rojo" onClick={() => setBorrar(true)}>Eliminar</button>}<span className="crece" />
        <button className="boton oscuro" disabled={s.cargando || !editable} onClick={() => void guardar()}>{s.cargando ? "Guardando…" : "Guardar"}</button>
      </footer>
    </Ventana>
    {borrar && original && <Confirmar titulo={`¿Eliminar «${original.title}»?`} detalle="No se puede deshacer." accion="Eliminar" cerrar={() => setBorrar(false)}
      hacer={async () => { if (await s.hacer(() => s.api(`${s.base}/products/${original.id}`, "DELETE"))) cerrar(); }} />}
  </>;
}
