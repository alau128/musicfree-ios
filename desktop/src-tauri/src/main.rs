#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use std::fs::{self, OpenOptions};
use std::net::TcpStream;
use std::path::{Path, PathBuf};
use std::process::{Child, Command, Stdio};
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use std::sync::Mutex;
use std::time::Duration;
use tauri::menu::{Menu, MenuItem};
use tauri::tray::TrayIconBuilder;
use tauri::{Emitter, Manager, PhysicalPosition, PhysicalSize, RunEvent, WindowEvent};

struct ServerState(Mutex<Option<Child>>);
struct MiniState(AtomicBool);
struct QuitState(AtomicBool);
struct PetMoveState(AtomicU64);
struct PetIgnoreState(AtomicBool);

fn window_state_file(app: &tauri::AppHandle) -> Option<PathBuf> {
    app.path()
        .app_config_dir()
        .ok()
        .map(|dir| dir.join("window-state.txt"))
}

fn save_window_state(window: &tauri::WebviewWindow, app: &tauri::AppHandle) {
    if app.state::<MiniState>().0.load(Ordering::Relaxed) {
        return;
    }
    let Ok(size) = window.inner_size() else { return };
    let Ok(pos) = window.outer_position() else { return };
    let max = window.is_maximized().unwrap_or(false);
    if size.width < 320 || size.height < 200 {
        return;
    }
    if let Some(path) = window_state_file(app) {
        if let Some(dir) = path.parent() {
            let _ = fs::create_dir_all(dir);
        }
        let _ = fs::write(
            path,
            format!(
                "{} {} {} {} {}",
                size.width,
                size.height,
                pos.x,
                pos.y,
                if max { 1 } else { 0 }
            ),
        );
    }
}

fn restore_window_state(window: &tauri::WebviewWindow, app: &tauri::AppHandle) -> bool {
    let Some(path) = window_state_file(app) else { return false };
    let Ok(raw) = fs::read_to_string(path) else { return false };
    let parts: Vec<i64> = raw
        .split_whitespace()
        .filter_map(|v| v.parse::<i64>().ok())
        .collect();
    if parts.len() < 5 {
        return false;
    }
    let (w, h, x, y, max) = (parts[0], parts[1], parts[2], parts[3], parts[4] == 1);
    if w < 320 || h < 200 {
        return false;
    }
    let _ = window.set_size(PhysicalSize::new(w as u32, h as u32));
    let _ = window.set_position(PhysicalPosition::new(x as i32, y as i32));
    if max {
        let _ = window.maximize();
    }
    true
}

fn pet_state_file(app: &tauri::AppHandle) -> Option<PathBuf> {
    app.path()
        .app_config_dir()
        .ok()
        .map(|dir| dir.join("pet-state.txt"))
}

fn save_pet_state(pet: &tauri::WebviewWindow, app: &tauri::AppHandle) {
    let Ok(pos) = pet.outer_position() else { return };
    let Ok(size) = pet.outer_size() else { return };
    if size.width < 120 || size.height < 120 {
        return;
    }
    if let Some(path) = pet_state_file(app) {
        if let Some(dir) = path.parent() {
            let _ = fs::create_dir_all(dir);
        }
        let _ = fs::write(path, format!("{} {}", pos.x, pos.y));
    }
}

fn restore_pet_state(pet: &tauri::WebviewWindow, app: &tauri::AppHandle) -> bool {
    let Some(path) = pet_state_file(app) else { return false };
    let Ok(raw) = fs::read_to_string(path) else { return false };
    let parts: Vec<i32> = raw
        .split_whitespace()
        .filter_map(|v| v.parse::<i32>().ok())
        .collect();
    if parts.len() < 2 {
        return false;
    }
    let (x, y) = (parts[0], parts[1]);
    let on_screen = pet
        .available_monitors()
        .map(|monitors| {
            monitors.iter().any(|monitor| {
                let p = monitor.position();
                let s = monitor.size();
                x >= p.x - 40
                    && y >= p.y - 40
                    && x <= p.x + s.width as i32 - 60
                    && y <= p.y + s.height as i32 - 60
            })
        })
        .unwrap_or(false);
    if !on_screen {
        return false;
    }
    let _ = pet.set_position(tauri::PhysicalPosition::new(x, y));
    true
}

