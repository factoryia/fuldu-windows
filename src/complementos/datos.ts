// Las herramientas que se instalan aparte y lo que hay conectado (ComplementosModelo.swift).
import { useCallback, useState } from "react";
import { useApp, useServidor } from "../paginas/comun";
import { Fallo } from "../api";
import siigo from "../recursos/LogoSiigo.png";
import lucia from "../recursos/LogoLucia.png";
import gmail from "../recursos/LogoGmail.png";
import outlook from "../recursos/LogoOutlook.svg";
import calendar from "../recursos/LogoCalendar.png";
import meet from "../recursos/LogoMeet.png";
import drive from "../recursos/LogoDrive.png";
import woo from "../recursos/LogoWoo.png";

export interface Complemento { id: string; nombre: string; detalle: string; logo: string; subtitulo: string; puede: string[]; descripcion: string; funciones: string; categoria: string; aviso: string }

const abre = (quien: string) => `Se abre la pantalla de ${quien} y eliges la cuenta: tu contraseña no pasa por aquí.`;
const correo = (id: string, nombre: string, logo: string, proveedor: string): Complemento => ({
  id, nombre, logo, detalle: "Responde tu correo desde la bandeja", subtitulo: `Lee y responde el correo de ${nombre} desde la bandeja.`,
  puede: ["Los correos nuevos aparecen en la bandeja, al lado de WhatsApp", `Respondes el hilo desde la bandeja, sin abrir ${nombre}`, "El agente atiende el buzón con el mismo contexto del negocio"],
  descripcion: "Los mensajes del buzón entran a la bandeja junto a WhatsApp y se responden ahí.", funciones: "Lectura, escritura", categoria: "Comunicación",
  aviso: `Al conectar ${nombre}, fuldu lee y envía correos para mostrarlos en la bandeja. ${abre(proveedor)} Puedes desconectar cuando quieras.`,
});
const calendario = (id: string, nombre: string, logo: string, proveedor: string): Complemento => ({
  id, nombre, logo, detalle: proveedor === "Google" ? "Tus citas en tu calendario" : "Tus citas en Outlook", subtitulo: "Las citas de tu agenda aparecen en tu calendario.",
  puede: ["Las citas que agenda el agente aparecen en tu calendario", "Si mueves o cancelas la cita, el evento se mueve o se quita", "No se manda lo que el equipo apunta en las notas internas"],
  descripcion: "Conectas la cuenta y eliges en qué calendario se crean las citas.", funciones: "Escritura de eventos", categoria: "Agenda",
  aviso: `Al conectar ${nombre}, fuldu crea y mueve los eventos de las citas que agendes. ${abre(proveedor)}`,
});

export const COMPLEMENTOS: Complemento[] = [
  { id: "siigo", nombre: "Siigo", logo: siigo, detalle: "Cada pedido pagado queda facturado en borrador", subtitulo: "La factura de cada pedido pagado se crea sola en Siigo.",
    puede: ["Cada pedido pagado queda como factura en borrador, sin enviarse a la DIAN", "El IVA sale de cada producto en Siigo", "Puedes traer tus productos de Siigo sin subir un Excel"],
    descripcion: "Se reconoce cada producto por su código: el de la tienda tiene que ser el mismo de Siigo.", funciones: "Facturas, clientes y productos", categoria: "Facturación",
    aviso: "La clave de acceso se guarda cifrada en el servidor de fuldu, no en este equipo." },
  { id: "lucia", nombre: "Lucía", logo: lucia, detalle: "Pedidos pagados registrados en Lucía", subtitulo: "Cada pedido pagado se registra en Lucía.",
    puede: ["Los pedidos pagados entran a Lucía con su cliente", "Si algo no entra, queda dicho por qué", "El inventario puede avisar desde Lucía a la tienda"],
    descripcion: "Antes de empezar, cada producto necesita un código en Lucía, sin repetirse.", funciones: "Pedidos e inventario", categoria: "Facturación",
    aviso: "El token se guarda cifrado en el servidor de fuldu, no en este equipo." },
  correo("gmail", "Gmail", gmail, "Google"), correo("outlook", "Outlook", outlook, "Microsoft"),
  calendario("GOOGLE_CALENDAR", "Google Calendar", calendar, "Google"), calendario("MICROSOFT_CALENDAR", "Calendario de Outlook", outlook, "Microsoft"),
  { id: "GOOGLE_MEET", nombre: "Google Meet", logo: meet, detalle: "Cada cita con su videollamada", subtitulo: "Cada cita nace con su enlace de videollamada.",
    puede: ["Cada cita nueva lleva su enlace de Meet en el evento", "El agente se lo pasa al cliente al agendar", "Las citas que ya existían no cambian"],
    descripcion: "Al agendar, el evento de Google Calendar sale con su sala.", funciones: "Videollamada en citas", categoria: "Agenda",
    aviso: "Meet no pide otro permiso: la sala se crea dentro del evento de tu Google Calendar." },
  { id: "GOOGLE_DRIVE", nombre: "Google Drive", logo: drive, detalle: "Archivos que alimentan al agente", subtitulo: "Los archivos de una carpeta alimentan al agente.",
    puede: ["Los archivos de la carpeta entran como conocimiento del agente", "Si cambias un archivo en Drive, se vuelve a leer solo", "Los documentos de Google se convierten a texto"],
    descripcion: "Eliges una carpeta y el agente contesta con lo que hay dentro.", funciones: "Solo lectura", categoria: "Conocimiento",
    aviso: `fuldu lee los archivos de la carpeta que elijas; no crea, mueve ni borra nada. ${abre("Google")} Al desconectar, lo que ya entró se queda en el conocimiento.` },
  { id: "tienda", nombre: "Tienda online", logo: woo, detalle: "El agente consulta tu catálogo", subtitulo: "El agente consulta tu catálogo y tus existencias de verdad.",
    puede: ["El agente busca productos con precio y existencias", "No tienes que subir el catálogo otra vez", "Puedes mandar productos por WhatsApp"],
    descripcion: "Funciona con tiendas hechas en WooCommerce.", funciones: "Solo lectura", categoria: "Ventas",
    aviso: "La clave da acceso de lectura a tu catálogo. Se guarda en el servidor de fuldu, no en este equipo." },
];

