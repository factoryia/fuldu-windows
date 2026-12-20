// Ajustes: lo tuyo y lo del negocio (carpeta Ajustes de la app de Mac).
import { useEffect, useRef, useState, type ReactNode } from "react";
import { toDataURL } from "qrcode";
import { AArrowDown, AArrowUp, Brush, Building2, Check, CreditCard, KeyRound, LogOut, MessagesSquare, Moon, ShieldCheck, Sun, SunMoon, User, type LucideIcon } from "lucide-react";
import { direccion } from "../api";
import { llaveParaClaveNueva, pedirCodigoDeClave, ponerClave, salir } from "../sesion";
import { COLORES, usePreferencia } from "../preferencias";
import { Campo, Cargando, Casilla, Falla, Selector, pesos, useApp, useDato, useServidor } from "./comun";

type Ajuste = "cuenta" | "apariencia" | "seguridad" | "negocio" | "conversaciones" | "plan";
const AJUSTES: Record<Ajuste, { titulo: string; detalle: string; Icono: LucideIcon; permiso?: string; grupo: string }> = {
  cuenta: { titulo: "Mi cuenta", detalle: "Quién eres y cómo te saluda Duu.", Icono: User, grupo: "Para ti" },
  apariencia: { titulo: "Apariencia", detalle: "Tema, color y tamaño de letra en este computador.", Icono: Brush, grupo: "Para ti" },
  seguridad: { titulo: "Seguridad", detalle: "Tu contraseña y la verificación en dos pasos.", Icono: ShieldCheck, grupo: "Para ti" },
  negocio: { titulo: "Mi negocio", detalle: "Nombre, documento y logo.", Icono: Building2, permiso: "GET_NEGOCIO", grupo: "Tu negocio" },
  conversaciones: { titulo: "Conversaciones", detalle: "Cuándo se cierran los chats y cómo aprende el agente.", Icono: MessagesSquare, permiso: "GET_AJUSTES_CONVERSACIONES", grupo: "Tu negocio" },
  plan: { titulo: "Plan y saldo", detalle: "Lo que tienes contratado.", Icono: CreditCard, permiso: "GET_SALDO", grupo: "Tu negocio" },
};

export function Ajustes() {
  const { puede, aparte } = useApp();
  const [ajuste, setAjuste] = useState<Ajuste>(aparte === "plan" ? "plan" : "cuenta");
  const visibles = (Object.keys(AJUSTES) as Ajuste[]).filter((a) => !AJUSTES[a].permiso || puede(AJUSTES[a].permiso!));
  const Seccion = { cuenta: MiCuenta, apariencia: Apariencia, seguridad: Seguridad, negocio: MiNegocio, conversaciones: Conversaciones, plan: PlanYSaldo }[ajuste];

  return <div className="ajustes">
    <nav>
      <h2>Ajustes</h2>
      {visibles.map((a, i) => {
        const { titulo, Icono, grupo } = AJUSTES[a];
        return <div key={a}>
          {AJUSTES[visibles[i - 1]]?.grupo !== grupo && <small>{grupo}</small>}
          <button className={"fila-menu" + (a === ajuste ? " elegida" : "")} onClick={() => setAjuste(a)}><Icono size={15} strokeWidth={1.5} />{titulo}</button>
        </div>;
      })}
    </nav>
    <div className="cuerpo-ajustes">
      <div key={ajuste}>
        <header><h2>{AJUSTES[ajuste].titulo}</h2><p>{AJUSTES[ajuste].detalle}</p></header>
        <Seccion />
      </div>
    </div>
  </div>;
}

function Bloque({ titulo, detalle, children }: { titulo?: string; detalle?: string; children: ReactNode }) {
  return <section className="bloque-ajuste">{titulo && <b>{titulo}</b>}{detalle && <small>{detalle}</small>}<div>{children}</div></section>;
}
function Renglon({ titulo, detalle, children }: { titulo: string; detalle?: string; children?: ReactNode }) {
  return <div className="renglon-ajuste"><span className="crece">{titulo}{detalle && <small>{detalle}</small>}</span>{children}</div>;
}
function Opcion({ titulo, Icono, elegida, elegir }: { titulo: string; Icono: LucideIcon; elegida: boolean; elegir: () => void }) {
  return <button className={"opcion" + (elegida ? " elegida" : "")} aria-pressed={elegida} onClick={elegir}><Icono size={20} strokeWidth={1.5} />{titulo}</button>;
}

