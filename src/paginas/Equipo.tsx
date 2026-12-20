// Las personas del negocio: invitar, cargo, permisos y acceso (Paginas/EquipoView.swift).
import { useState } from "react";
import { Plus } from "lucide-react";
import { Confirmar, Ventana } from "../bandeja/comunes";
import { SeccionDePaquetes, type Disponibles, type Paquete } from "./Paquetes";
import { Campo, Cargando, Falla, Pagina, Selector, useApp, useDato, useServidor } from "./comun";

interface Integrante { id: string; name: string; email: string; role: string; jobTitle?: string; enabled: boolean; packId?: string; packName?: string }
const CARGOS = ["Asesor", "Contadora", "Ventas", "Recepcion", "Soporte"];

export function Equipo() {
  const { cuenta, puede } = useApp();
  const s = useServidor();
  const [equipo, volver] = useDato<Integrante[]>(s, `${s.base}/team`);
  // Sin permiso para verlos, se invita sin paquete.
  const [paquetes, volverPaquetes] = useDato<Paquete[]>(useServidor(), `${s.base}/packs`);
  const [disponibles] = useDato<Disponibles>(useServidor(), puede("GET_PAQUETES") ? `${s.base}/packs/permissions` : null);
  const [invitando, setInvitando] = useState(false);
  const [quitando, setQuitando] = useState<Integrante | null>(null);

  const cambiar = async (ruta: string, metodo: string, cuerpo?: unknown) => { if (await s.hacer(() => s.api(ruta, metodo, cuerpo))) await volver(); };

  return <Pagina titulo="Equipo" detalle="El cargo dice de qué se ocupa cada uno. El paquete dice qué puede hacer." fallo={s.fallo}
    acciones={puede("POST_EQUIPO") && <button className="boton principal" onClick={() => { s.setFallo(null); setInvitando(true); }}><Plus size={14} /> Invitar persona</button>}>
    {!equipo ? !s.fallo && <Cargando /> : <div className="lista">{equipo.map((i) => {
      const cargo = i.jobTitle || "Asesor";
      return <div key={i.id} className="tarjeta fila-tarjeta" style={{ opacity: i.enabled ? 1 : 0.65 }}>
        <span className="inicial">{(i.name[0] ?? "?").toUpperCase()}</span>
        <span className="crece columna-chica"><b>{i.name}{i.id === cuenta.userId && " (tú)"}</b><small>{i.email}</small></span>
        {i.role === "BUSINESS_OWNER" ? <small>Dueño · puede todo</small> : <>
          {!i.enabled && <small className="rojo">Sin acceso</small>}
          {puede("PUT_EQUIPO") ? <>
            <Selector valor={cargo} cambiar={(c) => void cambiar(`${s.base}/team/${i.id}`, "PATCH", { jobTitle: c })}
              opciones={(CARGOS.includes(cargo) ? CARGOS : [cargo, ...CARGOS]).map((c) => [c, c])} />
            {!!paquetes?.length && <Selector valor={i.packId ?? ""} cambiar={(p) => void cambiar(`${s.base}/team/${i.id}`, "PATCH", { packId: p })}
              opciones={[...(i.packId ? [] : [["", "Sin paquete"] as [string, string]]), ...paquetes.map((p) => [p.id, p.name] as [string, string])]} />}
          </> : <small>{[cargo, i.packName].filter(Boolean).join(" · ")}</small>}
          {i.id !== cuenta.userId && (i.enabled && puede("DELETE_EQUIPO")
            ? <button className="boton" onClick={() => setQuitando(i)}>Quitar acceso</button>
            : !i.enabled && puede("POST_EQUIPO") && <button className="boton" onClick={() => void cambiar(`${s.base}/team/${i.id}/enable`, "POST")}>Devolver acceso</button>)}
        </>}
      </div>;
    })}</div>}

    {puede("GET_PAQUETES") && paquetes && <SeccionDePaquetes paquetes={paquetes} disponibles={disponibles} volver={() => { void volverPaquetes(); void volver(); }} />}
    {quitando && <Confirmar titulo={`¿Quitarle el acceso a ${quitando.name}?`} detalle="No podrá entrar hasta que le devuelvas el acceso." accion="Quitar acceso"
      cerrar={() => setQuitando(null)} hacer={() => void cambiar(`${s.base}/team/${quitando.id}/disable`, "POST")} />}
    {invitando && <Invitacion paquetes={paquetes ?? []} cerrar={() => setInvitando(false)} listo={() => { setInvitando(false); void volver(); }} />}
  </Pagina>;
}

/** Sin contraseña: le llega un correo y elige la suya. */
function Invitacion({ paquetes, cerrar, listo }: { paquetes: { id: string; name: string }[]; cerrar: () => void; listo: () => void }) {
  const s = useServidor();
  const [b, setB] = useState({ nombre: "", correo: "", cargo: "Asesor", paquete: (paquetes.find((p) => p.name === "Asesor") ?? paquetes[0])?.id ?? "" });
  const falta = !b.nombre.trim() ? "Escribe el nombre." : !(b.correo.includes("@") && b.correo.includes(".")) ? "Escribe un correo válido." : "";
  const enviar = async () => {
    if (await s.hacer(() => s.api(`${s.base}/team`, "POST",
      { name: b.nombre.trim(), email: b.correo.trim(), jobTitle: b.cargo, ...(b.paquete && { packId: b.paquete }) }))) listo();
  };
  return <Ventana titulo="Invitar persona" cerrar={cerrar}>
    <Campo titulo="Nombre" guia="Ana Gómez" valor={b.nombre} cambiar={(v) => setB({ ...b, nombre: v })} />
    <Campo titulo="Correo" guia="ana@tunegocio.com" valor={b.correo} cambiar={(v) => setB({ ...b, correo: v })} />
    <Selector titulo="Cargo" valor={b.cargo} cambiar={(v) => setB({ ...b, cargo: v })} opciones={CARGOS.map((c) => [c, c])} />
    {paquetes.length > 0 && <Selector titulo="Qué puede hacer" valor={b.paquete} cambiar={(v) => setB({ ...b, paquete: v })} opciones={paquetes.map((p) => [p.id, p.name])} />}
    <small>Le llega un correo para que cree su contraseña.</small>
    <Falla texto={s.fallo} />
    <footer><small className="izquierda">{falta}</small><button className="boton principal" disabled={!!falta || s.cargando} onClick={() => void enviar()}>Enviar invitación</button></footer>
  </Ventana>;
}
