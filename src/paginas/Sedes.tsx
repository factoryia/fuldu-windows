// Los locales del negocio (Paginas/SedesYVacantesView.swift).
import { useState } from "react";
import { Confirmar, Ventana } from "../bandeja/comunes";
import { Vacio } from "../piezas";
import { Campo, Cargando, Casilla, Falla, Marca, Pagina, coincide, useApp, useDato, useServidor } from "./comun";

interface Sede { id: string; city: string; name: string; address?: string; neighborhoods?: string[]; main: boolean; phone?: string; mapUrl?: string; delivers: boolean; deliveryUrl?: string; notes?: string }

export function Sedes() {
  const { puede } = useApp();
  const s = useServidor();
  const [sedes, volver] = useDato<Sede[]>(s, `${s.base}/branches`);
  const [busqueda, setBusqueda] = useState("");
  const [editando, setEditando] = useState<Sede | null>(null);
  const visibles = (sedes ?? []).filter((x) => !busqueda.trim() || [x.name, x.city, x.address ?? "", ...(x.neighborhoods ?? [])].some((t) => coincide(t, busqueda)));
  const ciudades = [...new Set(visibles.map((x) => x.city))].sort((a, b) => a.localeCompare(b));

  return <Pagina titulo="Sedes" busqueda={busqueda} buscar={setBusqueda} guia="Buscar por sede, ciudad o barrio" fallo={s.fallo}
    acciones={puede("POST_SEDES") && <button className="boton principal" onClick={() => setEditando({ id: "", city: "", name: "", main: false, delivers: false })}>Nueva sede</button>}>
    {!sedes ? !s.fallo && <Cargando /> : !sedes.length
      ? <Vacio titulo="Sin sedes todavía" detalle="Añade tus locales y el agente le dirá a cada cliente cuál le queda cerca." />
      : ciudades.map((c) => <div key={c} className="lista">
        <h3>{c}</h3>
        <div className="rejilla">{visibles.filter((x) => x.city === c).map((x) => <button key={x.id} className="tarjeta columna-chica" onClick={() => setEditando(x)}>
          <span className="fila"><b className="crece">{x.name}</b>{x.main && <Marca texto="Principal" />}{x.delivers && <Marca texto="Domicilios" color="#30a46c" />}</span>
          {x.address && <small>{x.address}</small>}{x.phone && <small>{x.phone}</small>}
          {!!x.neighborhoods?.length && <small className="dos-renglones">{x.neighborhoods.join(" · ")}</small>}
        </button>)}</div>
      </div>)}
    {editando && <Editor sede={editando} cerrar={() => setEditando(null)} listo={() => { setEditando(null); void volver(); }} />}
  </Pagina>;
}

function Editor({ sede, cerrar, listo }: { sede: Sede; cerrar: () => void; listo: () => void }) {
  const { puede } = useApp();
  const s = useServidor();
  const [b, setB] = useState(sede);
  const [barrios, setBarrios] = useState((sede.neighborhoods ?? []).join(", "));
  const [porBorrar, setPorBorrar] = useState(false);
  const nueva = !sede.id;
  const texto = (k: "city" | "name" | "address" | "phone" | "mapUrl" | "deliveryUrl" | "notes") => ({ valor: b[k] ?? "", cambiar: (v: string) => setB((x) => ({ ...x, [k]: v })) });

  const guardar = async () => {
    const cuerpo = { city: b.city, name: b.name, address: b.address ?? "", neighborhoods: barrios.split(",").map((x) => x.trim()).filter(Boolean), main: b.main,
      phone: b.phone ?? "", mapUrl: b.mapUrl ?? "", delivers: b.delivers, deliveryUrl: b.deliveryUrl ?? "", notes: b.notes ?? "" };
    if (await s.hacer(() => s.api(`${s.base}/branches${nueva ? "" : `/${sede.id}`}`, nueva ? "POST" : "PUT", cuerpo))) listo();
  };

  return <Ventana titulo={nueva ? "Nueva sede" : "Editar sede"} cerrar={cerrar}>
    <div className="par"><Campo titulo="Ciudad" {...texto("city")} /><Campo titulo="Nombre de la sede" {...texto("name")} /></div>
    <Campo titulo="Dirección" {...texto("address")} />
    <Campo titulo="Barrios que atiende, separados por coma" valor={barrios} cambiar={setBarrios} />
    <Campo titulo="Teléfono" {...texto("phone")} />
    <Campo titulo="Enlace del mapa" guia="https://maps.app.goo.gl/…" {...texto("mapUrl")} />
    <Casilla titulo="Es la sede principal" puesta={b.main} cambiar={(v) => setB({ ...b, main: v })} />
    <Casilla titulo="Hace domicilios" puesta={b.delivers} cambiar={(v) => setB({ ...b, delivers: v })} />
    {b.delivers && <Campo titulo="Enlace para pedir a domicilio" {...texto("deliveryUrl")} />}
    <Campo titulo="Notas para el agente" filas={3} {...texto("notes")} />
    <Falla texto={s.fallo} />
    <footer>
      {!nueva && puede("DELETE_SEDES") && <button className="enlace rojo izquierda" onClick={() => setPorBorrar(true)}>Borrar</button>}
      <button className="boton principal" disabled={!b.city.trim() || !b.name.trim() || !puede(nueva ? "POST_SEDES" : "PUT_SEDES") || s.cargando} onClick={() => void guardar()}>Guardar</button>
    </footer>
    {porBorrar && <Confirmar titulo={`¿Borrar la sede ${sede.name}?`} detalle="El agente dejará de mencionarla." accion="Borrar" cerrar={() => setPorBorrar(false)}
      hacer={async () => { if (await s.hacer(() => s.api(`${s.base}/branches/${sede.id}`, "DELETE"))) listo(); }} />}
  </Ventana>;
}
