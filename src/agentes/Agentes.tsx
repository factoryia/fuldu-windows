// La pagina de agentes: buscar, crear, plantillas y automatizaciones (AgentesView y NuevoAgente).
import { useCallback, useEffect, useState } from "react";
import { LayoutGrid, Sparkles, User } from "lucide-react";
import { Desplegable, Ventana } from "../bandeja/comunes";
import { Cargando, Falla, Pagina, Pestanas, Selector, Campo, coincide, useApp, useServidor } from "../paginas/comun";
import { Aviso, Mascota, caraDe, caraSegun, useAviso } from "./comunes";
import { FICHA, PLANTILLAS, type Agente, type Ficha, type Perfil } from "./datos";
import { PantallaDeAgente } from "./Agente";
import { Personal } from "./Personal";
import { Automatizaciones } from "./Automatizaciones";

type Vista = { en: "lista" } | { en: "agente"; id: string; ficha?: Ficha; abrir?: string } | { en: "personal"; id: string };

export function Agentes() {
  const { cuenta, puede, bandeja } = useApp();
  const s = useServidor();
  const { api, hacer, base } = s;
  const [vista, setVista] = useState<Vista>({ en: "lista" });
  const [agentes, setAgentes] = useState<Agente[] | null>(null);
  const [personales, setPersonales] = useState<{ hay: boolean; mio?: Perfil; nombre?: string; otros: Perfil[] }>({ hay: false, otros: [] });
  const [busqueda, setBusqueda] = useState("");
  const [pestana, setPestana] = useState("todos");
  const [creando, setCreando] = useState(false);
  const [aviso, setAviso] = useAviso();

  const cargar = useCallback(async () => {
    await hacer(async () => setAgentes(await api<Agente[]>(`${base}/agents`)));
    const negocio = await api<{ modules?: string[] }>(base).catch(() => null);
    if (!negocio?.modules?.includes("PERSONAL_ASSISTANTS")) return setPersonales({ hay: false, otros: [] });
    const mio = (await api<{ profile?: { assistant: Perfil } }>(`${base}/personal-assistants/mine`).catch(() => null))?.profile?.assistant;
    const nombre = mio ? (await api<{ name?: string }>(`${base}/personal-assistants/${mio.id}/preferences`).catch(() => null))?.name : undefined;
    const todos = await api<Perfil[]>(`${base}/personal-assistants`).catch(() => [] as Perfil[]);
    setPersonales({ hay: true, mio, nombre, otros: todos.filter((p) => p.ownerId !== cuenta.userId && p.status !== "REVOKED") });
  }, [api, hacer, base, cuenta.userId]);
  useEffect(() => { void cargar(); }, [cargar]);

  const dueno = (id: string) => id === cuenta.userId ? cuenta.name || "ti" : bandeja.equipo.find((p) => p.id === id)?.name ?? "alguien del equipo";
  const volver = () => { setVista({ en: "lista" }); void cargar(); };

  if (vista.en === "agente") return <PantallaDeAgente key={vista.id} id={vista.id} agentes={agentes} ficha={vista.ficha} abrirYa={vista.abrir} volver={volver}
    poner={(a) => setAgentes((l) => [...(l ?? []).filter((x) => x.id !== a.id), a])} recargar={cargar}
    irA={(id, abrir) => setVista({ en: "agente", id, abrir })} verTodos={() => { setPestana("todos"); volver(); }} />;
  if (vista.en === "personal") return <Personal id={vista.id} dueno={dueno} volver={volver} />;

  const empresa = (agentes ?? []).filter((a) => !busqueda || coincide(`${a.name} ${a.role ?? ""} ${a.topics ?? ""}`, busqueda));
  const suyos = [
    ...(personales.mio ? [{ id: personales.mio.id, nombre: personales.nombre || "Mi asistente", activo: personales.mio.status === "ACTIVE" }] : []),
    ...personales.otros.map((p) => ({ id: p.id, nombre: `De ${dueno(p.ownerId)}`, activo: p.status === "ACTIVE" })),
  ].filter((p) => !busqueda || coincide(p.nombre, busqueda));
  const puedeCrear = puede("POST_AGENTES");
  const nuevo = (ficha: Ficha) => setVista({ en: "agente", id: "", ficha });

  const tarjeta = (clave: string, titulo: string, detalle: string, cara: string, estado: string, activo: boolean, alTocar: () => void, apagada = false) =>
    <button key={clave} className="tarjeta columna-chica" disabled={apagada} onClick={alTocar}>
      <Mascota cara={cara} alto={76} /><b>{titulo}</b><small className="dos-renglones">{detalle}</small>
      <small className="fila">{activo && <i className="punto" style={{ background: "#30a46c", width: 6, height: 6 }} />}{estado}</small>
    </button>;

  return <Pagina titulo="Agentes" detalle="Mantén el trabajo en marcha, sin interrupciones, con agentes." busqueda={busqueda} buscar={setBusqueda} guia="Buscar agentes"
    acciones={<Desplegable titulo="Crear" className="boton principal" opciones={[
      ...(puedeCrear ? [{ texto: <><Sparkles size={13} /> Crear agente</>, hacer: () => nuevo(FICHA) }] : []),
      { texto: <><LayoutGrid size={13} /> Explorar plantillas</>, hacer: () => setPestana("plantillas") },
      ...(personales.hay ? [{ texto: <><User size={13} /> Asistente personal</>, hacer: () => setCreando(true) }] : []),
    ]}>Crear</Desplegable>}>
    <Pestanas opciones={[["todos", "Todos"], ["plantillas", "Plantillas"], ["automatizaciones", "Automatizaciones"]]} elegida={pestana} elegir={setPestana} />
    {pestana === "automatizaciones" ? <Automatizaciones elegirAgente={() => setPestana("todos")} />
      : pestana === "plantillas" ? <div className="rejilla">
        {PLANTILLAS.filter((p) => !busqueda || coincide(`${p.titulo} ${p.detalle}`, busqueda)).map((p) =>
          tarjeta(p.titulo, p.titulo, p.detalle, caraSegun(p.titulo, p.detalle), "Usar plantilla", false,
            () => nuevo({ ...FICHA, name: p.titulo, role: p.detalle, topics: p.temas, instructions: p.instrucciones }), !puedeCrear))}
      </div>
      : !agentes ? (s.fallo ? <Falla texto={s.fallo} /> : <Cargando />)
      : !empresa.length && !suyos.length ? <div className="hueco">
        <b>{busqueda ? "Ningún agente coincide" : "Todavía no tienes agentes"}</b><p>Crea un agente desde cero o empieza con una plantilla.</p>
        <div className="botones"><button className="boton principal" disabled={!puedeCrear} onClick={() => nuevo(FICHA)}>Crear agente</button>
          <button className="boton" onClick={() => setPestana("plantillas")}>Explorar plantillas</button></div>
      </div>
      : <div className="rejilla">
        {empresa.map((a) => tarjeta(a.id, a.name, a.role || "Agente de la empresa", caraDe(a.id, a.name, a.role ?? ""),
          !a.enabled ? "Apagado" : a.autoReply ? "Responde solo" : "Solo sugiere", a.enabled && a.autoReply, () => setVista({ en: "agente", id: a.id })))}
        {suyos.map((p) => tarjeta(p.id, p.nombre, "Asistente personal por WhatsApp", "negra", p.activo ? "Activo" : "Apagado", p.activo, () => setVista({ en: "personal", id: p.id })))}
      </div>}
    {creando && <NuevoPersonal ocupados={[...personales.otros.map((p) => p.ownerId), ...(personales.mio ? [cuenta.userId] : [])]}
      cerrar={() => setCreando(false)} creado={(id) => { setCreando(false); setVista({ en: "personal", id }); }} />}
    <Aviso texto={aviso} cerrar={() => setAviso(null)} />
  </Pagina>;
}

