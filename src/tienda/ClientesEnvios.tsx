// Clientes y tarifas de envio (ClientesYEnvios.swift).
import { useCallback, useEffect, useState } from "react";
import { MessageSquare, User } from "lucide-react";
import { Confirmar, Ventana } from "../bandeja/comunes";
import { Campo, Cargando, Casilla, Falla, Nada, useApp, useServidor } from "../paginas/comun";
import { dinero, leerDinero, paraEditar, type Cliente, type Tarifa } from "./datos";
import { POR_PAGINA, Paginador, useSenal } from "./piezas";

export function Clientes({ busqueda, nuevo = 0 }: { busqueda: string; nuevo?: number }) {
  const { puede, ir, bandeja } = useApp();
  const s = useServidor();
  const [pagina, setPagina] = useState(0);
  const [lista, setLista] = useState<{ items: Cliente[]; total: number } | null>(null);
  const [abierto, setAbierto] = useState<Cliente | null>(null);
  useSenal(nuevo, () => setAbierto({ id: "" }));
  const cargar = useCallback(async () => {
    const q = new URLSearchParams({ page: String(pagina + 1), size: String(POR_PAGINA) });
    if (busqueda) q.set("q", busqueda);
    await s.hacer(async () => setLista(await s.api(`${s.base}/customers?${q}`)));
  }, [s.api, s.base, busqueda, pagina]);
  useEffect(() => { setPagina(0); }, [busqueda]);
  useEffect(() => { const r = setTimeout(() => void cargar(), busqueda ? 300 : 0); return () => clearTimeout(r); }, [cargar]);

  return <>
    <Falla texto={s.fallo} />
    {!lista ? <Cargando /> : <>
      <div className="tabla" style={{ "--columnas": "minmax(180px,1fr) 120px 140px 40px" } as React.CSSProperties}>
        <div className="titulos"><span>Cliente</span><span>Ciudad</span><span>Compras</span><span>Chat</span></div>
        {!lista.items.length && <Nada>{busqueda ? "Ninguno coincide." : "Aquí quedan quienes compran en tu tienda, y los que añadas."}</Nada>}
        {lista.items.map((c) => <div key={c.id} className="fila-tabla clicable" role="button" tabIndex={0} onClick={() => setAbierto(c)} onKeyDown={(e) => { if (e.key === "Enter") setAbierto(c); }}>
          <span className="producto"><span className="inicial"><User size={15} strokeWidth={1.5} /></span>
            <span className="columna-chica"><b>{c.name || "Sin nombre"}</b><small>{[c.phone, c.type?.name].filter(Boolean).join(" · ")}</small></span></span>
          <span className="apagado">{c.city || "—"}</span>
          <span className="apagado">{c.orders?.count ? `${c.orders.count} · ${dinero(c.orders.paidCents)}` : "—"}</span>
          <span>{c.conversationId && <button className="icono" title="Ir al chat" aria-label="Ir al chat" onClick={async (e) => { e.stopPropagation(); if (await bandeja.abrirPorId(c.conversationId!)) ir("bandeja"); }}><MessageSquare size={13} /></button>}</span>
        </div>)}
      </div>
      <Paginador pagina={pagina} total={lista.total} que="clientes" ir={setPagina} />
    </>}
    {abierto && <EditorDeCliente cliente={abierto} cerrar={() => setAbierto(null)} listo={() => { setAbierto(null); void cargar(); }} />}
  </>;
}

function EditorDeCliente({ cliente, cerrar, listo }: { cliente: Cliente; cerrar: () => void; listo: () => void }) {
  const { puede } = useApp();
  const s = useServidor();
  const [c, setC] = useState(cliente);
  const nuevo = !cliente.id;
  const campo = (k: "name" | "phone" | "email" | "document" | "address" | "city") => ({ valor: c[k] ?? "", cambiar: (v: string) => setC((x) => ({ ...x, [k]: v })) });
  const guardar = () => void s.hacer(async () => {
    await s.api(nuevo ? `${s.base}/customers` : `${s.base}/customers/${c.id}`, nuevo ? "POST" : "PUT", {
      name: c.name ?? "", phone: c.phone ?? "", email: c.email ?? "", document: c.document ?? "", address: c.address ?? "", city: c.city ?? "",
      // El tipo no se edita aqui: vuelve el que tenia.
      ...(c.type ? { typeId: c.type.id } : {}),
    });
    listo();
  });
  return <Ventana titulo={nuevo ? "Nuevo cliente" : "Editar cliente"} cerrar={cerrar}>
    <Campo titulo="Nombre" {...campo("name")} /><Campo titulo="Celular" guia="+57 300 000 0000" {...campo("phone")} /><Campo titulo="Correo" {...campo("email")} />
    <Campo titulo="Cédula o NIT" {...campo("document")} /><Campo titulo="Dirección" {...campo("address")} /><Campo titulo="Ciudad" {...campo("city")} />
    <Falla texto={s.fallo} />
    <footer><button className="boton oscuro" disabled={s.cargando || !c.name?.trim() || !puede(nuevo ? "POST_CLIENTES" : "PUT_CLIENTES")} onClick={guardar}>Guardar</button></footer>
  </Ventana>;
}

