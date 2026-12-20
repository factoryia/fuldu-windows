// Los avisos de tu cuenta (Paginas/NotificacionesView.swift). Son de la persona, no del negocio.
import { ChevronRight } from "lucide-react";
import { Cargando, Nada, Pagina, cuando, useApp, useDato, useServidor } from "./comun";
import type { Seccion } from "../Marco";

interface Aviso { id: string; title: string; body: string; link?: string; read: boolean; createdAt: string }

/** A que parte de la app lleva la ruta de la web que trae un aviso. */
function destino(enlace?: string): { chat: string } | { seccion: Seccion; aparte?: string } | null {
  const [primera, segunda, ...resto] = (enlace?.split("?")[0] ?? "").split("/").filter(Boolean);
  if (primera === "inbox" && segunda && !resto.length) return { chat: segunda };
  if (primera === "admin" && segunda === "pedidos") return { seccion: "tienda", aparte: "pedidos" };
  if (primera === "reservas" || primera === "agenda") return { seccion: "reservas" };
  if (primera === "pqrs") return { seccion: "pqrs" };
  if (primera === "equipo") return { seccion: "equipo" };
  if (primera === "ajustes" && (segunda === "saldo" || segunda === "planes")) return { seccion: "ajustes", aparte: "plan" };
  return null;
}

export function Notificaciones({ leidos }: { leidos: () => void }) {
  const { bandeja, ir } = useApp();
  const s = useServidor();
  const [buzon, volver] = useDato<{ items: Aviso[]; unread: number }>(s, "/api/notifications");

  const marcar = async (ruta: string) => { if (await s.hacer(() => s.api(ruta, "POST"))) { await volver(); leidos(); } };
  async function abrir(a: Aviso) {
    if (!a.read) await marcar(`/api/notifications/${a.id}/read`);
    const d = destino(a.link);
    if (!d) return;
    if ("chat" in d) { if (await bandeja.abrirPorId(d.chat)) ir("bandeja"); }
    else ir(d.seccion, d.aparte);
  }

  return <Pagina titulo="Notificaciones" detalle="Lo que ha pasado con tu cuenta y tu soporte." angosta fallo={s.fallo}
    acciones={(buzon?.unread ?? 0) > 0 && <button className="boton" onClick={() => void marcar("/api/notifications/read-all")}>Marcar todo como leído</button>}>
    {!buzon ? !s.fallo && <Cargando /> : <div className="lista">
      {!buzon.items.length && <Nada>No tienes avisos.</Nada>}
      {buzon.items.map((a) => <button key={a.id} className="tarjeta fila-tarjeta arriba" onClick={() => void abrir(a)}>
        <i className="punto" style={{ background: a.read ? "transparent" : "var(--azul)" }} />
        <span className="crece columna-chica">
          <span style={{ fontWeight: a.read ? 400 : 600 }}>{a.title}</span>
          <small>{a.body}</small><small>{cuando(a.createdAt)}</small>
        </span>
        {destino(a.link) && <ChevronRight size={13} />}
      </button>)}
    </div>}
  </Pagina>;
}
