// Los paquetes de permiso, debajo de las personas: verlos, armarlos y borrarlos (Paginas/PaquetesView.swift).
import { useMemo, useState } from "react";
import { Check, ChevronDown, ChevronUp, Minus, Plus } from "lucide-react";
import { Confirmar, Ventana } from "../bandeja/comunes";
import { Falla, useApp, useServidor } from "./comun";
import { areas as NOMBRES_AREAS, especiales as NOMBRES_ESPECIALES, OPERACIONES, secciones as NOMBRES_SECCIONES } from "./nombresPermisos";

export interface Paquete { id: string; name: string; builtin: boolean; permissions: string[] }
interface Permiso { name: string; operation: string }
interface Seccion { section: string; permissions: Permiso[] }
interface Area { area: string; sections: Seccion[] }
export interface Disponibles { areas: Area[] }

const nombresDe = (a: Area | Seccion) => ("sections" in a ? a.sections.flatMap((s) => s.permissions) : a.permissions).map((p) => p.name);
const tituloArea = (a: Area) => NOMBRES_AREAS[a.area] ?? a.area;
const tituloSeccion = (s: Seccion) => NOMBRES_SECCIONES[s.section] ?? s.section;
const sinTildes = (t: string) => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/** Los del paquete que hoy valen en este negocio. Sin saber cuáles hay, se cuentan todos. */
const vigentes = (permisos: string[], d: Disponibles | null) => {
  if (!d) return permisos;
  const valen = new Set(d.areas.flatMap(nombresDe));
  return permisos.filter((p) => valen.has(p));
};

export function SeccionDePaquetes({ paquetes, disponibles, volver }: { paquetes: Paquete[]; disponibles: Disponibles | null; volver: () => void }) {
  const { puede, cuenta, permisos } = useApp();
  const s = useServidor();
  const [editando, setEditando] = useState<Paquete | "nuevo" | null>(null);
  const [borrando, setBorrando] = useState<Paquete | null>(null);
  // Un asesor solo puede dar lo que él tiene.
  const limite = cuenta.role === "AGENT" ? new Set(permisos) : null;

  return <section className="paquetes">
    <header className="fila">
      <div className="crece columna-chica"><b>Paquetes de permiso</b><small>Un paquete se aplica a varios asesores. El dueño no usa paquete: ya puede todo.</small></div>
      {puede("POST_PAQUETES") && <button className="boton" onClick={() => { s.setFallo(null); setEditando("nuevo"); }}><Plus size={14} /> Nuevo paquete</button>}
    </header>
    <div className="lista">{paquetes.map((p) => {
      const n = vigentes(p.permissions, disponibles).length;
      const cuantos = n === 0 ? "Solo bandeja" : `${n} ${n === 1 ? "permiso" : "permisos"}`;
      return <div key={p.id} className="tarjeta fila-tarjeta">
        <span className="crece columna-chica"><b>{p.name}</b><small>{p.builtin ? `${cuantos} · De fábrica` : cuantos}</small></span>
        <button className="boton" onClick={() => { s.setFallo(null); setEditando(p); }}>{puede("PUT_PAQUETES") ? "Editar" : "Ver"}</button>
        {!p.builtin && puede("DELETE_PAQUETES") && <button className="boton" onClick={() => setBorrando(p)}>Borrar</button>}
      </div>;
    })}</div>
    {editando && <Editor paquete={editando === "nuevo" ? null : editando} disponibles={disponibles} limite={limite}
      soloLectura={editando !== "nuevo" && !puede("PUT_PAQUETES")} cerrar={() => setEditando(null)} listo={() => { setEditando(null); volver(); }} />}
    {borrando && <Confirmar titulo={`¿Borrar el paquete ${borrando.name}?`} detalle="No se puede deshacer." accion="Borrar paquete" cerrar={() => setBorrando(null)}
      hacer={async () => { if (await s.hacer(() => s.api(`${s.base}/packs/${borrando.id}`, "DELETE"))) volver(); }} />}
    {!editando && !borrando && <Falla texto={s.fallo} />}
  </section>;
}

