// La agenda: la lista del dia elegido y, al lado, el mes (ReservasView, AgendaDeReservas y EditorDeReserva).
import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, MoreHorizontal, Plus, SlidersHorizontal, Star } from "lucide-react";
import { Confirmar, Desplegable, Ventana } from "../bandeja/comunes";
import { Campo, Cargando, Casilla, Contador, Falla, Nada, Pagina, Pestanas, Selector, coincide, pesos, plural, useApp, useServidor } from "../paginas/comun";
import { AjustesDeReservas, SECCIONES_DE_RESERVAS } from "./Ajustes";
import { MOVER, ORIGENES, PROPIOS, activa, diaDe, diasDelMes, escrito, horaDe, instante, mayuscula, mover, moverMes, nombreDe, reloj, type Decoracion, type Evento, type Reserva } from "./datos";

export function Reservas() {
  const { puede, bandeja, ir } = useApp();
  const s = useServidor();
  const { api, hacer, base, setFallo } = s;
  const hoy = diaDe(Date.now());
  const [dia, setDia] = useState(hoy);
  const [mes, setMes] = useState(hoy.slice(0, 7));
  const [reservas, setReservas] = useState<Reserva[] | null>(null);
  const [decoraciones, setDecoraciones] = useState<Decoracion[]>([]);
  const [eventos, setEventos] = useState<Evento[]>([]);
  const [busqueda, setBusqueda] = useState("");
  const [editando, setEditando] = useState<Reserva | "nueva" | null>(null);
  const [enAjustes, setEnAjustes] = useState(false);
  const [cancelar, setCancelar] = useState<Reserva | null>(null);
  const [mesa, setMesa] = useState<{ r: Reserva; texto: string } | null>(null);
  const vuelta = useRef(0);

  // Se trae un tramo alrededor del mes que se mira.
  const cargar = useCallback(async () => {
    const mia = ++vuelta.current;
    const centro = instante(`${mes}-15`, "12:00").getTime();
    const desde = new Date(centro - 60 * 86400000).toISOString(), hasta = new Date(centro + 100 * 86400000).toISOString();
    await hacer(async () => {
      const r = await api<Reserva[]>(`${base}/reservations?from=${desde}&to=${hasta}`);
      if (mia === vuelta.current) setReservas(r);
    });
  }, [api, hacer, base, mes]);

  // Lo que reserve el agente mientras tanto tambien aparece.
  useEffect(() => { void cargar(); const r = setInterval(cargar, 60000); return () => clearInterval(r); }, [cargar]);
  useEffect(() => {
    api<Decoracion[]>(`${base}/reservations/decorations`).then(setDecoraciones).catch(() => {});
    // Los eventos son otro modulo: si no esta, simplemente no salen.
    api<Evento[]>(`${base}/events`).then(setEventos).catch(() => {});
  }, [api, base, enAjustes]);

  const elegir = (d: string) => { setDia(d); setMes(d.slice(0, 7)); };
  const poner = (r: Reserva) => setReservas((l) => [...(l ?? []).filter((x) => x.id !== r.id), r]);
  const delDia = (d: string) => (reservas ?? []).filter((r) => diaDe(r.startsAt) === d).sort((a, b) => a.startsAt.localeCompare(b.startsAt));

  async function cambiar(r: Reserva, estado: string) {
    if (r.status === estado) return;
    // Se ve al instante; si el servidor no acepta, vuelve a donde estaba.
    poner({ ...r, status: estado });
    const bien = await hacer(async () => poner(estado === "CANCELLED" ? await api<Reserva>(`${base}/reservations/${r.id}/cancel`, "POST")
      : await api<Reserva>(`${base}/reservations/${r.id}/status`, "POST", { status: estado })));
    if (!bien) poner(r);
  }
  const pedirEstado = (r: Reserva, e: string) => e === "CANCELLED" ? setCancelar(r) : void cambiar(r, e);
  const guardarMesa = () => {
    const m = mesa!;
    setMesa(null);
    if (m.texto.trim() !== (m.r.table ?? "")) void hacer(async () => poner(await api<Reserva>(`${base}/reservations/${m.r.id}/table`, "PUT", { table: m.texto.trim() })));
  };

  if (enAjustes) return <AjustesDeReservas volver={() => { setEnAjustes(false); setFallo(null); }} />;

  const buscando = !!busqueda.trim();
  const encontradas = buscando ? (reservas ?? []).filter((r) => coincide(nombreDe(r), busqueda) || coincide(r.contactRef, busqueda)).sort((a, b) => a.startsAt.localeCompare(b.startsAt)) : delDia(dia);
  // Las canceladas, al final.
  const visibles = [...encontradas.filter((r) => r.status !== "CANCELLED"), ...encontradas.filter((r) => r.status === "CANCELLED")];
  const activas = encontradas.filter(activa);
  const corto = escrito(dia, { day: "numeric", month: "long" });
  const titulo = buscando ? "Resultados" : dia === hoy ? `Hoy, ${corto}` : dia === mover(hoy, 1) ? `Mañana, ${corto}` : mayuscula(escrito(dia, { weekday: "long", day: "numeric", month: "long" }));
  const cuenta = buscando ? plural(encontradas.length, "reserva", "reservas") : activas.length ? `${plural(activas.length, "reserva", "reservas")} · ${activas.reduce((n, r) => n + r.partySize, 0)} personas` : "";
  const evento = !buscando && eventos.find((e) => diaDe(e.startsAt) === dia);
  const proximos = [...new Set((reservas ?? []).filter((r) => activa(r) && diaDe(r.startsAt) > hoy).map((r) => diaDe(r.startsAt)))].sort().slice(0, 4);

  return <Pagina titulo="Reservas" busqueda={busqueda} buscar={setBusqueda} fallo={s.fallo}
    acciones={<>
      {SECCIONES_DE_RESERVAS.some(([, , p]) => p.some(puede)) && <button className="icono" title="Horario, decoraciones y más" aria-label="Ajustes de reservas" onClick={() => { setBusqueda(""); setEnAjustes(true); }}><SlidersHorizontal size={16} strokeWidth={1.5} /></button>}
      {puede("POST_RESERVAS") && <button className="boton principal" onClick={() => setEditando("nueva")}><Plus size={14} /> Nueva reserva</button>}
    </>}>
    <div className="agenda">
      <div className="lista">
        <div className="fila base"><h3>{titulo}</h3><small>{cuenta}</small></div>
        {evento && <small className="fila"><Star size={12} /> {evento.name}{evento.published === false && " (borrador)"}</small>}
        <hr />
        {!reservas ? !s.fallo && <Cargando /> : !visibles.length
          ? <><Nada>{buscando ? "Ninguna coincide" : "No hay reservas este día"}</Nada>
            {!buscando && puede("POST_RESERVAS") && <button className="boton al-centro" onClick={() => setEditando("nueva")}>Añadir una</button>}</>
          : <div>{visibles.map((r) => {
            const detalle = [plural(r.partySize, "persona", "personas"), r.table && `Mesa ${r.table}`, r.occasion,
              r.decorationName || (r.decoration ? "Con decoración" : ""), r.exceptionAuthorized && "Excepción", r.notes, r.source === "AGENT" && "Por el agente"].filter(Boolean).join(" · ");
            return <div key={r.id} className={"reserva" + (r.status === "CANCELLED" ? " cancelada" : "")}>
              <button onClick={() => setEditando(r)}>
                <span className="hora-reserva"><b>{horaDe(r.startsAt)}</b>{buscando && <small>{escrito(diaDe(r.startsAt), { day: "numeric", month: "short" })}</small>}</span>
                <span className="crece columna-chica"><b>{nombreDe(r)}</b><small>{detalle}</small></span>
              </button>
              {r.status !== "CONFIRMED" ? <small className={r.status === "ARRIVED" ? "bien" : ""}>{r.status === "ARRIVED" ? "Llegó" : r.status === "NO_SHOW" ? "No vino" : "Cancelada"}</small>
                // «Llegó» solo tiene sentido el mismo dia o despues.
                : diaDe(r.startsAt) <= hoy && puede("STATUS_RESERVAS") && <button className="boton" onClick={() => void cambiar(r, "ARRIVED")}>Llegó</button>}
              <Desplegable titulo={`Más acciones de ${nombreDe(r)}`} opciones={[
                { texto: "Ver y editar", hacer: () => setEditando(r) },
                ...(puede("STATUS_RESERVAS") ? [{ texto: r.table ? "Cambiar mesa…" : "Asignar mesa…", hacer: () => setMesa({ r, texto: r.table ?? "" }) }] : []),
                ...(r.conversationId ? [{ texto: "Ver el chat", hacer: async () => { if (await bandeja.abrirPorId(r.conversationId!)) ir("bandeja"); } }] : []),
                ...(puede("STATUS_RESERVAS") ? ["-" as const, ...Object.keys(MOVER).filter((e) => e !== r.status && !(r.status === "CANCELLED" && e === "NO_SHOW"))
                  .map((e) => ({ texto: MOVER[e], peligro: e === "CANCELLED", hacer: () => pedirEstado(r, e) }))] : []),
              ]}><MoreHorizontal size={15} /></Desplegable>
            </div>;
          })}</div>}
      </div>
      <aside>
        <div className="mes">
          <div className="fila"><b className="crece">{mayuscula(escrito(`${mes}-15`, { month: "long", year: "numeric" }))}</b>
            <button className="icono" aria-label="Mes anterior" onClick={() => setMes(moverMes(mes, -1))}><ChevronLeft size={14} /></button>
            <button className="icono" aria-label="Mes siguiente" onClick={() => setMes(moverMes(mes, 1))}><ChevronRight size={14} /></button></div>
          <div className="dias">
            {["L", "M", "M", "J", "V", "S", "D"].map((l, i) => <small key={i}>{l}</small>)}
            {diasDelMes(mes).map((d) => {
              const n = delDia(d).filter(activa).length;
              return <button key={d} aria-label={`${escrito(d, { day: "numeric", month: "long" })}, ${n} reservas`}
                className={[d === dia && "elegido", d === hoy && "hoy", d.slice(0, 7) !== mes && "fuera", n > 0 && "con"].filter(Boolean).join(" ")}
                onClick={() => elegir(d)}><span>{Number(d.slice(8))}</span></button>;
            })}
          </div>
          {dia !== hoy && <button className="enlace a-la-izquierda" onClick={() => elegir(hoy)}>Ir a hoy</button>}
        </div>
        {proximos.length > 0 && <div className="proximos"><small>Lo que viene</small>
          {proximos.map((d) => <button key={d} onClick={() => elegir(d)}><span className="crece">{escrito(d, { weekday: "short", day: "numeric", month: "short" })}</span><small>{delDia(d).filter(activa).length}</small></button>)}
        </div>}
      </aside>
    </div>

    {editando && <Editor original={editando === "nueva" ? null : editando} dia={dia} decoraciones={decoraciones} delDia={delDia}
      cerrar={() => setEditando(null)} guardada={(r) => { poner(r); elegir(diaDe(r.startsAt)); }} recargar={cargar} />}
    {cancelar && <Confirmar titulo={`¿Cancelar la reserva de ${nombreDe(cancelar)}?`} detalle="No se le avisa al cliente." accion="Cancelar la reserva"
      cerrar={() => setCancelar(null)} hacer={() => void cambiar(cancelar, "CANCELLED")} />}
    {mesa && <Ventana titulo="Mesa o zona" cerrar={() => setMesa(null)}>
      <form onSubmit={(e) => { e.preventDefault(); guardarMesa(); }}>
        <input className="entrada" autoFocus aria-label="Mesa o zona" value={mesa.texto} onChange={(e) => setMesa({ ...mesa, texto: e.target.value })} />
        <footer><button className="boton principal">Guardar</button></footer>
      </form>
    </Ventana>}
  </Pagina>;
}