/// Pull the pet window to the nearest work-area edge after a drag settles.
fn snap_pet_window(app: &tauri::AppHandle) {
    #[cfg(windows)]
    {
        use windows::Win32::UI::Input::KeyboardAndMouse::{GetAsyncKeyState, VK_LBUTTON};
        let down = unsafe { (GetAsyncKeyState(VK_LBUTTON.0 as i32) as u16 & 0x8000) != 0 };
        if down {
            return;
        }
    }
    let Some(pet) = app.get_webview_window("pet") else { return };
    let Ok(pos) = pet.outer_position() else { return };
    let Ok(size) = pet.outer_size() else { return };
    let Ok(Some(monitor)) = pet.current_monitor() else { return };
    let area = monitor.work_area();
    let left = area.position.x;
    let top = area.position.y;
    let right = area.position.x + area.size.width as i32;
    let bottom = area.position.y + area.size.height as i32;
    let threshold = (28.0 * monitor.scale_factor()) as i32;
    let mut x = pos.x;
    let mut y = pos.y;
    if (pos.x - left).abs() <= threshold {
        x = left;
    } else if (right - (pos.x + size.width as i32)).abs() <= threshold {
        x = right - size.width as i32;
    }
    if (pos.y - top).abs() <= threshold {
        y = top;
    } else if (bottom - (pos.y + size.height as i32)).abs() <= threshold {
        y = bottom - size.height as i32;
    }
    if x != pos.x || y != pos.y {
        let _ = pet.set_position(tauri::PhysicalPosition::new(x, y));
    }
}

fn resize_pet_window(pet: &tauri::WebviewWindow, width: f64, height: f64) -> tauri::Result<()> {
    let width = width.clamp(180.0, 640.0);
    let height = height.clamp(260.0, 840.0);
    let old = pet.outer_size()?;
    let pos = pet.outer_position()?;
    pet.set_size(tauri::LogicalSize::new(width, height))?;
    let scale = pet.scale_factor()?;
    let new_w = (width * scale).round() as i32;
    let new_h = (height * scale).round() as i32;
    let x = pos.x + old.width as i32 - new_w;
    let y = pos.y + old.height as i32 - new_h;
    let _ = pet.set_position(tauri::PhysicalPosition::new(x.max(0), y.max(0)));
    Ok(())
}

#[tauri::command]
async fn pet_open(
    app: tauri::AppHandle,
    window: tauri::WebviewWindow,
    width: Option<f64>,
    height: Option<f64>,
) -> Result<(), String> {
    let w = width.unwrap_or(340.0).clamp(180.0, 640.0);
    let h = height.unwrap_or(470.0).clamp(260.0, 840.0);
    if let Some(pet) = app.get_webview_window("pet") {
        let _ = resize_pet_window(&pet, w, h);
        pet.show().map_err(|e| e.to_string())?;
        return Ok(());
    }
    let pet = tauri::WebviewWindowBuilder::new(
        &app,
        "pet",
        tauri::WebviewUrl::App("pet-window.html".into()),
    )
    .title("AL Music · 桌面人偶")
    .inner_size(w, h)
    .resizable(false)
    .decorations(false)
    .transparent(true)
    .shadow(false)
    .always_on_top(true)
    .skip_taskbar(true)
    .visible(false)
    .build()
    .map_err(|e| e.to_string())?;
    if !restore_pet_state(&pet, &app) {
        if let Ok(Some(monitor)) = window.current_monitor() {
            let scale = monitor.scale_factor();
            let pos = monitor.position();
            let size = monitor.size();
            let pw = (w * scale) as i32;
            let ph = (h * scale) as i32;
            let x = pos.x + size.width as i32 - pw - (22.0 * scale) as i32;
            let y = pos.y + size.height as i32 - ph - (64.0 * scale) as i32;
            let _ = pet.set_position(tauri::PhysicalPosition::new(x, y));
        }
    }
    Ok(())
}

#[tauri::command]
fn pet_set_size(app: tauri::AppHandle, width: f64, height: f64) -> Result<(), String> {
    if let Some(pet) = app.get_webview_window("pet") {
        resize_pet_window(&pet, width, height).map_err(|e| e.to_string())?;
    }
    Ok(())
}

#[tauri::command]
fn pet_ready(app: tauri::AppHandle) -> Result<(), String> {
    if let Some(pet) = app.get_webview_window("pet") {
        pet.show().map_err(|e| e.to_string())?;
    }
    Ok(())
}

#[tauri::command]
fn pet_close(app: tauri::AppHandle) -> Result<(), String> {
    if let Some(pet) = app.get_webview_window("pet") {
        save_pet_state(&pet, &app);
        pet.hide().map_err(|e| e.to_string())?;
    }
    Ok(())
}

