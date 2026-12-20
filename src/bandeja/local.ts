// Lo que vive solo en este computador: las fotos que se le ponen a un contacto y el sonido.
import { useEffect, useState } from "react";
import type { Conversacion } from "./tipos";

const llave = (c: Conversacion) => `foto.${c.channel ?? ""}|${c.contactRef}`;
const CAMBIO = "foto-de-contacto";

export function useFotoPropia(c: Conversacion) {
  const [, setVez] = useState(0);
  useEffect(() => { const f = () => setVez((v) => v + 1); addEventListener(CAMBIO, f); return () => removeEventListener(CAMBIO, f); }, []);
  return localStorage.getItem(llave(c));
}

export async function ponerFoto(c: Conversacion, archivo: File) {
  const imagen = await createImageBitmap(archivo);
  const escala = Math.min(1, 320 / Math.max(imagen.width, imagen.height));
  const lienzo = document.createElement("canvas");
  lienzo.width = imagen.width * escala;
  lienzo.height = imagen.height * escala;
  lienzo.getContext("2d")!.drawImage(imagen, 0, 0, lienzo.width, lienzo.height);
  localStorage.setItem(llave(c), lienzo.toDataURL("image/jpeg", 0.85));
  dispatchEvent(new Event(CAMBIO));
}
export function quitarFoto(c: Conversacion) { localStorage.removeItem(llave(c)); dispatchEvent(new Event(CAMBIO)); }

export const conSonido = () => localStorage.getItem("bandeja.sonido") !== "0";
export const ponerSonido = (si: boolean) => localStorage.setItem("bandeja.sonido", si ? "1" : "0");

/** Dos notas cortas cuando llega un mensaje. */
export function sonar() {
  if (!conSonido()) return;
  const audio = new AudioContext();
  [880, 1320].forEach((tono, i) => {
    const o = audio.createOscillator(), v = audio.createGain(), t = audio.currentTime + i * 0.09;
    o.frequency.value = tono;
    v.gain.setValueAtTime(0.12, t);
    v.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
    o.connect(v).connect(audio.destination);
    o.start(t);
    o.stop(t + 0.35);
  });
  setTimeout(() => void audio.close(), 800);
}
