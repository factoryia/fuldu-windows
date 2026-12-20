// Leer la fuente, saber que es cada columna y compararla con el catalogo (Tienda/Importacion.swift).
import { dinero, textoPlano, type Producto } from "./datos";

export interface Hoja { columnas: string[]; filas: string[][] }

/** La primera fila con dos casillas o mas son los titulos. */
export function hojaDe(tabla: string[][]): Hoja | null {
  const limpias = tabla.map((f) => f.map((x) => x.trim()));
  const i = limpias.findIndex((f) => f.filter(Boolean).length >= 2);
  if (i < 0) return null;
  const columnas = limpias[i].map((t, n) => t || `Columna ${n + 1}`);
  const filas = limpias.slice(i + 1).filter((f) => f.some(Boolean)).map((f) => columnas.map((_, n) => f[n] ?? ""));
  return filas.length ? { columnas, filas } : null;
}

/** CSV, TSV o celdas pegadas, con comillas. */
export function deTexto(texto: string): string[][] {
  const primera = texto.slice(0, texto.indexOf("\n") + 1 || undefined);
  const sep = ["\t", ";", ",", "|"].sort((a, b) => primera.split(b).length - primera.split(a).length)[0];
  const tabla: string[][] = [[]];
  let celda = "", comillas = false;
  for (let i = 0; i < texto.length; i++) {
    const c = texto[i];
    if (comillas) { if (c !== '"') celda += c; else if (texto[i + 1] === '"') { celda += '"'; i++; } else comillas = false; }
    else if (c === '"' && !celda) comillas = true;
    else if (c === sep) { tabla[tabla.length - 1].push(celda); celda = ""; }
    else if (c === "\n") { tabla[tabla.length - 1].push(celda); celda = ""; tabla.push([]); }
    else if (c !== "\r") celda += c;
  }
  tabla[tabla.length - 1].push(celda);
  return tabla;
}

function deJson(texto: string): string[][] {
  let j = JSON.parse(texto);
  if (!Array.isArray(j)) j = Object.values(j).find(Array.isArray) ?? [];
  const columnas = [...new Set<string>(j.flatMap((o: object) => Object.keys(o ?? {})))];
  return [columnas, ...j.map((o: Record<string, unknown>) => columnas.map((c) => o?.[c] == null ? "" : typeof o[c] === "object" ? JSON.stringify(o[c]) : String(o[c])))];
}

/** Un .xlsx es un zip con XML: se abre la primera hoja sin librerias. */
async function deExcel(datos: ArrayBuffer): Promise<string[][]> {
  const v = new DataView(datos);
  let fin = datos.byteLength - 22;
  while (fin >= 0 && v.getUint32(fin, true) !== 0x06054b50) fin--;
  if (fin < 0) throw new Error("no es un Excel");
  const entradas = new Map<string, { metodo: number; tam: number; en: number }>();
  let p = v.getUint32(fin + 16, true);
  for (let n = v.getUint16(fin + 10, true); n > 0; n--) {
    const largo = v.getUint16(p + 28, true);
    entradas.set(new TextDecoder().decode(new Uint8Array(datos, p + 46, largo)), { metodo: v.getUint16(p + 10, true), tam: v.getUint32(p + 20, true), en: v.getUint32(p + 42, true) });
    p += 46 + largo + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
  }
  const xml = async (nombre: string) => {
    const e = entradas.get(nombre);
    if (!e) return null;
    const desde = e.en + 30 + v.getUint16(e.en + 26, true) + v.getUint16(e.en + 28, true);
    const crudo = new Blob([new Uint8Array(datos, desde, e.tam)]);
    const t = await new Response(e.metodo === 8 ? crudo.stream().pipeThrough(new DecompressionStream("deflate-raw")) : crudo.stream()).text();
    return new DOMParser().parseFromString(t, "application/xml");
  };
  const etiquetas = (d: Document | Element, n: string) => [...d.getElementsByTagName(n)];
  const textos = etiquetas((await xml("xl/sharedStrings.xml")) ?? new Document(), "si").map((si) => etiquetas(si, "t").map((t) => t.textContent).join(""));
  const hoja = [...entradas.keys()].filter((k) => /^xl\/worksheets\/sheet\d+\.xml$/.test(k)).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))[0];
  const d = hoja ? await xml(hoja) : null;
  if (!d) throw new Error("sin hojas");
  return etiquetas(d, "row").map((r) => {
    const fila: string[] = [];
    for (const c of etiquetas(r, "c")) {
      const letras = c.getAttribute("r")?.replace(/\d/g, "");
      const col = letras ? [...letras].reduce((n, l) => n * 26 + l.charCodeAt(0) - 64, 0) - 1 : fila.length;
      const t = c.getAttribute("t"), valor = etiquetas(c, "v")[0]?.textContent ?? "";
      while (fila.length < col) fila.push("");
      fila[col] = t === "s" ? textos[Number(valor)] ?? "" : t === "inlineStr" ? etiquetas(c, "t").map((x) => x.textContent).join("") : valor;
    }
    return fila;
  });
}

