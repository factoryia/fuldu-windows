export interface Cuenta { id: string; provider: string; accountRef?: string; senderRef?: string; name?: string; agentEnabled?: boolean; tokenVencido?: boolean; diasParaVencer?: number | null; connectedAt?: string }
export interface Numero { channelId?: string; phoneNumberId: string; displayNumber?: string; verifiedName?: string }
export interface Uso { gratisPorMes: number; canales: { channelId: string; numero?: string; respuestas: number; gratisRestantes: number; plantillas: number; faltaDePagoDesde?: string | null }[] }
export interface Plantilla { name: string; language: string; body: string; category: string; status?: string }
export interface Publicacion { postRef: string; postTitle?: string; provider: string; total: number; pending: number; lastCommentAt?: string; mediaUrl?: string; permalink?: string }
export interface Comentario { id: string; authorName?: string; text?: string; fromBusiness: boolean; pending: boolean; reply?: string; createdAt?: string; privateReply?: string; canWritePrivately?: boolean; needsReview?: boolean; replyNeedsConfirmation?: boolean; dmNeedsConfirmation?: boolean }

export type Red = "whatsapp" | "instagram" | "messenger" | "correo" | "web";
export const REDES: Record<Red, { titulo: string; logo: string; proveedores: string[]; pestanas: [string, string][] }> = {
  whatsapp: { titulo: "WhatsApp", logo: "whatsapp", proveedores: ["META", "YCLOUD"], pestanas: [["cuentas", "Números"], ["plantillas", "Plantillas"]] },
  instagram: { titulo: "Instagram", logo: "instagram", proveedores: ["INSTAGRAM"], pestanas: [["cuentas", "Cuentas"], ["publicaciones", "Publicaciones"]] },
  messenger: { titulo: "Messenger", logo: "messenger", proveedores: ["FACEBOOK"], pestanas: [["cuentas", "Cuentas"], ["publicaciones", "Publicaciones"]] },
  correo: { titulo: "Correo", logo: "gmail", proveedores: ["EMAIL"], pestanas: [["cuentas", "Cuentas"]] },
  web: { titulo: "Chat web", logo: "web", proveedores: ["WEB"], pestanas: [["cuentas", "Cuentas"]] },
};
