// Las secciones a la izquierda y una sola cosa a la vez a la derecha (HorarioDeReservas y ExtrasDeReservas).
import { useEffect, useRef, useState } from "react";
import { ChevronLeft, PartyPopper, X } from "lucide-react";
import { direccion } from "../api";
import { Confirmar, Ventana, abrirFuera } from "../bandeja/comunes";
import { Campo, Cargando, Casilla, Cifra, Falla, Pestanas, Selector, pesos, useApp, useDato, useServidor } from "../paginas/comun";
import { DIAS, ORIGENES, centavos, diaDe, escrito, type Decoracion, type Formulario, type Horario, type Indicadores, type Reglas, type Resumen } from "./datos";

export const SECCIONES_DE_RESERVAS: [string, string, string[]][] = [
  ["horario", "Horario", ["GET_HORARIO"]], ["reglas", "Reglas", ["GET_AJUSTES_RESERVAS"]], ["mensaje", "Mensaje al cliente", ["GET_AJUSTES_RESERVAS"]],
  ["decoraciones", "Decoraciones", ["GET_DECORACIONES"]], ["formulario", "Formulario de Google", ["GET_AJUSTES_RESERVAS"]], ["resultados", "Resultados", ["GET_METRICAS_RESERVAS", "GET_RESERVAS"]],
];

export function AjustesDeReservas({ volver }: { volver: () => void }) {
  const { puede } = useApp();
  const secciones = SECCIONES_DE_RESERVAS.filter(([, , p]) => p.some(puede));
  const [cual, setCual] = useState(secciones[0]?.[0] ?? "horario");
  const Seccion = { horario: HorarioDeReservas, reglas: ReglasDeReservas, mensaje: MensajeAlCliente, decoraciones: Decoraciones, formulario: FormularioDeGoogle, resultados: Resultados }[cual]!;
  return <div className="pagina">
    <header><button className="icono" title="Volver a las reservas" aria-label="Volver a las reservas" onClick={volver}><ChevronLeft size={16} /></button>
      <div><h2>Ajustes de reservas</h2></div></header>
    <div className="cuerpo ajustes-reservas">
      <nav>{secciones.map(([id, titulo]) => <button key={id} className={"fila-menu" + (id === cual ? " elegida" : "")} onClick={() => setCual(id)}>{titulo}</button>)}</nav>
      <div className="columna"><Seccion key={cual} /></div>
    </div>
  </div>;
}

/** Lee una ruta de reservas, deja editarla y la guarda. */
function useAjuste<T>(ruta: string) {
  const s = useServidor();
  const [leido] = useDato<T>(s, `${s.base}/${ruta}`);
  const [b, setB] = useState<T | null>(null);
  const [guardado, setGuardado] = useState(false);
  useEffect(() => setB(leido), [leido]);
  const poner = (v: T) => { setB(v); setGuardado(false); };
  const enviar = async (destino: string, metodo: string, cuerpo?: unknown) => {
    const bien = await s.hacer(async () => setB(await s.api<T>(`${s.base}/${destino}`, metodo, cuerpo)));
    setGuardado(bien);
    return bien;
  };
  return { s, b, poner, enviar, guardado };
}
const Guardar = ({ guardado, hacer }: { guardado: boolean; hacer: () => void }) =>
  <div className="botones"><button className="boton principal" onClick={hacer}>Guardar</button>{guardado && <small>Guardado ✓</small>}</div>;
const Falta = ({ s }: { s: ReturnType<typeof useServidor> }) => s.fallo ? <Falla texto={s.fallo} /> : <Cargando />;

