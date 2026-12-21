// Lo que usan las secciones del catalogo.
import { useEffect, useState } from "react";
import { Plus } from "lucide-react";
import { useServidor } from "../paginas/comun";
import { dinero, type Producto } from "./datos";

/** La explicación y el botón de crear, arriba de cada sección (CabezaDeSeccion). */
export function Cabeza({ explica, fallo, boton, accion }: { explica?: string; fallo?: string | null; boton?: string | false; accion?: () => void }) {
  return <div className="cabeza-seccion"><div className="columna-chica">{explica && <small>{explica}</small>}{fallo && <small className="rojo">{fallo}</small>}</div>
    {boton && <button className="boton oscuro" onClick={accion}><Plus size={14} /> {boton}</button>}</div>;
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
