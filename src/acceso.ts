// Entrar con Google: se abre el navegador de la persona y la respuesta vuelve a este computador.
import { invoke } from "@tauri-apps/api/core";
import { openUrl } from "@tauri-apps/plugin-opener";

// Publico (la web lo muestra en la direccion de Google). El secreto solo esta en el servidor.
const CLIENTE = "793416293049-dd1ujf6jsvmghb0jq747on8ffmodpkjl.apps.googleusercontent.com";
// Tiene que estar en Google Cloud como direccion de retorno autorizada. El puerto es el de acceso.rs.
const VUELTA = "http://127.0.0.1:47823/vuelta";

export async function codigoDeGoogle(): Promise<{ codigo: string; vuelta: string }> {
  if (!("__TAURI_INTERNALS__" in window)) throw new Error("Entrar con Google solo funciona en la app instalada.");
  const estado = crypto.randomUUID();
  const espera = invoke<string>("esperar_vuelta");
  await openUrl("https://accounts.google.com/o/oauth2/v2/auth?" + new URLSearchParams({
    client_id: CLIENTE, redirect_uri: VUELTA, response_type: "code", scope: "openid email profile", state: estado, prompt: "select_account" }));
  const r = new URLSearchParams(await espera);
  const codigo = r.get("code");
  if (r.get("state") !== estado || !codigo) throw new Error("Google no completó la entrada.");
  return { codigo, vuelta: VUELTA };
}
