import { createRoot } from "react-dom/client";
import { useSesion } from "./sesion";
import { Login } from "./Login";
import { Marco } from "./Marco";
import { aplicarEstilo } from "./preferencias";
import "./estilos.css";

aplicarEstilo();

function App() {
  const cuenta = useSesion((s) => s.cuenta);
  return cuenta ? <Marco key={cuenta.userId} cuenta={cuenta} /> : <Login />;
}

createRoot(document.getElementById("raiz")!).render(<App />);