export const esCorreo = (id: string) => id === "gmail" || id === "outlook";
export const esFacturacion = (id: string) => id === "siigo" || id === "lucia";

export interface Puesto { listo: boolean; cuenta?: string; destino?: string; destinoId?: string; canalId?: string }
export interface Tienda { conectada?: boolean; dominio?: string; error?: string; metaCatalogId?: string }
export interface Siigo { usuario: string; pistaDeLaClave?: string; comprobanteId?: number; vendedorId?: number; formaDePagoId?: number; codigoDeEnvio?: string; completa: boolean; activo: boolean }
export interface Lucia { baseUrl: string; luciaBusinessId: string; subsidiaryId?: number; codigoDeEnvio?: string; activo: boolean; pistaDelToken?: string }
export interface Estado { puestos: Record<string, Puesto>; tienda?: Tienda; siigo?: Siigo; lucia?: Lucia; siigoSinPublicar: boolean }
interface Canal { id: string; provider: string; emailProvider?: string; senderRef?: string; accountRef?: string; tokenExpired?: boolean; tokenVencido?: boolean }

export function useComplementos() {
  const { bandeja } = useApp();
  const s = useServidor();
  const [estado, setEstado] = useState<Estado | null>(null);
  const [falloAlCargar, setFalloAlCargar] = useState<string | null>(null);

  const cargar = useCallback(async (): Promise<Record<string, Puesto> | null> => {
    try {
      const integraciones = await s.api<{ type: string; accountEmail?: string; target?: string; targetName?: string; ready?: boolean }[]>(`${s.base}/integrations`);
      const puestos: Record<string, Puesto> = {};
      for (const i of integraciones) puestos[i.type] = { listo: i.ready ?? true, cuenta: i.accountEmail, destino: i.targetName, destinoId: i.target };
      // El correo no es una integracion: es un canal que dice de quien es el buzon.
      for (const c of await s.api<Canal[]>(`${s.base}/channels`).catch(() => [] as Canal[])) {
        const id = c.provider !== "EMAIL" ? null : c.emailProvider === "MICROSOFT" ? "outlook" : c.emailProvider === "GOOGLE" ? "gmail" : null;
        if (id) puestos[id] = { listo: !(c.tokenVencido ?? c.tokenExpired), cuenta: c.senderRef || c.accountRef, canalId: c.id };
      }
      // Si no se puede preguntar (sin permiso o sin publicar), la lista se muestra igual.
      const tienda = await s.api<Tienda>(`${s.base}/store`).catch(() => undefined);
      if (tienda?.conectada) puestos.tienda = { listo: !tienda.error, cuenta: tienda.dominio };
      let siigoSinPublicar = false;
      const siigo = await s.api<Siigo | undefined>(`${s.base}/siigo`).catch((e) => { siigoSinPublicar = e instanceof Fallo && e.estado === 404; return undefined; }) || undefined;
      if (siigo) puestos.siigo = { listo: siigo.completa, cuenta: siigo.usuario };
      const lucia = await s.api<Lucia | undefined>(`${s.base}/lucia`).catch(() => undefined) || undefined;
      if (lucia) puestos.lucia = { listo: true, cuenta: `Negocio ${lucia.luciaBusinessId}` };
      setEstado({ puestos, tienda, siigo, lucia, siigoSinPublicar });
      setFalloAlCargar(null);
      void bandeja.recargarCanales?.();
      return puestos;
    } catch (e) {
      setFalloAlCargar(e instanceof Fallo ? e.message : "No se pudo completar. Revisa tu conexión.");
      return null;
    }
  }, [s.api, s.base]);

  return { s, estado, cargar, falloAlCargar };
}
