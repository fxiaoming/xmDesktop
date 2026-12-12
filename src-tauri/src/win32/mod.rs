use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MonitorInfo {
    pub index: usize,
    pub name: String,
    pub x: i32,
    pub y: i32,
    pub width: i32,
    pub height: i32,
    pub is_primary: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct MediaState {
    pub active: bool,
    pub title: String,
    pub artist: String,
    pub album: String,
    pub is_playing: bool,
    pub thumbnail_base64: Option<String>,
    pub source_app: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct InstalledApp {
    pub name: String,
    pub path: String,
    pub category: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DirectoryEntry {
    pub name: String,
    pub path: String,
    pub is_dir: bool,
    pub ext: String,
    pub size_bytes: u64,
}

#[cfg(target_os = "windows")]
pub mod apps;
#[cfg(target_os = "windows")]
pub mod audio;
#[cfg(target_os = "windows")]
pub mod media;
#[cfg(target_os = "windows")]
pub mod taskbar;
#[cfg(target_os = "windows")]
pub mod wallpaper;
#[cfg(target_os = "windows")]
pub mod window_ext;

#[cfg(not(target_os = "windows"))]
mod stub {
    use super::*;

    pub fn get_monitors() -> Vec<MonitorInfo> {
        vec![MonitorInfo {
            index: 0,
            name: "Primary Display".into(),
            x: 0,
            y: 0,
            width: 1920,
            height: 1080,
            is_primary: true,
        }]
    }

    pub fn attach_to_worker_w(
        _hwnd: isize,
        _x: i32,
        _y: i32,
        _width: i32,
        _height: i32,
    ) -> Result<(), String> {
        Ok(())
    }

    pub fn detach_from_worker_w(_hwnd: isize) -> Result<(), String> {
        Ok(())
    }

    pub fn apply_taskbar_style(_style: &str, _tint_hex: &str) -> Result<(), String> {
        Ok(())
    }

    pub fn is_foreground_maximized() -> bool {
        false
    }

    pub fn set_window_layer(_hwnd: isize, _topmost: bool, _bottom: bool) {}

    pub fn set_tool_window(_hwnd: isize) {}

    pub fn set_click_through(_hwnd: isize, _enabled: bool) {}

    pub async fn get_media_state() -> MediaState {
        MediaState::default()
    }

    pub async fn control_media(_action: &str) -> Result<(), String> {
        Ok(())
    }

    pub fn get_audio_peak_and_bands() -> (f32, Vec<f32>) {
        (0.0, vec![0.08; 16])
    }

    pub fn scan_installed_apps() -> Vec<InstalledApp> {
        vec![
            InstalledApp {
                name: "文件资源管理器".into(),
                path: "explorer.exe".into(),
                category: "系统".into(),
            },
            InstalledApp {
                name: "Microsoft Edge".into(),
                path: "msedge.exe".into(),
                category: "网络".into(),
            },
            InstalledApp {
                name: "Windows 终端".into(),
                path: "wt.exe".into(),
                category: "开发".into(),
            },
        ]
    }

    pub fn launch_target(target: &str) -> Result<(), String> {
        let _ = target;
        Ok(())
    }

    pub fn list_running_apps() -> Vec<String> {
        Vec::new()
    }

    pub fn get_cursor_position() -> (i32, i32) {
        (0, 0)
    }

    pub fn list_directory(folder_path: &str, filter: &str) -> Vec<DirectoryEntry> {
        let path = if folder_path.is_empty() {
            dirs::desktop_dir().unwrap_or_default()
        } else {
            std::path::PathBuf::from(folder_path)
        };
        let mut out = Vec::new();
        if let Ok(entries) = std::fs::read_dir(path) {
            for entry in entries.flatten().take(120) {
                let p = entry.path();
                let name = entry.file_name().to_string_lossy().to_string();
                if name.starts_with('.') {
                    continue;
                }
                let meta = entry.metadata().ok();
                let is_dir = meta.as_ref().map(|m| m.is_dir()).unwrap_or(false);
                let size_bytes = meta.as_ref().map(|m| m.len()).unwrap_or(0);
                let ext = p
                    .extension()
                    .and_then(|e| e.to_str())
                    .unwrap_or("")
                    .to_lowercase();
                if matches_filter(is_dir, &ext, filter) {
                    out.push(DirectoryEntry {
                        name,
                        path: p.to_string_lossy().to_string(),
                        is_dir,
                        ext,
                        size_bytes,
                    });
                }
            }
        }
        out.sort_by(|a, b| b.is_dir.cmp(&a.is_dir).then_with(|| a.name.cmp(&b.name)));
        out
    }

    pub fn matches_filter(is_dir: bool, ext: &str, filter: &str) -> bool {
        match filter {
            "folders" => is_dir,
            "apps" => !is_dir && matches!(ext, "exe" | "lnk" | "url" | "bat" | "cmd"),
            "docs" => !is_dir && matches!(ext, "pdf" | "doc" | "docx" | "txt" | "md" | "xlsx" | "pptx"),
            "images" => !is_dir && matches!(ext, "png" | "jpg" | "jpeg" | "webp" | "gif" | "svg"),
            _ => true,
        }
    }
}

#[cfg(not(target_os = "windows"))]
pub use stub::*;
#[cfg(target_os = "windows")]
pub use apps::{launch_target, list_directory, list_running_apps, scan_installed_apps};
#[cfg(target_os = "windows")]
pub use audio::get_audio_peak_and_bands;
#[cfg(target_os = "windows")]
pub use media::{control_media, get_media_state};
#[cfg(target_os = "windows")]
pub use taskbar::{apply_taskbar_style, is_foreground_maximized};
#[cfg(target_os = "windows")]
pub use wallpaper::{
    attach_to_worker_w, detach_from_worker_w, get_cursor_position, get_monitors,
};
#[cfg(target_os = "windows")]
pub use window_ext::{set_click_through, set_tool_window, set_window_layer};
