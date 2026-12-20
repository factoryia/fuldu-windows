// Lo que usan las secciones del catalogo.
import { useEffect, useState } from "react";
import { Plus } from "lucide-react";
import { useServidor } from "../paginas/comun";
import { Falla } from "../paginas/comun";
import { dinero, type Producto } from "./datos";

/** La explicacion, el error y el boton de crear, arriba de cada seccion. */
export function Cabeza({ fallo, boton, accion }: { fallo?: string | null; boton?: string | false; accion?: () => void }) {
  return <>{boton && <div className="fila"><span className="crece" /><button className="boton principal" onClick={accion}><Plus size={13} /> {boton}</button></div>}
    <Falla texto={fallo ?? null} /></>;
}

/** Buscar en el catalogo y marcar varios. */
export function SelectorDeProductos({ elegidos, cambiar }: { elegidos: string[]; cambiar: (ids: string[]) => void }) {
  const s = useServidor();
  const [busqueda, setBusqueda] = useState("");
  const [hallados, setHallados] = useState<Producto[]>([]);
  useEffect(() => {
    const r = setTimeout(() => void s.hacer(async () => setHallados((await s.api<{ items: Producto[] }>(`${s.base}/products/page?page=0&size=24&q=${encodeURIComponent(busqueda)}`)).items)), busqueda ? 300 : 0);
    return () => clearTimeout(r);
  }, [busqueda]);
  return <div className="columna-chica"><small>Productos ({elegidos.length} elegidos)</small>
    <input className="entrada" aria-label="Buscar productos" placeholder="Buscar productos" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
    <div className="caja-borde selector-productos">{hallados.map((p) => <label key={p.id} className="fila">
      <input type="checkbox" checked={elegidos.includes(p.id)} onChange={(e) => cambiar(e.target.checked ? [...elegidos, p.id] : elegidos.filter((x) => x !== p.id))} />
      <span className="crece">{p.title}</span><small>{dinero(p.priceCents)}</small></label>)}</div>
  </div>;
}