function NuevoPersonal({ ocupados, cerrar, creado }: { ocupados: string[]; cerrar: () => void; creado: (id: string) => void }) {
  const { cuenta, bandeja, puede } = useApp();
  const s = useServidor();
  const candidatos: [string, string][] = [
    ...(ocupados.includes(cuenta.userId) ? [] : [[cuenta.userId, "Para mí"] as [string, string]]),
    ...bandeja.equipo.filter((p) => p.id !== cuenta.userId && !ocupados.includes(p.id)).map((p) => [p.id, p.name] as [string, string]),
  ];
  const [dueno, setDueno] = useState(candidatos[0]?.[0] ?? "");
  const [nombre, setNombre] = useState("");
  return <Ventana titulo="Asistente personal" cerrar={cerrar}>
    <p>Ayuda a una persona del equipo por su WhatsApp.</p>
    {!candidatos.length ? <p>Todas las personas del equipo ya tienen asistente.</p> : <>
      <Selector titulo="¿Para quién?" valor={dueno} cambiar={setDueno} opciones={candidatos} />
      <Campo titulo="Nombre del asistente" guia="Duu" valor={nombre} cambiar={setNombre} />
      <small>Nace apagado hasta que le autorices un número.</small>
      <Falla texto={s.fallo} />
      <footer><button className="boton principal" disabled={s.cargando || !dueno || !puede("PUT_ASISTENTE_AJUSTES")}
        onClick={() => void s.hacer(async () => creado((await s.api<Perfil>(`${s.base}/personal-assistants`, "POST", { ownerId: dueno, name: nombre.trim() || "Duu" })).id))}>Crear</button></footer>
    </>}
  </Ventana>;
}