export async function leerArchivo(a: File): Promise<Hoja> {
  const nombre = a.name.toLowerCase();
  const datos = await a.arrayBuffer();
  let tabla: string[][];
  if (nombre.endsWith(".xlsx")) tabla = await deExcel(datos);
  else {
    let texto = new TextDecoder("utf-8").decode(datos);
    // Excel en Windows guarda los CSV en Latin-1.
    if (texto.includes("\uFFFD")) texto = new TextDecoder("windows-1252").decode(datos);
    tabla = nombre.endsWith(".json") ? deJson(texto) : deTexto(texto);
  }
  const h = hojaDe(tabla);
  if (!h) throw new Error("vacio");
  return h;
}

export const CAMPOS = {
  codigo: ["Código", "codigo", "sku", "referencia", "ref", "cod", "id producto", "code", "item"],
  barras: ["Código de barras", "codigo de barras", "codigo barras", "barras", "ean", "ean13", "gtin", "upc", "barcode"],
  nombre: ["Nombre", "nombre", "producto", "titulo", "articulo", "name", "title", "nombre del producto", "item name"],
  precio: ["Precio", "precio", "valor", "precio venta", "precio de venta", "price", "pvp", "precio unitario"],
  oferta: ["Precio de oferta", "oferta", "precio oferta", "precio de oferta", "precio promocion", "sale price"],
  existencias: ["Existencias", "existencias", "stock", "cantidad", "inventario", "disponibles", "saldo", "qty", "quantity"],
  categoria: ["Categoría", "categoria", "category", "linea", "familia", "grupo"],
  marca: ["Marca", "marca", "brand", "fabricante"],
  descripcion: ["Descripción", "descripcion", "description"],
  imagen: ["Foto (dirección web)", "foto", "imagen", "image", "url imagen", "image url"],
} satisfies Record<string, string[]>;
export type Campo = keyof typeof CAMPOS;
export type Destino = Campo | "nada" | "detalle";

export const clave = (t: string) => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean).join(" ");

/** Por el titulo de cada columna. */
export function sugerir(columnas: string[]): Destino[] {
  const claves = columnas.map(clave);
  const d: Destino[] = columnas.map(() => "nada");
  const usados = new Set<string>();
  for (const exacto of [true, false]) claves.forEach((c, i) => {
    if (d[i] !== "nada" || !c) return;
    const campo = (Object.keys(CAMPOS) as Campo[]).find((k) => !usados.has(k) && CAMPOS[k].slice(1).some((n) => exacto ? c === n : n.length > 3 && c.startsWith(n + " ")));
    if (campo) { d[i] = campo; usados.add(campo); }
  });
  claves.forEach((c, i) => { if (d[i] === "nada" && ["talla", "color", "material", "tamano", "presentacion", "sabor", "aroma", "tono", "medida", "peso", "modelo"].includes(c)) d[i] = "detalle"; });
  return d;
}

/** «$ 129.900», «129,900.00», «50000,50» o «1200» → centavos. */
export function centavos(texto: string): number | undefined {
  let t = texto.replace(/[^\d.,-]/g, "");
  if (t.startsWith("-")) return;
  t = t.replace(/-/g, "").replace(/[.,]+$/, "");
  if (!/\d/.test(t)) return;
  let entero = t, decimales = "";
  const i = Math.max(t.lastIndexOf("."), t.lastIndexOf(","));
  if (i >= 0) {
    const signo = t[i], despues = t.slice(i + 1), hayOtro = t.includes(signo === "." ? "," : "."), uno = t.split(signo).length === 2;
    // Un separador seguido de una o dos cifras son decimales; de tres, miles.
    if (uno && (hayOtro || despues.length !== 3)) { entero = t.slice(0, i); decimales = despues; }
  }
  const pesos = Number(entero.replace(/\D/g, "") || "0");
  return pesos < 1e10 ? pesos * 100 + Number((decimales + "00").slice(0, 2)) : undefined;
}

