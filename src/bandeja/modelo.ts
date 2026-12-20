// El estado de la bandeja, como BandejaModelo.swift.
import { useCallback, useEffect, useRef, useState } from "react";
import { enVivoUrl, Fallo, pedir } from "../api";
import { vencio, type Cuenta } from "../sesion";
import { sonar } from "./local";
import type { Agente, Canal, Conteos, Conversacion, Documento, Etiqueta, Mensaje, Plantilla, Rapida } from "./tipos";

interface Pagina { items: Conversacion[]; hasMore: boolean; counts?: Conteos }
interface Hilo { items: Mensaje[]; hasMore: boolean }
export interface Filtro { archivadas: boolean; soloNoLeidos: boolean; etiqueta: string | null; canal: string | null; busqueda: string }

const MAXIMO = 8 * 1024 * 1024;
const porFecha = (a: Mensaje, b: Mensaje) => Date.parse(a.createdAt) - Date.parse(b.createdAt);
const unir = (antes: Mensaje[], nuevos: Mensaje[]) => {
  const todos = new Map(antes.filter((m) => !m.id.startsWith("enviando-")).map((m) => [m.id, m]));
  nuevos.forEach((m) => todos.set(m.id, m));
  return [...todos.values(), ...antes.filter((m) => m.id.startsWith("enviando-"))].sort(porFecha);
};

