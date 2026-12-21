// La tienda de Mezzi (DatosDeTienda.swift).
export interface Producto {
  id: string; sku?: string; title: string; description?: string; priceCents: number; salePriceCents?: number; effectivePriceCents?: number; available: boolean;
  stockQuantity?: number | null; published: boolean; category?: string; imageUrl?: string; brand?: string; unit?: string; attributes?: { name: string; value: string }[];
  images?: { key: string; url?: string }[]; weightGrams?: number; usageInstructions?: string; unitCostCents?: number; kitKind?: string;
}
export interface Pedido {
  id: string; numeroLegible?: string; number?: number; status: string; customer: { name?: string; phone?: string; email?: string; address?: string; notes?: string };
  items: { title: string; quantity: number; unitPriceCents: number; lineCents: number; productId?: string; imageUrl?: string }[]; subtotalCents: number; totalCents: number; shippingCents?: number | null;
  shippingDestination?: string; createdAt?: string; conversationId?: string; paymentReview?: string;
}
export interface Pago { totalCents: number; shippingPending?: boolean; proofs?: { id: string; status?: string; fileName?: string; declaredAmountCents?: number; reference?: string }[] }
export interface Cliente { id: string; name?: string; phone?: string; email?: string; document?: string; address?: string; city?: string; type?: { id: string; name: string }; orders?: { count: number; paidCents: number }; conversationId?: string }
export interface Tarifa { municipality?: string; department?: string; amountCents?: number; freeFromCents?: number; zone?: string; deliveryTime?: string; active?: boolean; [k: string]: unknown }
export interface Ventas { toDay?: string; paidCount: number; paidTotalCents: number; averageTicketCents: number; pendingCount: number; byDay: { day: string; paidTotalCents: number; paidCount: number }[]; top: { title: string; quantity: number }[] }

export const nombreDePedido = (p: Pedido) => p.numeroLegible ?? `#${p.number ?? 0}`;
export const ESTADOS: [string, string, string][] = [["PENDING", "Por pagar", "#e8850c"], ["PAID", "Pagado", "#30a46c"], ["FULFILLED", "Entregado", "var(--azul)"], ["CANCELLED", "Cancelado", "#e5484d"]];
export const UNIDADES: [string, string][] = [["UNIDAD", "Unidad"], ["PAR", "Par"], ["CAJA", "Caja"], ["PAQUETE", "Paquete"], ["KG", "Kilo"], ["G", "Gramo"], ["LB", "Libra"], ["L", "Litro"], ["ML", "Mililitro"], ["M", "Metro"]];
export const MEDIOS: [string, string][] = [["TRANSFERENCIA", "Transferencia"], ["QR", "QR"], ["BRE_B", "Bre-B"], ["CONSIGNACION", "Consignación"], ["DATAFONO", "Datáfono"], ["EFECTIVO", "Efectivo"], ["OTRO", "Otro"]];

// El dinero llega en centavos.
export const dinero = (centavos: number) => "$ " + (centavos / 100).toLocaleString("es-CO", { minimumFractionDigits: centavos % 100 ? 2 : 0, maximumFractionDigits: centavos % 100 ? 2 : 0 });
export const paraEditar = (centavos?: number | null) => centavos == null ? "" : dinero(centavos).slice(2);
/** «45.000», «$45000» o «45.000,50» → centavos; null si no se entiende. */
export function leerDinero(texto: string): number | null {
  const partes = texto.replace(/[$\s]/g, "").split(",");
  if (partes.length > 2 || !/^[\d.]+$/.test(partes[0]) || !/\d/.test(partes[0])) return null;
  const pesos = Number(partes[0].replace(/\./g, ""));
  if (pesos >= 1e10) return null;
  if (partes.length === 1) return pesos * 100;
  return /^\d{0,2}$/.test(partes[1]) ? pesos * 100 + Number(partes[1].padEnd(2, "0")) : null;
}
export const pesoEnKilos = (g?: number | null) => g == null ? "" : (g / 1000).toLocaleString("es-CO", { maximumFractionDigits: 3, useGrouping: false });
export function leerPeso(texto: string): number | null {
  const n = Number(texto.trim().replace(",", "."));
  return texto.trim() && n >= 0 && n < 10000 ? Math.round(n * 1000) : null;
}
/** La web guarda las descripciones con formato; aqui se editan como texto. */
export function textoPlano(t: string) {
  if (!/<\/?(p|br|ul|ol|li|strong|em|u|s|a|blockquote)\b/.test(t)) return t;
  return t.replace(/<br[^>]*>/g, "\n").replace(/<\/(p|li|blockquote)>/g, "\n").replace(/<li[^>]*>/g, "• ").replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&").replace(/\n{3,}/g, "\n\n").trim();
}