function MiCuenta() {
  const { cuenta } = useApp();
  const [apodo, setApodo] = usePreferencia("saludo.nombre", "");
  return <>
    <div className="fila">
      <span className="inicial grande">{(cuenta.name || cuenta.email || "?")[0].toUpperCase()}</span>
      <span className="columna-chica copiable"><b>{cuenta.name || "Tu cuenta"}</b><small>{cuenta.email}</small></span>
    </div>
    <Bloque titulo="Cómo te saluda Duu">
      <Renglon titulo="Llamarme" detalle="Así te saluda en Inicio.">
        <input className="entrada corta" aria-label="Llamarme" placeholder={cuenta.name.split(" ")[0] || "Tu nombre"} value={apodo} onChange={(e) => setApodo(e.target.value)} />
      </Renglon>
    </Bloque>
    <button className="boton a-la-izquierda" onClick={salir}><LogOut size={14} /> Cerrar sesión</button>
  </>;
}

function Apariencia() {
  const [tema, setTema] = usePreferencia("tema", "claro");
  const [color, setColor] = usePreferencia("color", "azul");
  const [letra, setLetra] = usePreferencia("letra", "normal");
  return <>
    <Bloque titulo="Tema"><div className="opciones">
      <Opcion titulo="Claro" Icono={Sun} elegida={tema === "claro"} elegir={() => setTema("claro")} />
      <Opcion titulo="Oscuro" Icono={Moon} elegida={tema === "oscuro"} elegir={() => setTema("oscuro")} />
      <Opcion titulo="Como Windows" Icono={SunMoon} elegida={tema === "sistema"} elegir={() => setTema("sistema")} />
    </div></Bloque>
    <Bloque titulo="Color"><div className="colores con-nombre">
      {COLORES.map(([id, nombre, hex]) => <label key={id}><button aria-label={nombre} aria-pressed={color === id} style={{ background: hex }} onClick={() => setColor(id)}>
        {color === id && <Check size={13} color="#fff" />}</button><small>{nombre}</small></label>)}
    </div></Bloque>
    <Bloque titulo="Tamaño de letra"><div className="opciones">
      <Opcion titulo="Normal" Icono={AArrowDown} elegida={letra === "normal"} elegir={() => setLetra("normal")} />
      <Opcion titulo="Grande" Icono={AArrowUp} elegida={letra === "grande"} elegir={() => setLetra("grande")} />
    </div></Bloque>
  </>;
}

