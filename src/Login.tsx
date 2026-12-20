// Las mismas pantallas y textos de LoginView.swift.
import { useState, type FormEvent, type ReactNode } from "react";
import { ChevronLeft, Eye, EyeOff, Mail } from "lucide-react";
import { Fallo } from "./api";
import * as s from "./sesion";
import { codigoDeGoogle } from "./acceso";
import { Logo, PanelDeMarca } from "./piezas";

type Paso = "bienvenida" | "registro" | "correo" | "clave" | "codigo" | "codigoDeCorreo" | "claveNueva";
const esCorreo = (t: string) => /^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(t.trim());

export function Login() {
  const motivo = s.useSesion((e) => e.motivo);
  const [paso, setPaso] = useState<Paso>("bienvenida");
  const [atras, setAtras] = useState(false);
  const [correo, setCorreo] = useState(localStorage.getItem("entrada.correo") ?? "");
  const [clave, setClave] = useState("");
  const [claveNueva, setClaveNueva] = useState("");
  const [empresa, setEmpresa] = useState("");
  const [nombre, setNombre] = useState("");
  const [codigo, setCodigo] = useState("");
  const [conRespaldo, setConRespaldo] = useState(false);
  const [reto, setReto] = useState("");
  const [llave, setLlave] = useState("");
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState<string | null>(motivo);
  const [hecho, setHecho] = useState<string | null>(null);

  const ir = (destino: Paso, haciaAtras = false) => { setAtras(haciaAtras); setError(null); setPaso(destino); };

  async function hacer(siFalla: string, tarea: () => Promise<void>, explicar?: (f: Fallo) => string) {
    if (cargando) return;
    setCargando(true); setError(null);
    try { await tarea(); }
    catch (e) { setError(e instanceof Fallo ? explicar?.(e) ?? e.message : siFalla); }
    setCargando(false);
  }
  const enviar = (f: () => void) => (e: FormEvent) => { e.preventDefault(); f(); };

  const continuarConCorreo = () => {
    if (!esCorreo(correo)) return;
    setCorreo(correo.trim()); localStorage.setItem("entrada.correo", correo.trim()); setClave(""); ir("clave");
  };
  const entrar = () => clave && hacer("No se pudo entrar.", async () => {
    const nuevo = await s.entrar(correo, clave);
    if (nuevo) { setReto(nuevo); setCodigo(""); setConRespaldo(false); setClave(""); ir("codigo"); }
  }, (f) => f.estado === 401 ? "Correo o contraseña incorrectos." : f.message);
  const confirmar = (c = codigo) => c.trim().length >= 6 && hacer("No se pudo comprobar el código.", async () => {
    try { await s.segundoPaso(reto, c.trim()); }
    catch (e) {
      if (e instanceof Fallo && e.codigo === "challenge_expired") { ir("clave", true); setError("El código caducó. Escribe tu contraseña otra vez."); return; }
      if (!conRespaldo) setCodigo("");
      throw e;
    }
  }, (f) => f.estado === 401 ? "Ese código no es válido." : f.message);
  const conGoogle = () => hacer("No se pudo entrar con Google.", async () => {
    let c;
    try { c = await codigoDeGoogle(); }
    catch (e) { throw new Fallo(0, "google", e instanceof Error ? e.message : String(e)); }
    const nuevo = await s.entrarCon("google", c.codigo, c.vuelta);
    if (nuevo) { setReto(nuevo); setCodigo(""); setConRespaldo(false); ir("codigo"); }
  }, (f) => f.codigo === "no_account" ? "Ese correo de Google no tiene cuenta. Créala primero." : f.message);
  const olvide = () => { setHecho(null); hacer("No se pudo enviar el código.", async () => { await s.pedirCodigoDeClave(correo); setCodigo(""); ir("codigoDeCorreo"); }); };
  const comprobarCorreo = (c = codigo) => c.length === 6 && hacer("Ese código no es válido.", async () => {
    setLlave(await s.llaveParaClaveNueva(correo, c)); setClaveNueva(""); ir("claveNueva");
  });
  const guardarClave = () => claveNueva.length >= 10 && hacer("No se pudo guardar la contraseña.", async () => {
    await s.ponerClave(llave, claveNueva); setClave(""); setHecho("Listo. Entra con tu contraseña nueva."); ir("clave", true);
  });
  const sePuedeRegistrar = s.identificador(empresa).length >= 3 && !!nombre.trim() && esCorreo(correo) && clave.length >= 10;
  const registrar = () => sePuedeRegistrar && hacer("No se pudo crear la cuenta.", async () => {
    localStorage.setItem("entrada.correo", correo.trim());
    await s.crearCuenta(empresa.trim(), nombre.trim(), correo.trim(), clave);
  });

  const titulo = (t: string, detalle: string) => <><h1>{t}</h1><p className="detalle">{detalle}</p></>;
  const principal = (texto: ReactNode, apagado: boolean) => <button className="boton principal ancho" disabled={apagado || cargando}>{texto}</button>;
  const enlace = (texto: string, f: () => void) => <button type="button" className="enlace" disabled={cargando} onClick={f}>{texto}</button>;
  const atrasDe: Partial<Record<Paso, Paso>> = { clave: "correo", correo: "bienvenida", registro: "bienvenida" };

  let cuerpo: ReactNode;
  if (paso === "bienvenida") cuerpo = <>
    <Logo alto={36} />
    <p className="detalle">Automatiza, conecta y ejecuta tus procesos.</p>
    <button className="boton principal ancho" autoFocus onClick={() => ir("correo")} style={{ marginTop: 22 }}><Mail size={16} /> Iniciar sesión con correo</button>
    <div className="o">o</div>
    <button className="boton ancho" onClick={() => setError("Entrar con Apple todavía no está en la app. Entra con tu correo y contraseña.")}>Continuar con Apple</button>
    <button className="boton ancho" disabled={cargando} onClick={conGoogle}><b>G</b> {cargando ? "Sigue en tu navegador…" : "Continuar con Google"}</button>
    <p className="pie"><span>¿No tienes cuenta?</span> {enlace("Crear cuenta", () => { setClave(""); ir("registro"); })}</p>
  </>;
  else if (paso === "registro") cuerpo = <form onSubmit={enviar(registrar)}>
    {titulo("Crea tu cuenta", "Tu empresa y quien la administra.")}
    <input className="campo" autoFocus placeholder="Nombre de la empresa" value={empresa} onChange={(e) => setEmpresa(e.target.value)} />
    <input className="campo" placeholder="Tu nombre" value={nombre} onChange={(e) => setNombre(e.target.value)} />
    <input className="campo" placeholder="Tu correo" value={correo} onChange={(e) => setCorreo(e.target.value)} />
    <Clave guia="Contraseña (mínimo 10)" valor={clave} poner={setClave} />
    {principal(cargando ? "Creando tu cuenta…" : "Crear cuenta", !sePuedeRegistrar)}
  </form>;
  else if (paso === "correo") cuerpo = <form onSubmit={enviar(continuarConCorreo)}>
    {titulo("¿Cuál es tu correo?", "El mismo de tu cuenta de fuldu.")}
    <input className="campo" autoFocus placeholder="nombre@empresa.com" value={correo} onChange={(e) => setCorreo(e.target.value)} />
    {principal("Continuar", !esCorreo(correo))}
  </form>;
  else if (paso === "clave") cuerpo = <form onSubmit={enviar(entrar)}>
    {titulo("Tu contraseña", correo)}
    <Clave guia="Contraseña" valor={clave} poner={setClave} enfocar />
    {principal(cargando ? "Entrando…" : "Entrar", !clave)}
    {enlace("¿Olvidaste tu contraseña?", olvide)}
    {hecho && <p className="detalle">{hecho}</p>}
  </form>;
  else if (paso === "codigo") cuerpo = <form onSubmit={enviar(() => confirmar())}>
    {titulo("Escribe el código", conRespaldo ? "Uno de los códigos de respaldo que guardaste." : "Los 6 números de tu aplicación de verificación.")}
    {conRespaldo
      ? <input className="campo" autoFocus placeholder="Código de respaldo" value={codigo} onChange={(e) => setCodigo(e.target.value)} />
      : <Casillas valor={codigo} poner={setCodigo} alCompletar={confirmar} />}
    {principal(cargando ? "Comprobando…" : "Entrar", codigo.length < 6)}
    {enlace(conRespaldo ? "Usar los 6 números" : "Usar un código de respaldo", () => { setConRespaldo(!conRespaldo); setCodigo(""); setError(null); })}
  </form>;
  else if (paso === "codigoDeCorreo") cuerpo = <form onSubmit={enviar(() => comprobarCorreo())}>
    {titulo("Revisa tu correo", `Si ${correo} tiene cuenta, le llegó un código de 6 números.`)}
    <Casillas valor={codigo} poner={setCodigo} alCompletar={comprobarCorreo} />
    {principal(cargando ? "Comprobando…" : "Continuar", codigo.length < 6)}
    {enlace("Enviar otro código", olvide)}
  </form>;
  else cuerpo = <form onSubmit={enviar(guardarClave)}>
    {titulo("Contraseña nueva", "Mínimo 10 caracteres.")}
    <Clave guia="Contraseña nueva" valor={claveNueva} poner={setClaveNueva} enfocar />
    {principal(cargando ? "Guardando…" : "Guardar", claveNueva.length < 10)}
  </form>;

  return <div className="login">
    <PanelDeMarca />
    <div className="lado-formulario">
      {paso !== "bienvenida" && <button className="boton atras" aria-label="Atrás" onClick={() => ir(atrasDe[paso] ?? "clave", true)}><ChevronLeft size={18} /></button>}
      <div key={paso} className={"paso" + (atras ? " atras-paso" : "")}>
        {cuerpo}
        {error && <p className="error">{error}</p>}
      </div>
    </div>
  </div>;
}

