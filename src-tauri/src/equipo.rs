// La pantalla, el raton y el teclado (Tareas/Pantalla.swift). Recibe las acciones con los
// nombres de la herramienta de computador de Claude y coordenadas de la foto que se le mando.
use base64::Engine;
use enigo::{Axis, Button, Coordinate, Direction, Enigo, Key, Keyboard, Mouse, Settings};
use serde_json::{json, Value};
use std::{thread, time::Duration};
use xcap::Monitor;

fn monitor() -> Result<Monitor, String> {
    let todos = Monitor::all().map_err(|e| e.to_string())?;
    todos.into_iter().find(|m| m.is_primary().unwrap_or(false)).ok_or_else(|| "No encontré la pantalla.".into())
}

/// Cuanto se encoge la foto respecto a la pantalla: asi cabe en lo que acepta el modelo.
fn escala(ancho: f64, alto: f64) -> f64 {
    (1568.0 / ancho.max(alto)).min((1_150_000.0 / (ancho * alto)).sqrt()).min(1.0)
}

fn foto(region: Option<[f64; 4]>) -> Result<Value, String> {
    let m = monitor()?;
    let captura = m.capture_image().map_err(|e| e.to_string())?;
    // Se pasa por los bytes: asi no importa con que version de `image` venga la captura.
    let (cw, ch) = (captura.width(), captura.height());
    let mut imagen = image::DynamicImage::ImageRgba8(image::RgbaImage::from_raw(cw, ch, captura.into_raw()).ok_or("No pude leer la pantalla.")?);
    let (ancho, alto) = (imagen.width() as f64, imagen.height() as f64);
    let e = escala(ancho, alto);
    let (w, h) = match region {
        None => (ancho * e, alto * e),
        Some([x0, y0, x1, y1]) => {
            let (rw, rh) = (((x1 - x0) / e).max(2.0), ((y1 - y0) / e).max(2.0));
            imagen = imagen.crop_imm((x0 / e) as u32, (y0 / e) as u32, rw as u32, rh as u32);
            let k = (ancho * e / rw).min(alto * e / rh);
            (rw * k, rh * k)
        }
    };
    let chica = imagen.resize_exact(w.max(1.0) as u32, h.max(1.0) as u32, image::imageops::FilterType::Triangle);
    let mut png = std::io::Cursor::new(Vec::new());
    chica.write_to(&mut png, image::ImageFormat::Png).map_err(|e| e.to_string())?;
    Ok(json!({ "imagen": base64::engine::general_purpose::STANDARD.encode(png.into_inner()) }))
}

fn tecla(nombre: &str) -> Option<Key> {
    Some(match nombre {
        "ctrl" | "control" => Key::Control,
        "alt" | "option" => Key::Alt,
        "shift" => Key::Shift,
        "super" | "win" | "cmd" | "meta" => Key::Meta,
        "return" | "enter" | "kp_enter" => Key::Return,
        "escape" | "esc" => Key::Escape,
        "tab" => Key::Tab,
        "space" => Key::Space,
        "backspace" => Key::Backspace,
        "delete" => Key::Delete,
        "home" => Key::Home,
        "end" => Key::End,
        "page_up" | "pageup" | "prior" => Key::PageUp,
        "page_down" | "pagedown" | "next" => Key::PageDown,
        "up" => Key::UpArrow,
        "down" => Key::DownArrow,
        "left" => Key::LeftArrow,
        "right" => Key::RightArrow,
        "f1" => Key::F1, "f2" => Key::F2, "f3" => Key::F3, "f4" => Key::F4, "f5" => Key::F5, "f6" => Key::F6,
        "f7" => Key::F7, "f8" => Key::F8, "f9" => Key::F9, "f10" => Key::F10, "f11" => Key::F11, "f12" => Key::F12,
        otra => {
            let mut letras = otra.chars();
            match (letras.next(), letras.next()) {
                (Some(c), None) => Key::Unicode(c),
                _ => return None,
            }
        }
    })
}

/// «ctrl+shift+t» o «Return».
fn combinacion(texto: &str) -> Result<Vec<Key>, String> {
    texto.to_lowercase().split('+').map(|p| tecla(p).ok_or_else(|| format!("No conozco la tecla «{p}»."))).collect()
}