function Seguridad() {
  const { cuenta } = useApp();
  const s = useServidor();
  const [hecho, setHecho] = useState("");
  const [cambiando, setCambiando] = useState(false);
  const [clave, setClave] = useState({ codigo: "", nueva: "", otra: "" });
  const [estado, setEstado] = useState<{ activo: boolean } | null>(null);
  const [inicio, setInicio] = useState<{ secreto: string; qr: string } | null>(null);
  const [codigos, setCodigos] = useState<string[]>([]);
  const [codigo, setCodigo] = useState("");
  const [apagando, setApagando] = useState(false);
  useEffect(() => { void s.hacer(async () => setEstado(await s.api("/api/me/second-factor"))); }, []);

  const listaClave = clave.codigo.length === 6 && clave.nueva.length >= 10 && clave.nueva === clave.otra && !s.cargando;
  // La contraseña se cambia con un codigo al correo, igual que al olvidarla.
  const hacer = async (mensaje: string, f: () => Promise<unknown>) => { setHecho(""); const bien = await s.hacer(f); if (bien) setHecho(mensaje); return bien; };

  return <>
    <Bloque titulo="Contraseña" detalle="Para cambiarla te enviamos un código al correo.">
      {!cambiando ? <Renglon titulo="Contraseña" detalle="••••••••••">
        <button className="boton" disabled={s.cargando} onClick={async () => { if (await hacer("Te enviamos un código a tu correo.", () => pedirCodigoDeClave(cuenta.email))) setCambiando(true); }}>Cambiar contraseña</button>
      </Renglon> : <div className="relleno">
        <Campo titulo="Código de 6 números que llegó a tu correo" valor={clave.codigo} cambiar={(v) => setClave({ ...clave, codigo: v.replace(/\D/g, "").slice(0, 6) })} />
        <Campo titulo="Contraseña nueva (mínimo 10 caracteres)" tipo="password" valor={clave.nueva} cambiar={(v) => setClave({ ...clave, nueva: v })} />
        <Campo titulo="Repite la contraseña nueva" tipo="password" valor={clave.otra} cambiar={(v) => setClave({ ...clave, otra: v })} />
        <div className="botones">
          {clave.otra && clave.nueva !== clave.otra && <small className="rojo">No coinciden.</small>}<span className="crece" />
          <button className="boton" onClick={() => { setCambiando(false); setClave({ codigo: "", nueva: "", otra: "" }); }}>Cancelar</button>
          <button className="boton principal" disabled={!listaClave} onClick={async () => {
            if (await hacer("Contraseña cambiada.", async () => ponerClave(await llaveParaClaveNueva(cuenta.email, clave.codigo), clave.nueva))) { setCambiando(false); setClave({ codigo: "", nueva: "", otra: "" }); }
          }}>Guardar contraseña</button>
        </div>
      </div>}
    </Bloque>
    <Bloque titulo="Verificación en dos pasos" detalle="Además de la contraseña pide un código de tu celular. Protege tus chats.">
      {codigos.length ? <div className="relleno">
        <span>Guarda estos códigos de respaldo: solo se muestran ahora.</span>
        <pre className="copiable">{codigos.join("\n")}</pre>
        <button className="boton a-la-izquierda" onClick={() => setCodigos([])}>Ya los guardé</button>
      </div> : inicio ? <div className="relleno fila-qr">
        {inicio.qr && <img className="qr" src={inicio.qr} alt="Código QR" />}
        <div className="columna-chica crece">
          <small>1. Escanéalo con tu app de códigos (Google Authenticator, Contraseñas…). 2. Escribe el número que te muestre.</small>
          <small className="copiable">¿No puedes escanear? Escribe: {inicio.secreto}</small>
          <input className="entrada" aria-label="Código de 6 números" placeholder="Código de 6 números" value={codigo} onChange={(e) => setCodigo(e.target.value)} />
          <div className="botones">
            <button className="boton" onClick={() => { setInicio(null); setCodigo(""); }}>Cancelar</button>
            <button className="boton principal" disabled={codigo.length < 6 || s.cargando} onClick={async () => {
              if (await hacer("Verificación en dos pasos activada.", async () => setCodigos((await s.api<{ recoveryCodes: string[] }>("/api/me/second-factor/confirm", "POST", { code: codigo })).recoveryCodes))) { setInicio(null); setEstado({ activo: true }); }
              setCodigo("");
            }}>Activar</button>
          </div>
        </div>
      </div> : <Renglon titulo={estado?.activo ? "Activada" : "Desactivada"}>
        {apagando ? <>
          <input className="entrada corta" aria-label="Código actual" placeholder="Código actual" value={codigo} onChange={(e) => setCodigo(e.target.value)} />
          <button className="boton" disabled={codigo.length < 6} onClick={async () => {
            if (await hacer("Verificación en dos pasos desactivada.", () => s.api("/api/me/second-factor/disable", "POST", { code: codigo }))) setEstado({ activo: false });
            setCodigo(""); setApagando(false);
          }}>Confirmar</button>
        </> : <button className="boton" disabled={!estado || s.cargando} onClick={async () => {
          if (estado?.activo) return setApagando(true);
          await hacer("", async () => {
            const r = await s.api<{ secreto: string; enlace: string }>("/api/me/second-factor", "POST");
            setInicio({ secreto: r.secreto, qr: await toDataURL(r.enlace, { width: 264, margin: 1 }).catch(() => "") });
          });
        }}>{estado?.activo ? "Desactivar" : "Activar"}</button>}
      </Renglon>}
    </Bloque>
    <Falla texto={s.fallo} />{hecho && <small className="bien">{hecho}</small>}
  </>;
}

interface Negocio { name?: string; legalType?: string; taxId?: string; logoKey?: string; logoUrl?: string; plan?: string }

