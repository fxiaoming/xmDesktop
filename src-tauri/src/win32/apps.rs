use super::{DirectoryEntry, InstalledApp};
use std::collections::{BTreeMap, BTreeSet};
use std::path::{Path, PathBuf};
use sysinfo::{ProcessesToUpdate, System};
use windows::core::{w, HSTRING, PCWSTR};
use windows::Win32::UI::Shell::ShellExecuteW;
use windows::Win32::UI::WindowsAndMessaging::SW_SHOWNORMAL;

fn collect_shortcuts(dir: &Path, depth: usize, out: &mut BTreeMap<String, InstalledApp>) {
    if depth > 3 || !dir.exists() {
        return;
    }
    let Ok(entries) = std::fs::read_dir(dir) else {
        return;
    };
    for entry in entries.flatten() {
        let path = entry.path();
        if path.is_dir() {
            collect_shortcuts(&path, depth + 1, out);
            continue;
        }
        let ext = path
            .extension()
            .and_then(|e| e.to_str())
            .unwrap_or("")
            .to_lowercase();
        if ext != "lnk" && ext != "url" && ext != "exe" {
            continue;
        }
        let stem = path
            .file_stem()
            .and_then(|s| s.to_str())
            .unwrap_or("")
            .trim()
            .to_string();
        if stem.is_empty()
            || stem.to_lowercase().contains("uninstall")
            || stem.to_lowercase().contains("卸载")
        {
            continue;
        }
        let category = path
            .parent()
            .and_then(|p| p.file_name())
            .and_then(|n| n.to_str())
            .unwrap_or("应用")
            .to_string();

        out.entry(stem.clone()).or_insert(InstalledApp {
            name: stem,
            path: path.to_string_lossy().to_string(),
            category,
        });
    }
}

pub fn scan_installed_apps() -> Vec<InstalledApp> {
    let mut map = BTreeMap::new();

    if let Ok(appdata) = std::env::var("APPDATA") {
        let user_menu = PathBuf::from(appdata).join(r"Microsoft\Windows\Start Menu\Programs");
        collect_shortcuts(&user_menu, 0, &mut map);
    }
    if let Ok(progdata) = std::env::var("PROGRAMDATA") {
        let common_menu = PathBuf::from(progdata).join(r"Microsoft\Windows\Start Menu\Programs");
        collect_shortcuts(&common_menu, 0, &mut map);
    }

    let mut list: Vec<InstalledApp> = map.into_values().collect();
    if list.is_empty() {
        list.push(InstalledApp {
            name: "文件资源管理器".into(),
            path: "explorer.exe".into(),
            category: "系统".into(),
        });
        list.push(InstalledApp {
            name: "记事本".into(),
            path: "notepad.exe".into(),
            category: "工具".into(),
        });
    }
    list.truncate(200);
    list
}

pub fn launch_target(target: &str) -> Result<(), String> {
    if target.trim().is_empty() {
        return Err("Empty launch target".into());
    }
    let wide_target = HSTRING::from(target);
    unsafe {
        let res = ShellExecuteW(
            None,
            w!("open"),
            PCWSTR(wide_target.as_ptr()),
            PCWSTR::null(),
            PCWSTR::null(),
            SW_SHOWNORMAL,
        );
        if (res.0 as isize) <= 32 {
            return Err(format!("ShellExecuteW failed with code {:?}", res.0));
        }
    }
    Ok(())
}

/// 当前正在运行的进程可执行文件名（小写），用于 Dock 运行指示灯。
pub fn list_running_apps() -> Vec<String> {
    let mut sys = System::new();
    sys.refresh_processes(ProcessesToUpdate::All, true);
    let mut names = BTreeSet::new();
    for process in sys.processes().values() {
        if let Some(exe) = process.exe().and_then(|p| p.file_name()) {
            names.insert(exe.to_string_lossy().to_lowercase());
            continue;
        }
        let name = process.name().to_string_lossy().to_lowercase();
        if !name.is_empty() {
            names.insert(name);
        }
    }
    names.into_iter().collect()
}

fn matches_filter(is_dir: bool, ext: &str, filter: &str) -> bool {
    match filter {
        "folders" => is_dir,
        "apps" => !is_dir && matches!(ext, "exe" | "lnk" | "url" | "bat" | "cmd" | "msi"),
        "docs" => {
            !is_dir
                && matches!(
                    ext,
                    "pdf" | "doc" | "docx" | "txt" | "md" | "xlsx" | "pptx" | "csv"
                )
        }
        "images" => !is_dir && matches!(ext, "png" | "jpg" | "jpeg" | "webp" | "gif" | "svg"),
        _ => true,
    }
}

pub fn list_directory(folder_path: &str, filter: &str) -> Vec<DirectoryEntry> {
    let dir = if folder_path.trim().is_empty() {
        dirs::desktop_dir().unwrap_or_default()
    } else {
        PathBuf::from(folder_path)
    };
    let mut out = Vec::new();
    if let Ok(entries) = std::fs::read_dir(dir) {
        for entry in entries.flatten().take(150) {
            let p = entry.path();
            let name = entry.file_name().to_string_lossy().to_string();
            if name.starts_with('.') || name.eq_ignore_ascii_case("desktop.ini") {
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
