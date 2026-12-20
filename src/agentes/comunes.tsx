// Las piezas de los agentes: su cara, el aviso y lo que se guarda (PiezasDeAgente y CaraDeAgente).
import { useCallback, useEffect, useState } from "react";
import { X } from "lucide-react";
import { duu } from "../piezas";
import ventas from "../recursos/MascotaVentas.png";
import soporte from "../recursos/MascotaSoporte.png";
import azul from "../recursos/MascotaAzul.png";
import violeta from "../recursos/MascotaVioleta.png";
import verde from "../recursos/MascotaVerde.png";

export const CARAS: Record<string, [string, string]> = {
  ventas: [ventas, "Con corbata"], soporte: [soporte, "Con audífonos"], azul: [azul, "Azul"], violeta: [violeta, "Violeta"], verde: [verde, "Verde"], negra: [duu, "Negra"],
};
/** Primero manda el nombre; si no dice nada, lo que hace. */
export function caraSegun(nombre: string, funcion: string) {
  // El orden importa: "estado de pedidos" es soporte, no ventas.
  const reglas: [string, string[]][] = [["verde", ["cobr", "cartera", "pago", "factur"]], ["soporte", ["soporte", "garant", "queja", "reclamo", "ayuda", "servicio al cliente"]],
    ["violeta", ["cita", "agenda", "reserva"]], ["ventas", ["venta", "vend", "comercial", "pedido", "producto", "asesor", "cotiza"]]];
  for (const texto of [nombre, funcion]) {
    const limpio = texto.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
    const r = reglas.find(([, palabras]) => palabras.some((p) => limpio.includes(p)));
    if (r) return r[0];
  }
  return "azul";
}
// El servidor no la guarda: queda en este computador.
export const caraDe = (id: string, nombre: string, funcion: string) => localStorage.getItem(`mascota.${id}`) ?? caraSegun(nombre, funcion);
export const Mascota = ({ cara, alto = 70 }: { cara: string; alto?: number }) => <img className="mascota-agente" src={(CARAS[cara] ?? CARAS.azul)[0]} alt="" style={{ height: alto, width: alto }} />;

export function useAviso() {
  const [aviso, setAviso] = useState<string | null>(null);
  useEffect(() => { if (!aviso) return; const r = setTimeout(() => setAviso(null), 5000); return () => clearTimeout(r); }, [aviso]);
  return [aviso, useCallback((t: string | null) => setAviso(t), [])] as const;
}
export const Aviso = ({ texto, cerrar }: { texto: string | null; cerrar: () => void }) => texto
  ? <div className="aviso" role="status">{texto}<button aria-label="Cerrar aviso" onClick={cerrar}><X size={12} /></button></div> : null;
