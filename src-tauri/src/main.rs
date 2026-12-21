#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod acceso;
mod equipo;
mod meta;

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_http::init())
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![equipo::equipo, acceso::esperar_vuelta, meta::abrir_meta])
        .run(tauri::generate_context!())
        .expect("no se pudo abrir fuldu");
}