#[tauri::command]
fn pet_expand(app: tauri::AppHandle) -> Result<(), String> {
    if let Some(pet) = app.get_webview_window("pet") {
        pet.hide().map_err(|e| e.to_string())?;
    }
    if let Some(main) = app.get_webview_window("main") {
        let _ = main.unminimize();
        let _ = main.show();
        let _ = main.set_focus();
    }
    Ok(())
}

#[tauri::command]
fn pet_gaze(app: tauri::AppHandle) -> Result<(f64, f64, bool, f64), String> {
    let pet = app
        .get_webview_window("pet")
        .ok_or_else(|| "pet window not found".to_string())?;
    let pos = pet.outer_position().map_err(|e| e.to_string())?;
    let size = pet.outer_size().map_err(|e| e.to_string())?;
    #[cfg(windows)]
    {
        use windows::Win32::Foundation::POINT;
        use windows::Win32::UI::WindowsAndMessaging::GetCursorPos;
        let mut cursor = POINT::default();
        unsafe {
            GetCursorPos(&mut cursor).map_err(|e| e.to_string())?;
        }
        let cx = cursor.x as f64;
        let cy = cursor.y as f64;
        let left = pos.x as f64;
        let top = pos.y as f64;
        let width = size.width.max(1) as f64;
        let height = size.height.max(1) as f64;
        // The character's head sits about 28% down the window; that is the
        // point the gaze is measured from.
        let head_x = left + width * 0.5;
        let head_y = top + height * 0.28;
        let nx = ((cx - head_x) / (width * 0.55)).clamp(-1.0, 1.0);
        let ny = ((cy - head_y) / (height * 0.45)).clamp(-1.0, 1.0);
        let inside = cx >= left && cx <= left + width && cy >= top && cy <= top + height;
        let dist = ((cx - head_x).powi(2) + (cy - head_y).powi(2)).sqrt();
        // Keep the transparent margins click-through, but leave the character
        // and the hover control capsule interactive.
        let hit = cx >= left + width * 0.10
            && cx <= left + width * 0.90
            && cy >= top + height * 0.10
            && cy <= top + height * 0.995;
        let ignore = !hit;
        let state = app.state::<PetIgnoreState>();
        if state.0.swap(ignore, Ordering::Relaxed) != ignore {
            let _ = pet.set_ignore_cursor_events(ignore);
        }
        Ok((nx, ny, inside, dist))
    }
    #[cfg(not(windows))]
    {
        let _ = (pos, size);
        Err("global cursor is only implemented on Windows".to_string())
    }
}

#[tauri::command]
fn open_netease_web() -> Result<(), String> {
    #[cfg(windows)]
    {
        Command::new("cmd")
            .args(["/C", "start", "", "https://music.163.com"])
            .spawn()
            .map_err(|e| e.to_string())?;
    }
    #[cfg(not(windows))]
    {
        Command::new("open")
            .arg("https://music.163.com")
            .spawn()
            .map_err(|e| e.to_string())?;
    }
    Ok(())
}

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
fn window_close(app: tauri::AppHandle, window: tauri::WebviewWindow) -> Result<(), String> {
    save_window_state(&window, &app);
    window.hide().map_err(|e| e.to_string())
}

