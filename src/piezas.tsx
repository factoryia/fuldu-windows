import { useEffect, useRef, useState, type ReactNode } from "react";
import duu from "./recursos/Duu.png";
import isotipo from "./recursos/Isotipo.png";
import palabra from "./recursos/Palabra.png";

export { duu };

const quieto = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** El logo horizontal, pintado con el color de la letra. */
export function Logo({ alto = 34 }: { alto?: number }) {
  const parte = (src: string, h: number) => {
    const [r, setR] = useState(1);
    useEffect(() => { const i = new Image(); i.onload = () => setR(i.width / i.height); i.src = src; }, [src]);
    return <span style={{ height: h, width: h * r, background: "currentColor", mask: `url(${src}) center / contain no-repeat` }} />;
  };
  return <span role="img" aria-label="fuldu" style={{ display: "inline-flex", alignItems: "center", gap: alto * 0.3 }}>
    {parte(isotipo, alto * 0.82)}{parte(palabra, alto)}
  </span>;
}

// Una de las formas organicas del manual: un circulo que respira.
function gota(fase: number) {
  const n = 8;
  const v = Array.from({ length: n }, (_, i) => {
    const a = (i / n) * 2 * Math.PI;
    const r = 50 * (0.86 + 0.14 * Math.sin(a * 2 + fase) * Math.cos(a + fase * 0.5));
    return [50 + r * Math.cos(a), 50 + r * Math.sin(a)];
  });
  const medio = (a: number[], b: number[]) => `${(a[0] + b[0]) / 2} ${(a[1] + b[1]) / 2}`;
  return `M ${medio(v[n - 1], v[0])} ` + v.map((p, i) => `Q ${p[0]} ${p[1]} ${medio(p, v[(i + 1) % n])}`).join(" ") + " Z";
}

function Gota({ de, a, color, style }: { de: number; a: number; color: string; style: React.CSSProperties }) {
  const camino = useRef<SVGPathElement>(null);
  useEffect(() => {
    if (quieto()) return;
    let cuadro = 0;
    const paso = (t: number) => {
      const k = (1 - Math.cos((t / 3600) * Math.PI)) / 2;
      camino.current?.setAttribute("d", gota(de + (a - de) * k));
      cuadro = requestAnimationFrame(paso);
    };
    cuadro = requestAnimationFrame(paso);
    return () => cancelAnimationFrame(cuadro);
  }, [de, a]);
  return <svg className="gota" viewBox="0 0 100 100" style={style}><path ref={camino} d={gota(de)} fill={color} /></svg>;
}

/** El lado de la marca: las formas, Duu flotando y el lema. */
export function PanelDeMarca() {
  return <div className="panel-marca">
    <Gota de={0} a={Math.PI} color="var(--azul)" style={{ width: "72%", left: "6%", top: "5%" }} />
    <Gota de={4.4} a={1.2} color="var(--durazno)" style={{ width: "62%", left: "104%", top: "101%" }} />
    <Gota de={2.5} a={5.5} color="var(--durazno)" style={{ width: "13%", left: "84%", top: "17%" }} />
    <div className="marca-centro">
      <img className="flota-grande" src={duu} alt="Duu, la mascota de fuldu" />
      <span className="sombra-grande" />
      <h2>work gets <em>DONE</em></h2>
    </div>
  </div>;
}

/** Un numero de letras que va creciendo, como si el bot lo estuviera diciendo. */
export function Escribiendo({ texto }: { texto: string }) {
  const [letras, setLetras] = useState(0);
  useEffect(() => {
    if (quieto()) return setLetras(texto.length);
    setLetras(0);
    const reloj = setInterval(() => setLetras((n) => { if (n >= texto.length) clearInterval(reloj); return n + 1; }), 18);
    return () => clearInterval(reloj);
  }, [texto]);
  return <p className="recado" aria-label={texto}>
    <span style={{ visibility: "hidden" }}>{texto}</span><span className="encima">{texto.slice(0, letras)}</span>
  </p>;
}

export function Vacio({ titulo, detalle, children }: { titulo: string; detalle: string; children?: ReactNode }) {
  return <div className="vacio">
    <img src={duu} alt="" /><h3>{titulo}</h3><p>{detalle}</p>{children}
  </div>;
}
