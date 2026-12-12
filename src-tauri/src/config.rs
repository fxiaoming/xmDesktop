use serde::{Deserialize, Serialize};
use std::fs;
use std::path::PathBuf;
use tauri::{AppHandle, Manager};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct WallpaperConfig {
    pub enabled: bool,
    pub mode: String,          // "shader" | "video" | "image" | "web"
    pub shader_preset: String, // "aurora" | "starfield" | "neongrid" | "fluid"
    pub source_path: String,
    pub web_url: String,
    pub blur: f32,
    pub dim: f32,
    pub volume: f32,
    pub parallax: bool,
    pub monitor_index: usize,
}

impl Default for WallpaperConfig {
    fn default() -> Self {
        Self {
            enabled: true,
            mode: "shader".to_string(),
            shader_preset: "aurora".to_string(),
            source_path: String::new(),
            web_url: String::new(),
            blur: 0.0,
            dim: 0.12,
            volume: 0.0,
            parallax: true,
            monitor_index: 0,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DockAppItem {
    pub id: String,
    pub name: String,
    pub path: String,
    pub icon_key: String,
    pub accent: String,
    pub kind: String, // "app" | "system" | "url"
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DockConfig {
    pub enabled: bool,
    pub position: String, // "bottom" | "left" | "right"
    pub icon_size: u32,
    pub magnification: f32,
    pub auto_hide: bool,
    pub glass_opacity: f32,
    pub show_running_dots: bool,
    pub launchpad_shortcut: String,
    pub pinned_apps: Vec<DockAppItem>,
}

impl Default for DockConfig {
    fn default() -> Self {
        Self {
            enabled: true,
            position: "bottom".to_string(),
            icon_size: 48,
            magnification: 1.55,
            auto_hide: false,
            glass_opacity: 0.65,
            show_running_dots: true,
            launchpad_shortcut: "Alt+Space".to_string(),
            pinned_apps: vec![
                DockAppItem {
                    id: "launchpad".into(),
                    name: "启动台".into(),
                    path: "internal:launchpad".into(),
                    icon_key: "layout-grid".into(),
                    accent: "#818cf8".into(),
                    kind: "system".into(),
                },
                DockAppItem {
                    id: "explorer".into(),
                    name: "文件资源管理器".into(),
                    path: "explorer.exe".into(),
                    icon_key: "folder".into(),
                    accent: "#38bdf8".into(),
                    kind: "app".into(),
                },
                DockAppItem {
                    id: "browser".into(),
                    name: "Edge 浏览器".into(),
                    path: "msedge.exe".into(),
                    icon_key: "globe".into(),
                    accent: "#22d3ee".into(),
                    kind: "app".into(),
                },
                DockAppItem {
                    id: "terminal".into(),
                    name: "Windows 终端".into(),
                    path: "wt.exe".into(),
                    icon_key: "terminal".into(),
                    accent: "#34d399".into(),
                    kind: "app".into(),
                },
                DockAppItem {
                    id: "vscode".into(),
                    name: "VS Code".into(),
                    path: "code".into(),
                    icon_key: "code-2".into(),
                    accent: "#60a5fa".into(),
                    kind: "app".into(),
                },
                DockAppItem {
                    id: "settings".into(),
                    name: "AuraDesk 设置".into(),
                    path: "internal:control".into(),
                    icon_key: "sparkles".into(),
                    accent: "#c084fc".into(),
                    kind: "system".into(),
                },
            ],
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct IslandConfig {
    pub enabled: bool,
    pub theme: String,            // "obsidian" | "frost" | "neon"
    pub visualizer_style: String, // "bars" | "wave" | "ring"
    pub show_clock: bool,
    pub show_media: bool,
    pub auto_expand_on_track: bool,
    pub width: u32,
}

impl Default for IslandConfig {
    fn default() -> Self {
        Self {
            enabled: true,
            theme: "obsidian".to_string(),
            visualizer_style: "bars".to_string(),
            show_clock: true,
            show_media: true,
            auto_expand_on_track: true,
            width: 340,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TaskbarConfig {
    pub enabled: bool,
    pub style: String,           // "default" | "clear" | "blur" | "acrylic" | "opaque"
    pub tint_color: String,      // "#101422AA" (RRGGBBAA)
    pub dynamic_on_maximize: bool,
    pub maximized_style: String, // "acrylic" | "opaque" | "blur"
}

impl Default for TaskbarConfig {
    fn default() -> Self {
        Self {
            enabled: false,
            style: "acrylic".to_string(),
            tint_color: "#0f172a88".to_string(),
            dynamic_on_maximize: true,
            maximized_style: "opaque".to_string(),
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct WidgetInstance {
    pub id: String,
    pub kind: String, // "clock" | "calendar" | "todo" | "sysmon" | "media" | "note"
    pub title: String,
    pub enabled: bool,
    pub x: i32,
    pub y: i32,
    pub width: u32,
    pub height: u32,
    pub opacity: f32,
    pub locked: bool,
    pub always_on_top: bool,
    pub data: serde_json::Value,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct OrganizerBox {
    pub id: String,
    pub title: String,
    pub folder_path: String,
    pub filter: String, // "all" | "folders" | "apps" | "docs" | "images"
    pub enabled: bool,
    pub collapsed: bool,
    pub x: i32,
    pub y: i32,
    pub width: u32,
    pub height: u32,
    pub opacity: f32,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct GeneralConfig {
    pub launch_at_startup: bool,
    pub minimize_to_tray: bool,
    pub theme_accent: String,
}

impl Default for GeneralConfig {
    fn default() -> Self {
        Self {
            launch_at_startup: false,
            minimize_to_tray: true,
            theme_accent: "#6366f1".to_string(),
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AppConfig {
    pub wallpaper: WallpaperConfig,
    pub dock: DockConfig,
    pub island: IslandConfig,
    pub taskbar: TaskbarConfig,
    pub widgets: Vec<WidgetInstance>,
    pub organizers: Vec<OrganizerBox>,
    pub general: GeneralConfig,
}

impl Default for AppConfig {
    fn default() -> Self {
        let desktop_path = dirs::desktop_dir()
            .map(|p| p.to_string_lossy().to_string())
            .unwrap_or_default();

        Self {
            wallpaper: WallpaperConfig::default(),
            dock: DockConfig::default(),
            island: IslandConfig::default(),
            taskbar: TaskbarConfig::default(),
            widgets: vec![
                WidgetInstance {
                    id: "clock-main".into(),
                    kind: "clock".into(),
                    title: "数字时钟".into(),
                    enabled: true,
                    x: 48,
                    y: 48,
                    width: 300,
                    height: 150,
                    opacity: 0.85,
                    locked: false,
                    always_on_top: false,
                    data: serde_json::json!({ "style": "digital", "showSeconds": true, "format24h": true }),
                },
                WidgetInstance {
                    id: "sysmon-main".into(),
                    kind: "sysmon".into(),
                    title: "系统监视器".into(),
                    enabled: true,
                    x: 48,
                    y: 216,
                    width: 300,
                    height: 196,
                    opacity: 0.85,
                    locked: false,
                    always_on_top: false,
                    data: serde_json::json!({}),
                },
                WidgetInstance {
                    id: "todo-main".into(),
                    kind: "todo".into(),
                    title: "今日待办".into(),
                    enabled: false,
                    x: 372,
                    y: 48,
                    width: 290,
                    height: 260,
                    opacity: 0.88,
                    locked: false,
                    always_on_top: false,
                    data: serde_json::json!({
                        "items": [
                            { "id": "1", "text": "配置喜欢的动态壁纸", "done": true },
                            { "id": "2", "text": "整理桌面常用快捷方式", "done": false },
                            { "id": "3", "text": "体验灵动岛与音频律动", "done": false }
                        ]
                    }),
                },
            ],
            organizers: vec![OrganizerBox {
                id: "org-desktop".into(),
                title: "桌面工作区".into(),
                folder_path: desktop_path,
                filter: "all".into(),
                enabled: false,
                collapsed: false,
                x: 960,
                y: 64,
                width: 320,
                height: 360,
                opacity: 0.84,
            }],
            general: GeneralConfig::default(),
        }
    }
}

pub fn config_file_path(app: &AppHandle) -> PathBuf {
    let dir = app
        .path()
        .app_data_dir()
        .unwrap_or_else(|_| PathBuf::from("."));
    let _ = fs::create_dir_all(&dir);
    dir.join("auradesk.config.json")
}

pub fn load_config(app: &AppHandle) -> AppConfig {
    let path = config_file_path(app);
    if let Ok(raw) = fs::read_to_string(&path) {
        if let Ok(parsed) = serde_json::from_str::<AppConfig>(&raw) {
            return parsed;
        }
    }
    let default_cfg = AppConfig::default();
    let _ = save_config(app, &default_cfg);
    default_cfg
}

pub fn save_config(app: &AppHandle, config: &AppConfig) -> Result<(), String> {
    let path = config_file_path(app);
    let json = serde_json::to_string_pretty(config).map_err(|e| e.to_string())?;
    fs::write(path, json).map_err(|e| e.to_string())
}
