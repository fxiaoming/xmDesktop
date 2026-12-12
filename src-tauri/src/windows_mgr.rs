use crate::config::{AppConfig, OrganizerBox, WidgetInstance};
use crate::win32;
use raw_window_handle::{HasWindowHandle, RawWindowHandle};
use std::collections::HashSet;
use std::time::Duration;
use tauri::{
    AppHandle, Emitter, Manager, Monitor, PhysicalPosition, PhysicalSize, Position, Size,
    WebviewUrl, WebviewWindow, WebviewWindowBuilder,
};

#[derive(Clone, serde::Serialize)]
struct WallpaperStatus {
    ok: bool,
    message: String,
}

fn extract_hwnd(win: &WebviewWindow) -> Option<isize> {
    let handle = win.window_handle().ok()?;
    match handle.as_raw() {
        RawWindowHandle::Win32(win32) => Some(win32.hwnd.get() as isize),
        _ => None,
    }
}

fn monitor_at(app: &AppHandle, index: usize) -> Option<Monitor> {
    let available = app.available_monitors().unwrap_or_default();
    available
        .get(index)
        .cloned()
        .or_else(|| app.primary_monitor().ok().flatten())
        .or_else(|| available.first().cloned())
}

/// 物理像素边界：壁纸窗口需要精确覆盖显示器实际分辨率。
fn monitor_physical(app: &AppHandle, index: usize) -> (i32, i32, u32, u32) {
    match monitor_at(app, index) {
        Some(m) => (
            m.position().x,
            m.position().y,
            m.size().width.max(1),
            m.size().height.max(1),
        ),
        None => (0, 0, 1920, 1080),
    }
}

/// 逻辑像素边界：Tauri 的 position / inner_size 以逻辑像素为准，
/// 直接用 Win32 的物理坐标会在 125% / 150% 缩放下整体错位。
fn primary_monitor_logical(app: &AppHandle) -> (f64, f64, f64, f64) {
    let monitor = app
        .primary_monitor()
        .ok()
        .flatten()
        .or_else(|| monitor_at(app, 0));
    match monitor {
        Some(m) => {
            let scale = if m.scale_factor() > 0.0 {
                m.scale_factor()
            } else {
                1.0
            };
            (
                m.position().x as f64 / scale,
                m.position().y as f64 / scale,
                m.size().width as f64 / scale,
                m.size().height as f64 / scale,
            )
        }
        None => (0.0, 0.0, 1920.0, 1080.0),
    }
}

fn emit_wallpaper_status(app: &AppHandle, ok: bool, message: impl Into<String>) {
    let _ = app.emit(
        "wallpaper://status",
        WallpaperStatus {
            ok,
            message: message.into(),
        },
    );
}

/// WorkerW 注入在 Win11 24H2 上存在时序问题，首次失败后延时重试几次，
/// 并把最终结果回传给前端，避免“开了却毫无反应”的静默失败。
fn attach_wallpaper(app: &AppHandle, hwnd: isize, rect: (i32, i32, u32, u32), attempt: u8) {
    if app.get_webview_window("wallpaper").is_none() {
        return;
    }
    let (x, y, w, h) = rect;
    match win32::attach_to_worker_w(hwnd, x, y, w as i32, h as i32) {
        Ok(()) => emit_wallpaper_status(app, true, "壁纸已注入桌面图层"),
        Err(err) => {
            if attempt < 3 {
                let app = app.clone();
                tauri::async_runtime::spawn(async move {
                    tokio::time::sleep(Duration::from_millis(700)).await;
                    attach_wallpaper(&app, hwnd, rect, attempt + 1);
                });
            } else {
                emit_wallpaper_status(app, false, format!("壁纸注入失败：{err}"));
            }
        }
    }
}

pub fn sync_all_windows(app: &AppHandle, cfg: &AppConfig) {
    sync_wallpaper_window(app, cfg);
    sync_dock_window(app, cfg);
    sync_island_window(app, cfg);
    sync_widget_windows(app, &cfg.widgets);
    sync_organizer_windows(app, &cfg.organizers);
    sync_taskbar_style(cfg);
}

pub fn sync_taskbar_style(cfg: &AppConfig) {
    if cfg.taskbar.enabled {
        let style = if cfg.taskbar.dynamic_on_maximize && win32::is_foreground_maximized() {
            cfg.taskbar.maximized_style.as_str()
        } else {
            cfg.taskbar.style.as_str()
        };
        let _ = win32::apply_taskbar_style(style, &cfg.taskbar.tint_color);
    } else {
        let _ = win32::apply_taskbar_style("default", "#00000000");
    }
}

