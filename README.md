# fuldu para Windows

La app de Mac (`../fuldu-app`) rehecha con Tauri + React, con el mismo diseño.

## Listo
Todas las secciones del menú: ingreso, Inicio con Duu e historial, Bandeja (incluye notas de voz, correo nuevo, selección,
sincronizar redes, foto del contacto y sonido), Canales, Seguimiento, Notas, Agentes, Tareas programadas, Complementos,
Equipo, Notificaciones, PQRS, Sedes, Vacantes, Reservas, Tienda (catálogo, inventario, promociones, importar y «Mi página») y Ajustes.

## Control del computador y entrada con Google
- En Tareas programadas se pega la clave de Claude. Con ella Duu puede usar la pantalla, el ratón y el teclado
  (desde Inicio o en una tarea), preguntando antes. Abrir fuldu lo detiene. Código: `src/duu/agente.ts` y `src-tauri/src/equipo.rs`.
- «Continuar con Google» abre el navegador. Falta autorizar `http://127.0.0.1:47823/vuelta` en el cliente OAuth de Google Cloud.

## Distinto de la app de Mac
- Llamadas de Duu (en Tareas programadas): se arman igual que en el iPhone, pero solo se guardan en este computador. El celular no las recibe hasta que el servidor las guarde y las avise.
- Usa solo Claude (no OpenAI ni NVIDIA) y solo la pantalla principal; no abre el navegador ni los archivos por su cuenta.
- No están el Duu flotante ni hablarle por voz.
- Importar lee Excel (.xlsx), CSV, JSON y celdas pegadas; no PDF, páginas ni texto suelto, y no trae fotos.
- Conectar WhatsApp (API o coexistencia), Instagram y Messenger abre la ventana de Meta dentro de la app (`src-tauri/src/meta.rs`). Falta la guía con IA y el panel de revisión que sí tiene Mac.
- Entrar con Apple no está: Apple no permite volver a este computador, hace falta un puente en la web.

## Sin probar
**El código de Rust (`src-tauri`: control del computador, Google y la ventana de Meta) todavía no se ha compilado.** Nada se ha probado en un Windows real ni contra
el servidor de verdad: todo se probó en el navegador con datos inventados.

## Probar (con datos inventados, no toca producción)
    python3 -I ../fuldu-app/pruebas/servidor_de_prueba.py
    npm run dev          # abrir http://localhost:1420 ; cualquier correo y contraseña entran

## Instalador .exe
En un Windows con Node y Rust: `npm ci && npm run tauri build`.
O subiendo esta carpeta a GitHub y lanzando la acción `instalador-windows`.

La sesión queda guardada en el perfil de la app (localStorage). La letra es Segoe UI: la de Apple no se puede usar en Windows.

## Cambios recientes (sin subir aún)

- **Tareas**: página como en Mac (ideas, lista, caja para escribir). La clave de IA acepta Claude, OpenAI y NVIDIA (NVIDIA aún no maneja el computador).
- **Tienda**: Resumen, Pedidos (con foto del producto y panel lateral), Productos, Clientes, Envíos, Inventario (panel lateral de existencias), Categorías, Colecciones, Promociones, Prioridades y Condiciones ahora son tablas con los mismos encabezados que Mac.
- No portado: login con Apple, guía de Meta AI y la revisión tras conectar.
