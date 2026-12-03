#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use std::fs::{self, OpenOptions};
use std::net::TcpStream;
use std::path::{Path, PathBuf};
use std::process::{Child, Command, Stdio};
use std::sync::Mutex;
use std::time::Duration;
use tauri::menu::{Menu, MenuItem};
use tauri::tray::TrayIconBuilder;
use tauri::{Manager, RunEvent, WindowEvent};

struct ServerState(Mutex<Option<Child>>);

#[tauri::command]
fn window_minimize(window: tauri::WebviewWindow) -> Result<(), String> {
    window.minimize().map_err(|e| e.to_string())
}

#[tauri::command]
fn window_toggle_maximize(window: tauri::WebviewWindow) -> Result<(), String> {
    let maximized = window.is_maximized().map_err(|e| e.to_string())?;
    if maximized {
        window.unmaximize().map_err(|e| e.to_string())
    } else {
        window.maximize().map_err(|e| e.to_string())
    }
}

#[tauri::command]
fn window_close(window: tauri::WebviewWindow) -> Result<(), String> {
    window.hide().map_err(|e| e.to_string())
}

#[tauri::command]
fn window_is_maximized(window: tauri::WebviewWindow) -> Result<bool, String> {
    window.is_maximized().map_err(|e| e.to_string())
}

#[tauri::command]
fn window_is_always_on_top(window: tauri::WebviewWindow) -> Result<bool, String> {
    window.is_always_on_top().map_err(|e| e.to_string())
}

#[tauri::command]
fn window_set_always_on_top(window: tauri::WebviewWindow, on: bool) -> Result<(), String> {
    window.set_always_on_top(on).map_err(|e| e.to_string())
}

#[tauri::command]
fn set_mini_mode(window: tauri::WebviewWindow, enabled: bool) -> Result<(), String> {
    if enabled {
        window
            .set_min_size(Some(tauri::LogicalSize::new(360.0, 144.0)))
            .map_err(|e| e.to_string())?;
        window.set_resizable(false).map_err(|e| e.to_string())?;
        window
            .set_always_on_top(true)
            .map_err(|e| e.to_string())?;
        window
            .set_size(tauri::LogicalSize::new(420.0, 148.0))
            .map_err(|e| e.to_string())?;
    } else {
        window
            .set_always_on_top(false)
            .map_err(|e| e.to_string())?;
        window.set_resizable(true).map_err(|e| e.to_string())?;
        window
            .set_min_size(Some(tauri::LogicalSize::new(1280.0, 840.0)))
            .map_err(|e| e.to_string())?;
        window
            .set_size(tauri::LogicalSize::new(1280.0, 880.0))
            .map_err(|e| e.to_string())?;
        window.center().map_err(|e| e.to_string())?;
    }
    Ok(())
}

#[cfg(windows)]
fn apply_rounded_corners(app: &tauri::App) {
    use windows::Win32::Graphics::Dwm::{
        DwmSetWindowAttribute, DWMWA_WINDOW_CORNER_PREFERENCE, DWMWCP_ROUND,
    };
    let Some(window) = app.get_webview_window("main") else {
        return;
    };
    let Ok(hwnd) = window.hwnd() else {
        return;
    };
    let preference = DWMWCP_ROUND;
    unsafe {
        let _ = DwmSetWindowAttribute(
            hwnd,
            DWMWA_WINDOW_CORNER_PREFERENCE,
            &preference as *const _ as *const core::ffi::c_void,
            std::mem::size_of_val(&preference) as u32,
        );
    }
}

fn build_tray(app: &tauri::App) -> tauri::Result<()> {
    let show = MenuItem::with_id(app, "show", "显示 AL Records", true, None::<&str>)?;
    let quit = MenuItem::with_id(app, "quit", "退出", true, None::<&str>)?;
    let menu = Menu::with_items(app, &[&show, &quit])?;
    let mut builder = TrayIconBuilder::with_id("al-records-tray").menu(&menu);
    if let Some(icon) = app.default_window_icon() {
        builder = builder.icon(icon.clone());
    }
    builder
        .tooltip("AL Records")
        .on_menu_event(|app, event| match event.id.as_ref() {
            "show" => {
                if let Some(window) = app.get_webview_window("main") {
                    let _ = window.show();
                    let _ = window.set_focus();
                }
            }
            "quit" => app.exit(0),
            _ => {}
        })
        .build(app)?;
    Ok(())
}