function Clave({ guia, valor, poner, enfocar }: { guia: string; valor: string; poner: (v: string) => void; enfocar?: boolean }) {
  const [ver, setVer] = useState(false);
  return <div className="con-ojo">
    <input className="campo" type={ver ? "text" : "password"} autoFocus={enfocar} placeholder={guia} value={valor} onChange={(e) => poner(e.target.value)} />
    <button type="button" onClick={() => setVer(!ver)} aria-label={ver ? "Ocultar la contraseña" : "Ver la contraseña"}>
      {ver ? <EyeOff size={16} /> : <Eye size={16} />}
    </button>
  </div>;
}

/** Una casilla por numero; debajo hay un solo campo, asi que pegar y borrar funcionan. */
function Casillas({ valor, poner, alCompletar }: { valor: string; poner: (v: string) => void; alCompletar: (v: string) => void }) {
  return <label className="casillas">
    <input autoFocus inputMode="numeric" aria-label="Código de 6 números" value={valor} onChange={(e) => {
      const n = e.target.value.replace(/\D/g, "").slice(0, 6);
      poner(n);
      if (n.length === 6 && n !== valor) alCompletar(n);
    }} />
    {Array.from({ length: 6 }, (_, i) => <span key={i} className={i === Math.min(valor.length, 5) ? "activa" : ""}>{valor[i]}</span>)}
  </label>;
}