function Editor({ original, dia, decoraciones, delDia, cerrar, guardada, recargar }: {
  original: Reserva | null; dia: string; decoraciones: Decoracion[]; delDia: (d: string) => Reserva[]; cerrar: () => void; guardada: (r: Reserva) => void; recargar: () => Promise<void>;
}) {
  const { puede } = useApp();
  const s = useServidor();
  // La proxima hora en punto si es hoy, o las 7 p. m. si es otro dia.
  const proxima = () => dia === diaDe(Date.now()) ? `${String((Number(reloj(new Date()).slice(0, 2)) + 1) % 24).padStart(2, "0")}:00` : "19:00";
  const [b, setB] = useState(() => ({
    nombre: original ? original.guestName ?? nombreDe(original) : "", contacto: original?.contactRef ?? "",
    dia: original ? diaDe(original.startsAt) : dia, hora: original ? reloj(original.startsAt) : proxima(), personas: original?.partySize ?? 2,
    origen: original?.source ?? "MANUAL", decorado: original?.decorationPackageId ?? (original?.decoration ? "si" : "no"),
    motivo: original?.occasion ?? "", notas: original?.notes ?? "", excepcion: false, porque: "",
  }));
  const [aviso, setAviso] = useState("");
  const [avisada, setAvisada] = useState(false);
  const [aMedias, setAMedias] = useState(false);
  const [copiado, setCopiado] = useState(false);
  const pon = <K extends keyof typeof b>(k: K) => (v: (typeof b)[K]) => { setB((x) => ({ ...x, [k]: v })); setAviso(""); setAvisada(false); };
  // Solo se cambia lo que esta por llegar.
  const editable = original ? original.status === "CONFIRMED" && puede("PUT_RESERVAS") : puede("POST_RESERVAS");

  // Los activos, mas el que ya tenia aunque este pausado o borrado: mandarlo conserva su precio.
  const paquetes = decoraciones.filter((d) => d.active !== false).map((d) => [d.id, `${d.name} · ${pesos((d.priceCents ?? 0) / 100)}`] as [string, string]);
  if (original?.decorationPackageId && !paquetes.some((p) => p[0] === original.decorationPackageId)) paquetes.push([original.decorationPackageId, original.decorationName ?? "El que tenía"]);

  async function guardar() {
    const contacto = b.contacto.trim(), nombre = b.nombre.trim();
    const falta = !nombre ? "Escribe el nombre." : !contacto ? "Escribe el teléfono o contacto." : !b.dia || !b.hora ? "Elige el día y la hora."
      : b.personas < 1 || b.personas > 100 ? "Las personas van de 1 a 100." : b.excepcion && !b.porque.trim() ? "Escribe por qué se autoriza la excepción." : "";
    if (falta) return setAviso(falta);
    const otra = !original && delDia(b.dia).find((r) => activa(r) && r.contactRef === contacto);
    if (otra && !avisada) { setAvisada(true); return setAviso(`${nombreDe(otra)} ya tiene reserva ese día a las ${horaDe(otra.startsAt)}. Toca «Reservar» otra vez si es otra.`); }

    const inicio = instante(b.dia, b.hora);
    const comun: Record<string, unknown> = { guestName: nombre, partySize: b.personas, decoration: b.decorado !== "no" };
    if (b.decorado !== "no" && b.decorado !== "si") comun.decorationPackageId = b.decorado;
    if (b.motivo.trim()) comun.occasion = b.motivo.trim();
    if (b.notas.trim()) comun.notes = b.notas;

    if (original) {
      // La misma hora se manda tal cual estaba: cualquier diferencia vuelve a validar el plazo.
      const misma = Math.abs(inicio.getTime() - Date.parse(original.startsAt)) < 60000;
      const cuerpo = { ...comun, startsAt: misma ? original.startsAt : inicio.toISOString(),
        ...(b.dia === diaDe(original.startsAt) && original.eventId ? { eventId: original.eventId } : {}) };
      if (await s.hacer(async () => guardada(await s.api<Reserva>(`${s.base}/reservations/${original.id}`, "PUT", cuerpo)))) cerrar();
      else void recargar();
      return;
    }
    const cuerpo = { ...comun, contactRef: contacto, startsAt: inicio.toISOString(), source: PROPIOS.includes(b.origen) ? b.origen : "MANUAL",
      ...(b.excepcion ? { exceptionReason: b.porque.trim() } : {}) };
    // Crear son dos escrituras en el servidor: si falla la segunda, la reserva ya quedo.
    let porque = "";
    const bien = await s.hacer(async () => {
      try { guardada(await s.api<Reserva>(`${s.base}/reservations`, "POST", cuerpo)); }
      catch (e) { porque = e instanceof Error ? e.message : ""; throw e; }
    });
    if (bien) return cerrar();
    const todas = await s.api<Reserva[]>(`${s.base}/reservations?from=${new Date(inicio.getTime() - 60000).toISOString()}&to=${new Date(inicio.getTime() + 60000).toISOString()}`).catch(() => []);
    if (todas.some((r) => r.contactRef === contacto && Math.abs(Date.parse(r.startsAt) - inicio.getTime()) < 60000 && !delDia(b.dia).some((x) => x.id === r.id))) {
      s.setFallo(null);
      setAviso(`La reserva quedó registrada, pero faltó el motivo o la decoración. Edítala; no la crees otra vez. ${porque}`);
      setAMedias(true);
      void recargar();
    }
  }

  return <Ventana titulo={!original ? "Nueva reserva" : editable ? "Editar reserva" : "Reserva"} cerrar={cerrar}>
    <fieldset disabled={!editable}>
      <Campo titulo="Nombre" valor={b.nombre} cambiar={pon("nombre")} />
      {original ? <small className="copiable">Contacto: {b.contacto}</small> : <Campo titulo="Teléfono o contacto" valor={b.contacto} cambiar={pon("contacto")} />}
      <div className="fila fin">
        <Campo titulo="Día" tipo="date" valor={b.dia} cambiar={pon("dia")} />
        <Campo titulo="Hora" tipo="time" valor={b.hora} cambiar={pon("hora")} />
        <div className="rotulo"><span>Personas</span><Contador que="personas" max={100} valor={b.personas} cambiar={pon("personas")} /></div>
      </div>
      {!original && <div className="rotulo"><span>Cómo llegó</span><Pestanas opciones={PROPIOS.map((o) => [o, ORIGENES[o]] as [string, string])} elegida={b.origen} elegir={pon("origen")} /></div>}
      <Selector titulo="Decoración" valor={b.decorado} cambiar={pon("decorado")} opciones={[["no", "Sin decoración"], ["si", "Con decoración, sin paquete"], ...paquetes]} />
      <Campo titulo="Motivo (opcional)" guia="Cumpleaños, aniversario…" valor={b.motivo} cambiar={pon("motivo")} />
      <Campo titulo="Indicaciones (opcional)" guia="Silla para bebé, cerca a la ventana…" valor={b.notas} cambiar={pon("notas")} />
      {!original && <>
        <Casilla titulo="Autorizar como excepción (fuera de horario o de las reglas)" puesta={b.excepcion} cambiar={pon("excepcion")} />
        {b.excepcion && <Campo titulo="Por qué se autoriza" valor={b.porque} cambiar={pon("porque")} />}
      </>}
    </fieldset>
    {original && <>
      {!!original.decorationPriceCents && <small>Decoración: {pesos(original.decorationPriceCents / 100)} · abono {pesos((original.decorationDepositCents ?? 0) / 100)}</small>}
      <button className="boton a-la-izquierda" onClick={() => void s.hacer(async () => {
        const { text } = await s.api<{ text: string }>(`${s.base}/reservations/${original.id}/summary`);
        await navigator.clipboard.writeText(text);
        setCopiado(true);
      })}>{copiado ? "Copiado ✓" : "Copiar resumen para el cliente"}</button>
    </>}
    <Falla texto={aviso || s.fallo} />
    <footer>{aMedias ? <button className="boton principal" onClick={cerrar}>Cerrar</button>
      : editable && <button className="boton principal" disabled={s.cargando} onClick={() => void guardar()}>{original ? "Guardar cambios" : "Reservar"}</button>}</footer>
  </Ventana>;
}
