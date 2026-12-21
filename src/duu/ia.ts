// De quien es la clave que se pegó y qué modelos tiene (Tareas/Proveedor.swift).
export type Proveedor = "claude" | "openai" | "nvidia";
export interface Modelo { id: string; titulo: string }

export const PROVEEDORES: Record<Proveedor, { nombre: string; claves: string; veLaPantalla: boolean; modelos: Modelo[] }> = {
  claude: { nombre: "Claude", claves: "https://platform.claude.com/settings/keys", veLaPantalla: true, modelos: [
    { id: "claude-opus-5-5", titulo: "Claude Opus 5.5 (el más capaz)" }, { id: "claude-sonnet-5-5", titulo: "Claude Sonnet 5.5 (más económico)" }] },
  openai: { nombre: "OpenAI", claves: "https://platform.openai.com/api-keys", veLaPantalla: true, modelos: [
    { id: "gpt-6.2-sol", titulo: "GPT-6.2 Sol (para todos los días)" }, { id: "gpt-6.2-astra", titulo: "GPT-6.2 Astra (el más capaz)" },
    { id: "gpt-6-luna", titulo: "GPT-6 Luna (el más económico)" }] },
  nvidia: { nombre: "NVIDIA", claves: "https://build.nvidia.com/settings/api-keys", veLaPantalla: false, modelos: [
    { id: "nvidia/nemotron-3-ultra-550b-a55b", titulo: "Nemotron 3 Ultra" }, { id: "moonshotai/kimi-k3.1-pro", titulo: "Kimi K3.1 Pro" },
    { id: "mistralai/mistral-large-4-1t-a52b", titulo: "Mistral Large 4" }, { id: "z-ai/glm-5.3-flash", titulo: "GLM 5.3 Flash" },
    { id: "minimaxai/minimax-m3.1-flash", titulo: "MiniMax M3.1 Flash" }] },
};

export const proveedorDe = (clave: string): Proveedor | null =>
  clave.startsWith("sk-ant-") ? "claude" : clave.startsWith("nvapi-") ? "nvidia" : clave.startsWith("sk-") ? "openai" : null;

export const claveDeIA = () => localStorage.getItem("ia.clave") ?? "";
export const proveedorActual = () => proveedorDe(claveDeIA());
export const modeloDeIA = () => {
  const p = proveedorActual();
  if (!p) return "";
  const guardado = localStorage.getItem("ia.modelo");
  return PROVEEDORES[p].modelos.find((m) => m.id === guardado)?.id ?? PROVEEDORES[p].modelos[0].id;
};
export function ponerClave(clave: string) { localStorage.setItem("ia.clave", clave.trim()); localStorage.removeItem("ia.modelo"); }
export const quitarClave = () => { localStorage.removeItem("ia.clave"); localStorage.removeItem("ia.modelo"); };
/** `true`: se pregunta antes de cada clic o tecla. */
export const preguntaTodo = () => localStorage.getItem("ia.preguntar") !== "importante";
