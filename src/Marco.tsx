// El menu sobre el fondo y la pagina en un panel, como App/MarcoView.swift.
import { useCallback, useEffect, useState } from "react";
import {
  Bell, Briefcase, Calendar, ClipboardList, House, MapPin, MessageCircle, PanelLeft, Puzzle, Settings,
  ShoppingBag, Sparkles, StickyNote, Tag, Users, Utensils, type LucideIcon,
} from "lucide-react";
import { pedir } from "./api";
import { renovarSiToca, type Cuenta } from "./sesion";
import { Logo, Vacio } from "./piezas";
import { Inicio, useCharla } from "./Inicio";
import { Bandeja } from "./bandeja/Bandeja";
import { useBandeja } from "./bandeja/modelo";
import { AppContext } from "./paginas/comun";
import { Seguimiento } from "./paginas/Seguimiento";
import { Notas } from "./paginas/Notas";
import { Notificaciones } from "./paginas/Notificaciones";
import { Equipo } from "./paginas/Equipo";
import { Pqrs } from "./paginas/Pqrs";
import { Sedes } from "./paginas/Sedes";
import { Vacantes } from "./paginas/Vacantes";
import { Ajustes } from "./paginas/Ajustes";
import { Reservas } from "./reservas/Reservas";
import { Agentes } from "./agentes/Agentes";
import { Tienda } from "./tienda/Tienda";
import { Complementos } from "./complementos/Complementos";
import { Canales } from "./canales/Canales";
import { useTareas } from "./duu/tareas";
import { Programadas } from "./duu/Programadas";
import { Permisos } from "./duu/AjustesDeIA";

export type Seccion = "inicio" | "bandeja" | "seguimiento" | "notas" | "agentes" | "tareas" | "complementos" | "equipo"
  | "notificaciones" | "ajustes" | "tienda" | "reservas" | "pqrs" | "sedes" | "vacantes" | "canales";

const SECCIONES: Record<Seccion, [string, LucideIcon, string?]> = {
  inicio: ["Inicio", House], bandeja: ["Bandeja", MessageCircle], seguimiento: ["Seguimiento", Tag, "GET_SEGUIMIENTO"],
  notas: ["Notas e historial", StickyNote, "GET_CHATS"], agentes: ["Agentes", Sparkles], tareas: ["Tareas programadas", Calendar],
  complementos: ["Complementos", Puzzle], equipo: ["Equipo", Users, "GET_EQUIPO"], notificaciones: ["Notificaciones", Bell],
  ajustes: ["Ajustes", Settings], tienda: ["Tienda", ShoppingBag], reservas: ["Reservas", Utensils, "GET_RESERVAS"],
  pqrs: ["PQRS", ClipboardList, "GET_PQRS"], sedes: ["Sedes", MapPin, "GET_SEDES"], vacantes: ["Trabaja con nosotros", Briefcase, "GET_VACANTES"],
  canales: ["Canales", MessageCircle, "GET_CANALES"],
};
const PRINCIPALES: Seccion[] = ["inicio", "bandeja", "seguimiento", "notas", "agentes", "tareas", "complementos", "equipo"];

