# fuldu para Windows

La app de Mac (`../fuldu-app`) rehecha con Tauri + React, con el mismo diseño.

## Listo
Ingreso (correo, dos pasos, olvidé la contraseña, crear cuenta), menú lateral, Inicio con Duu y la Bandeja
(lista, filtros, chat, responder, notas, adjuntos, respuestas guardadas, plantillas, documentos, ficha y avisos en vivo).

De la bandeja todavía no: grabar notas de voz, correo nuevo, seleccionar varios chats, sincronizar Instagram/Messenger,
foto propia del contacto, sonido al llegar un mensaje y los ajustes de la bandeja (canales).

Sin probar: los avisos en vivo y la subida de archivos contra el servidor real desde la app instalada.

## Falta
Seguimiento, Notas, Agentes, Complementos, Equipo, Notificaciones, Ajustes, Tienda, Reservas, PQRS, Sedes, Vacantes,
historial de charlas, y lo que maneja el computador (tareas programadas y Duu flotante).

## Probar (con datos inventados, no toca producción)
    python3 -I ../fuldu-app/pruebas/servidor_de_prueba.py
    npm run dev          # abrir http://localhost:1420 ; cualquier correo y contraseña entran

## Instalador .exe
En un Windows con Node y Rust: `npm ci && npm run tauri build`.
O subiendo esta carpeta a GitHub y lanzando la acción `instalador-windows`.

La sesión queda guardada en el perfil de la app (localStorage). La letra es Segoe UI: la de Apple no se puede usar en Windows.
