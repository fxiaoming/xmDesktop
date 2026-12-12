pub mod config;
pub mod telemetry;
pub mod win32;
pub mod windows_mgr;

use config::{load_config, save_config, AppConfig};
use std::sync::{Arc, Mutex};
use tauri::{
    menu::{Menu, MenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    AppHandle, Emitter, Manager, State, WindowEvent,
};
use tauri_plugin_autostart::MacosLauncher;
use tauri_plugin_global_shortcut::{Code, GlobalShortcutExt, Modifiers, ShortcutState};

pub struct SharedConfig(pub Arc<Mutex<AppConfig>>);

#[tauri::command]
fn get_config(state: State<'_, SharedConfig>) -> Result<AppConfig, String> {
    state
        .0
        .lock()
        .map(|c| c.clone())
        .map_err(|e| e.to_string())
}

#[tauri::command]
fn update_config(
    app: AppHandle,
    state: State<'_, SharedConfig>,
    new_config: AppConfig,
) -> Result<AppConfig, String> {
    {
        let mut guard = state.0.lock().map_err(|e| e.to_string())?;
        *guard = new_config.clone();
    }
    save_config(&app, &new_config)?;
    windows_mgr::sync_all_windows(&app, &new_config);
    let _ = app.emit("config://updated", &new_config);
    Ok(new_config)
}

#[tauri::command]
fn update_widget_geometry(
    app: AppHandle,
    state: State<'_, SharedConfig>,
    id: String,
    x: i32,
    y: i32,
    width: u32,
    height: u32,
) -> Result<(), String> {
    let updated = {
        let mut guard = state.0.lock().map_err(|e| e.to_string())?;
        if let Some(w) = guard.widgets.iter_mut().find(|w| w.id == id) {
            w.x = x;
            w.y = y;
            w.width = width;
            w.height = height;
        }
        guard.clone()
    };
    save_config(&app, &updated)?;
    let _ = app.emit("config://updated", &updated);
    Ok(())
}

#[tauri::command]
fn update_organizer_geometry(
    app: AppHandle,
    state: State<'_, SharedConfig>,
    id: String,
    x: i32,
    y: i32,
    width: u32,
    height: u32,
) -> Result<(), String> {
    let updated = {
        let mut guard = state.0.lock().map_err(|e| e.to_string())?;
        if let Some(b) = guard.organizers.iter_mut().find(|b| b.id == id) {
            b.x = x;
            b.y = y;
            b.width = width;
            if !b.collapsed {
                b.height = height;
            }
        }
        guard.clone()
    };
    save_config(&app, &updated)?;
    let _ = app.emit("config://updated", &updated);
    Ok(())
}

#[tauri::command]
fn get_monitors() -> Vec<win32::MonitorInfo> {
    win32::get_monitors()
}

#[tauri::command]
fn scan_installed_apps() -> Vec<win32::InstalledApp> {
    win32::scan_installed_apps()
}

#[tauri::command]
fn launch_app_target(app: AppHandle, target: String) -> Result<(), String> {
    if target == "internal:launchpad" {
        windows_mgr::toggle_launchpad_window(&app);
        return Ok(());
    }
    if target == "internal:control" {
        if let Some(main_win) = app.get_webview_window("main") {
            let _ = main_win.show();
            let _ = main_win.set_focus();
        }
        return Ok(());
    }
    win32::launch_target(&target)
}

#[tauri::command]
fn toggle_launchpad(app: AppHandle) {
    windows_mgr::toggle_launchpad_window(&app);
}

#[tauri::command]
fn list_directory_entries(folder_path: String, filter: String) -> Vec<win32::DirectoryEntry> {
    win32::list_directory(&folder_path, &filter)
}

#[tauri::command]
fn list_running_apps() -> Vec<String> {
    win32::list_running_apps()
}

#[tauri::command]
fn get_cursor_position() -> (i32, i32) {
    win32::get_cursor_position()
}

#[tauri::command]
async fn get_media_state() -> win32::MediaState {
    win32::get_media_state().await
}

#[tauri::command]
async fn control_media(action: String) -> Result<(), String> {
    win32::control_media(&action).await
}

fn show_control_center(app: &AppHandle) {
    if let Some(win) = app.get_webview_window("main") {
        let _ = win.show();
        let _ = win.unminimize();
        let _ = win.set_focus();
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_autostart::init(
            MacosLauncher::LaunchAgent,
            Some(vec!["--minimized"]),
        ))
        .plugin(
            tauri_plugin_global_shortcut::Builder::new()
                .with_handler(|app, shortcut, event| {
                    if event.state == ShortcutState::Pressed
                        && shortcut.matches(Modifiers::ALT, Code::Space)
                    {
                        windows_mgr::toggle_launchpad_window(app);
                    }
                })
                .build(),
        )
        .setup(|app| {
            let handle = app.handle().clone();
            let initial_cfg = load_config(&handle);
            let shared = Arc::new(Mutex::new(initial_cfg.clone()));
            app.manage(SharedConfig(shared.clone()));

            // Register global shortcut Alt+Space for Launchpad (best-effort)
            let _ = handle.global_shortcut().register("Alt+Space");

            // Tray icon menu
            let show_item =
                MenuItem::with_id(&handle, "show", "打开 AuraDesk 控制中心", true, None::<&str>)?;
            let launchpad_item =
                MenuItem::with_id(&handle, "launchpad", "打开启动台 (Alt+Space)", true, None::<&str>)?;
            let quit_item = MenuItem::with_id(&handle, "quit", "退出并还原桌面", true, None::<&str>)?;
            let menu = Menu::with_items(&handle, &[&show_item, &launchpad_item, &quit_item])?;

            let mut tray_builder = TrayIconBuilder::new()
                .menu(&menu)
                .tooltip("AuraDesk - Windows 桌面定制引擎")
                .on_menu_event(|app, event| match event.id.as_ref() {
                    "show" => show_control_center(app),
                    "launchpad" => windows_mgr::toggle_launchpad_window(app),
                    "quit" => {
                        windows_mgr::cleanup_on_exit(app);
                        // 兜底：若事件循环被卡住，app.exit 可能无法真正结束进程，
                        // 这里直接退出，避免留下无法关闭的驻留进程锁住 exe。
                        app.exit(0);
                        std::process::exit(0);
                    }
                    _ => {}
                })
                .on_tray_icon_event(|tray, event| {
                    if let TrayIconEvent::Click {
                        button: MouseButton::Left,
                        button_state: MouseButtonState::Up,
                        ..
                    } = event
                    {
                        show_control_center(tray.app_handle());
                    }
                });

            if let Some(icon) = app.default_window_icon() {
                tray_builder = tray_builder.icon(icon.clone());
            }
            let _tray = tray_builder.build(&handle)?;

            // Minimize control center to tray on close when configured
            if let Some(main_win) = handle.get_webview_window("main") {
                let app_for_close = handle.clone();
                let shared_for_close = shared.clone();
                main_win.on_window_event(move |event| {
                    if let WindowEvent::CloseRequested { api, .. } = event {
                        let minimize_to_tray = shared_for_close
                            .lock()
                            .map(|c| c.general.minimize_to_tray)
                            .unwrap_or(true);
                        if minimize_to_tray {
                            api.prevent_close();
                            if let Some(w) = app_for_close.get_webview_window("main") {
                                let _ = w.hide();
                            }
                        } else {
                            windows_mgr::cleanup_on_exit(&app_for_close);
                            // 关闭主窗口即退出：显式结束进程，避免托盘图标常驻
                            // 或残留的小组件窗口让进程继续存活、锁住 exe。
                            std::process::exit(0);
                        }
                    }
                });
            }

            // Initialize desktop customization windows & background telemetry loops
            windows_mgr::sync_all_windows(&handle, &initial_cfg);
            telemetry::spawn_background_loops(handle, shared);

            // 开机自启时带 --minimized，直接驻留托盘而不弹控制中心
            if std::env::args().any(|arg| arg == "--minimized") {
                if let Some(win) = app.get_webview_window("main") {
                    let _ = win.hide();
                }
            }

            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            get_config,
            update_config,
            update_widget_geometry,
            update_organizer_geometry,
            get_monitors,
            scan_installed_apps,
            launch_app_target,
            toggle_launchpad,
            list_directory_entries,
            list_running_apps,
            get_cursor_position,
            get_media_state,
            control_media,
        ])
        .run(tauri::generate_context!())
        .expect("error while running AuraDesk");
}