pub fn sync_wallpaper_window(app: &AppHandle, cfg: &AppConfig) {
    let label = "wallpaper";
    if !cfg.wallpaper.enabled {
        if let Some(win) = app.get_webview_window(label) {
            if let Some(hwnd) = extract_hwnd(&win) {
                let _ = win32::detach_from_worker_w(hwnd);
            }
            let _ = win.close();
        }
        emit_wallpaper_status(app, true, "壁纸已关闭");
        return;
    }

    let (px, py, pw, ph) = monitor_physical(app, cfg.wallpaper.monitor_index);

    if let Some(win) = app.get_webview_window(label) {
        let _ = win.set_size(Size::Physical(PhysicalSize::new(pw, ph)));
        let _ = win.set_position(Position::Physical(PhysicalPosition::new(px, py)));
        if let Some(hwnd) = extract_hwnd(&win) {
            attach_wallpaper(app, hwnd, (px, py, pw, ph), 0);
        }
        return;
    }

    let builder = WebviewWindowBuilder::new(
        app,
        label,
        WebviewUrl::App("index.html?window=wallpaper".into()),
    )
    .title("AuraDesk Wallpaper")
    .decorations(false)
    .transparent(true)
    .skip_taskbar(true)
    .shadow(false)
    .resizable(false)
    .visible(false);

    match builder.build() {
        Ok(win) => {
            let _ = win.set_size(Size::Physical(PhysicalSize::new(pw, ph)));
            let _ = win.set_position(Position::Physical(PhysicalPosition::new(px, py)));
            match extract_hwnd(&win) {
                Some(hwnd) => {
                    win32::set_tool_window(hwnd);
                    attach_wallpaper(app, hwnd, (px, py, pw, ph), 0);
                }
                None => emit_wallpaper_status(app, false, "无法获取壁纸窗口句柄"),
            }
        }
        Err(err) => emit_wallpaper_status(app, false, format!("壁纸窗口创建失败：{err}")),
    }
}

pub fn sync_dock_window(app: &AppHandle, cfg: &AppConfig) {
    let label = "dock";
    if !cfg.dock.enabled {
        if let Some(win) = app.get_webview_window(label) {
            let _ = win.close();
        }
        return;
    }

    let (mx, my, mw, mh) = primary_monitor_logical(app);
    let item_count = cfg.dock.pinned_apps.len().max(4) as f64;
    let is_vertical = cfg.dock.position == "left" || cfg.dock.position == "right";

    let (w, h, x, y) = if is_vertical {
        let width = (cfg.dock.icon_size as f64) * 1.9 + 24.0;
        let height = (item_count * (cfg.dock.icon_size as f64 + 14.0) + 56.0).min(mh - 80.0);
        let pos_x = if cfg.dock.position == "left" {
            mx + 12.0
        } else {
            (mx + mw) - width - 12.0
        };
        let pos_y = my + (mh - height) / 2.0;
        (width, height, pos_x, pos_y)
    } else {
        let width = (item_count * (cfg.dock.icon_size as f64 + 16.0) + 84.0).min(mw - 60.0);
        let height = (cfg.dock.icon_size as f64) * 1.95 + 32.0;
        let pos_x = mx + (mw - width) / 2.0;
        let pos_y = (my + mh) - height - 52.0;
        (width, height, pos_x, pos_y)
    };

    if let Some(win) = app.get_webview_window(label) {
        let _ = win.set_size(tauri::LogicalSize::new(w, h));
        let _ = win.set_position(tauri::LogicalPosition::new(x, y));
        let _ = win.show();
        return;
    }

    if let Ok(win) = WebviewWindowBuilder::new(
        app,
        label,
        WebviewUrl::App("index.html?window=dock".into()),
    )
    .title("AuraDesk Dock")
    .decorations(false)
    .transparent(true)
    .skip_taskbar(true)
    .shadow(false)
    .resizable(false)
    .always_on_top(true)
    .inner_size(w, h)
    .position(x, y)
    .build()
    {
        if let Some(hwnd) = extract_hwnd(&win) {
            win32::set_tool_window(hwnd);
        }
    }
}

pub fn toggle_launchpad_window(app: &AppHandle) {
    let label = "launchpad";
    if let Some(win) = app.get_webview_window(label) {
        let _ = win.close();
        return;
    }
    let (mx, my, mw, mh) = primary_monitor_logical(app);
    if let Ok(win) = WebviewWindowBuilder::new(
        app,
        label,
        WebviewUrl::App("index.html?window=launchpad".into()),
    )
    .title("AuraDesk Launchpad")
    .decorations(false)
    .transparent(true)
    .skip_taskbar(true)
    .shadow(false)
    .always_on_top(true)
    .position(mx, my)
    .inner_size(mw, mh)
    .build()
    {
        if let Some(hwnd) = extract_hwnd(&win) {
            win32::set_tool_window(hwnd);
        }
        let _ = win.set_focus();
    }
}