fn port_open() -> bool {
    "127.0.0.1:41234"
        .parse()
        .ok()
        .and_then(|addr| TcpStream::connect_timeout(&addr, Duration::from_millis(250)).ok())
        .is_some()
}

fn system_node() -> PathBuf {
    if let Ok(pf) = std::env::var("ProgramFiles") {
        let p = PathBuf::from(pf).join("nodejs").join("node.exe");
        if p.exists() {
            return p;
        }
    }
    PathBuf::from("node")
}

fn node_binary(resource_dir: Option<&Path>) -> PathBuf {
    if let Some(res) = resource_dir {
        let p = res.join("node").join("node.exe");
        if p.exists() {
            return p;
        }
    }
    system_node()
}

fn server_script(app: &tauri::AppHandle) -> Option<(PathBuf, Option<PathBuf>)> {
    let resource = app.path().resource_dir().ok();
    if let Some(res) = &resource {
        let p = res.join("server").join("server.js");
        if p.exists() {
            return Some((p, Some(res.clone())));
        }
    }
    if let Ok(exe) = std::env::current_exe() {
        if let Some(dir) = exe.parent() {
            let p = dir.join("server").join("server.js");
            if p.exists() {
                return Some((p, Some(dir.to_path_buf())));
            }
        }
    }
    let dev = PathBuf::from(env!("CARGO_MANIFEST_DIR"))
        .join("..")
        .join("server")
        .join("server.js");
    if dev.exists() {
        return Some((dev, None));
    }
    None
}

fn start_server(app: &tauri::AppHandle) -> Option<Child> {
    if port_open() {
        return None;
    }
    let (script, resource_dir) = server_script(app)?;
    let server_dir = script.parent()?.to_path_buf();
    let script_name = script.file_name()?.to_os_string();
    let data_dir = app
        .path()
        .app_data_dir()
        .unwrap_or_else(|_| std::env::temp_dir().join("ALRecords"));
    let _ = fs::create_dir_all(&data_dir);
    let log_path = data_dir.join("alrecords-server.log");
    let launch_log = data_dir.join("alrecords-launch.log");
    let node = node_binary(resource_dir.as_deref());
    let _ = fs::write(
        &launch_log,
        format!(
            "node={:?}\nscript={:?}\nserver_dir={:?}\nresource_dir={:?}\n",
            node, script, server_dir, resource_dir
        ),
    );

    let mut cmd = Command::new(&node);
    cmd.arg(&script_name)
        .current_dir(&server_dir)
        .env("ALRECORDS_DATA_DIR", &data_dir);
    if let Ok(log) = OpenOptions::new().create(true).append(true).open(&log_path) {
        if let Ok(err) = log.try_clone() {
            cmd.stdout(Stdio::from(log)).stderr(Stdio::from(err));
        }
    }
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        cmd.creation_flags(0x08000000);
    }
    match cmd.spawn() {
        Ok(child) => Some(child),
        Err(e) => {
            eprintln!("failed to start node server: {e}");
            None
        }
    }
}

fn main() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            window_minimize,
            window_toggle_maximize,
            window_close,
            window_is_maximized,
            window_is_always_on_top,
            window_set_always_on_top,
            set_mini_mode
        ])
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            if let Some(window) = app.get_webview_window("main") {
                let _ = window.show();
                let _ = window.set_focus();
            }
        }))
        .setup(|app| {
            #[cfg(windows)]
            apply_rounded_corners(app);
            if let Err(e) = build_tray(app) {
                eprintln!("tray init failed: {e}");
            }
            let child = start_server(app.handle());
            app.manage(ServerState(Mutex::new(child)));
            for _ in 0..24 {
                if port_open() {
                    break;
                }
                std::thread::sleep(Duration::from_millis(250));
            }
            Ok(())
        })
        .on_window_event(|window, event| {
            if let WindowEvent::CloseRequested { api, .. } = event {
                api.prevent_close();
                let _ = window.hide();
            }
        })
        .build(tauri::generate_context!())
        .expect("error while building AL Records")
        .run(|app, event| {
            if let RunEvent::Exit = event {
                if let Some(mut child) = app.state::<ServerState>().0.lock().unwrap().take() {
                    let _ = child.kill();
                }
            }
        });
}