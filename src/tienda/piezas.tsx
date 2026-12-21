// Piezas propias de la tienda.
import { useEffect, useRef } from "react";
import { ChevronLeft, ChevronRight, ImageIcon } from "lucide-react";
import { direccion } from "../api";
import { ESTADOS, type Pedido } from "./datos";

export const POR_PAGINA = 12;

export function Miniatura({ url, lado = 40 }: { url?: string; lado?: number }) {
  const u = url ? direccion(url) : null;
  return <span className="miniatura" style={{ width: lado, height: lado, borderRadius: lado * 0.22 }}>{u ? <img src={u} alt="" /> : <ImageIcon size={lado * 0.35} />}</span>;
}
export function Sello({ pedido }: { pedido: Pedido }) {
  const revisar = pedido.status === "PENDING" && pedido.paymentReview === "EN_VALIDACION";
  const e = ESTADOS.find((x) => x[0] === pedido.status);
  const color = revisar ? "var(--azul)" : e?.[2] ?? "#e8850c";
  return <span className="sello" style={{ color, background: `color-mix(in srgb, ${color} 13%, transparent)` }}>{revisar ? "Revisar pago" : e?.[1] ?? pedido.status}</span>;
}
export function Paginador({ pagina, total, que, ir, porPagina = POR_PAGINA }: { pagina: number; total: number; que: string; ir: (p: number) => void; porPagina?: number }) {
  const paginas = Math.max(1, Math.ceil(total / porPagina));
  const actual = Math.min(pagina, paginas - 1);
  return <div className="fila paginador"><small className="crece">{total} {que} · Página {actual + 1} de {paginas}</small>
    <button className="icono" aria-label="Página anterior" disabled={actual <= 0} onClick={() => ir(actual - 1)}><ChevronLeft size={14} /></button>
    <button className="icono" aria-label="Página siguiente" disabled={actual >= paginas - 1} onClick={() => ir(actual + 1)}><ChevronRight size={14} /></button>
  </div>;
}

/** Corre `accion` cada vez que `senal` sube (un botón del encabezado), pero no al entrar. */
export function useSenal(senal: number, accion: () => void) {
  const antes = useRef(senal), ultima = useRef(accion);
  ultima.current = accion;
  useEffect(() => { if (senal !== antes.current) { antes.current = senal; ultima.current(); } }, [senal]);
}