pub fn sync_island_window(app: &AppHandle, cfg: &AppConfig) {
    let label = "island";
    if !cfg.island.enabled {
        if let Some(win) = app.get_webview_window(label) {
            let _ = win.close();
        }
        return;
    }

    let (mx, my, mw, _) = primary_monitor_logical(app);
    let w = (cfg.island.width.max(320) + 120) as f64;
    let h = 168.0;
    let x = mx + (mw - w) / 2.0;
    let y = my + 10.0;

    if let Some(win) = app.get_webview_window(label) {
        let _ = win.set_size(tauri::LogicalSize::new(w, h));
        let _ = win.set_position(tauri::LogicalPosition::new(x, y));
        let _ = win.show();
        return;
    }

    if let Ok(win) = WebviewWindowBuilder::new(
        app,
        label,
        WebviewUrl::App("index.html?window=island".into()),
    )
    .title("AuraDesk Dynamic Island")
    .decorations(false)
    .transparent(true)
    .skip_taskbar(true)
    .shadow(false)
    .resizable(false)
    .always_on_top(true)
    .inner_size(w, h)
    .position(x, y)
    .build()
    {
        if let Some(hwnd) = extract_hwnd(&win) {
            win32::set_tool_window(hwnd);
        }
    }
}

pub fn sync_widget_windows(app: &AppHandle, widgets: &[WidgetInstance]) {
    let active_labels: HashSet<String> = widgets
        .iter()
        .filter(|w| w.enabled)
        .map(|w| format!("widget-{}", w.id))
        .collect();

    for (label, win) in app.webview_windows() {
        if label.starts_with("widget-") && !active_labels.contains(&label) {
            let _ = win.close();
        }
    }

    for w in widgets.iter().filter(|w| w.enabled) {
        let label = format!("widget-{}", w.id);
        if let Some(win) = app.get_webview_window(&label) {
            if let Some(hwnd) = extract_hwnd(&win) {
                // 未置顶的小组件保持普通层级；使用 HWND_BOTTOM 会被压到桌面背景之下。
                win32::set_window_layer(hwnd, w.always_on_top, false);
            }
            continue;
        }
        let url = format!("index.html?window=widget&id={}", w.id);
        if let Ok(win) = WebviewWindowBuilder::new(app, &label, WebviewUrl::App(url.into()))
            .title(&w.title)
            .decorations(false)
            .transparent(true)
            .skip_taskbar(true)
            .shadow(false)
            .resizable(true)
            .always_on_top(w.always_on_top)
            .inner_size(w.width as f64, w.height as f64)
            .position(w.x as f64, w.y as f64)
            .build()
        {
            if let Some(hwnd) = extract_hwnd(&win) {
                win32::set_tool_window(hwnd);
                win32::set_window_layer(hwnd, w.always_on_top, false);
            }
        }
    }
}

pub fn sync_organizer_windows(app: &AppHandle, boxes: &[OrganizerBox]) {
    let active_labels: HashSet<String> = boxes
        .iter()
        .filter(|b| b.enabled)
        .map(|b| format!("organizer-{}", b.id))
        .collect();

    for (label, win) in app.webview_windows() {
        if label.starts_with("organizer-") && !active_labels.contains(&label) {
            let _ = win.close();
        }
    }

    for b in boxes.iter().filter(|b| b.enabled) {
        let label = format!("organizer-{}", b.id);
        if app.get_webview_window(&label).is_some() {
            continue;
        }
        let h = if b.collapsed { 52.0 } else { b.height as f64 };
        let url = format!("index.html?window=organizer&id={}", b.id);
        if let Ok(win) = WebviewWindowBuilder::new(app, &label, WebviewUrl::App(url.into()))
            .title(&b.title)
            .decorations(false)
            .transparent(true)
            .skip_taskbar(true)
            .shadow(false)
            .resizable(true)
            .inner_size(b.width as f64, h)
            .position(b.x as f64, b.y as f64)
            .build()
        {
            if let Some(hwnd) = extract_hwnd(&win) {
                win32::set_tool_window(hwnd);
                win32::set_window_layer(hwnd, false, false);
            }
        }
    }
}

pub fn cleanup_on_exit(app: &AppHandle) {
    let _ = win32::apply_taskbar_style("default", "#00000000");
    if let Some(win) = app.get_webview_window("wallpaper") {
        if let Some(hwnd) = extract_hwnd(&win) {
            let _ = win32::detach_from_worker_w(hwnd);
        }
    }
}
