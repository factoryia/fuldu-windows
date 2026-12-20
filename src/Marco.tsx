// El menu sobre el fondo y la pagina en un panel, como App/MarcoView.swift.
import { useCallback, useEffect, useState } from "react";
import {
  Bell, Briefcase, Calendar, ClipboardList, House, MapPin, MessageCircle, PanelLeft, Puzzle, Settings,
  ShoppingBag, Sparkles, StickyNote, Tag, Users, Utensils, type LucideIcon,
} from "lucide-react";
import { pedir } from "./api";
import { renovarSiToca, salir, type Cuenta } from "./sesion";
import { Logo, Vacio } from "./piezas";
import { Inicio, useCharla } from "./Inicio";
import { Bandeja } from "./bandeja/Bandeja";
import { useBandeja } from "./bandeja/modelo";

export type Seccion = "inicio" | "bandeja" | "seguimiento" | "notas" | "agentes" | "tareas" | "complementos" | "equipo"
  | "notificaciones" | "ajustes" | "tienda" | "reservas" | "pqrs" | "sedes" | "vacantes";

const SECCIONES: Record<Seccion, [string, LucideIcon, string?]> = {
  inicio: ["Inicio", House], bandeja: ["Bandeja", MessageCircle], seguimiento: ["Seguimiento", Tag, "GET_SEGUIMIENTO"],
  notas: ["Notas e historial", StickyNote, "GET_CHATS"], agentes: ["Agentes", Sparkles], tareas: ["Tareas programadas", Calendar],
  complementos: ["Complementos", Puzzle], equipo: ["Equipo", Users, "GET_EQUIPO"], notificaciones: ["Notificaciones", Bell],
  ajustes: ["Ajustes", Settings], tienda: ["Tienda", ShoppingBag], reservas: ["Reservas", Utensils, "GET_RESERVAS"],
  pqrs: ["PQRS", ClipboardList, "GET_PQRS"], sedes: ["Sedes", MapPin, "GET_SEDES"], vacantes: ["Trabaja con nosotros", Briefcase, "GET_VACANTES"],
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
    return <button key={s} className={"fila-menu" + (seccion === s ? " elegida" : "")} title={nombre} aria-label={nombre} onClick={() => setSeccion(s)}>
      <Icono size={17} strokeWidth={1.5} />
      {!plegado && <><span className="nombre">{nombre}</span>{contador > 0 && <span className="contador">{contador}</span>}</>}
    </button>;
  };

  return <div className="marco">
    <nav className={plegado ? "menu plegado" : "menu"}>
      <div className="cabeza-menu">
        {!plegado && <Logo alto={20} />}
        <button className="fila-menu icono" title={plegado ? "Mostrar menú" : "Plegar menú"} aria-label="Plegar menú" onClick={plegar}><PanelLeft size={17} strokeWidth={1.5} /></button>
      </div>
      <div className="lista-menu">
        {PRINCIPALES.filter((s) => !SECCIONES[s][2] || puede(SECCIONES[s][2]!)).map((s) => fila(s, s === "bandeja" ? bandeja.conteos.sinLeer : 0))}
        {activos.length > 0 && <>
          {plegado ? <hr /> : <div className="titulo-modulos">Módulos</div>}
          {activos.map((s) => fila(s))}
        </>}
      </div>
      {fila("notificaciones", avisos)}
      {fila("ajustes")}
    </nav>
    <main className="hoja">
      {seccion === "bandeja" ? <Bandeja b={bandeja} puede={puede} /> : seccion === "inicio"
        ? <Inicio cuenta={cuenta} charla={charla} preguntar={puede("POST_ASISTENTE")} ir={setSeccion}
            abrirChat={(c) => { setSeccion("bandeja"); void bandeja.abrir(c); }} />
        : <Vacio titulo={SECCIONES[seccion][0]} detalle="Esta pantalla todavía no está en la app de Windows.">
            {seccion === "ajustes" && <button className="boton" onClick={salir}>Cerrar sesión</button>}
          </Vacio>}
    </main>
  </div>;
}
