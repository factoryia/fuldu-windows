// Lo que cada quien personaliza en su computador (Ajustes/Estilo.swift).
import { useState } from "react";

export const COLORES: [string, string, string][] = [["azul", "Azul", "#3988e5"], ["morado", "Morado", "#7b61e0"], ["verde", "Verde", "#1f9d6b"], ["rosa", "Rosa", "#d6518a"], ["grafito", "Grafito", "#555b66"]];
export const leer = (llave: string, si: string) => localStorage.getItem(llave) ?? si;

export function aplicarEstilo() {
  const raiz = document.documentElement;
  raiz.dataset.tema = leer("tema", "claro");
  raiz.style.setProperty("--azul", (COLORES.find((c) => c[0] === leer("color", "azul")) ?? COLORES[0])[2]);
  document.body.style.zoom = leer("letra", "normal") === "grande" ? "1.12" : "";
}

export function usePreferencia(llave: string, si: string) {
  const [valor, setValor] = useState(() => leer(llave, si));
  return [valor, (v: string) => { localStorage.setItem(llave, v); setValor(v); aplicarEstilo(); }] as const;
}