function HorarioDeReservas() {
  const { puede } = useApp();
  const { s, b: horario, enviar, guardado } = useAjuste<Horario>("horario");
  const [semana, setSemana] = useState<{ id: string; abierto: boolean; abre: string; cierra: string }[] | null>(null);
  const [porDia, setPorDia] = useState(false);
  const [dia, setDia] = useState({ fecha: diaDe(Date.now()), tipo: "CLOSED", motivo: "" });
  const [anadiendo, setAnadiendo] = useState(false);
  const [sinGuardar, setSinGuardar] = useState(false);

  useEffect(() => {
    if (!horario || semana) return;
    setSemana(DIAS.map(([id]) => { const x = horario.semana.find((d) => d.dia === id); return { id, abierto: !!x, abre: x?.abre.slice(0, 5) ?? "12:00", cierra: x?.cierra.slice(0, 5) ?? "22:00" }; }));
    setPorDia(new Set(horario.semana.map((d) => `${d.abre.slice(0, 5)}-${d.cierra.slice(0, 5)}`)).size > 1);
  }, [horario]);
  if (!horario || !semana) return <Falta s={s} />;

  const comun = semana.find((d) => d.abierto) ?? semana[0];
  const cambiar = (id: string | null, cambio: Partial<(typeof semana)[number]>) => { setSemana(semana.map((d) => !id || d.id === id ? { ...d, ...cambio } : d)); setSinGuardar(true); };
  const guardar = async () => {
    // Sin horas distintas, todos quedan como el primero que abre.
    const dias = semana.filter((d) => d.abierto).map((d) => ({ dia: d.id, abre: porDia ? d.abre : comun.abre, cierra: porDia ? d.cierra : comun.cierra }));
    if (dias.some((d) => !d.abre || !d.cierra)) return s.setFallo("Revisa las horas: hay un día sin completar.");
    if (await enviar("horario/semana", "PUT", { dias })) setSinGuardar(false);
  };
  const Hora = ({ valor, al, que }: { valor: string; al: (v: string) => void; que: string }) => <input className="entrada corta" type="time" aria-label={que} value={valor} onChange={(e) => al(e.target.value)} />;

  return <>
    <b>Días que atiendes</b>
    <div className="semana">{semana.map((d) => {
      const nombre = DIAS.find((x) => x[0] === d.id)![1];
      return <button key={d.id} className={d.abierto ? "abierto" : ""} aria-pressed={d.abierto} aria-label={`${nombre}, ${d.abierto ? "abierto" : "cerrado"}`}
        // El dia que se abre toma las horas de los demas.
        onClick={() => cambiar(d.id, { abierto: !d.abierto, ...(!d.abierto && !porDia ? { abre: comun.abre, cierra: comun.cierra } : {}) })}>
        <b>{nombre.slice(0, 3)}</b><small>{d.abierto ? <>{d.abre}<br />{d.cierra}</> : "Cerrado"}</small>
      </button>;
    })}</div>
    {!semana.some((d) => d.abierto) && <small className="naranja-texto">Sin ningún día marcado se aceptan reservas a cualquier hora.</small>}

    <div className="dos-columnas">
      <div className="lista">
        <b>Horas</b>
        <div className="caja-borde">
          {porDia ? semana.filter((d) => d.abierto).map((d) => <div key={d.id} className="renglon-ajuste"><span className="crece">{DIAS.find((x) => x[0] === d.id)![1]}</span>
            {Hora({ valor: d.abre, al: (v) => cambiar(d.id, { abre: v }), que: "Abre" })}a{Hora({ valor: d.cierra, al: (v) => cambiar(d.id, { cierra: v }), que: "Cierra" })}</div>)
            : <>
              <div className="renglon-ajuste"><span className="crece">Abres a las</span>{Hora({ valor: comun.abre, al: (v) => cambiar(null, { abre: v }), que: "Abres a las" })}</div>
              <div className="renglon-ajuste"><span className="crece">Cierras a las</span>{Hora({ valor: comun.cierra, al: (v) => cambiar(null, { cierra: v }), que: "Cierras a las" })}</div>
            </>}
          <div className="renglon-ajuste"><Casilla titulo="Horas distintas según el día" puesta={porDia} cambiar={(v) => { setPorDia(v); setSinGuardar(true); }} /></div>
        </div>
        {puede("PUT_HORARIO") && <Guardar guardado={guardado && !sinGuardar} hacer={() => void guardar()} />}
      </div>
      <div className="lista">
        <b>Festivos y días sin reservas</b>
        <div className="caja-borde">
          {horario.bloqueos.map((x) => <div key={x.fecha} className="renglon-ajuste">
            <span className="crece columna-chica">{escrito(x.fecha, { weekday: "long", day: "numeric", month: "long" })}<small>{[x.tipo === "CLOSED" ? "Cerrado" : "Abierto, sin reservas", x.motivo].filter(Boolean).join(" · ")}</small></span>
            {puede("DELETE_HORARIO") && <button className="icono" aria-label="Quitar" onClick={() => void enviar(`horario/bloqueos/${x.fecha}`, "DELETE")}><X size={12} /></button>}
          </div>)}
          {puede("POST_HORARIO") && (anadiendo ? <div className="relleno">
            <Campo titulo="Día" tipo="date" valor={dia.fecha} cambiar={(v) => setDia({ ...dia, fecha: v })} />
            <Pestanas opciones={[["CLOSED", "Cerrado"], ["NO_BOOKINGS", "Sin reservas"]]} elegida={dia.tipo} elegir={(v) => setDia({ ...dia, tipo: v })} />
            <Campo titulo="Motivo (opcional)" valor={dia.motivo} cambiar={(v) => setDia({ ...dia, motivo: v })} />
            <button className="boton principal a-la-izquierda" disabled={!dia.fecha} onClick={async () => {
              if (await enviar("horario/bloqueos", "POST", { fecha: dia.fecha, tipo: dia.tipo, ...(dia.motivo.trim() ? { motivo: dia.motivo } : {}) })) { setAnadiendo(false); setDia({ ...dia, motivo: "" }); }
            }}>Añadir</button>
          </div> : <button className="renglon-ajuste" onClick={() => setAnadiendo(true)}>+ Añadir un día</button>)}
        </div>
      </div>
    </div>
    <Falla texto={s.fallo} />
  </>;
}

