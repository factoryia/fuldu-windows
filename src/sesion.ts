// Quien entro. La clave nunca se guarda: solo el permiso temporal que da el servidor.
import { useSyncExternalStore } from "react";
import { cuandoRechacen, Fallo, pedir } from "./api";

export interface Cuenta { token: string; userId: string; email: string; name: string; role: string; businessId?: string }
interface Entrada extends Partial<Cuenta> { challengeId?: string }

const LLAVE = "sesion";
const comoApp = { "X-Sesion": "app" }; // sesion larga de las apps
let estado: { cuenta: Cuenta | null; motivo: string | null } = { cuenta: leer(), motivo: null };
const oyentes = new Set<() => void>();

function leer(): Cuenta | null {
  try { return JSON.parse(localStorage.getItem(LLAVE) ?? "null"); } catch { return null; }
}
function poner(cuenta: Cuenta | null, motivo: string | null = null) {
  if (cuenta) localStorage.setItem(LLAVE, JSON.stringify(cuenta)); else localStorage.removeItem(LLAVE);
  estado = { cuenta, motivo };
  oyentes.forEach((f) => f());
}
export const useSesion = <T,>(elegir: (s: typeof estado) => T) =>
  useSyncExternalStore((f) => { oyentes.add(f); return () => oyentes.delete(f); }, () => elegir(estado));

function guardar(r: Entrada): string | null {
  if (!r.token) {
    if (r.challengeId) return r.challengeId;
    throw new Fallo(0, "sin_token", "El servidor no abrió la sesión.");
  }
  poner({ token: r.token, userId: r.userId ?? "", email: r.email ?? "", name: r.name ?? "", role: r.role ?? "", businessId: r.businessId });
  return null;
}
const post = <T,>(ruta: string, cuerpo: unknown, cabeceras?: Record<string, string>) => pedir<T>(ruta, { metodo: "POST", cuerpo, cabeceras });

/** Devuelve el reto del segundo paso si la cuenta lo tiene activado. */
export const entrar = async (email: string, password: string) =>
  guardar(await post<Entrada>("/api/auth/login", { email, password }, comoApp));
export const entrarCon = async (proveedor: "google" | "apple", code: string, redirectUri: string) =>
  guardar(await post<Entrada>(`/api/auth/oauth/${proveedor}`, { code, redirectUri }, comoApp));
export const segundoPaso = async (challengeId: string, code: string) =>
  void guardar(await post<Entrada>("/api/auth/second-factor", { challengeId, code }, comoApp));
export const pedirCodigoDeClave = (email: string) => post("/api/auth/password/forgot", { email });
export const llaveParaClaveNueva = async (email: string, code: string) =>
  (await post<{ token: string }>("/api/auth/verify", { email, code })).token;
export const ponerClave = (token: string, password: string) => post("/api/auth/password/reset", { token, password });

const esCorreoRepetido = (f: Fallo) => f.estado === 409 && /email|correo/i.test(f.message);
export const identificador = (nombre: string) =>
  nombre.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().split(/[^a-z0-9]+/).filter(Boolean).join("-").slice(0, 50).replace(/-+$/, "");

/** Crea la empresa y a su dueño, como el registro de la web, y entra. */
export async function crearCuenta(empresa: string, nombre: string, correo: string, clave: string) {
  const base = identificador(empresa);
  for (let intento = 1; intento <= 5; intento++) {
    const slug = intento === 1 ? base : `${base.slice(0, 46).replace(/-+$/, "")}-${intento}`;
    try {
      await post("/api/auth/signup", { businessName: empresa, slug, ownerName: nombre, ownerEmail: correo, ownerPassword: clave, provider: "META" });
      break;
    } catch (e) {
      if (e instanceof Fallo && esCorreoRepetido(e)) throw new Fallo(409, e.codigo, "Ese correo ya tiene cuenta. Vuelve atrás e inicia sesión.");
      if (!(e instanceof Fallo && e.estado === 409 && intento < 5)) throw e;
    }
  }
  try { await entrar(correo, clave); }
  catch { throw new Fallo(0, "creada_sin_entrar", "Tu cuenta quedó creada. Vuelve atrás y entra con tu correo."); }
}

export function salir() {
  const token = estado.cuenta?.token;
  poner(null);
  if (token) pedir("/api/auth/logout", { metodo: "POST", token }).catch(() => {});
}

/** Se confirma antes de sacar a la persona: Mezzi tambien responde 401 cuando falla otra cosa. */
let confirmando = false;
export async function vencio() {
  const token = estado.cuenta?.token;
  if (!token || confirmando) return;
  confirmando = true;
  try { await pedir("/api/auth/me", { token }); }
  catch (e) {
    if (e instanceof Fallo && e.estado === 401 && estado.cuenta?.token === token) poner(null, "Tu sesión venció. Vuelve a entrar.");
  }
  confirmando = false;
}
cuandoRechacen((token) => { if (token === estado.cuenta?.token) void vencio(); });

/** Si la sesion es de las largas y ya tiene un rato, se cambia por una nueva. */
export async function renovarSiToca() {
  const cuenta = estado.cuenta;
  if (!cuenta) return;
  try {
    const datos = JSON.parse(atob(cuenta.token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
    if (datos.app !== true || Date.now() / 1000 - datos.iat < 6 * 3600) return;
    const r = await pedir<{ token: string }>("/api/auth/renew", { metodo: "POST", token: cuenta.token });
    if (estado.cuenta?.token === cuenta.token) poner({ ...cuenta, token: r.token });
  } catch { /* permiso corto o sin red: se queda como esta */ }
}
