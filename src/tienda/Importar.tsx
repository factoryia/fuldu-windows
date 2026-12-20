// Importar: fuente → columnas → que se crea y que cambia → hecho (Tienda/ImportarView.swift).
import { useRef, useState } from "react";
import { Upload } from "lucide-react";
import { Ventana } from "../bandeja/comunes";
import { Casilla, Falla, Pestanas, Selector, useServidor } from "../paginas/comun";
import { dinero, type Producto } from "./datos";
import { CAMPOS, cuerpoNuevo, cuerpoSobre, deTexto, filasDe, hojaDe, leerArchivo, planear, sugerir, type Cambio, type Campo, type Destino, type Hoja, type Tipo } from "./hoja";

const OPCIONES: [string, string][] = [["nada", "No traer"], ["detalle", "Como detalle"], ...Object.entries(CAMPOS).filter(([k]) => k !== "imagen").map(([k, v]) => [k, v[0]] as [string, string])];
const REEMPLAZABLES: Campo[] = ["precio", "oferta", "existencias", "nombre", "descripcion", "categoria", "marca"];
const COLOR: Record<Tipo, string> = { Nuevo: "bien", Cambia: "", Revisar: "", Igual: "", "No se puede": "mal" };

export function Importar({ cerrar }: { cerrar: () => void }) {
  const s = useServidor();
  const [hoja, setHoja] = useState<Hoja | null>(null);
  const [destinos, setDestinos] = useState<Destino[]>([]);
  const [pegado, setPegado] = useState("");
  const [reemplazar, setReemplazar] = useState(new Set<Campo>(["precio", "oferta", "existencias"]));
  const [ocultar, setOcultar] = useState(true);
  const [cambios, setCambios] = useState<Cambio[] | null>(null);
  const [filtro, setFiltro] = useState("");
  const [avance, setAvance] = useState<string | null>(null);
  const [resultado, setResultado] = useState<{ creados: number; actualizados: number; fallos: string[] } | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const elegir = useRef<HTMLInputElement>(null);
  const detener = useRef(false);

  const usar = (h: Hoja | null) => {
    if (!h) return setAviso("No encontré una tabla: la primera fila son los títulos.");
    setAviso(null); setHoja(h); setDestinos(sugerir(h.columnas));
  };
  const comparar = () => {
    if (!destinos.includes("nombre") && !destinos.includes("codigo")) return setAviso("Di cuál columna es el nombre o el código.");
    setAviso(null);
    void s.hacer(async () => setCambios(planear(filasDe(hoja!, destinos), await s.api<Producto[]>(`${s.base}/products`, "GET", undefined, undefined, 120000), reemplazar)));
  };
  const elegidos = cambios?.filter((c) => c.incluir) ?? [];
  const nuevos = elegidos.filter((c) => !c.producto).length;

  async function aplicar() {
    const r = { creados: 0, actualizados: 0, fallos: [] as string[] };
    detener.current = false;
    for (const [n, c] of elegidos.entries()) {
      if (detener.current) { r.fallos.push("Se detuvo antes de terminar."); break; }
      setAvance(`Guardando ${n + 1} de ${elegidos.length}…`);
      try {
        if (c.producto) {
          const completo = await s.api<Producto>(`${s.base}/products/${c.producto.id}`);
          await s.api(`${s.base}/products/${completo.id}`, "PUT", cuerpoSobre(c.fila, completo, reemplazar));
          r.actualizados++;
        } else {
          const p = await s.api<Producto>(`${s.base}/products`, "POST", cuerpoNuevo(c.fila));
          r.creados++;
          // Nacen publicados: se ocultan para revisarlos antes de que se vean.
          if (ocultar) await s.api(`${s.base}/products/${p.id}/published`, "PUT", { published: false });
        }
      } catch (e) { r.fallos.push(`${c.fila.nombre || c.producto?.title || "Fila"}: ${e instanceof Error ? e.message : "sin conexión"}`); }
    }
    setAvance(null); setResultado(r);
  }
  const cambiar = (id: number, x: Partial<Cambio>) => setCambios((l) => l && l.map((c) => c.id === id ? { ...c, ...x } : c));
  const esOtro = (c: Cambio) => {
    const completo = !!c.fila.nombre && c.fila.precio !== undefined;
    cambiar(c.id, { producto: undefined, tipo: completo ? "Nuevo" : "No se puede", incluir: completo, notas: completo ? [] : ["Es nuevo, pero le falta nombre o precio."] });
  };
  // Cerrar a medias detiene el guardado.
  const salir = () => { detener.current = true; cerrar(); };

  return <Ventana titulo="Importar productos" cerrar={salir} ancha>
    {resultado ? <>
      <b>{resultado.creados} creados y {resultado.actualizados} actualizados.</b>
      {ocultar && resultado.creados > 0 && <small>Los nuevos quedaron ocultos.</small>}
      {resultado.fallos.map((f, i) => <small key={i} className="rojo">{f}</small>)}
      <footer><button className="boton principal" onClick={cerrar}>Terminar</button></footer>
    </> : cambios ? <>
      <Pestanas opciones={[["", `Todos ${cambios.length}`], ...(["Nuevo", "Cambia", "Revisar", "Igual", "No se puede"] as Tipo[]).map((t) => [t, `${t} ${cambios.filter((c) => c.tipo === t).length}`] as [string, string]).filter((x) => !x[1].endsWith(" 0"))]} elegida={filtro} elegir={setFiltro} />
      <div className="lista alta">{cambios.filter((c) => !filtro || c.tipo === filtro).slice(0, 300).map((c) => <div key={c.id} className="fila renglon">
        <input type="checkbox" aria-label={`Incluir ${c.fila.nombre}`} checked={c.incluir} disabled={!!avance || !["Nuevo", "Cambia"].includes(c.tipo)} onChange={(e) => cambiar(c.id, { incluir: e.target.checked })} />
        <span className="crece columna-chica"><b>{c.fila.nombre || c.producto?.title || "Sin nombre"}</b>
          <small className={c.raro ? "rojo" : ""}>{c.tipo === "Nuevo" ? [c.fila.precio !== undefined && dinero(c.fila.precio), c.fila.existencias !== undefined && `${c.fila.existencias} unidades`, c.fila.categoria].filter(Boolean).join(" · ") : c.notas.join(" · ")}</small></span>
        {c.tipo === "Revisar" ? <><button className="pastilla" onClick={() => cambiar(c.id, { tipo: "Cambia", incluir: true })}>Es el mismo</button><button className="pastilla" onClick={() => esOtro(c)}>Es otro</button></>
          : <span className={"estado " + COLOR[c.tipo]}>{c.tipo}</span>}
      </div>)}</div>
      <footer>{avance ? <><small>{avance}</small><span className="crece" /><button className="boton" onClick={() => { detener.current = true; }}>Detener</button></> : <>
        <button className="boton" onClick={() => setCambios(null)}>Atrás</button>
        <button className="boton principal" disabled={!elegidos.length} onClick={() => void aplicar()}>Crear {nuevos} y actualizar {elegidos.length - nuevos}</button></>}</footer>
    </> : hoja ? <>
      <small>{hoja.filas.length} productos. ¿Qué es cada columna?</small>
      <div className="lista alta">{hoja.columnas.map((titulo, i) => <div key={i} className="fila renglon">
        <span className="crece columna-chica"><b>{titulo}</b><small>{hoja.filas.slice(0, 12).map((f) => f[i].slice(0, 30)).filter(Boolean).slice(0, 3).join(" · ")}</small></span>
        {/* Un campo solo puede salir de una columna. */}
        <Selector valor={destinos[i]} opciones={OPCIONES} cambiar={(v) => setDestinos(destinos.map((d, j) => j === i ? v as Destino : d === v && v !== "nada" && v !== "detalle" ? "nada" : d))} />
      </div>)}</div>
      <small>Reemplazar en los que ya tienes</small>
      <div className="botones">{REEMPLAZABLES.map((c) => <button key={c} className={"pastilla" + (reemplazar.has(c) ? " puesta" : "")} aria-pressed={reemplazar.has(c)}
        onClick={() => { const n = new Set(reemplazar); if (!n.delete(c)) n.add(c); setReemplazar(n); }}>{CAMPOS[c][0]}</button>)}</div>
      <Casilla titulo="Dejar ocultos los nuevos" puesta={ocultar} cambiar={setOcultar} />
      <Falla texto={aviso ?? s.fallo} />
      <footer><button className="boton" onClick={() => setHoja(null)}>Atrás</button><button className="boton principal" disabled={s.cargando} onClick={comparar}>{s.cargando ? "Comparando…" : "Comparar"}</button></footer>
    </> : <>
      <button className="anadir-archivo" onClick={() => elegir.current?.click()}><Upload size={20} /><b>Elegir archivo</b><small>Excel, CSV o JSON</small></button>
      <input ref={elegir} type="file" hidden accept=".xlsx,.csv,.tsv,.txt,.json" onChange={(e) => {
        const a = e.target.files?.[0]; e.target.value = "";
        if (a) leerArchivo(a).then(usar).catch(() => setAviso("No pude leer ese archivo."));
      }} />
      <textarea className="entrada" rows={6} aria-label="Celdas pegadas" placeholder="O pega aquí las celdas de Excel" value={pegado} onChange={(e) => setPegado(e.target.value)} />
      <Falla texto={aviso} />
      <footer><button className="boton principal" disabled={!pegado.trim()} onClick={() => usar(hojaDe(deTexto(pegado)))}>Usar lo pegado</button></footer>
    </>}
  </Ventana>;
}
