// La ventana de Meta dentro de la app (VentanaDeMeta.swift): se abre el dialogo de WhatsApp Business o de
// Facebook, y se recoge el codigo que Meta devuelve al terminar y los avisos con el numero elegido.
use serde::Serialize;
use serde_json::Value;
use std::sync::{mpsc, Arc, Mutex};
use std::time::Duration;
use tauri::{AppHandle, Listener, Manager, Url, WebviewUrl, WebviewWindowBuilder, WindowEvent};

#[derive(Serialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct Retorno {
    codigo: String,
    waba_id: Option<String>,
    phone_number_id: Option<String>,
}

type Salida = Result<Option<Retorno>, String>;

fn es_de_meta(host: &str) -> bool {
    host == "facebook.com" || host.ends_with(".facebook.com")
}

// Meta avisa al que la abrio con window.opener.postMessage. Aqui no hay quien la abra: se le pone uno
// que pasa el aviso a la app. Solo en paginas de facebook.com.
const PUENTE: &str = r#"
(function () {
  if (!/(^|\.)facebook\.com$/.test(location.hostname)) return;
  try {
    Object.defineProperty(window, 'opener', { configurable: true, get: function () {
      return { closed: false, focus: function () {}, close: function () {}, postMessage: function (d) {
        try {
          var datos = typeof d === 'string' ? JSON.parse(d) : d;
          window.__TAURI_INTERNALS__.invoke('plugin:event|emit', { event: 'meta-aviso', payload: datos });
        } catch (e) {}
      } };
    } });
  } catch (e) {}
})();
"#;

#[tauri::command]
pub async fn abrir_meta(app: AppHandle, url: String) -> Salida {
    let destino: Url = url.parse().map_err(|_| "La dirección de Meta no es válida.".to_string())?;
    if destino.scheme() != "https" || !destino.host_str().map_or(false, es_de_meta) {
        return Err("Solo se abren páginas de Meta.".into());
    }
    if let Some(vieja) = app.get_webview_window("meta") {
        let _ = vieja.destroy();
    }

    let (tx, rx) = mpsc::channel::<Salida>();
    let tx = Arc::new(Mutex::new(Some(tx)));
    let elegido: Arc<Mutex<(Option<String>, Option<String>)>> = Arc::new(Mutex::new((None, None)));
    // Solo la primera respuesta cuenta.
    let terminar = {
        let tx = tx.clone();
        move |r: Salida| {
            if let Some(t) = tx.lock().unwrap().take() {
                let _ = t.send(r);
            }
        }
    };

    let escucha = {
        let elegido = elegido.clone();
        app.listen("meta-aviso", move |e| {
            let Ok(v) = serde_json::from_str::<Value>(e.payload()) else { return };
            if v["type"] != "WA_EMBEDDED_SIGNUP" {
                return;
            }
            let dato = |k: &str| v["data"][k].as_str().map(String::from);
            match v["event"].as_str() {
                Some("FINISH") | Some("FINISH_ONLY_WABA") | Some("FINISH_WHATSAPP_BUSINESS_APP_ONBOARDING") => {
                    *elegido.lock().unwrap() = (dato("waba_id"), dato("phone_number_id"));
                }
                Some("CANCEL") => *elegido.lock().unwrap() = (None, None),
                _ => {}
            }
        })
    };

    let al_navegar = {
        let (terminar, elegido) = (terminar.clone(), elegido.clone());
        move |u: &Url| {
            let es_retorno = u.scheme() == "https"
                && matches!(u.host_str(), Some("www.mezzi.app") | Some("mezzi.app"))
                && u.path() == "/meta/callback";
            if es_retorno {
                let codigo = u.query_pairs().find(|(k, _)| k == "code").map(|(_, v)| v.into_owned()).filter(|c| !c.is_empty());
                let (waba_id, phone_number_id) = elegido.lock().unwrap().clone();
                terminar(Ok(codigo.map(|codigo| Retorno { codigo, waba_id, phone_number_id })));
                return false;
            }
            u.scheme() == "https" || u.scheme() == "about"
        }
    };

    let ventana = WebviewWindowBuilder::new(&app, "meta", WebviewUrl::External(destino))
        .title("Conectar con Meta")
        .inner_size(1000.0, 780.0)
        .center()
        .initialization_script(PUENTE)
        .on_navigation(al_navegar)
        .build()
        .map_err(|e| e.to_string())?;
    {
        let terminar = terminar.clone();
        ventana.on_window_event(move |ev| {
            if matches!(ev, WindowEvent::CloseRequested { .. } | WindowEvent::Destroyed) {
                terminar(Ok(None));
            }
        });
    }

    let resultado = tauri::async_runtime::spawn_blocking(move || rx.recv_timeout(Duration::from_secs(900)))
        .await
        .map_err(|e| e.to_string())?;
    app.unlisten(escucha);
    if let Some(v) = app.get_webview_window("meta") {
        let _ = v.destroy();
    }
    resultado.unwrap_or(Ok(None))
}