fn accion(nombre: &str, d: &Value) -> Result<Value, String> {
    let numero = |k: &str, si: f64| d.get(k).and_then(Value::as_f64).unwrap_or(si);
    let texto = d.get("text").and_then(Value::as_str).unwrap_or("");
    match nombre {
        "screenshot" => return foto(None),
        "zoom" => {
            let r: Vec<f64> = d.get("region").and_then(Value::as_array).map(|a| a.iter().filter_map(Value::as_f64).collect()).unwrap_or_default();
            return foto(Some(r.try_into().map_err(|_| "Falta la región.")?));
        }
        "wait" => {
            thread::sleep(Duration::from_secs_f64(numero("duration", 1.0).clamp(0.0, 30.0)));
            return Ok(json!({}));
        }
        _ => {}
    }
    let error = |e: enigo::InputError| e.to_string();
    let m = monitor()?;
    let texto_de = |e: xcap::XCapError| e.to_string();
    let (mx, my) = (m.x().map_err(texto_de)?, m.y().map_err(texto_de)?);
    let e = escala(m.width().map_err(texto_de)? as f64, m.height().map_err(texto_de)? as f64);
    let punto = |k: &str| -> Option<(i32, i32)> {
        let p = d.get(k)?.as_array()?;
        Some((mx + (p.first()?.as_f64()? / e) as i32, my + (p.get(1)?.as_f64()? / e) as i32))
    };
    let mut equipo = Enigo::new(&Settings::default()).map_err(|e| e.to_string())?;
    let mover = |equipo: &mut Enigo, p: (i32, i32)| equipo.move_mouse(p.0, p.1, Coordinate::Abs).map_err(error);
    match nombre {
        "cursor_position" => {
            let (x, y) = equipo.location().map_err(error)?;
            return Ok(json!({ "texto": format!("[{}, {}]", ((x - mx) as f64 * e) as i32, ((y - my) as f64 * e) as i32) }));
        }
        "mouse_move" => mover(&mut equipo, punto("coordinate").ok_or("Falta la posición.")?)?,
        "left_click" | "right_click" | "middle_click" | "double_click" | "triple_click" => {
            if let Some(p) = punto("coordinate") {
                mover(&mut equipo, p)?;
            }
            let boton = match nombre { "right_click" => Button::Right, "middle_click" => Button::Middle, _ => Button::Left };
            let veces = match nombre { "double_click" => 2, "triple_click" => 3, _ => 1 };
            let apretadas = if texto.is_empty() { Vec::new() } else { combinacion(texto)? };
            for k in &apretadas { equipo.key(*k, Direction::Press).map_err(error)?; }
            let mut hecho = Ok(());
            for _ in 0..veces { hecho = hecho.and_then(|_| equipo.button(boton, Direction::Click)); }
            // Aunque el clic falle, las teclas se sueltan.
            for k in apretadas.iter().rev() { equipo.key(*k, Direction::Release).map_err(error)?; }
            hecho.map_err(error)?;
        }
        "left_mouse_down" => equipo.button(Button::Left, Direction::Press).map_err(error)?,
        "left_mouse_up" => equipo.button(Button::Left, Direction::Release).map_err(error)?,
        "left_click_drag" => {
            let (a, b) = (punto("start_coordinate").ok_or("Falta el inicio.")?, punto("coordinate").ok_or("Falta el final.")?);
            mover(&mut equipo, a)?;
            equipo.button(Button::Left, Direction::Press).map_err(error)?;
            for i in 1..=10 {
                mover(&mut equipo, (a.0 + (b.0 - a.0) * i / 10, a.1 + (b.1 - a.1) * i / 10))?;
                thread::sleep(Duration::from_millis(15));
            }
            equipo.button(Button::Left, Direction::Release).map_err(error)?;
        }
        "scroll" => {
            if let Some(p) = punto("coordinate") {
                mover(&mut equipo, p)?;
            }
            let cuanto = numero("scroll_amount", 3.0).min(50.0) as i32;
            let (n, eje) = match d.get("scroll_direction").and_then(Value::as_str).unwrap_or("down") {
                "up" => (-cuanto, Axis::Vertical),
                "left" => (-cuanto, Axis::Horizontal),
                "right" => (cuanto, Axis::Horizontal),
                _ => (cuanto, Axis::Vertical),
            };
            equipo.scroll(n, eje).map_err(error)?;
        }
        "type" => equipo.text(texto).map_err(error)?,
        "key" | "hold_key" => {
            let teclas = combinacion(texto)?;
            let veces = if nombre == "key" { numero("repeat", 1.0).clamp(1.0, 100.0) as u32 } else { 1 };
            for _ in 0..veces {
                for k in &teclas { equipo.key(*k, Direction::Press).map_err(error)?; }
                if nombre == "hold_key" { thread::sleep(Duration::from_secs_f64(numero("duration", 1.0).clamp(0.0, 30.0))); }
                for k in teclas.iter().rev() { equipo.key(*k, Direction::Release).map_err(error)?; }
            }
        }
        _ => return Err("Acción no disponible.".into()),
    }
    thread::sleep(Duration::from_millis(350));
    Ok(json!({}))
}

#[tauri::command]
pub async fn equipo(nombre: String, datos: Value) -> Result<Value, String> {
    tauri::async_runtime::spawn_blocking(move || accion(&nombre, &datos)).await.map_err(|e| e.to_string())?
}