/** El paquete como árbol: cada área del menú, sus secciones y lo que se puede en cada una. */
function Editor({ paquete, disponibles, limite, soloLectura, cerrar, listo }: {
  paquete: Paquete | null; disponibles: Disponibles | null; limite: Set<string> | null; soloLectura: boolean; cerrar: () => void; listo: () => void;
}) {
  const s = useServidor();
  const originales = useMemo(() => new Set(paquete?.permissions ?? []), [paquete]);
  const [nombre, setNombre] = useState(paquete?.name ?? "");
  // Con todos, también los de módulos apagados que no se pintan: guardar los conserva.
  const [marcados, setMarcados] = useState(originales);
  const [filtro, setFiltro] = useState("");
  const [abiertas, setAbiertas] = useState<Set<string>>(new Set());
  const deFabrica = !!paquete?.builtin;

  // Quitar siempre se puede; agregar, solo lo que quien edita tiene.
  const puedeCambiar = (p: string) => !soloLectura && (!limite || limite.has(p) || originales.has(p));
  const cambiar = (nombres: string[]) => setMarcados((antes) => {
    const cambiables = nombres.filter(puedeCambiar), nuevo = new Set(antes);
    if (cambiables.every((p) => antes.has(p))) cambiables.forEach((p) => nuevo.delete(p)); else cambiables.forEach((p) => nuevo.add(p));
    return nuevo;
  });
  const marca = (nombres: string[]) => { const n = nombres.filter((p) => marcados.has(p)).length; return n === 0 ? "ninguno" : n === nombres.length ? "todos" : "algunos"; };

  const q = sinTildes(filtro.trim());
  const visibles = (disponibles?.areas ?? []).flatMap((a): Area[] => {
    if (!q || sinTildes(tituloArea(a)).includes(q)) return [a];
    const con = a.sections.filter((x) => sinTildes(tituloSeccion(x)).includes(q));
    return con.length ? [{ ...a, sections: con }] : [];
  });
  const dormidos = disponibles ? marcados.size - vigentes([...marcados], disponibles).length : 0;
  const falta = nombre.trim() ? "" : "Ponle un nombre.";

  const caja = (nombres: string[], etiqueta: string) => {
    const m = marca(nombres);
    return <button type="button" className={"marca " + m} aria-label={etiqueta} aria-checked={m === "todos" ? true : m === "algunos" ? "mixed" : false} role="checkbox"
      disabled={!nombres.some(puedeCambiar)} onClick={() => cambiar(nombres)}>{m === "todos" ? <Check size={12} strokeWidth={3} /> : m === "algunos" ? <Minus size={12} strokeWidth={3} /> : null}</button>;
  };
  const pastilla = (permiso: string, texto: string, etiqueta: string) =>
    <button type="button" className={"permiso" + (marcados.has(permiso) ? " puesta" : "")} role="checkbox" aria-checked={marcados.has(permiso)} aria-label={etiqueta}
      disabled={!puedeCambiar(permiso)} onClick={() => cambiar([permiso])}><span className={"marca " + (marcados.has(permiso) ? "todos" : "ninguno")}>{marcados.has(permiso) && <Check size={12} strokeWidth={3} />}</span>{texto}</button>;

  const guardar = async () => {
    const cuerpo = { name: nombre.trim(), permissions: [...marcados].sort() };
    const ruta = `${s.base}/packs` + (paquete ? `/${paquete.id}` : "");
    if (await s.hacer(() => s.api(ruta, paquete ? "PATCH" : "POST", cuerpo))) listo();
  };

  return <Ventana titulo={!paquete ? "Nuevo paquete" : soloLectura ? paquete.name : "Editar paquete"} cerrar={cerrar} ancha>
    <small>Marca, sección por sección, qué puede consultar, crear, modificar y eliminar quien reciba este paquete. Cada casilla vale sola: consultar no da crear.</small>
    <label className="rotulo"><span>Nombre</span>
      <input className="entrada" placeholder="Bodega" maxLength={40} value={nombre} disabled={deFabrica || soloLectura} onChange={(e) => setNombre(e.target.value)} /></label>
    {deFabrica && <small>Los paquetes de fábrica no se renombran.</small>}
    {limite && !soloLectura && <small>Solo puedes dar permisos que tú también tienes; los demás salen apagados.</small>}
    {disponibles ? <>
      <div className="fila">
        <input className="entrada crece" placeholder="Buscar: pedidos, envíos, plantillas…" value={filtro} onChange={(e) => setFiltro(e.target.value)} />
        <button className="boton" onClick={() => setAbiertas(new Set(disponibles.areas.map((a) => a.area)))}>Expandir todo</button>
        <button className="boton" onClick={() => setAbiertas(new Set())}>Contraer todo</button>
      </div>
      <div className="arbol">
        {visibles.map((a) => {
          const abierta = !!q || abiertas.has(a.area), todos = nombresDe(a);
          return <div key={a.area} className="tarjeta area">
            <div className="fila">
              {caja(todos, `Todo el módulo ${tituloArea(a)}`)}
              <button className="area-cabeza crece" aria-expanded={abierta} onClick={() => setAbiertas((x) => { const n = new Set(x); if (!n.delete(a.area)) n.add(a.area); return n; })}>
                <b>{tituloArea(a)}</b><small>{todos.filter((p) => marcados.has(p)).length} de {todos.length}</small>{abierta ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
              </button>
            </div>
            {abierta && <div className="secciones">{a.sections.map((x) => <div key={x.section} className="seccion-permisos">
              <div className="fila">{caja(nombresDe(x), `Todo en ${tituloSeccion(x)}`)}
                <span className="crece" title={tituloSeccion(x)}>{tituloSeccion(x)}</span>
                {OPERACIONES.map(([op, texto]) => { const p = x.permissions.find((y) => y.operation === op);
                  return <span key={op} className="operacion">{p ? pastilla(p.name, texto, `${tituloSeccion(x)}: ${texto.toLowerCase()}`) : <small>—</small>}</span>; })}
              </div>
              {x.permissions.filter((p) => p.operation === "ESPECIAL").map((p) => { const t = NOMBRES_ESPECIALES[p.name] ?? p.name;
                return <div key={p.name} className="especial">{pastilla(p.name, t, `${tituloSeccion(x)}: ${t}`)}</div>; })}
            </div>)}</div>}
          </div>;
        })}
        {!visibles.length && <small>Ninguna sección se llama así.</small>}
      </div>
      {dormidos > 0 && <small>Además tiene {dormidos} {dormidos === 1 ? "permiso" : "permisos"} de módulos que este negocio no tiene encendidos: se conservan y vuelven a valer si se encienden.</small>}
    </> : <small className="rojo">No se pudieron leer los permisos de este negocio. El paquete se guarda con los que ya tiene.</small>}
    <Falla texto={s.fallo} />
    <footer>
      <small className="izquierda">{falta || (disponibles ? `${disponibles.areas.flatMap(nombresDe).filter((p) => marcados.has(p)).length} de ${disponibles.areas.flatMap(nombresDe).length} permisos marcados` : "")}</small>
      <button className="boton" onClick={cerrar}>{soloLectura ? "Cerrar" : "Cancelar"}</button>
      {!soloLectura && <button className="boton principal" disabled={!!falta || s.cargando} onClick={() => void guardar()}>Guardar</button>}
    </footer>
  </Ventana>;
}