const conActual = (usuales: number[], actual: number | null | undefined) => actual != null && !usuales.includes(actual) ? [...usuales, actual].sort((a, b) => a - b) : usuales;

function ReglasDeReservas() {
  const { puede } = useApp();
  const { s, b, poner, enviar, guardado } = useAjuste<Reglas>("reservations/rules");
  const [distinta, setDistinta] = useState<boolean | null>(null);
  if (!b) return <Falta s={s} />;
  const porDia = b.sameDayLimits ?? {};
  const conDia = distinta ?? Object.keys(porDia).length > 0;
  const numero = (campo: "maxDaysAhead" | "maxPartySize", usuales: number[], nombre: (n: number) => string, que: string) =>
    <Selector titulo={que} valor={b[campo] == null ? "" : String(b[campo])} cambiar={(v) => poner({ ...b, [campo]: v === "" ? null : Number(v) })}
      opciones={[["", "Sin límite"], ...conActual(usuales, b[campo]).map((n) => [String(n), nombre(n)] as [string, string])]} />;
  // Se reemplaza todo: lo vacio queda sin limite.
  const guardar = () => void enviar("reservations/rules", "PUT", { lastBookingTime: b.lastBookingTime || null, maxDaysAhead: b.maxDaysAhead ?? null,
    maxPartySize: b.maxPartySize ?? null, sameDayLimits: conDia ? Object.fromEntries(Object.entries(porDia).filter(([, v]) => v)) : {} });

  return <>
    <div className="rejilla">
      <div className="tarjeta columna-chica"><b>Reservar para hoy</b><small>Hasta qué hora se piden reservas para el mismo día. Vacío: sin límite.</small>
        <input className="entrada corta" type="time" aria-label="Hora límite de hoy" value={(b.lastBookingTime ?? "").slice(0, 5)} onChange={(e) => poner({ ...b, lastBookingTime: e.target.value || null })} /></div>
      <div className="tarjeta columna-chica"><small>Cuántos días antes se puede reservar, máximo.</small>{numero("maxDaysAhead", [0, 7, 15, 30, 60, 90, 180, 365], (n) => n === 0 ? "Solo el mismo día" : `${n} días`, "Con anticipación")}</div>
      <div className="tarjeta columna-chica"><small>Cuántas caben en una sola reserva, máximo.</small>{numero("maxPartySize", [2, 4, 6, 8, 10, 12, 15, 20, 30, 50, 100], String, "Personas")}</div>
    </div>
    <div className="caja-borde">
      <div className="renglon-ajuste"><Casilla titulo="La hora límite de hoy cambia según el día" puesta={conDia} cambiar={setDistinta} /></div>
      {conDia && DIAS.map(([id, nombre]) => <div key={id} className="renglon-ajuste"><span className="crece">{nombre}<small>{porDia[id] ? "" : "La de siempre"}</small></span>
        <input className="entrada corta" type="time" aria-label={nombre} value={(porDia[id] ?? "").slice(0, 5)} onChange={(e) => poner({ ...b, sameDayLimits: { ...porDia, [id]: e.target.value } })} /></div>)}
    </div>
    <Falla texto={s.fallo} />
    {puede("PUT_AJUSTES_RESERVAS") && <Guardar guardado={guardado} hacer={guardar} />}
  </>;
}

