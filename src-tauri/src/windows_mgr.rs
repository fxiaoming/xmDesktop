use crate::config::{AppConfig, OrganizerBox, WidgetInstance};
use crate::win32;
use raw_window_handle::{HasWindowHandle, RawWindowHandle};
use std::collections::HashSet;
use tauri::{AppHandle, Manager, WebviewUrl, WebviewWindow, WebviewWindowBuilder};

fn extract_hwnd(win: &WebviewWindow) -> Option<isize> {
    let handle = win.window_handle().ok()?;
    match handle.as_raw() {
        RawWindowHandle::Win32(win32) => Some(win32.hwnd.get() as isize),
        _ => None,
    }
}

fn primary_monitor_bounds() -> (i32, i32, i32, i32) {
    let monitors = win32::get_monitors();
    let m = monitors
        .iter()
        .find(|m| m.is_primary)
        .or_else(|| monitors.first());
    match m {
        Some(mon) => (mon.x, mon.y, mon.width, mon.height),
        None => (0, 0, 1920, 1080),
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
        return;
    }

    let monitors = win32::get_monitors();
    let mon = monitors
        .get(cfg.wallpaper.monitor_index)
        .or_else(|| monitors.first());
    let (mx, my, mw, mh) = mon
        .map(|m| (m.x, m.y, m.width, m.height))
        .unwrap_or((0, 0, 1920, 1080));

    if let Some(win) = app.get_webview_window(label) {
        if let Some(hwnd) = extract_hwnd(&win) {
            let _ = win32::attach_to_worker_w(hwnd, cfg.wallpaper.monitor_index);
        }
        let _ = win.show();
        return;
    }

    if let Ok(win) = WebviewWindowBuilder::new(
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
    .position(mx as f64, my as f64)
    .inner_size(mw as f64, mh as f64)
    .build()
    {
        if let Some(hwnd) = extract_hwnd(&win) {
            win32::set_tool_window(hwnd);
            let _ = win32::attach_to_worker_w(hwnd, cfg.wallpaper.monitor_index);
        }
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

    let (mx, my, mw, mh) = primary_monitor_bounds();
    let item_count = cfg.dock.pinned_apps.len().max(4) as f64;
    let is_vertical = cfg.dock.position == "left" || cfg.dock.position == "right";

    let (w, h, x, y) = if is_vertical {
        let width = (cfg.dock.icon_size as f64) * 1.9 + 24.0;
        let height = (item_count * (cfg.dock.icon_size as f64 + 14.0) + 56.0).min(mh as f64 - 80.0);
        let pos_x = if cfg.dock.position == "left" {
            mx as f64 + 12.0
        } else {
            (mx + mw) as f64 - width - 12.0
        };
        let pos_y = my as f64 + (mh as f64 - height) / 2.0;
        (width, height, pos_x, pos_y)
    } else {
        let width = (item_count * (cfg.dock.icon_size as f64 + 16.0) + 84.0).min(mw as f64 - 60.0);
        let height = (cfg.dock.icon_size as f64) * 1.95 + 32.0;
        let pos_x = mx as f64 + (mw as f64 - width) / 2.0;
        let pos_y = (my + mh) as f64 - height - 52.0;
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
    let (mx, my, mw, mh) = primary_monitor_bounds();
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
    .position(mx as f64, my as f64)
    .inner_size(mw as f64, mh as f64)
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

    let (mx, my, mw, _) = primary_monitor_bounds();
    let w = (cfg.island.width.max(320) + 120) as f64;
    let h = 168.0;
    let x = mx as f64 + (mw as f64 - w) / 2.0;
    let y = my as f64 + 10.0;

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
                win32::set_window_layer(hwnd, w.always_on_top, !w.always_on_top);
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
                win32::set_window_layer(hwnd, w.always_on_top, !w.always_on_top);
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
                win32::set_window_layer(hwnd, false, true);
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