#[tauri::command]
fn window_quit(app: tauri::AppHandle, window: tauri::WebviewWindow) -> Result<(), String> {
    save_window_state(&window, &app);
    app.state::<QuitState>().0.store(true, Ordering::Relaxed);
    app.exit(0);
    Ok(())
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
fn set_mini_mode(
    app: tauri::AppHandle,
    window: tauri::WebviewWindow,
    enabled: bool,
) -> Result<(), String> {
    let mini = app.state::<MiniState>();
    if enabled {
        save_window_state(&window, &app);
        mini.0.store(true, Ordering::Relaxed);
        window
            .set_min_size(Some(tauri::LogicalSize::new(320.0, 100.0)))
            .map_err(|e| e.to_string())?;
        window.set_resizable(false).map_err(|e| e.to_string())?;
        window
            .set_always_on_top(true)
            .map_err(|e| e.to_string())?;
        window
            .set_size(tauri::LogicalSize::new(360.0, 116.0))
            .map_err(|e| e.to_string())?;
    } else {
        mini.0.store(false, Ordering::Relaxed);
        window
            .set_always_on_top(false)
            .map_err(|e| e.to_string())?;
        window.set_resizable(true).map_err(|e| e.to_string())?;
        window
            .set_min_size(Some(tauri::LogicalSize::new(1280.0, 840.0)))
            .map_err(|e| e.to_string())?;
        if !restore_window_state(&window, &app) {
            window
                .set_size(tauri::LogicalSize::new(1280.0, 880.0))
                .map_err(|e| e.to_string())?;
            window.center().map_err(|e| e.to_string())?;
        }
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
    let show = MenuItem::with_id(app, "show", "显示 AL Music", true, None::<&str>)?;
    let pet = MenuItem::with_id(app, "pet", "桌面人偶", true, None::<&str>)?;
    let play = MenuItem::with_id(app, "play_pause", "播放 / 暂停", true, None::<&str>)?;
    let prev = MenuItem::with_id(app, "prev", "上一首", true, None::<&str>)?;
    let next = MenuItem::with_id(app, "next", "下一首", true, None::<&str>)?;
    let quit = MenuItem::with_id(app, "quit", "退出", true, None::<&str>)?;
    let menu = Menu::with_items(app, &[&show, &pet, &play, &prev, &next, &quit])?;
    let mut builder = TrayIconBuilder::with_id("al-records-tray").menu(&menu);
    if let Some(icon) = app.default_window_icon() {
        builder = builder.icon(icon.clone());
    }
    builder
        .tooltip("AL Music")
        .on_menu_event(|app, event| match event.id.as_ref() {
            "show" => {
                if let Some(window) = app.get_webview_window("main") {
                    let _ = window.show();
                    let _ = window.set_focus();
                }
            }
            "pet" => {
                let _ = app.emit("tray-pet", ());
            }
            "play_pause" | "prev" | "next" => {
                let _ = app.emit("tray-media", event.id.as_ref());
            }
            "quit" => {
                app.state::<QuitState>().0.store(true, Ordering::Relaxed);
                app.exit(0);
            }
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
        .env("ALRECORDS_DATA_DIR", &data_dir)
        .env("ALRECORDS_APP_VERSION", env!("CARGO_PKG_VERSION"));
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
            window_quit,
            window_is_maximized,
            window_is_always_on_top,
            window_set_always_on_top,
            set_mini_mode,
            pet_open,
            pet_set_size,
            pet_ready,
            pet_close,
            pet_expand,
            pet_gaze,
            open_netease_web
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
            app.manage(MiniState(AtomicBool::new(false)));
            app.manage(QuitState(AtomicBool::new(false)));
            app.manage(PetMoveState(AtomicU64::new(0)));
            app.manage(PetIgnoreState(AtomicBool::new(false)));
            if let Some(window) = app.get_webview_window("main") {
                restore_window_state(&window, app.handle());
            }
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
            if let WindowEvent::Moved(_) = event {
                if window.label() == "pet" {
                    let app = window.app_handle().clone();
                    let seq = app
                        .state::<PetMoveState>()
                        .0
                        .fetch_add(1, Ordering::Relaxed)
                        + 1;
                    std::thread::spawn(move || {
                        std::thread::sleep(Duration::from_millis(220));
                        if app.state::<PetMoveState>().0.load(Ordering::Relaxed) == seq {
                            snap_pet_window(&app);
                        }
                    });
                }
                return;
            }
            if let WindowEvent::CloseRequested { api, .. } = event {
                api.prevent_close();
                let app = window.app_handle();
                if window.label() == "pet" {
                    let _ = window.hide();
                    if !app.state::<QuitState>().0.load(Ordering::Relaxed) {
                        let _ = app.emit("pet-hidden", ());
                    }
                    return;
                }
                if let Some(main) = app.get_webview_window("main") {
                    save_window_state(&main, app);
                }
                // Let the page ask: keep running in the tray, or quit. The page
                // answers with window_close / window_quit.
                let _ = app.emit("close-requested", ());
            }
        })
        .build(tauri::generate_context!())
        .expect("error while building AL Music")
        .run(|app, event| {
            if let RunEvent::Exit = event {
                if let Some(pet) = app.get_webview_window("pet") {
                    save_pet_state(&pet, app);
                }
                if let Some(window) = app.get_webview_window("main") {
                    save_window_state(&window, app);
                }
                if let Some(mut child) = app.state::<ServerState>().0.lock().unwrap().take() {
                    let _ = child.kill();
                }
            }
        });
}