function MensajeAlCliente() {
  const { puede } = useApp();
  const { s, b, poner, enviar, guardado } = useAjuste<Resumen>("reservations/confirmation");
  if (!b) return <Falta s={s} />;
  const dura = (m: number) => m % 60 === 0 ? `${m / 60} h` : `${Math.floor(m / 60)} h ${m % 60} min`;
  return <>
    <b>Lo que recibe el cliente al reservar</b>
    <Selector titulo="Cuánto dura una reserva" valor={String(b.durationMinutes ?? "")} cambiar={(v) => poner({ ...b, durationMinutes: v ? Number(v) : null })}
      opciones={[["", "No decir"], ...conActual([60, 90, 120, 150, 180, 240], b.durationMinutes).map((m) => [String(m), dura(m)] as [string, string])]} />
    <div className="par">
      <Campo titulo="Cómo pagar el abono" guia="Nequi, cuenta bancaria…" filas={9} valor={b.paymentInstructions ?? ""} cambiar={(v) => poner({ ...b, paymentInstructions: v })} />
      <Campo titulo="Algo más al final" guia="Se guarda la mesa 15 minutos…" filas={9} valor={b.policies ?? ""} cambiar={(v) => poner({ ...b, policies: v })} />
    </div>
    <Falla texto={s.fallo} />
    {puede("PUT_AJUSTES_RESERVAS") && <Guardar guardado={guardado} hacer={() => void enviar("reservations/confirmation", "PUT",
      { durationMinutes: b.durationMinutes ?? null, paymentInstructions: b.paymentInstructions || null, policies: b.policies || null })} />}
  </>;
}

function Resultados() {
  const s = useServidor();
  const [dias, setDias] = useState("30");
  const [i] = useDato<Indicadores>(s, `${s.base}/reservations/metrics?days=${dias}`);
  const porciento = (v?: number) => v == null ? "" : `${Math.round(v * 100)} %`;
  const semana = DIAS.map(([id, n]) => [n.slice(0, 3), i?.byWeekday?.find((x) => x.key === id)?.outcome.total ?? 0] as const);
  const mayor = Math.max(1, ...semana.map((d) => d[1]));
  const p = i?.past;
  return <>
    <Pestanas opciones={[["7", "7 días"], ["30", "30 días"], ["90", "90 días"]]} elegida={dias} elegir={setDias} />
    <div className="cifras">
      <Cifra titulo="Reservas que ya pasaron" valor={p?.total ?? "—"} detalle={i?.pastPreviousPeriod ? `Antes: ${i.pastPreviousPeriod.total ?? 0}` : ""} />
      <Cifra titulo="Llegaron" valor={p?.arrived ?? "—"} />
      <Cifra titulo="Canceladas" valor={p?.cancelled ?? "—"} detalle={porciento(p?.cancellationRate)} />
      <Cifra titulo="No vinieron" valor={p?.noShow ?? "—"} detalle={porciento(p?.noShowRate)} />
      <Cifra titulo="Sin cerrar" valor={p?.unclosed ?? "—"} detalle={p?.unclosed ? "Márcalas en la agenda" : ""} />
    </div>
    <div className="dos-columnas">
      <div className="tarjeta lista"><b>Por día de la semana</b><div className="barras">{semana.map(([n, v]) => <div key={n}><small>{v}</small><i style={{ height: `${(v / mayor) * 150}px` }} /><small>{n}</small></div>)}</div></div>
      <div className="tarjeta lista"><b>De dónde llegan</b>
        {i?.bySource?.map((g) => <div key={g.key} className="fila"><span className="crece">{ORIGENES[g.key] ?? g.key}</span><b>{g.outcome.total ?? 0}</b></div>)}
        {!i?.bySource?.length && <small>Todavía sin datos.</small>}
        <hr /><div className="fila"><span className="crece">Registradas por tu agente</span><b>{i?.agent?.byAgent ?? 0} de {i?.agent?.registered ?? 0}</b></div>
      </div>
    </div>
    <Falla texto={s.fallo} />
  </>;
}

