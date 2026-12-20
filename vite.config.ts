import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// En desarrollo todo /api va al servidor de mentira: nunca se toca produccion.
export default defineConfig({
  plugins: [react()],
  server: { port: 1420, strictPort: true, proxy: { "/api": "http://127.0.0.1:8899", "/v1": "http://127.0.0.1:8899", "/archivo": "http://127.0.0.1:8899", "/ws": { target: "ws://127.0.0.1:8899", ws: true } } },
});
