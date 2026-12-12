use super::MonitorInfo;
use std::ffi::c_void;
use windows::core::{w, PCWSTR};
use windows::Win32::Foundation::{BOOL, HWND, LPARAM, POINT, RECT, WPARAM};
use windows::Win32::Graphics::Gdi::{
    EnumDisplayMonitors, GetMonitorInfoW, ScreenToClient, HDC, HMONITOR, MONITORINFOEXW,
};
use windows::Win32::UI::WindowsAndMessaging::{
    EnumWindows, FindWindowExW, FindWindowW, GetCursorPos, GetParent, IsWindowVisible,
    SendMessageTimeoutW, SetParent, SetWindowPos, HWND_BOTTOM, HWND_TOP, SMTO_NORMAL,
    SWP_NOACTIVATE, SWP_SHOWWINDOW,
};

pub fn get_monitors() -> Vec<MonitorInfo> {
    unsafe extern "system" fn enum_proc(
        hmon: HMONITOR,
        _hdc: HDC,
        _rect: *mut RECT,
        data: LPARAM,
    ) -> BOOL {
        let list = &mut *(data.0 as *mut Vec<MonitorInfo>);
        let mut info = MONITORINFOEXW::default();
        info.monitorInfo.cbSize = std::mem::size_of::<MONITORINFOEXW>() as u32;
        if GetMonitorInfoW(hmon, &mut info.monitorInfo as *mut _).as_bool() {
            let r = info.monitorInfo.rcMonitor;
            let raw_name = &info.szDevice;
            let len = raw_name.iter().position(|&c| c == 0).unwrap_or(raw_name.len());
            let name = String::from_utf16_lossy(&raw_name[..len]);
            let index = list.len();
            list.push(MonitorInfo {
                index,
                name,
                x: r.left,
                y: r.top,
                width: r.right - r.left,
                height: r.bottom - r.top,
                is_primary: (info.monitorInfo.dwFlags & 1) != 0,
            });
        }
        BOOL(1)
    }

    let mut monitors: Vec<MonitorInfo> = Vec::new();
    unsafe {
        let _ = EnumDisplayMonitors(
            None,
            None,
            Some(enum_proc),
            LPARAM(&mut monitors as *mut _ as isize),
        );
    }
    if monitors.is_empty() {
        monitors.push(MonitorInfo {
            index: 0,
            name: "Primary".into(),
            x: 0,
            y: 0,
            width: 1920,
            height: 1080,
            is_primary: true,
        });
    }
    monitors
}

unsafe extern "system" fn find_worker_w_proc(hwnd: HWND, lparam: LPARAM) -> BOOL {
    let shell_view = FindWindowExW(hwnd, None, w!("SHELLDLL_DefView"), PCWSTR::null())
        .unwrap_or_default();
    if !shell_view.0.is_null() {
        if let Ok(worker) = FindWindowExW(None, hwnd, w!("WorkerW"), PCWSTR::null()) {
            if !worker.0.is_null() {
                let target = &mut *(lparam.0 as *mut HWND);
                *target = worker;
            }
        }
    }
    BOOL(1)
}

/// Injects a WebView2 window behind the desktop icons using Progman/WorkerW.
/// Supports both classic Windows 10/11 WorkerW sibling hierarchy and Windows 11 24H2 Progman child hierarchy.
///
/// 坐标由调用方以物理像素传入，避免与 Tauri 的显示器枚举顺序不一致。
pub fn attach_to_worker_w(
    hwnd_raw: isize,
    x: i32,
    y: i32,
    width: i32,
    height: i32,
) -> Result<(), String> {
    unsafe {
        let hwnd = HWND(hwnd_raw as *mut c_void);
        let progman = FindWindowW(w!("Progman"), PCWSTR::null())
            .map_err(|e| format!("FindWindowW Progman failed: {e}"))?;

        let mut _result: usize = 0;
        let _ = SendMessageTimeoutW(
            progman,
            0x052C,
            WPARAM(0x000D),
            LPARAM(0x0001),
            SMTO_NORMAL,
            1000,
            Some(&mut _result),
        );

        let mut worker_w = HWND::default();
        let _ = EnumWindows(
            Some(find_worker_w_proc),
            LPARAM(&mut worker_w as *mut _ as isize),
        );

        // Windows 11 24H2+ fallback: WorkerW may be a child of Progman
        if worker_w.0.is_null() {
            if let Ok(child_worker) =
                FindWindowExW(progman, None, w!("WorkerW"), PCWSTR::null())
            {
                if !child_worker.0.is_null() {
                    worker_w = child_worker;
                }
            }
        }

        let target_parent = if !worker_w.0.is_null() {
            worker_w
        } else {
            progman
        };

        let _ = SetParent(hwnd, target_parent);

        // SetParent 失败时窗口会留在普通层级，这里显式确认父窗口以暴露问题。
        let parent = GetParent(hwnd).unwrap_or_default();
        if parent.0.is_null() {
            return Err("SetParent 未能把壁纸窗口挂载到 Progman/WorkerW".to_string());
        }

        let mut pt = POINT { x, y };
        let _ = ScreenToClient(target_parent, &mut pt);

        let z_insert = if target_parent == progman {
            HWND_BOTTOM
        } else {
            HWND_TOP
        };

        SetWindowPos(
            hwnd,
            z_insert,
            pt.x,
            pt.y,
            width,
            height,
            SWP_NOACTIVATE | SWP_SHOWWINDOW,
        )
        .map_err(|e| format!("SetWindowPos failed: {e}"))?;

        if !IsWindowVisible(hwnd).as_bool() {
            return Err("壁纸窗口挂载后不可见".to_string());
        }
    }

    Ok(())
}

/// 全局鼠标位置（屏幕物理像素），供壁纸视差使用。
/// 壁纸窗口位于桌面图标之下，收不到鼠标事件，只能主动轮询。
pub fn get_cursor_position() -> (i32, i32) {
    unsafe {
        let mut pt = POINT { x: 0, y: 0 };
        let _ = GetCursorPos(&mut pt);
        (pt.x, pt.y)
    }
}

pub fn detach_from_worker_w(hwnd_raw: isize) -> Result<(), String> {
    unsafe {
        let hwnd = HWND(hwnd_raw as *mut c_void);
        let _ = SetParent(hwnd, None);
    }
    Ok(())
}