function Decoraciones() {
  const { puede } = useApp();
  const s = useServidor();
  const ruta = `${s.base}/reservations/decorations`;
  const [paquetes, volver] = useDato<Decoracion[]>(s, ruta);
  const [pdf, setPdf] = useState<{ name?: string; url?: string } | null>(null);
  const [abierta, setAbierta] = useState<Decoracion | "nueva" | null>(null);
  const [quitando, setQuitando] = useState(false);
  const archivo = useRef<HTMLInputElement>(null);
  // 204 sin cuerpo cuando no hay.
  useEffect(() => { s.api<{ name?: string; url?: string } | undefined>(`${ruta}/pdf`).then((r) => setPdf(r ?? null)).catch(() => {}); }, []);

  async function subirPdf(f: File) {
    if (f.size > 20 * 1024 * 1024) return s.setFallo("El PDF puede pesar hasta 20 MB.");
    const datos = new FormData();
    datos.append("file", f);
    await s.hacer(async () => setPdf(await s.api(`${ruta}/pdf`, "POST", datos, undefined, 120000)));
  }

  return <>
    <div className="fila"><small className="crece">Los paquetes que tu agente ofrece al reservar.</small>
      {puede("POST_DECORACIONES") && <button className="boton" onClick={() => setAbierta("nueva")}>Añadir paquete</button>}</div>
    <div className="rejilla">{paquetes?.map((d) => {
      const foto = d.photos?.[0]?.url ? direccion(d.photos[0].url!) : null;
      return <button key={d.id} className="tarjeta columna-chica" onClick={() => setAbierta(d)}>
        {foto ? <img className="portada-paquete" src={foto} alt="" /> : <span className="portada-paquete"><PartyPopper size={26} strokeWidth={1} /></span>}
        <span className="fila"><b className="crece">{d.name}</b>{d.active === false && <small>Pausado</small>}</span>
        <small>{pesos((d.priceCents ?? 0) / 100)} · abono {d.depositPercent ?? 0} %</small>
        <small className="dos-renglones">{d.items?.join(", ")}</small>
      </button>;
    })}</div>
    {paquetes && !paquetes.length && <small>Todavía no hay paquetes.</small>}
    <b>Catálogo en PDF</b><small>El agente lo manda cuando preguntan por decoraciones.</small>
    <div className="caja-borde"><div className="renglon-ajuste">
      <span className="crece">{pdf?.name ?? "Sin PDF"}</span>
      {pdf?.url && <button className="boton" onClick={() => abrirFuera(direccion(pdf.url!) ?? "")}>Ver</button>}
      {puede("POST_DECORACIONES") && <button className="boton" onClick={() => archivo.current?.click()}>{pdf ? "Cambiar" : "Subir"}</button>}
      {pdf && puede("DELETE_DECORACIONES") && <button className="boton" onClick={() => setQuitando(true)}>Quitar</button>}
      <input ref={archivo} type="file" hidden accept="application/pdf" onChange={(e) => { const f = e.target.files?.[0]; if (f) void subirPdf(f); e.target.value = ""; }} />
    </div></div>
    <Falla texto={s.fallo} />
    {quitando && <Confirmar titulo="¿Quitar el PDF de decoraciones?" detalle="El agente dejará de mandarlo." accion="Quitar" cerrar={() => setQuitando(false)}
      hacer={() => void s.hacer(async () => { await s.api(`${ruta}/pdf`, "DELETE"); setPdf(null); })} />}
    {abierta && <EditorDeDecoracion original={abierta === "nueva" ? null : abierta} cerrar={() => setAbierta(null)} listo={() => { setAbierta(null); void volver(); }} />}
  </>;
}