export interface Fila { codigo?: string; barras?: string; nombre: string; precio?: number; oferta?: number; existencias?: number; categoria?: string; marca?: string; descripcion?: string; detalles: { name: string; value: string }[] }

export const filasDe = (h: Hoja, destinos: Destino[]): Fila[] => h.filas.map((f) => {
  const r: Fila = { nombre: "", detalles: [] };
  destinos.forEach((d, i) => {
    const v = f[i];
    if (!v || d === "nada" || d === "imagen") return;
    if (d === "detalle") r.detalles.push({ name: h.columnas[i].slice(0, 60), value: v.slice(0, 120) });
    else if (d === "codigo") r.codigo = v.slice(0, 64);
    else if (d === "barras") r.barras = v;
    else if (d === "nombre") r.nombre = v.slice(0, 200);
    else if (d === "precio" || d === "oferta") r[d] = centavos(v);
    else if (d === "existencias") { const c = centavos(v); r.existencias = c === undefined ? undefined : Math.floor(c / 100); }
    else r[d] = v.slice(0, d === "categoria" ? 100 : d === "marca" ? 120 : 5000);
  });
  if (r.oferta !== undefined && (r.oferta <= 0 || (r.precio !== undefined && r.oferta >= r.precio))) r.oferta = undefined;
  return r;
});

export type Tipo = "Nuevo" | "Cambia" | "Revisar" | "Igual" | "No se puede";
export interface Cambio { id: number; fila: Fila; tipo: Tipo; producto?: Producto; notas: string[]; incluir: boolean; raro?: boolean }

type Reemplazo = Set<Campo>;
/** Reemplazar o solo llenar lo que este vacio. */
function toca<T>(campo: Campo, nuevo: T | undefined, actual: T | undefined | null, r: Reemplazo): T | undefined {
  if (nuevo === undefined || nuevo === "" || nuevo === actual) return;
  return r.has(campo) || actual === undefined || actual === null || actual === "" ? nuevo : undefined;
}

export function diferencias(f: Fila, p: Producto, r: Reemplazo): string[] {
  const d: string[] = [];
  let v: unknown;
  if ((v = toca("nombre", f.nombre, p.title, r))) d.push(`Nombre → ${v}`);
  if ((v = toca("precio", f.precio, p.priceCents, r)) !== undefined) d.push(`Precio ${dinero(p.priceCents)} → ${dinero(v as number)}`);
  if ((v = toca("oferta", f.oferta, p.salePriceCents, r)) !== undefined) d.push(`Oferta → ${dinero(v as number)}`);
  if ((v = toca("existencias", f.existencias, p.stockQuantity, r)) !== undefined) d.push(`Existencias ${p.stockQuantity ?? "sin contar"} → ${v}`);
  if ((v = toca("categoria", f.categoria, p.category ?? "", r))) d.push(`Categoría → ${v}`);
  if ((v = toca("marca", f.marca, p.brand ?? "", r))) d.push(`Marca → ${v}`);
  if (toca("descripcion", f.descripcion, textoPlano(p.description ?? ""), r)) d.push("Descripción");
  const nuevos = f.detalles.filter((x) => !(p.attributes ?? []).some((a) => clave(a.name) === clave(x.name)));
  if (nuevos.length) d.push("Añade " + nuevos.map((x) => `${x.name}: ${x.value}`).join(", "));
  return d;
}