export function useBandeja(cuenta: Cuenta, visible: boolean) {
  const token = cuenta.token, negocio = cuenta.businessId;
  const [filtro, setFiltro] = useState<Filtro>({ archivadas: false, soloNoLeidos: false, etiqueta: null, canal: null, busqueda: "" });
  const [chats, setChats] = useState<Conversacion[]>([]);
  const [hayMas, setHayMas] = useState(false);
  const [cargandoLista, setCargandoLista] = useState(true);
  const [conteos, setConteos] = useState<Conteos>({ todas: 0, sinLeer: 0, archivadas: 0 });
  const [abierta, setAbierta] = useState<Conversacion | null>(null);
  const [mensajes, setMensajes] = useState<Mensaje[]>([]);
  const [hayAnteriores, setHayAnteriores] = useState(false);
  const [cargandoHilo, setCargandoHilo] = useState(false);
  const [agente, setAgente] = useState<Agente | null>(null);
  const [etiquetas, setEtiquetas] = useState<Etiqueta[]>([]);
  const [canales, setCanales] = useState<Canal[]>([]);
  const [equipo, setEquipo] = useState<{ id: string; name: string }[]>([]);
  const [aviso, setAviso] = useState<string | null>(null);
  const [enVivo, setEnVivo] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [protegido, setProtegido] = useState<Conversacion | null>(null);
  const borradores = useRef(new Map<string, string>());

  const idAbierto = useRef<string | null>(null);
  idAbierto.current = abierta?.id ?? null;
  const vuelta = useRef(0);
  const cuantos = useRef(30);
  cuantos.current = Math.min(Math.max(chats.length, 30), 100);
  const aLaVista = useRef(visible);
  aLaVista.current = visible;

  const fallo = useCallback((e: unknown) => {
    if (e instanceof Fallo && e.estado === 401) void vencio();
    setAviso(e instanceof Fallo ? e.message : "Algo salió mal. Inténtalo de nuevo.");
  }, []);
  const api = useCallback(<T,>(ruta: string, metodo = "GET", cuerpo?: unknown) => pedir<T>(ruta, { metodo, cuerpo, token }), [token]);

  const ruta = useCallback((limite: number, ultima?: Conversacion) => {
    const q = new URLSearchParams({ estado: filtro.archivadas ? "archivadas" : "abiertas", limit: String(limite) });
    if (filtro.etiqueta) q.set("tagId", filtro.etiqueta);
    if (filtro.canal) q.set("channelId", filtro.canal);
    if (filtro.busqueda.trim()) q.set("q", filtro.busqueda.trim());
    if (ultima?.lastMessageAt) { q.set("before", ultima.lastMessageAt); q.set("beforeId", ultima.id); }
    return `/api/inbox/conversations?${q}`;
  }, [filtro.archivadas, filtro.etiqueta, filtro.canal, filtro.busqueda]);

  const refrescarLista = useCallback(async (limite = cuantos.current) => {
    const mia = vuelta.current;
    const p = await api<Pagina>(ruta(limite));
    if (mia !== vuelta.current) return;
    setChats(p.items);
    setHayMas(p.hasMore);
    if (p.counts) setConteos(p.counts);
    setAbierta((a) => p.items.find((c) => c.id === a?.id) ?? a);
  }, [api, ruta]);

  // Al cambiar de filtro (o escribir en el buscador) se pide de nuevo.
  useEffect(() => {
    vuelta.current++;
    setCargandoLista(true);
    setChats([]);
    const espera = setTimeout(() => {
      refrescarLista(30).catch(fallo).finally(() => setCargandoLista(false));
    }, filtro.busqueda ? 350 : 0);
    return () => clearTimeout(espera);
  }, [refrescarLista, fallo, filtro.busqueda]);

  async function cargarMas() {
    if (!hayMas || cargandoLista) return;
    const mia = vuelta.current;
    setCargandoLista(true);
    try {
      const p = await api<Pagina>(ruta(30, chats[chats.length - 1]));
      if (mia === vuelta.current) {
        setChats((antes) => [...antes, ...p.items.filter((n) => !antes.some((c) => c.id === n.id))]);
        setHayMas(p.hasMore);
      }
    } catch (e) { fallo(e); }
    setCargandoLista(false);
  }

  const contar = useCallback(() => api<Conteos>("/api/inbox/counts").then(setConteos).catch(() => {}), [api]);

  async function marcarLeidas(ids: string[]) {
    try {
      await api("/api/inbox/conversations/read", "POST", { ids });
      setChats((l) => l.map((c) => ids.includes(c.id) ? { ...c, unread: false, unreadCount: 0 } : c));
      void contar();
    } catch (e) { fallo(e); }
  }
  const puedeMarcar = useRef(true);

  const cargarAgente = useCallback((id: string) =>
    api<Agente>(`/api/inbox/conversations/${id}/agent`).then((a) => { if (idAbierto.current === id) setAgente(a); }).catch(() => {}), [api]);

  async function abrir(c: Conversacion) {
    if (idAbierto.current === c.id) return;
    idAbierto.current = c.id;
    setAbierta(c); setMensajes([]); setAgente(null); setHayAnteriores(false); setCargandoHilo(true);
    void cargarAgente(c.id);
    try {
      const p = await api<Hilo>(`/api/inbox/conversations/${c.id}/messages?limit=40`);
      if (idAbierto.current !== c.id) return;
      setMensajes([...p.items].sort(porFecha));
      setHayAnteriores(p.hasMore);
      if (c.unread && puedeMarcar.current) void marcarLeidas([c.id]);
    } catch (e) { fallo(e); }
    if (idAbierto.current === c.id) setCargandoHilo(false);
  }
  const cerrar = () => { idAbierto.current = null; setAbierta(null); setMensajes([]); setAgente(null); };

  async function cargarAnteriores() {
    const id = idAbierto.current, primero = mensajes[0];
    if (!id || !primero || !hayAnteriores) return;
    try {
      const q = new URLSearchParams({ limit: "40", before: primero.createdAt, beforeId: primero.id });
      const p = await api<Hilo>(`/api/inbox/conversations/${id}/messages?${q}`);
      if (idAbierto.current !== id) return;
      setMensajes((m) => unir(m, p.items));
      setHayAnteriores(p.hasMore);
    } catch (e) { fallo(e); }
  }

  const refrescar = useCallback(async () => {
    const id = idAbierto.current;
    await Promise.all([
      refrescarLista().catch(() => {}),
      id && api<Hilo>(`/api/inbox/conversations/${id}/messages?limit=40`).then((p) => {
        if (idAbierto.current !== id) return;
        setMensajes((m) => unir(m, p.items));
        void cargarAgente(id);
        // Solo se da por leido si la persona lo tiene delante.
        if (aLaVista.current && document.hasFocus() && puedeMarcar.current) {
          void api("/api/inbox/conversations/read", "POST", { ids: [id] }).then(contar).catch(() => {});
        }
      }).catch(() => {}),
    ]);
  }, [refrescarLista, api, cargarAgente, contar]);
  const refrescarRef = useRef(refrescar);
  refrescarRef.current = refrescar;

  // En vivo: el servidor solo dice "algo cambio". Si se cae, se reconecta solo.
  useEffect(() => {
    let vivo = true, canal: WebSocket | undefined, espera = 2000;
    let reintento: ReturnType<typeof setTimeout>, junto: ReturnType<typeof setTimeout>;
    async function conectar() {
      try {
        const { ticket } = await pedir<{ ticket: string }>("/api/inbox/ticket", { metodo: "POST", token });
        if (!vivo) return;
        canal = new WebSocket(enVivoUrl(ticket));
        canal.onopen = () => { espera = 2000; setEnVivo(true); };
        canal.onmessage = (e) => {
          try { if (JSON.parse(e.data).kind === "inbound") sonar(); } catch { /* aviso sin detalle */ }
          clearTimeout(junto);
          junto = setTimeout(() => void refrescarRef.current(), 400); };
        canal.onclose = () => { setEnVivo(false); otraVez(); };
      } catch { otraVez(); }
    }
    function otraVez() {
      if (!vivo) return;
      reintento = setTimeout(conectar, espera);
      espera = Math.min(espera * 2, 30000);
    }
    void conectar();
    const reloj = setInterval(() => void refrescarRef.current(), 60000);
    return () => { vivo = false; clearTimeout(reintento); clearTimeout(junto); clearInterval(reloj); canal?.close(); };
  }, [token]);

  useEffect(() => { if (visible) void refrescarRef.current(); }, [visible]);

  const recargarEtiquetas = useCallback(() => { api<Etiqueta[]>("/api/tags").then(setEtiquetas).catch(() => {}); }, [api]);

  const recargarCanales = useCallback(() => { if (negocio) api<Canal[]>(`/api/businesses/${negocio}/channels`).then(setCanales).catch(() => {}); }, [api, negocio]);

  useEffect(() => {
    recargarEtiquetas();
    if (!negocio) return;
    recargarCanales();
    api<{ id: string; name: string }[]>(`/api/businesses/${negocio}/team`).then(setEquipo).catch(() => {});
  }, [api, negocio, recargarEtiquetas, recargarCanales]);

  /** Pinta el cambio ya y lo manda despues; si el servidor lo rechaza, se vuelve a pedir. */
  async function alInstante(id: string, cambio: Partial<Conversacion>, envio: () => Promise<unknown>) {
    setChats((l) => l.map((c) => c.id === id ? { ...c, ...cambio } : c));
    setAbierta((a) => a?.id === id ? { ...a, ...cambio } : a);
    try { await envio(); } catch (e) { fallo(e); }
    await refrescarLista().catch(() => {});
  }
  const chat = (c: Conversacion, accion: string) => `/api/inbox/conversations/${c.id}/${accion}`;

  async function mandar(envio: (id: string) => Promise<Mensaje>) {
    const id = idAbierto.current;
    if (!id || enviando) return false;
    setEnviando(true);
    let bien = false;
    try {
      const m = await envio(id);
      if (idAbierto.current === id) setMensajes((l) => unir(l, [m]));
      bien = true;
      void refrescarLista().catch(() => {});
    } catch (e) { fallo(e); }
    setEnviando(false);
    return bien;
  }

  return {
    filtro, setFiltro, chats, hayMas, cargandoLista, cargarMas, conteos, abierta, abrir, cerrar, mensajes, hayAnteriores,
    cargarAnteriores, cargandoHilo, agente, etiquetas, canales, equipo, aviso, setAviso, enVivo, enviando, borradores,
    protegido, setProtegido, refrescar, marcarLeidas, api, miId: cuenta.userId, negocio,
    set permiso(v: boolean) { puedeMarcar.current = v; },
    recargarEtiquetas, recargarCanales,
    /** Abre un chat del que solo se sabe el numero (desde un aviso o una nota). */
    async abrirPorId(id: string) {
      try { void abrir(await api<Conversacion>(`/api/inbox/conversations/${id}`)); return true; }
      catch (e) { fallo(e); return false; }
    },

    /** `true` si salio; si no, el texto vuelve a la caja. */
    async enviar(texto: string, nota: boolean, correo: Record<string, string> = {}) {
      const id = idAbierto.current;
      if (!id) return false;
      const provisional: Mensaje = { id: `enviando-${crypto.randomUUID()}`, direction: "OUTBOUND", authorType: "HUMAN", authorId: cuenta.userId,
        content: texto, internal: nota, createdAt: new Date().toISOString(), status: nota ? undefined : "PENDING" };
      setMensajes((l) => [...l, provisional]);
      const extras = nota ? {} : Object.fromEntries(Object.entries(correo).filter(([, v]) => v));
      try {
        const m = await api<Mensaje>(`/api/inbox/conversations/${id}/${nota ? "notes" : "messages"}`, "POST", { content: texto, ...extras });
        if (idAbierto.current === id) setMensajes((l) => unir(l.filter((x) => x.id !== provisional.id), [m]));
        void refrescarLista().catch(() => {});
        return true;
      } catch (e) {
        setMensajes((l) => l.filter((x) => x.id !== provisional.id));
        fallo(e);
        return false;
      }
    },
    async enviarArchivo(archivo: File, texto: string) {
      if (archivo.size > MAXIMO) { setAviso("El archivo supera los 8 MB."); return false; }
      return mandar(async (id) => {
        const f = new FormData();
        f.append("file", archivo);
        const { key } = await api<{ key: string }>("/api/files", "POST", f);
        return api<Mensaje>(`/api/inbox/conversations/${id}/messages`, "POST", { content: texto, mediaKey: key });
      });
    },
    enviarPlantilla: (p: Plantilla, valores: string[]) => mandar((id) => api<Mensaje>(`/api/inbox/conversations/${id}/template`, "POST", {
      name: p.name, language: p.language, params: valores, preview: valores.reduce((t, v, i) => t.split(`{{${i + 1}}}`).join(v), p.body) })),
    enviarDocumento: (d: Documento, texto: string) => mandar((id) =>
      api<Mensaje>(`/api/inbox/conversations/${id}/documents`, "POST", { documentId: d.id, caption: texto })),

    async sugerir() {
      const id = idAbierto.current;
      try {
        const r = await api<{ suggestion: string }>(`/api/inbox/conversations/${id}/suggest-reply`, "POST");
        return idAbierto.current === id ? r.suggestion : null;
      } catch (e) { fallo(e); return null; }
    },
    async resumir() {
      try { return (await api<{ summary: string }>(`/api/inbox/conversations/${idAbierto.current}/summary`, "POST")).summary; }
      catch (e) { fallo(e); return null; }
    },
    async encenderAgente(enabled: boolean) {
      const id = idAbierto.current;
      try {
        const a = await api<Agente>(`/api/inbox/conversations/${id}/agent`, "POST", { enabled });
        if (idAbierto.current === id) setAgente(a);
      } catch (e) { fallo(e); }
    },

    renombrar: (c: Conversacion, name: string) => alInstante(c.id, { displayName: name }, () => api(chat(c, "name"), "POST", { name })),
    prioridad: (c: Conversacion, priority: string | null) => alInstante(c.id, { priority }, () => api(chat(c, "priority"), "POST", { priority })),
    tomar: (c: Conversacion) => alInstante(c.id, { assignedTo: cuenta.userId }, () => api(chat(c, "assign"), "POST")),
    soltar: (c: Conversacion) => alInstante(c.id, { assignedTo: null }, () => api(chat(c, "release"), "POST")),
    seguimiento: (c: Conversacion, cuando: Date, note: string) => alInstante(c.id, { followUpAt: cuando.toISOString(), followUpNote: note },
      () => api(chat(c, "follow-up"), "POST", { when: cuando.toISOString().replace(/\.\d+Z/, "Z"), note })),
    quitarSeguimiento: (c: Conversacion) => alInstante(c.id, { followUpAt: null }, () => api(chat(c, "follow-up"), "DELETE")),
    alternar(e: Etiqueta, c: Conversacion) {
      const puesta = c.tags?.some((t) => t.id === e.id);
      const tags = [...(c.tags ?? []).filter((t) => t.id !== e.id), ...(puesta ? [] : [e])];
      return alInstante(c.id, { tags }, () => api(`/api/tags/${e.id}/conversations/${c.id}`, puesta ? "DELETE" : "PUT"));
    },
    async archivar(c: Conversacion, quitandoEtiquetas = false) {
      setProtegido(null);
      try {
        await api(chat(c, "resolve"), "POST", quitandoEtiquetas ? { removeProtectedTags: true } : undefined);
        if (idAbierto.current === c.id) cerrar();
        await refrescarLista();
      } catch (e) {
        if (e instanceof Fallo && e.codigo === "archive_protected") setProtegido(c); else fallo(e);
      }
    },
    async reabrir(c: Conversacion) {
      await alInstante(c.id, { status: "OPEN" }, () => api(chat(c, "reopen"), "POST"));
    },
    async eliminar(c: Conversacion) {
      try {
        await api(`/api/inbox/conversations/${c.id}`, "DELETE");
        if (idAbierto.current === c.id) cerrar();
        setChats((l) => l.filter((x) => x.id !== c.id));
        await refrescarLista();
      } catch (e) { fallo(e); }
    },
    async vaciar(c: Conversacion) {
      try {
        await api(chat(c, "messages"), "DELETE");
        if (idAbierto.current === c.id) { setMensajes([]); setHayAnteriores(false); }
        await refrescarLista();
      } catch (e) { fallo(e); }
    },
    async sincronizarRedes() {
      setAviso("Trayendo conversaciones de Instagram y Messenger…");
      try {
        await api(`/api/inbox/conversations/import?businessId=${negocio}`, "POST");
        await refrescar();
        setAviso("Conversaciones sincronizadas.");
      } catch (e) { fallo(e); }
    },
    /** `null` si salio; si no, lo que paso. */
    async escribirCorreo(to: string, subject: string, content: string, cc: string) {
      try {
        const nueva = await api<Conversacion>("/api/inbox/compose", "POST", { to, subject, content, ...(cc ? { cc } : {}) });
        await refrescarLista().catch(() => {});
        void abrir(nueva);
        return null;
      } catch (e) { return e instanceof Fallo ? e.message : "No se pudo enviar."; }
    },
    cargarRapidas: () => api<Rapida[]>(`/api/businesses/${negocio}/quick-replies?scope=INBOX`),
    cargarPlantillas: () => api<Plantilla[]>(`/api/businesses/${negocio}/templates`).then((l) => l.filter((p) => p.usable)),
    cargarDocumentos: () => api<Documento[]>(`/api/businesses/${negocio}/knowledge`).then((l) => l.filter((d) => d.sendable && d.hasFile)),
  };
}
export type Bandeja = ReturnType<typeof useBandeja>;