function MiNegocio() {
  const { puede } = useApp();
  const s = useServidor();
  const [guardado, setGuardado] = useState<Negocio | null>(null);
  const [b, setB] = useState<Negocio>({});
  const [hecho, setHecho] = useState("");
  const archivo = useRef<HTMLInputElement>(null);
  useEffect(() => { void s.hacer(async () => { const r = await s.api<Negocio>("/api/onboarding"); setGuardado(r); setB(r); }); }, []);
  const cambia = puede("PUT_NEGOCIO");
  const empresa = b.legalType !== "NATURAL";
  const logo = b.logoUrl ? (b.logoUrl.startsWith("blob:") ? b.logoUrl : direccion(b.logoUrl)) : null;

  async function subir(f: File) {
    setHecho("");
    if (f.size > 2_000_000) return s.setFallo("Ese logo pesa más de 2 MB.");
    const datos = new FormData();
    datos.append("file", f);
    await s.hacer(async () => {
      const { key } = await s.api<{ key: string }>("/api/files", "POST", datos);
      setB((x) => ({ ...x, logoKey: key, logoUrl: URL.createObjectURL(f) }));
      setHecho("Logo listo. Falta guardar.");
    });
  }
  // El logo va siempre: si no se manda, el servidor lo borra.
  const guardar = () => s.hacer(async () => {
    const r = await s.api<Negocio>("/api/onboarding/identity", "PUT", { legalType: b.legalType ?? "COMPANY", taxId: b.taxId ?? "", name: b.name ?? "", logoKey: b.logoKey ?? "" });
    setGuardado(r); setB(r); setHecho("Cambios guardados.");
  });

  if (!guardado) return s.fallo ? <Falla texto={s.fallo} /> : <Cargando />;
  return <fieldset disabled={!cambia}>
    <div className="fila">
      <span className="logo-negocio">{logo ? <img src={logo} alt="Logo" /> : <Building2 size={24} strokeWidth={1.5} />}</span>
      <div className="columna-chica">
        <div className="fila">
          <button className="boton" onClick={() => archivo.current?.click()}>Cambiar logo</button>
          {b.logoKey && <button className="enlace" onClick={() => setB({ ...b, logoKey: "", logoUrl: undefined })}>Quitar</button>}
        </div>
        <small>PNG, JPG o WEBP. Máximo 2 MB.</small>
      </div>
      <input ref={archivo} type="file" hidden accept="image/png,image/jpeg,image/webp" onChange={(e) => { const f = e.target.files?.[0]; if (f) void subir(f); e.target.value = ""; }} />
    </div>
    <Bloque titulo="¿Quién es el titular?"><div className="opciones">
      <Opcion titulo="Persona natural" Icono={User} elegida={!empresa} elegir={() => setB({ ...b, legalType: "NATURAL" })} />
      <Opcion titulo="Empresa" Icono={Building2} elegida={empresa} elegir={() => setB({ ...b, legalType: "COMPANY" })} />
    </div></Bloque>
    <Campo titulo={empresa ? "Nombre de la empresa" : "Tu nombre"} valor={b.name ?? ""} cambiar={(v) => setB({ ...b, name: v })} />
    <Campo titulo={empresa ? "NIT" : "Cédula"} guia={empresa ? "Con dígito de verificación" : "Número de documento"} valor={b.taxId ?? ""} cambiar={(v) => setB({ ...b, taxId: v })} />
    <Falla texto={s.fallo} />{hecho && <small className="bien">{hecho}</small>}
    <div className="botones final"><button className="boton principal"
      disabled={s.cargando || (b.taxId ?? "").length < 5 || !b.name || JSON.stringify(b) === JSON.stringify(guardado)} onClick={() => void guardar()}>Guardar cambios</button></div>
  </fieldset>;
}

interface Cierre { enabled: boolean; followUpMinutes: number; followUpMessage?: string; farewellMessage?: string; botPauseMinutes: number; archiveAutomatically?: boolean; defaultFollowUpMessage?: string; defaultFarewellMessage?: string }
interface Voz { enabled: boolean; runAt: string }

const lapso = (m: number) => m === 0 ? "No se pausa" : m % 1440 === 0 ? (m === 1440 ? "1 día" : `${m / 1440} días`) : m % 60 === 0 ? (m === 60 ? "1 hora" : `${m / 60} horas`) : `${m} minutos`;
const tiempos = (actual: number, lista: number[]): [string, string][] => [...new Set([...lista, actual])].sort((a, b) => a - b).map((m) => [String(m), lapso(m)]);

/** Lo que se lee de una ruta, se edita y se guarda entero. */
function useBorrador<T>(ruta: string | null) {
  const s = useServidor();
  const [leido] = useDato<T>(s, ruta);
  const [guardado, setGuardado] = useState<T | null>(null);
  const [b, setB] = useState<T | null>(null);
  const [hecho, setHecho] = useState("");
  useEffect(() => { setGuardado(leido); setB(leido); }, [leido]);
  const guardar = (cuerpo: unknown, mensaje: string) => { setHecho(""); void s.hacer(async () => { const r = await s.api<T>(ruta!, "PUT", cuerpo); setGuardado(r); setB(r); setHecho(mensaje); }); };
  return { b, pon: (cambio: Partial<T>) => setB((x) => x && { ...x, ...cambio }), igual: JSON.stringify(b) === JSON.stringify(guardado), guardar, s, hecho };
}

