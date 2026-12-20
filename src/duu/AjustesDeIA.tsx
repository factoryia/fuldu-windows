// La clave de la IA y como pide permiso. La clave la escribe la persona y queda en este computador.
import { useEffect, useState } from "react";
import { Ventana } from "../bandeja/comunes";
import { Campo, Casilla, Selector } from "../paginas/comun";
import { MODELOS, alPreguntar, claveDeIA, modeloDeIA, preguntaTodo } from "./agente";

export function AjustesDeIA() {
  const [puesta, setPuesta] = useState(!!claveDeIA());
  const [clave, setClave] = useState("");
  const [modelo, setModelo] = useState(modeloDeIA);
  const [todo, setTodo] = useState(preguntaTodo);
  const [chat, setChat] = useState(localStorage.getItem("duu.computador") === "1");
  return <div className="tarjeta columna-chica">
    <b>Controlar el computador</b>
    {!puesta ? <>
      <small>Pega tu clave de Claude (empieza por sk-ant-). Mientras Duu trabaja, lo que se vea en tu pantalla se envía a Anthropic, y el uso se cobra a tu clave.</small>
      <div className="fila"><span className="crece"><Campo titulo="Clave de IA" tipo="password" valor={clave} cambiar={setClave} /></span>
        <button className="boton principal" disabled={!/^sk-ant-\S+$/.test(clave.trim())} onClick={() => { localStorage.setItem("ia.clave", clave.trim()); setClave(""); setPuesta(true); }}>Guardar</button></div>
    </> : <>
      <Selector titulo="Modelo" valor={modelo} cambiar={(v) => { localStorage.setItem("ia.modelo", v); setModelo(v); }} opciones={MODELOS} />
      <Casilla titulo="Preguntarme antes de cada clic" puesta={todo} cambiar={(v) => { localStorage.setItem("ia.preguntar", v ? "todo" : "importante"); setTodo(v); }} />
      <Casilla titulo="Duu puede usarlo desde Inicio" puesta={chat} cambiar={(v) => { localStorage.setItem("duu.computador", v ? "1" : "0"); setChat(v); }} />
      <small>Para detenerlo, abre fuldu desde la barra de tareas.</small>
      <button className="enlace rojo a-la-izquierda" onClick={() => { localStorage.removeItem("ia.clave"); setPuesta(false); }}>Quitar la clave</button>
    </>}
  </div>;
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
