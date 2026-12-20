// Trabaja con nosotros (Paginas/SedesYVacantesView.swift).
import { useState } from "react";
import { Confirmar, Ventana } from "../bandeja/comunes";
import { Vacio } from "../piezas";
import { Campo, Cargando, Contador, Falla, Pagina, coincide, useApp, useDato, useServidor } from "./comun";

interface Vacante { id: string; city: string; branch: string; vacancyName: string; vacancyCount: number }

export function Vacantes() {
  const { puede } = useApp();
  const s = useServidor();
  const [vacantes, volver] = useDato<Vacante[]>(s, `${s.base}/vacancies`);
  const [busqueda, setBusqueda] = useState("");
  const [editando, setEditando] = useState<Vacante | null>(null);
  const visibles = (vacantes ?? []).filter((v) => !busqueda.trim() || [v.vacancyName, v.city, v.branch].some((t) => coincide(t, busqueda)));

  const puestos = async (v: Vacante, n: number) => { if (await s.hacer(() => s.api(`${s.base}/vacancies/${v.id}/count`, "POST", { vacancyCount: n }))) await volver(); };

  return <Pagina titulo="Trabaja con nosotros" busqueda={busqueda} buscar={setBusqueda} guia="Buscar por puesto, ciudad o sede" fallo={s.fallo}
    acciones={puede("POST_VACANTES") && <button className="boton principal" onClick={() => setEditando({ id: "", city: "", branch: "", vacancyName: "", vacancyCount: 1 })}>Nueva vacante</button>}>
    {!vacantes ? !s.fallo && <Cargando /> : !vacantes.length
      ? <Vacio titulo="Sin vacantes publicadas" detalle="Añade los puestos abiertos y tus agentes se los contarán a quien pregunte por empleo." />
      : <div className="tabla" style={{ "--columnas": "minmax(160px,1fr) 160px 180px 120px" } as React.CSSProperties}>
        <div className="titulos"><span>Puesto</span><span>Ciudad</span><span>Sede</span><span>Cupos</span></div>
        {visibles.map((v) => <div key={v.id} className="renglon-tabla" style={{ opacity: v.vacancyCount ? 1 : 0.55 }}>
          <button className="enlace-fila" onClick={() => setEditando(v)}><b>{v.vacancyName}</b></button>
          <span>{v.city}</span><span>{v.branch}</span>
          <span><Contador que="cupos" valor={v.vacancyCount} deshabilitado={!puede("PUT_VACANTES") || s.cargando} cambiar={(n) => void puestos(v, n)} /></span>
        </div>)}
      </div>}
    {editando && <Editor vacante={editando} cerrar={() => setEditando(null)} listo={() => { setEditando(null); void volver(); }} />}
  </Pagina>;
}

function Editor({ vacante, cerrar, listo }: { vacante: Vacante; cerrar: () => void; listo: () => void }) {
  const { puede } = useApp();
  const s = useServidor();
  const [v, setV] = useState(vacante);
  const [porBorrar, setPorBorrar] = useState(false);
  const nueva = !vacante.id;
  const texto = (k: "city" | "branch" | "vacancyName") => ({ valor: v[k], cambiar: (t: string) => setV((x) => ({ ...x, [k]: t })) });
  const guardar = async () => {
    const cuerpo = { city: v.city, branch: v.branch, vacancyName: v.vacancyName, vacancyCount: v.vacancyCount };
    if (await s.hacer(() => s.api(`${s.base}/vacancies${nueva ? "" : `/${vacante.id}`}`, nueva ? "POST" : "PUT", cuerpo))) listo();
  };

  return <Ventana titulo={nueva ? "Nueva vacante" : "Editar vacante"} cerrar={cerrar}>
    <Campo titulo="Puesto" guia="Asesora de tienda" {...texto("vacancyName")} />
    <Campo titulo="Ciudad" {...texto("city")} />
    <Campo titulo="Sede" {...texto("branch")} />
    <div className="fila"><small className="crece">Cupos</small><Contador que="cupos" valor={v.vacancyCount} cambiar={(n) => setV({ ...v, vacancyCount: n })} /></div>
    <Falla texto={s.fallo} />
    <footer>
      {!nueva && puede("DELETE_VACANTES") && <button className="enlace rojo izquierda" onClick={() => setPorBorrar(true)}>Borrar</button>}
      <button className="boton principal" disabled={[v.vacancyName, v.city, v.branch].some((t) => !t.trim()) || !puede(nueva ? "POST_VACANTES" : "PUT_VACANTES") || s.cargando}
        onClick={() => void guardar()}>Guardar</button>
    </footer>
    {porBorrar && <Confirmar titulo={`¿Borrar la vacante ${vacante.vacancyName}?`} detalle="No se puede deshacer." accion="Borrar" cerrar={() => setPorBorrar(false)}
      hacer={async () => { if (await s.hacer(() => s.api(`${s.base}/vacancies/${vacante.id}`, "DELETE"))) listo(); }} />}
  </Ventana>;
}
