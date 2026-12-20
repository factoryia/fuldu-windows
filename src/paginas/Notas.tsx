// Las notas que el equipo y el agente dejan en los chats (Paginas/NotasView.swift).
import { useState } from "react";
import { ChevronRight, User } from "lucide-react";
import { Ventana } from "../bandeja/comunes";
import { Vacio, duu } from "../piezas";
import { dia, hora } from "../bandeja/tipos";
import { Cargando, Marca, Pagina, Selector, coincide, cuando, plural, useApp, useDato, useServidor } from "./comun";

interface Nota {
  id: string; conversationId: string; conversationName?: string; content: string; authorType: string; authorId?: string; createdAt: string;
  tags?: { id: string; name: string; color: string; source?: string }[]; reason?: string; amount?: string; actions?: string[];
}

export function Notas() {
  const { bandeja, ir } = useApp();
  const s = useServidor();
  const [etiqueta, setEtiqueta] = useState("");
  const [pagina, setPagina] = useState(0);
  const [busqueda, setBusqueda] = useState("");
  const [abierta, setAbierta] = useState<Nota | null>(null);
  const [notas] = useDato<{ items: Nota[]; total: number; page: number; size: number }>(s,
    `/api/inbox/notes?page=${pagina}&size=20${etiqueta ? `&tagId=${etiqueta}` : ""}`);

  const autor = (n: Nota) => n.authorType === "AI" ? <><img src={duu} alt="" /> Lo anotó el agente</>
    : <><User size={11} /> Lo escribió {bandeja.equipo.find((p) => p.id === n.authorId)?.name ?? "Tu equipo"}</>;
  const visibles = (notas?.items ?? []).filter((n) => !busqueda || coincide(`${n.conversationName ?? ""} ${n.content} ${n.reason ?? ""}`, busqueda));
  const paginas = notas ? Math.max(1, Math.ceil(notas.total / Math.max(notas.size, 1))) : 1;

  return <Pagina titulo="Notas e historial" detalle="Apuntes que tu equipo y el agente dejan en los chats. El cliente nunca los ve." angosta
    busqueda={busqueda} buscar={setBusqueda} guia="Buscar en las notas" fallo={s.fallo}
    acciones={bandeja.etiquetas.length > 0 && <Selector valor={etiqueta} cambiar={(v) => { setEtiqueta(v); setPagina(0); }}
      opciones={[["", "Todas las etiquetas"], ...bandeja.etiquetas.map((e) => [e.id, e.name] as [string, string])]} />}
    pie={notas && notas.total > 0 && <footer className="paginador">
      <small>{plural(notas.total, "nota", "notas")} · Página {notas.page + 1} de {paginas}</small>
      {paginas > 1 && <><button className="boton" disabled={pagina === 0} onClick={() => setPagina(pagina - 1)}>Anterior</button>
        <button className="boton" disabled={notas.page + 1 >= paginas} onClick={() => setPagina(pagina + 1)}>Siguiente</button></>}
    </footer>}>
    {!notas ? !s.fallo && <Cargando /> : !visibles.length
      ? <Vacio titulo={!busqueda && !etiqueta ? "Sin notas todavía" : "Ninguna coincide"} detalle="Dentro de un chat puedes dejarle una nota a tu equipo. El cliente nunca la ve." />
      : <div className="lista">{visibles.map((n, i) => <div key={n.id} className="grupo">
        {(i === 0 || dia(visibles[i - 1].createdAt) !== dia(n.createdAt)) && <h4>{dia(n.createdAt)}</h4>}
        <button className="tarjeta fila-tarjeta" onClick={() => setAbierta(n)}>
          <span className="inicial">{(n.conversationName ?? "C")[0].toUpperCase()}</span>
          <span className="crece columna-chica">
            <span className="fila"><b className="crece">{n.conversationName ?? "Chat"}</b><small>{hora(n.createdAt)}</small></span>
            <span className="dos-renglones">{n.reason ?? n.content}</span>
            <span className="fila"><small className="autor-nota">{autor(n)}</small>{n.tags?.map((t) => <Marca key={t.id} texto={t.name} color={t.color} />)}</span>
          </span>
          <ChevronRight size={14} />
        </button>
      </div>)}</div>}

    {abierta && <Ventana titulo={abierta.conversationName ?? "Nota"} cerrar={() => setAbierta(null)}>
      <small className="autor-nota">{autor(abierta)} · {cuando(abierta.createdAt)}</small>
      {abierta.reason ? <>
        <Apartado titulo="Motivo" texto={abierta.reason} />
        <Apartado titulo="Dinero disponible del cliente" texto={abierta.amount ?? "No lo dijo"} />
        {!!abierta.actions?.length && <Apartado titulo="Qué se puede hacer" texto={abierta.actions.map((a) => `• ${a}`).join("\n")} />}
      </> : <Apartado titulo="Nota" texto={abierta.content} />}
      {!!abierta.tags?.length && <><small>Etiquetas del chat</small><div className="fila">{abierta.tags.map((t) =>
        <Marca key={t.id} texto={t.source === "AI" ? `${t.name} · la puso el agente` : t.name} color={t.color} />)}</div></>}
      <footer>
        <button className="boton" onClick={() => setAbierta(null)}>Cerrar</button>
        <button className="boton principal" onClick={() => { ir("bandeja"); void bandeja.abrirPorId(abierta.conversationId); }}>Ir al chat</button>
      </footer>
    </Ventana>}
  </Pagina>;
}

const Apartado = ({ titulo, texto }: { titulo: string; texto: string }) =>
  <div className="apartado"><small>{titulo}</small><div>{texto}</div></div>;