function Conversaciones() {
  const { puede } = useApp();
  const base = useServidor().base;
  const cierre = useBorrador<Cierre>(`${base}/auto-close`);
  const voz = useBorrador<Voz>(puede("GET_APRENDIZAJE_VOZ") ? `${base}/voice-learning` : null);
  const c = cierre.b, v = voz.b;
  if (!c) return cierre.s.fallo ? <Falla texto={cierre.s.fallo} /> : <Cargando />;

  return <>
    <fieldset disabled={!puede("PUT_AJUSTES_CONVERSACIONES")}>
      <Bloque titulo="Cierre automático">
        <div className="renglon-ajuste"><Casilla titulo="Cerrar los chats que se quedan quietos" puesta={c.enabled} cambiar={(x) => cierre.pon({ enabled: x })} /></div>
        {c.enabled && <>
          <Renglon titulo="Preguntar si sigue ahí después de"><Selector valor={String(c.followUpMinutes)} cambiar={(x) => cierre.pon({ followUpMinutes: Number(x) })} opciones={tiempos(c.followUpMinutes, [15, 30, 60, 120, 360, 720])} /></Renglon>
          <div className="relleno">
            <Campo titulo="Mensaje de seguimiento" filas={2} guia={c.defaultFollowUpMessage} valor={c.followUpMessage ?? ""} cambiar={(x) => cierre.pon({ followUpMessage: x })} />
            <Campo titulo="Mensaje de despedida" filas={2} guia={c.defaultFarewellMessage} valor={c.farewellMessage ?? ""} cambiar={(x) => cierre.pon({ farewellMessage: x })} />
          </div>
          <div className="renglon-ajuste"><Casilla titulo="Archivar al cerrar" puesta={!!c.archiveAutomatically} cambiar={(x) => cierre.pon({ archiveAutomatically: x })} /></div>
        </>}
        <Renglon titulo="Si respondo yo, el agente calla por"><Selector valor={String(c.botPauseMinutes)} cambiar={(x) => cierre.pon({ botPauseMinutes: Number(x) })} opciones={tiempos(c.botPauseMinutes, [0, 15, 30, 60, 120, 240, 1440])} /></Renglon>
      </Bloque>
      <Falla texto={cierre.s.fallo} />{cierre.hecho && <small className="bien">{cierre.hecho}</small>}
      <div className="botones final"><button className="boton principal" disabled={cierre.igual || cierre.s.cargando} onClick={() => cierre.guardar(
        { enabled: c.enabled, followUpMinutes: c.followUpMinutes, followUpMessage: c.followUpMessage ?? "", farewellMessage: c.farewellMessage ?? "", botPauseMinutes: c.botPauseMinutes, archiveAutomatically: !!c.archiveAutomatically },
        "Cierre automático guardado.")}>Guardar</button></div>
    </fieldset>
    {v && <fieldset disabled={!puede("PUT_APRENDIZAJE_VOZ")}>
      <Bloque titulo="Aprendizaje automático" detalle="Cada día repasa cómo respondes para escribir parecido a ti.">
        <div className="renglon-ajuste"><Casilla titulo="Aprender de mis respuestas" puesta={v.enabled} cambiar={(x) => voz.pon({ enabled: x })} /></div>
        {v.enabled && <Renglon titulo="A qué hora repasa"><input className="entrada corta" type="time" aria-label="A qué hora repasa" value={v.runAt.slice(0, 5)} onChange={(e) => voz.pon({ runAt: e.target.value })} /></Renglon>}
      </Bloque>
      <Falla texto={voz.s.fallo} />{voz.hecho && <small className="bien">{voz.hecho}</small>}
      <div className="botones final"><button className="boton principal" disabled={voz.igual || voz.s.cargando} onClick={() => voz.guardar({ enabled: v.enabled, runAt: v.runAt }, "Aprendizaje guardado.")}>Guardar</button></div>
    </fieldset>}
  </>;
}

function PlanYSaldo() {
  const { puede } = useApp();
  const s = useServidor();
  const [billetera] = useDato<{ cents: number; currency: string }>(s, `${s.base}/wallet`);
  const [negocio] = useDato<Negocio>(useServidor(), puede("GET_NEGOCIO") ? "/api/onboarding" : null);
  const planes: Record<string, string> = { FREE: "Gratis", PRO: "Pro", BUSINESS: "Business" };
  return <>
    <div className="cifras">
      {puede("GET_NEGOCIO") && <div className="tarjeta cifra"><CreditCard size={18} strokeWidth={1.5} /><strong>{planes[negocio?.plan ?? ""] ?? "—"}</strong><small>Tu plan</small></div>}
      <div className="tarjeta cifra"><KeyRound size={18} strokeWidth={1.5} /><strong>{billetera ? pesos(billetera.cents / 100) : "—"}</strong><small>Saldo disponible</small></div>
    </div>
    <small>El saldo cubre las conversaciones y plantillas que cobra Meta.</small>
    <Falla texto={s.fallo} />
  </>;
}
