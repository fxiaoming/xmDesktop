use std::ffi::c_void;
use windows::core::{s, w, PCWSTR};
use windows::Win32::Foundation::{BOOL, HWND, LPARAM};
use windows::Win32::System::LibraryLoader::{GetModuleHandleA, GetProcAddress, LoadLibraryA};
use windows::Win32::UI::WindowsAndMessaging::{
    EnumWindows, FindWindowW, GetClassNameW, GetForegroundWindow, IsZoomed,
};

#[repr(C)]
struct AccentPolicy {
    accent_state: u32,
    accent_flags: u32,
    gradient_color: u32,
    animation_id: u32,
}

#[repr(C)]
#[allow(non_snake_case)]
struct WindowCompositionAttribData {
    Attrib: u32,
    pvData: *mut c_void,
    cbData: usize,
}

type FnSetWindowCompositionAttribute =
    unsafe extern "system" fn(HWND, *mut WindowCompositionAttribData) -> BOOL;

const WCA_ACCENT_POLICY: u32 = 19;
const ACCENT_DISABLED: u32 = 0;
const ACCENT_ENABLE_GRADIENT: u32 = 1;
const ACCENT_ENABLE_TRANSPARENTGRADIENT: u32 = 2;
const ACCENT_ENABLE_BLURBEHIND: u32 = 3;
const ACCENT_ENABLE_ACRYLICBLURBEHIND: u32 = 4;

/// Parses "#RRGGBBAA" or "#RRGGBB" into Windows ABGR u32 (`0xAABBGGRR`)
fn parse_abgr(hex: &str) -> u32 {
    let clean = hex.trim().trim_start_matches('#');
    let bytes = if clean.len() == 8 {
        u32::from_str_radix(clean, 16).unwrap_or(0x0F172A88)
    } else if clean.len() == 6 {
        (u32::from_str_radix(clean, 16).unwrap_or(0x0F172A) << 8) | 0x99
    } else {
        0x0F172A88
    };
    let r = (bytes >> 24) & 0xFF;
    let g = (bytes >> 16) & 0xFF;
    let b = (bytes >> 8) & 0xFF;
    let a = bytes & 0xFF;
    (a << 24) | (b << 16) | (g << 8) | r
}

fn collect_taskbars() -> Vec<HWND> {
    unsafe extern "system" fn enum_cb(hwnd: HWND, lparam: LPARAM) -> BOOL {
        let list = &mut *(lparam.0 as *mut Vec<HWND>);
        let mut buf = [0u16; 64];
        let len = GetClassNameW(hwnd, &mut buf);
        if len > 0 {
            let cls = String::from_utf16_lossy(&buf[..len as usize]);
            if cls == "Shell_TrayWnd" || cls == "Shell_SecondaryTrayWnd" {
                list.push(hwnd);
            }
        }
        BOOL(1)
    }

    let mut list = Vec::new();
    unsafe {
        if let Ok(primary) = FindWindowW(w!("Shell_TrayWnd"), PCWSTR::null()) {
            if !primary.0.is_null() {
                list.push(primary);
            }
        }
        let _ = EnumWindows(Some(enum_cb), LPARAM(&mut list as *mut _ as isize));
    }
    list.sort_by_key(|h| h.0 as usize);
    list.dedup_by_key(|h| h.0 as usize);
    list
}

pub fn apply_taskbar_style(style: &str, tint_hex: &str) -> Result<(), String> {
    let abgr = parse_abgr(tint_hex);
    let (accent_state, accent_flags, color) = match style {
        "clear" => (ACCENT_ENABLE_TRANSPARENTGRADIENT, 2, 0x01000000),
        "blur" => (ACCENT_ENABLE_BLURBEHIND, 2, abgr),
        "acrylic" => (ACCENT_ENABLE_ACRYLICBLURBEHIND, 2, abgr),
        "opaque" => (ACCENT_ENABLE_GRADIENT, 2, abgr | 0xFF000000),
        _ => (ACCENT_DISABLED, 0, 0),
    };

    unsafe {
        let user32 = GetModuleHandleA(s!("user32.dll"))
            .or_else(|_| LoadLibraryA(s!("user32.dll")))
            .map_err(|e| format!("Failed to load user32.dll: {e}"))?;

        let proc = GetProcAddress(user32, s!("SetWindowCompositionAttribute"))
            .ok_or_else(|| "SetWindowCompositionAttribute not found".to_string())?;

        let set_wca: FnSetWindowCompositionAttribute = std::mem::transmute(proc);

        for hwnd in collect_taskbars() {
            let mut policy = AccentPolicy {
                accent_state,
                accent_flags,
                gradient_color: color,
                animation_id: 0,
            };
            let mut data = WindowCompositionAttribData {
                Attrib: WCA_ACCENT_POLICY,
                pvData: &mut policy as *mut _ as *mut c_void,
                cbData: std::mem::size_of::<AccentPolicy>(),
            };
            let _ = set_wca(hwnd, &mut data);
        }
    }
    Ok(())
}

pub fn is_foreground_maximized() -> bool {
    unsafe {
        let fg = GetForegroundWindow();
        if fg.0.is_null() {
            return false;
        }
        IsZoomed(fg).as_bool()
    }
}