export function Marco({ cuenta }: { cuenta: Cuenta }) {
  const [seccion, setSeccion] = useState<Seccion>("inicio");
  const [plegado, setPlegado] = useState(localStorage.getItem("menu.plegado") === "1");
  const [permisos, setPermisos] = useState<string[]>([]);
  const [modulos, setModulos] = useState<string[]>([]);
  const [avisos, setAvisos] = useState(0);
  const charla = useCharla(cuenta);
  const bandeja = useBandeja(cuenta, seccion === "bandeja");
  const puede = useCallback((p: string) => permisos.length === 0 || permisos.includes(p), [permisos]);

  bandeja.permiso = puede("PUT_CHATS");
  // Las tareas corren aunque se este en otra pantalla.
  const tareas = useTareas(cuenta, permisos.length > 0 && puede("POST_ASISTENTE"));

  const [aparte, setAparte] = useState<string>();
  const ir = useCallback((s: Seccion, a?: string) => { setAparte(a); setSeccion(s); }, []);
  const releerAvisos = useCallback(() => { pedir<{ unread: number }>("/api/notifications", { token: cuenta.token }).then((r) => setAvisos(r.unread)).catch(() => {}); }, [cuenta.token]);

  const plegar = () => setPlegado((v) => { localStorage.setItem("menu.plegado", v ? "0" : "1"); return !v; });

  useEffect(() => {
    const token = cuenta.token, n = cuenta.businessId;
    const cargar = () => {
      void renovarSiToca();
      pedir<{ permissions: string[] }>("/api/auth/me", { token }).then((r) => setPermisos(r.permissions ?? [])).catch(() => {});
      if (!n) return;
      pedir<{ modules?: string[] }>(`/api/businesses/${n}`, { token }).then((r) => setModulos(r.modules ?? [])).catch(() => {});
      pedir<{ unread: number }>("/api/notifications", { token }).then((r) => setAvisos(r.unread)).catch(() => {});
    };
    cargar();
    const reloj = setInterval(cargar, 60000);
    addEventListener("focus", cargar);
    return () => { clearInterval(reloj); removeEventListener("focus", cargar); };
  }, [cuenta.token, cuenta.businessId]);

  useEffect(() => {
    const tecla = (e: KeyboardEvent) => { if (e.ctrlKey && e.key === "b") { e.preventDefault(); plegar(); } };
    addEventListener("keydown", tecla);
    return () => removeEventListener("keydown", tecla);
  }, []);

  // Los modulos que la cuenta tiene activos (los enciende la plataforma).
  const tiene = (m: string) => modulos.includes(m);
  const activos: Seccion[] = [];
  if ((tiene("CATALOG") || tiene("SITES")) && ["GET_PRODUCTOS", "GET_PEDIDOS", "GET_SITIOS"].some(puede)) activos.push("tienda");
  if (tiene("RESERVATIONS") && puede("GET_RESERVAS")) activos.push("reservas");
  if (tiene("PQRS") && puede("GET_PQRS")) activos.push("pqrs");
  if (tiene("BRANCHES") && puede("GET_SEDES")) activos.push("sedes");
  if (tiene("VACANCIES") && puede("GET_VACANTES")) activos.push("vacantes");

  const fila = (s: Seccion, contador = 0) => {
    const [nombre, Icono] = SECCIONES[s];
    return <button key={s} className={"fila-menu" + (seccion === s || (s === "bandeja" && seccion === "canales") ? " elegida" : "")} title={nombre} aria-label={nombre} onClick={() => ir(s)}>
      <Icono size={17} strokeWidth={1.5} />
      {!plegado && <><span className="nombre">{nombre}</span>{contador > 0 && <span className="contador">{contador}</span>}</>}
    </button>;
  };

  function pagina() {
    switch (seccion) {
      case "inicio": return <Inicio cuenta={cuenta} charla={charla} tareas={tareas.tareas} preguntar={puede("POST_ASISTENTE")} ir={ir}
        abrirChat={(c) => { ir("bandeja"); void bandeja.abrir(c); }} />;
      case "bandeja": return <Bandeja b={bandeja} puede={puede} ajustes={() => ir("canales")} />;
      case "seguimiento": return <Seguimiento />;
      case "notas": return <Notas />;
      case "equipo": return <Equipo />;
      case "notificaciones": return <Notificaciones leidos={releerAvisos} />;
      case "pqrs": return <Pqrs />;
      case "sedes": return <Sedes />;
      case "vacantes": return <Vacantes />;
      case "ajustes": return <Ajustes />;
      case "reservas": return <Reservas />;
      case "agentes": return <Agentes />;
      case "complementos": return <Complementos />;
      case "tienda": return <Tienda />;
      case "canales": return <Canales />;
      case "tareas": return <Programadas t={tareas} puede={puede("POST_ASISTENTE")} />;
      default: return <Vacio titulo={SECCIONES[seccion][0]} detalle="Esta pantalla todavía no está en la app de Windows." />;
    }
  }

  return <div className="marco">
    <Permisos />
    <nav className={plegado ? "menu plegado" : "menu"}>
      <div className="cabeza-menu">
        {!plegado && <Logo alto={20} />}
        <button className="fila-menu icono" title={plegado ? "Mostrar menú" : "Plegar menú"} aria-label="Plegar menú" onClick={plegar}><PanelLeft size={17} strokeWidth={1.5} /></button>
      </div>
      <div className="lista-menu">
        {PRINCIPALES.filter((s) => !SECCIONES[s][2] || puede(SECCIONES[s][2]!)).map((s) => fila(s, s === "tareas" ? tareas.sinVer : s === "bandeja" ? bandeja.conteos.sinLeer : 0))}
        {activos.length > 0 && <>
          {plegado ? <hr /> : <div className="titulo-modulos">Módulos</div>}
          {activos.map((s) => fila(s))}
        </>}
      </div>
      {fila("notificaciones", avisos)}
      {fila("ajustes")}
    </nav>
    <main className="hoja">
      <AppContext.Provider value={{ cuenta, puede, permisos, bandeja, ir, aparte }}>
        {pagina()}
      </AppContext.Provider>
    </main>
  </div>;
}
