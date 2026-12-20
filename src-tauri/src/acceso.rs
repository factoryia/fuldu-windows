// La vuelta de entrar con Google o Apple: la web manda el codigo a 127.0.0.1 y aqui se recibe.
use std::io::{Read, Write};
use std::net::TcpListener;
use std::time::{Duration, Instant};

pub const PUERTO: u16 = 47823;

fn esperar() -> Result<String, String> {
    let oido = TcpListener::bind(("127.0.0.1", PUERTO)).map_err(|_| "Ya hay una entrada esperando. Ciérrala e inténtalo de nuevo.")?;
    oido.set_nonblocking(true).map_err(|e| e.to_string())?;
    let limite = Instant::now() + Duration::from_secs(300);
    while Instant::now() < limite {
        let Ok((mut llegada, _)) = oido.accept() else {
            std::thread::sleep(Duration::from_millis(200));
            continue;
        };
        let _ = llegada.set_nonblocking(false);
        let _ = llegada.set_read_timeout(Some(Duration::from_secs(5)));
        let mut bytes = [0u8; 8192];
        let n = llegada.read(&mut bytes).unwrap_or(0);
        let pedido = String::from_utf8_lossy(&bytes[..n]);
        let Some(consulta) = pedido.strip_prefix("GET /vuelta?").and_then(|r| r.split_whitespace().next()) else {
            let _ = llegada.write_all(b"HTTP/1.1 404 Not Found\r\nContent-Length: 0\r\nConnection: close\r\n\r\n");
            continue;
        };
        let pagina = "<!doctype html><meta charset=utf-8><title>fuldu</title><body style='font:16px system-ui;text-align:center;padding-top:20vh'>Listo. Vuelve a fuldu.";
        let _ = write!(llegada, "HTTP/1.1 200 OK\r\nContent-Type: text/html; charset=utf-8\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{}", pagina.len(), pagina);
        return Ok(consulta.to_string());
    }
    Err("No llegó la respuesta del navegador.".into())
}

#[tauri::command]
pub async fn esperar_vuelta() -> Result<String, String> {
    tauri::async_runtime::spawn_blocking(esperar).await.map_err(|e| e.to_string())?
}