function EditorDeDecoracion({ original, cerrar, listo }: { original: Decoracion | null; cerrar: () => void; listo: () => void }) {
  const { puede } = useApp();
  const s = useServidor();
  const ruta = `${s.base}/reservations/decorations`;
  const [b, setB] = useState({ nombre: original?.name ?? "", precio: original ? String((original.priceCents ?? 0) / 100) : "", abono: String(original?.depositPercent ?? 50),
    incluye: (original?.items ?? []).join("\n"), activa: original?.active ?? true });
  const [fotos, setFotos] = useState(original?.photos ?? []);
  const [nuevas, setNuevas] = useState<{ archivo: File; vista: string }[]>([]);
  const [aviso, setAviso] = useState("");
  const [confirmar, setConfirmar] = useState(false);
  const archivo = useRef<HTMLInputElement>(null);
  const creada = useRef<string | null>(original?.id ?? null);

  async function guardar() {
    const precio = centavos(b.precio), abono = Number(b.abono);
    const mal = !b.nombre.trim() ? "Ponle un nombre." : precio === null ? "Escribe el precio." : !(Number.isInteger(abono) && abono >= 0 && abono <= 100) ? "El abono va de 0 a 100." : "";
    setAviso(mal);
    if (mal) return;
    const cuerpo = { name: b.nombre.trim(), items: b.incluye.split("\n").map((x) => x.trim()).filter(Boolean), priceCents: precio, depositPercent: abono, active: b.activa };
    if (await s.hacer(async () => {
      const nueva = !creada.current;
      const d = await s.api<Decoracion>(nueva ? ruta : `${ruta}/${creada.current}`, nueva ? "POST" : "PUT", cuerpo);
      // Si algo falla despues, el siguiente intento edita este y no crea otro.
      creada.current = d.id;
      const claves = fotos.map((f) => f.key);
      for (const n of nuevas) {
        const datos = new FormData();
        datos.append("file", n.archivo);
        claves.push((await s.api<{ key: string }>("/api/files", "POST", datos, undefined, 120000)).key);
      }
      if (JSON.stringify(claves) !== JSON.stringify((original?.photos ?? []).map((f) => f.key))) await s.api(`${ruta}/${d.id}/photos`, "PUT", { keys: claves.slice(0, 4) });
      // Al crear, el servidor no mira «activa».
      if (nueva && !b.activa) await s.api(`${ruta}/${d.id}`, "PUT", cuerpo);
    })) listo();
  }
  const elegir = (lista: FileList) => {
    const todas = [...lista], buenas = todas.filter((f) => f.size <= 5 * 1024 * 1024);
    setAviso(buenas.length < todas.length ? "Las fotos pueden pesar hasta 5 MB." : "");
    setNuevas([...nuevas, ...buenas.map((f) => ({ archivo: f, vista: URL.createObjectURL(f) }))].slice(0, 4 - fotos.length));
  };

  return <Ventana titulo={original ? "Editar paquete" : "Nuevo paquete"} cerrar={cerrar}>
    <div className="miniaturas">
      {fotos.map((f) => <span key={f.key}><img src={f.url ? direccion(f.url) ?? "" : ""} alt="" /><button aria-label="Quitar foto" onClick={() => setFotos(fotos.filter((x) => x.key !== f.key))}><X size={10} /></button></span>)}
      {nuevas.map((n) => <span key={n.vista}><img src={n.vista} alt="" /><button aria-label="Quitar foto" onClick={() => setNuevas(nuevas.filter((x) => x !== n))}><X size={10} /></button></span>)}
      {fotos.length + nuevas.length < 4 && <button className="mas-foto" onClick={() => archivo.current?.click()}>+ Foto</button>}
      <input ref={archivo} type="file" hidden multiple accept="image/png,image/jpeg,image/webp" onChange={(e) => { if (e.target.files) elegir(e.target.files); e.target.value = ""; }} />
    </div>
    <Campo titulo="Nombre" guia="Cumpleaños dorado" valor={b.nombre} cambiar={(v) => setB({ ...b, nombre: v })} />
    <div className="par"><Campo titulo="Precio" guia="120.000" valor={b.precio} cambiar={(v) => setB({ ...b, precio: v })} />
      <Campo titulo="Abono (%)" valor={b.abono} cambiar={(v) => setB({ ...b, abono: v })} /></div>
    <Campo titulo="Qué incluye, una cosa por línea" filas={5} valor={b.incluye} cambiar={(v) => setB({ ...b, incluye: v })} />
    <Casilla titulo="El agente lo ofrece" puesta={b.activa} cambiar={(v) => setB({ ...b, activa: v })} />
    <Falla texto={aviso || s.fallo} />
    <footer>
      {original && puede("DELETE_DECORACIONES") && <button className="enlace rojo izquierda" onClick={() => setConfirmar(true)}>Eliminar</button>}
      <button className="boton principal" disabled={s.cargando || !puede(original ? "PUT_DECORACIONES" : "POST_DECORACIONES")} onClick={() => void guardar()}>Guardar</button>
    </footer>
    {confirmar && <Confirmar titulo="¿Eliminar el paquete?" detalle="Las reservas que ya lo tienen conservan su precio." accion="Eliminar" cerrar={() => setConfirmar(false)}
      hacer={async () => { if (await s.hacer(() => s.api(`${ruta}/${original!.id}`, "DELETE"))) listo(); }} />}
  </Ventana>;
}

