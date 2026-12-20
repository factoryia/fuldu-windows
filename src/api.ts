// Las llamadas al servidor de Mezzi, como API/Servidor.swift.
import { fetch as fetchNativo } from "@tauri-apps/plugin-http";

// En desarrollo las rutas son relativas y van al servidor de mentira (ver vite.config.ts).
// En la app instalada salen por el lado nativo, que no tiene la traba de CORS del navegador.
const BASE = import.meta.env.DEV ? "" : "https://api.mezzi.app";
const pedirRed: typeof fetch = import.meta.env.DEV ? (a, b) => fetch(a, b) : fetchNativo;

export class Fallo extends Error {
  constructor(public estado: number, public codigo: string, mensaje: string) { super(mensaje); }
}

let alRechazar: (token: string) => void = () => {};
export const cuandoRechacen = (f: (token: string) => void) => { alRechazar = f; };

interface Opciones { metodo?: string; cuerpo?: unknown; token?: string; cabeceras?: Record<string, string>; espera?: number }

export async function pedir<T>(ruta: string, o: Opciones = {}): Promise<T> {
  const cabeceras: Record<string, string> = { ...o.cabeceras };
  if (o.token) cabeceras.Authorization = `Bearer ${o.token}`;
  const archivo = o.cuerpo instanceof FormData;
  if (o.cuerpo !== undefined && !archivo) cabeceras["Content-Type"] = "application/json";
  let r: Response, texto: string;
  try {
    r = await pedirRed(BASE + ruta, {
      method: o.metodo ?? "GET", headers: cabeceras, cache: "no-store",
      body: o.cuerpo === undefined ? undefined : archivo ? (o.cuerpo as FormData) : JSON.stringify(o.cuerpo),
      signal: AbortSignal.timeout(o.espera ?? 45000),
    });
    texto = await r.text();
  } catch {
    throw new Fallo(0, "sin_conexion", "No se pudo conectar con el servidor. Revisa tu internet.");
  }
  let json: any;
  try { json = texto ? JSON.parse(texto) : undefined; } catch { json = undefined; }
  if (!r.ok) {
    // Un 401 sin explicacion es la puerta de Mezzi: la sesion ya no sirve.
    if (r.status === 401 && !json?.error && o.token) alRechazar(o.token);
    const genericos: Record<number, string> = {
      401: "Tu sesión venció. Vuelve a entrar.", 403: "No tienes permiso para hacer esto.",
      429: "Demasiados intentos. Espera un momento.", 503: "El servicio no está disponible en este momento.",
    };
    throw new Fallo(r.status, json?.error ?? `http_${r.status}`,
      json?.message ?? genericos[r.status] ?? `El servidor respondió con un error (${r.status}).`);
  }
  return json as T;
}

/** La direccion de un adjunto; solo web. */
export function direccion(url: string): string | null {
  try {
    const u = new URL(url, BASE || location.origin);
    return u.protocol === "https:" || u.protocol === "http:" ? u.href : null;
  } catch { return null; }
}
export const enVivoUrl = (ticket: string) =>
  `${BASE ? BASE.replace(/^http/, "ws") : `ws://${location.host}`}/ws/inbox?ticket=${encodeURIComponent(ticket)}`;
