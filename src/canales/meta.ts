// El dialogo de Meta, el mismo que abre la web (DialogoDeMeta.swift).
import { invoke } from "@tauri-apps/api/core";

export interface AjustesDeMeta { ready: boolean; appId?: string; apiVersion: string; configId?: string }
export interface Retorno { codigo: string; wabaId?: string; phoneNumberId?: string }

/** Tiene que ser identica a la que usa el servidor para cambiar el codigo por el permiso. */
const RETORNO = "https://www.mezzi.app/meta/callback";

export function urlDeMeta(a: AjustesDeMeta, extras?: Record<string, unknown>): string | null {
  if (!a.ready || !a.appId || !a.configId) return null;
  const p = new URLSearchParams({ client_id: a.appId, config_id: a.configId, response_type: "code", override_default_response_type: "true", redirect_uri: RETORNO });
  if (extras) p.set("extras", JSON.stringify(extras));
  return `https://www.facebook.com/${a.apiVersion}/dialog/oauth?${p}`;
}

/** Abre la ventana de Meta. null si se cerro antes de terminar. */
export async function abrirMeta(url: string): Promise<Retorno | null> {
  if (!("__TAURI_INTERNALS__" in window)) {
    // Solo para probar la pantalla con el servidor de mentira.
    if (import.meta.env.DEV) return { codigo: "de-prueba", phoneNumberId: "pn1" };
    throw new Error("La ventana de Meta solo se abre en la app instalada.");
  }
  try { return await invoke<Retorno | null>("abrir_meta", { url }); }
  catch (e) { throw new Error(typeof e === "string" ? e : "No se pudo abrir la ventana de Meta."); }
}