function FormularioDeGoogle() {
  const { puede } = useApp();
  const { s, b, enviar } = useAjuste<Formulario>("reservations/form");
  const [url, setUrl] = useState<string | null>(null);
  const [resultado, setResultado] = useState("");
  const [leyendo, setLeyendo] = useState(false);
  const [releido, setReleido] = useState<Formulario | null>(null);
  const f = releido ?? b;
  if (!f) return <Falta s={s} />;
  const enlace = url ?? f.url ?? "";
  const fecha = (t?: string) => t ? new Date(t).toLocaleString("es-CO", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }) : "";
  const guardar = async (activa: boolean) => { setReleido(null); await enviar("reservations/form", "PUT", { url: enlace.trim(), activa }); };

  async function leer() {
    setLeyendo(true);
    await s.hacer(async () => {
      const r = await s.api<{ nuevas?: number; yaEstaban?: number; noEntraron?: number; error?: string }>(`${s.base}/reservations/form/importar`, "POST", undefined, undefined, 90000);
      setResultado(r.error || `Entraron ${r.nuevas ?? 0}, ya estaban ${r.yaEstaban ?? 0}, por revisar ${r.noEntraron ?? 0}.`);
      setReleido(await s.api<Formulario>(`${s.base}/reservations/form`));
    });
    setLeyendo(false);
  }

  return <>
    <small>Si recibes reservas con un formulario de Google, pega aquí el enlace de la hoja de respuestas. Se revisa cada 5 minutos.</small>
    <div className="fila">
      <input className="entrada crece" aria-label="Enlace de la hoja" placeholder="https://docs.google.com/spreadsheets/d/…" value={enlace} onChange={(e) => setUrl(e.target.value)} />
      {puede("PUT_AJUSTES_RESERVAS") && <button className="boton principal" disabled={!enlace} onClick={() => void guardar(true)}>{f.activa ? "Guardar" : "Conectar"}</button>}
    </div>
    <div className="fila">
      {f.activa && puede("IMPORT_RESERVAS") && <button className="boton" disabled={leyendo} onClick={() => void leer()}>{leyendo ? "Leyendo…" : "Leer ahora"}</button>}
      {f.activa && puede("PUT_AJUSTES_RESERVAS") && <button className="boton" onClick={() => void guardar(false)}>Dejar de leer</button>}
      <small>{resultado || (!f.activa ? "Sin conectar" : f.ultimaLectura ? `Conectado · última lectura ${fecha(f.ultimaLectura)}` : "Conectado")}</small>
    </div>
    {f.ultimoError && <Falla texto={f.ultimoError} />}
    <Falla texto={s.fallo} />
    <div className="tabla" style={{ "--columnas": "minmax(140px,1fr) 150px 70px 200px" } as React.CSSProperties}>
      <div className="titulos"><span>Quién</span><span>Para</span><span>Personas</span><span>Resultado</span></div>
      {!f.filas?.length && <p className="nada">Todavía no ha llegado nada.</p>}
      {f.filas?.map((x, i) => <div key={i}><span>{x.nombre ?? x.telefono ?? "—"}</span><span>{fecha(x.inicio)}</span><span>{x.personas ?? "—"}</span>
        <span title={x.detalle}>{[{ NUEVA: "Entró", YA_ESTABA: "Ya la tenía", NO_ENTRO: "Revisar" }[x.resultado ?? ""], x.detalle].filter(Boolean).join(": ")}</span></div>)}
    </div>
  </>;
}