const lugar = (t: Tarifa) => [t.municipality, t.department, t.zone].filter(Boolean).join(", ") || "Todo el país";
const CAMPOS_DE_TARIFA = ["municipality", "department", "amountCents", "weightOperator", "weightGrams", "freeFromCents", "zone", "zoneCriteria", "surchargeCents", "deliveryTime", "cardOnDelivery", "qrOnDelivery", "active"];

export function Envios({ nuevo = 0 }: { nuevo?: number }) {
  const { puede } = useApp();
  const s = useServidor();
  const [tarifas, setTarifas] = useState<Tarifa[] | null>(null);
  const [abierta, setAbierta] = useState<number | null>(null);
  useSenal(nuevo, () => setAbierta(-1));
  useEffect(() => { void s.hacer(async () => setTarifas(await s.api(`${s.base}/shipping-rates`))); }, []);
  /** El servidor guarda la tabla entera: se manda completa, con lo que no se muestra igual que llego. */
  const guardar = (nuevas: Tarifa[]) => s.hacer(async () => setTarifas(await s.api(`${s.base}/shipping-rates`, "PUT", {
    rates: nuevas.map((t) => Object.fromEntries(CAMPOS_DE_TARIFA.filter((k) => t[k] != null).map((k) => [k, t[k]]))),
  })));
  if (!tarifas) return s.fallo ? <Falla texto={s.fallo} /> : <Cargando />;
  return <>
    <div className="tabla" style={{ "--columnas": "minmax(160px,1fr) 110px 110px 100px" } as React.CSSProperties}>
      <div className="titulos"><span>Destino</span><span>Entrega</span><span>Gratis desde</span><span>Valor</span></div>
      {!tarifas.length && <Nada>Sin tarifas, cada pedido queda con el envío «por confirmar». Añade cuánto cobras por ciudad o departamento.</Nada>}
      {tarifas.map((t, i) => <button key={i} style={{ opacity: t.active === false ? 0.45 : 1 }} onClick={() => setAbierta(i)}>
        <span><b>{lugar(t)}{t.active === false && " (apagada)"}</b></span><span className="apagado">{t.deliveryTime || "—"}</span>
        <span className="apagado">{t.freeFromCents != null ? dinero(t.freeFromCents) : "—"}</span><span>{t.amountCents != null ? dinero(t.amountCents) : "Por confirmar"}</span></button>)}
    </div>
    {abierta != null && <EditorDeTarifa tarifa={tarifas[abierta]} fallo={s.fallo} cerrar={() => setAbierta(null)}
      guardar={async (t) => { const todas = [...tarifas]; if (!t) todas.splice(abierta, 1); else if (abierta < 0) todas.push(t); else todas[abierta] = t; if (await guardar(todas)) setAbierta(null); }} />}
  </>;
}

function EditorDeTarifa({ tarifa, fallo, cerrar, guardar }: { tarifa?: Tarifa; fallo: string | null; cerrar: () => void; guardar: (t: Tarifa | null) => Promise<void> }) {
  const { puede } = useApp();
  const [t, setT] = useState<Tarifa>(tarifa ?? {});
  const [valor, setValor] = useState(paraEditar(tarifa?.amountCents));
  const [gratis, setGratis] = useState(paraEditar(tarifa?.freeFromCents));
  const [aviso, setAviso] = useState<string | null>(null);
  const [quitar, setQuitar] = useState(false);
  const campo = (k: "municipality" | "department" | "deliveryTime") => ({ valor: t[k] ?? "", cambiar: (v: string) => setT((x) => ({ ...x, [k]: v || undefined })) });
  return <>
    <Ventana titulo={tarifa ? "Editar envío" : "Nuevo envío"} cerrar={cerrar}>
      <div className="fila arriba"><Campo titulo="Ciudad (vacío = todas)" guia="Medellín" {...campo("municipality")} /><Campo titulo="Departamento" guia="Antioquia" {...campo("department")} /></div>
      <div className="fila arriba"><Campo titulo="Valor del envío" guia="12.000" valor={valor} cambiar={setValor} /><Campo titulo="Gratis desde (opcional)" valor={gratis} cambiar={setGratis} /></div>
      <Campo titulo="Tiempo de entrega (opcional)" guia="1 a 2 días" {...campo("deliveryTime")} />
      <Casilla titulo="Activa" puesta={t.active ?? true} cambiar={(v) => setT((x) => ({ ...x, active: v }))} />
      <Falla texto={aviso ?? fallo} />
      <footer>
        {tarifa && puede("DELETE_ENVIOS") && <button className="enlace rojo" onClick={() => setQuitar(true)}>Eliminar</button>}<span className="crece" />
        <button className="boton oscuro" disabled={!puede(tarifa ? "PUT_ENVIOS" : "POST_ENVIOS")} onClick={() => {
          if ((valor && leerDinero(valor) == null) || (gratis && leerDinero(gratis) == null)) return setAviso("Revisa los valores: solo números.");
          void guardar({ ...t, amountCents: leerDinero(valor) ?? undefined, freeFromCents: leerDinero(gratis) ?? undefined });
        }}>Guardar</button>
      </footer>
    </Ventana>
    {quitar && <Confirmar titulo="¿Eliminar este envío?" detalle="Los pedidos a ese destino quedarán con el envío por confirmar." accion="Eliminar" cerrar={() => setQuitar(false)} hacer={() => void guardar(null)} />}
  </>;
}
