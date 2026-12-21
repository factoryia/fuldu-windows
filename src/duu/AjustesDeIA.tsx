// La clave de la IA y cómo pide permiso (Tareas/TareasView.swift: ConectarIA). La clave la escribe la persona y queda en este computador.
import { useEffect, useState } from "react";
import { ExternalLink } from "lucide-react";
import { Ventana, abrirFuera } from "../bandeja/comunes";
import { Casilla, Selector } from "../paginas/comun";
import { alPreguntar } from "./agente";
import { PROVEEDORES, claveDeIA, modeloDeIA, ponerClave, preguntaTodo, proveedorActual, proveedorDe, quitarClave, type Proveedor } from "./ia";

export function AjustesDeIA({ cerrar }: { cerrar: () => void }) {
  const [version, setVersion] = useState(0);
  const [clave, setClave] = useState("");
  const [aviso, setAviso] = useState("");
  const [modelo, setModelo] = useState(modeloDeIA);
  const [todo, setTodo] = useState(preguntaTodo);
  const [chat, setChat] = useState(localStorage.getItem("duu.computador") === "1");
  const p = proveedorActual();
  void version;
  const guardar = () => {
    if (!proveedorDe(clave.trim())) return setAviso("No reconozco esa clave. Las de Claude empiezan por sk-ant-, las de OpenAI por sk- y las de NVIDIA por nvapi-.");
    ponerClave(clave); setClave(""); setAviso(""); setModelo(modeloDeIA()); setVersion((v) => v + 1);
  };
  return <Ventana titulo={claveDeIA() ? "Ajustes de la IA" : "Conectar la IA"} cerrar={cerrar}>
    {p ? <>
      <p>✓ Conectada con {PROVEEDORES[p].nombre}.</p>
      <Selector titulo="Usar" valor={modelo} cambiar={(v) => { localStorage.setItem("ia.modelo", v); setModelo(v); }} opciones={PROVEEDORES[p].modelos.map((m) => [m.id, m.titulo])} />
      {!PROVEEDORES[p].veLaPantalla && <small>Con {PROVEEDORES[p].nombre} la clave queda guardada, pero en Windows todavía no maneja el computador. Para eso conecta Claude u OpenAI.</small>}
      {PROVEEDORES[p].veLaPantalla && <>
        <Casilla titulo="Preguntarme antes de cada clic" puesta={todo} cambiar={(v) => { localStorage.setItem("ia.preguntar", v ? "todo" : "importante"); setTodo(v); }} />
        <Casilla titulo="Duu puede usar el computador desde Inicio" puesta={chat} cambiar={(v) => { localStorage.setItem("duu.computador", v ? "1" : "0"); setChat(v); }} />
        <small>Mientras trabaja, lo que se vea en tu pantalla se envía a {PROVEEDORES[p].nombre}. Para detenerlo, abre fuldu desde la barra de tareas.</small></>}
      <button className="enlace rojo a-la-izquierda" onClick={() => { quitarClave(); setVersion((v) => v + 1); }}>Cambiar de IA (quita esta clave)</button>
    </> : <>
      <small>Pega una clave tuya de Claude, OpenAI o NVIDIA: la app reconoce sola de quién es. Queda solo en este computador y lo que uses lo cobra ese servicio.</small>
      <input className="entrada" type="password" autoFocus placeholder="Pega aquí tu clave" value={clave} onChange={(e) => { setClave(e.target.value); setAviso(""); }}
        onKeyDown={(e) => { if (e.key === "Enter") guardar(); }} />
      <div className="fila"><small>Sacar clave:</small>
        {(Object.keys(PROVEEDORES) as Proveedor[]).map((k) => <button key={k} className="enlace" onClick={() => abrirFuera(PROVEEDORES[k].claves)}>{PROVEEDORES[k].nombre} <ExternalLink size={10} /></button>)}
        <span className="crece" /><button className="boton principal" disabled={!clave.trim()} onClick={guardar}>Guardar</button></div>
      {aviso && <small className="rojo">{aviso}</small>}
    </>}
  </Ventana>;
}

/** Vive en el marco: es la ventana donde se permite o no. Cerrarla es no. */
export function Permisos() {
  const [pedido, setPedido] = useState<{ texto: string; contestar: (si: boolean) => void } | null>(null);
  useEffect(() => {
    alPreguntar((texto) => new Promise<boolean>((listo) => setPedido({ texto, contestar: (si) => { setPedido(null); listo(si); } })));
    return () => alPreguntar(null);
  }, []);
  return pedido && <Ventana titulo="¿Lo permites?" cerrar={() => pedido.contestar(false)}>
    <p>{pedido.texto}</p>
    <footer><button className="boton" onClick={() => pedido.contestar(false)}>No</button><button className="boton principal" onClick={() => pedido.contestar(true)}>Permitir</button></footer>
  </Ventana>;
}
