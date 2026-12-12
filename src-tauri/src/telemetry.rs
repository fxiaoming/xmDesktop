use crate::config::AppConfig;
use crate::win32;
use serde::Serialize;
use std::sync::{Arc, Mutex};
use std::time::Duration;
use sysinfo::{Disks, Networks, System};
use tauri::{AppHandle, Emitter};

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SystemTelemetry {
    pub cpu_usage: f32,
    pub mem_used_gb: f32,
    pub mem_total_gb: f32,
    pub mem_percent: f32,
    pub disk_percent: f32,
    pub net_rx_kbps: f32,
    pub net_tx_kbps: f32,
    pub audio_peak: f32,
    pub audio_bands: Vec<f32>,
}

pub fn spawn_background_loops(app: AppHandle, state: Arc<Mutex<AppConfig>>) {
    // Fast loop: telemetry + WASAPI audio spectrum + dynamic taskbar check
    let app_fast = app.clone();
    let state_fast = state.clone();
    tauri::async_runtime::spawn(async move {
        let mut sys = System::new_all();
        let mut disks = Disks::new();
        let mut networks = Networks::new();
        let mut last_maximized = false;

        loop {
            sys.refresh_cpu_usage();
            sys.refresh_memory();
            disks.refresh(true);
            networks.refresh(true);

            let cpu_usage = sys.global_cpu_usage();
            let mem_total = sys.total_memory() as f32 / (1024.0 * 1024.0 * 1024.0);
            let mem_used = sys.used_memory() as f32 / (1024.0 * 1024.0 * 1024.0);
            let mem_percent = if mem_total > 0.0 {
                (mem_used / mem_total) * 100.0
            } else {
                0.0
            };

            let (total_space, avail_space) = disks.iter().fold((0u64, 0u64), |acc, d| {
                (acc.0 + d.total_space(), acc.1 + d.available_space())
            });
            let disk_percent = if total_space > 0 {
                ((total_space - avail_space) as f32 / total_space as f32) * 100.0
            } else {
                0.0
            };

            let (rx_bytes, tx_bytes) = networks.iter().fold((0u64, 0u64), |acc, (_, data)| {
                (acc.0 + data.received(), acc.1 + data.transmitted())
            });

            let (audio_peak, audio_bands) = win32::get_audio_peak_and_bands();

            let payload = SystemTelemetry {
                cpu_usage,
                mem_used_gb: mem_used,
                mem_total_gb: mem_total,
                mem_percent,
                disk_percent,
                net_rx_kbps: (rx_bytes as f32 / 1024.0) * 2.0,
                net_tx_kbps: (tx_bytes as f32 / 1024.0) * 2.0,
                audio_peak,
                audio_bands,
            };

            let _ = app_fast.emit("system://telemetry", &payload);

            // Check dynamic taskbar maximized state
            if let Ok(cfg) = state_fast.lock() {
                if cfg.taskbar.enabled && cfg.taskbar.dynamic_on_maximize {
                    let max_now = win32::is_foreground_maximized();
                    if max_now != last_maximized {
                        last_maximized = max_now;
                        let style = if max_now {
                            cfg.taskbar.maximized_style.as_str()
                        } else {
                            cfg.taskbar.style.as_str()
                        };
                        let _ = win32::apply_taskbar_style(style, &cfg.taskbar.tint_color);
                    }
                }
            }

            tokio::time::sleep(Duration::from_millis(500)).await;
        }
    });

    // Media loop: SMTC polling every 1.2s
    let app_media = app;
    tauri::async_runtime::spawn(async move {
        loop {
            let media = win32::get_media_state().await;
            let _ = app_media.emit("media://state", &media);
            tokio::time::sleep(Duration::from_millis(1200)).await;
        }
    });
}