export function planear(filas: Fila[], catalogo: Producto[], r: Reemplazo): Cambio[] {
  const porCodigo = new Map<string, Producto[]>(), porBarras = new Map<string, Producto[]>(), porNombre = new Map<string, Producto[]>();
  const junta = (m: Map<string, Producto[]>, k: string, p: Producto) => m.set(k, [...(m.get(k) ?? []), p]);
  const barras = ["codigo de barras", "codigo barras", "ean", "ean13", "ean 13", "gtin", "upc"];
  for (const p of catalogo) {
    if (p.sku) junta(porCodigo, p.sku.toLowerCase(), p);
    for (const a of p.attributes ?? []) if (barras.includes(clave(a.name))) junta(porBarras, a.value.toLowerCase(), p);
    junta(porNombre, clave(p.title), p);
  }
  function emparejar(f: Fila): [Producto | undefined, boolean] {
    const codigo = porCodigo.get(f.codigo?.toLowerCase() ?? "");
    if (codigo) { const e = codigo.find((p) => p.sku === f.codigo); return [e ?? codigo[0], !!e || codigo.length === 1]; }
    for (const b of [f.barras, f.codigo]) { const l = b ? porBarras.get(b.toLowerCase()) : undefined; if (l) return [l[0], l.length === 1]; }
    const n = clave(f.nombre);
    if (!n) return [undefined, false];
    // Mismo nombre: la talla o el color deciden cual es.
    const iguales = (porNombre.get(n) ?? []).filter((p) => f.detalles.every((d) => {
      const suyo = (p.attributes ?? []).find((a) => clave(a.name) === clave(d.name));
      return !suyo || clave(suyo.value) === clave(d.value);
    }));
    if (iguales.length) return [iguales[0], iguales.length === 1 && (!f.codigo || !iguales[0].sku)];
    if (porNombre.has(n)) return [undefined, false];
    const mias = new Set(n.split(" "));
    let cerca: Producto | undefined, mejor = 0;
    for (const p of catalogo) {
      const otras = new Set(clave(p.title).split(" "));
      const comunes = [...mias].filter((x) => otras.has(x)).length;
      const parecido = comunes / (mias.size + otras.size - comunes);
      if (parecido > mejor) { mejor = parecido; cerca = p; }
    }
    return mejor >= 0.6 ? [cerca, false] : [undefined, false];
  }
  const vistos = new Set<string>();
  return filas.map((f, id) => {
    const c: Cambio = { id, fila: f, tipo: "Nuevo", notas: [], incluir: false };
    const [p, seguro] = emparejar(f);
    c.producto = p;
    const huella = (seguro && p?.id) || [f.codigo?.toLowerCase() ?? "", clave(f.nombre), ...f.detalles.map((d) => clave(d.value))].join("|");
    if (vistos.has(huella)) return { ...c, tipo: "No se puede", notas: ["Está repetido en el archivo."] };
    vistos.add(huella);
    if (p) {
      c.notas = diferencias(f, p, r);
      const v = toca("precio", f.precio, p.priceCents, r);
      c.raro = v !== undefined && p.priceCents > 0 && (v <= p.priceCents / 2 || v >= p.priceCents * 2);
      if (!seguro) return { ...c, tipo: "Revisar", notas: [`Se parece a «${p.title}».`, ...c.notas] };
      return { ...c, tipo: c.notas.length ? "Cambia" : "Igual", incluir: c.notas.length > 0 };
    }
    if (!f.nombre || f.precio === undefined) return { ...c, tipo: "No se puede", notas: [f.nombre ? "Es nuevo, pero no tiene precio." : "No tiene nombre y no coincide con ninguno."] };
    return { ...c, incluir: true };
  });
}

/** Lo que se manda al crear; al actualizar se parte de la ficha entera para no borrar nada. */
export function cuerpoNuevo(f: Fila) {
  const atributos = f.detalles.slice(0, 20);
  if (f.barras && atributos.length < 20) atributos.push({ name: "Código de barras", value: f.barras });
  return { title: f.nombre, priceCents: f.precio ?? 0, available: true, attributes: atributos, sku: f.codigo, salePriceCents: f.oferta,
    stockQuantity: f.existencias, category: f.categoria, brand: f.marca, description: f.descripcion };
}

export function cuerpoSobre(f: Fila, p: Producto, r: Reemplazo) {
  const nuevos = f.detalles.filter((x) => !(p.attributes ?? []).some((a) => clave(a.name) === clave(x.name)));
  const existencias = toca("existencias", f.existencias, p.stockQuantity, r);
  return {
    title: toca("nombre", f.nombre, p.title, r) ?? p.title,
    priceCents: toca("precio", f.precio, p.priceCents, r) ?? p.priceCents,
    salePriceCents: toca("oferta", f.oferta, p.salePriceCents, r) ?? p.salePriceCents,
    category: toca("categoria", f.categoria, p.category ?? "", r) ?? p.category ?? "",
    brand: toca("marca", f.marca, p.brand ?? "", r) ?? p.brand ?? "",
    description: toca("descripcion", f.descripcion, textoPlano(p.description ?? ""), r) ?? p.description ?? "",
    stockQuantity: existencias ?? p.stockQuantity ?? undefined,
    available: p.available, unit: p.unit ?? "UNIDAD", weightGrams: p.weightGrams, sku: p.sku ?? "",
    attributes: [...(p.attributes ?? []), ...nuevos].slice(0, 20),
    promotionAction: "KEEP", previousStockProvided: true, previousStockQuantity: p.stockQuantity ?? undefined,
  };
}
