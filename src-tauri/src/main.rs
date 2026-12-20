#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod acceso;
mod equipo;

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_http::init())
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![equipo::equipo, acceso::esperar_vuelta])
        .run(tauri::generate_context!())
        .expect("no se pudo abrir fuldu");
}
