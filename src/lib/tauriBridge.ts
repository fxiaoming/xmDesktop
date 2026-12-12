import { convertFileSrc, invoke } from "@tauri-apps/api/core";
import { emit, listen, type UnlistenFn } from "@tauri-apps/api/event";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { open as openDialog } from "@tauri-apps/plugin-dialog";
import {
  disable as disableAutostart,
  enable as enableAutostart,
  isEnabled as isAutostartEnabled,
} from "@tauri-apps/plugin-autostart";
import type {
  AppConfig,
  DirectoryEntry,
  InstalledApp,
  MediaState,
  MonitorInfo,
  SystemTelemetry,
} from "../types/config";

export const isTauriEnv = (): boolean =>
  typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;

const STORAGE_KEY = "auradesk.preview.config.v1";

export const DEFAULT_CONFIG: AppConfig = {
  wallpaper: {
    enabled: true,
    mode: "shader",
    shaderPreset: "aurora",
    sourcePath: "",
    webUrl: "",
    blur: 0,
    dim: 0.12,
    volume: 0,
    parallax: true,
    monitorIndex: 0,
  },
  dock: {
    enabled: true,
    position: "bottom",
    iconSize: 48,
    magnification: 1.55,
    autoHide: false,
    glassOpacity: 0.65,
    showRunningDots: true,
    launchpadShortcut: "Alt+Space",
    pinnedApps: [
      {
        id: "launchpad",
        name: "启动台",
        path: "internal:launchpad",
        iconKey: "layout-grid",
        accent: "#818cf8",
        kind: "system",
      },
      {
        id: "explorer",
        name: "文件资源管理器",
        path: "explorer.exe",
        iconKey: "folder",
        accent: "#38bdf8",
        kind: "app",
      },
      {
        id: "browser",
        name: "Edge 浏览器",
        path: "msedge.exe",
        iconKey: "globe",
        accent: "#22d3ee",
        kind: "app",
      },
      {
        id: "terminal",
        name: "Windows 终端",
        path: "wt.exe",
        iconKey: "terminal",
        accent: "#34d399",
        kind: "app",
      },
      {
        id: "vscode",
        name: "VS Code",
        path: "code",
        iconKey: "code-2",
        accent: "#60a5fa",
        kind: "app",
      },
      {
        id: "settings",
        name: "AuraDesk 设置",
        path: "internal:control",
        iconKey: "sparkles",
        accent: "#c084fc",
        kind: "system",
      },
    ],
  },
  island: {
    enabled: true,
    theme: "obsidian",
    visualizerStyle: "bars",
    showClock: true,
    showMedia: true,
    autoExpandOnTrack: true,
    width: 340,
  },
  taskbar: {
    enabled: false,
    style: "acrylic",
    tintColor: "#0f172a88",
    dynamicOnMaximize: true,
    maximizedStyle: "opaque",
  },
  widgets: [
    {
      id: "clock-main",
      kind: "clock",
      title: "数字时钟",
      enabled: true,
      x: 48,
      y: 48,
      width: 300,
      height: 150,
      opacity: 0.85,
      locked: false,
      alwaysOnTop: false,
      data: { style: "digital", showSeconds: true, format24h: true },
    },
    {
      id: "sysmon-main",
      kind: "sysmon",
      title: "系统监视器",
      enabled: true,
      x: 48,
      y: 216,
      width: 300,
      height: 196,
      opacity: 0.85,
      locked: false,
      alwaysOnTop: false,
      data: {},
    },
    {
      id: "todo-main",
      kind: "todo",
      title: "今日待办",
      enabled: false,
      x: 372,
      y: 48,
      width: 290,
      height: 260,
      opacity: 0.88,
      locked: false,
      alwaysOnTop: false,
      data: {
        items: [
          { id: "1", text: "配置喜欢的动态壁纸", done: true },
          { id: "2", text: "整理桌面常用快捷方式", done: false },
          { id: "3", text: "体验灵动岛与音频律动", done: false },
        ],
      },
    },
  ],
  organizers: [
    {
      id: "org-desktop",
      title: "桌面工作区",
      folderPath: "",
      filter: "all",
      enabled: false,
      collapsed: false,
      x: 960,
      y: 64,
      width: 320,
      height: 360,
      opacity: 0.84,
    },
  ],
  general: {
    launchAtStartup: false,
    minimizeToTray: true,
    themeAccent: "#6366f1",
  },
};

function readMockConfig(): AppConfig {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw) as AppConfig;
  } catch {
    // ignore storage errors
  }
  return structuredClone(DEFAULT_CONFIG);
}

function writeMockConfig(cfg: AppConfig) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(cfg));
  } catch {
    // ignore
  }
}

export async function getConfig(): Promise<AppConfig> {
  if (!isTauriEnv()) return readMockConfig();
  return invoke<AppConfig>("get_config");
}

export async function updateConfig(newConfig: AppConfig): Promise<AppConfig> {
  if (!isTauriEnv()) {
    writeMockConfig(newConfig);
    window.dispatchEvent(new CustomEvent("auradesk:config", { detail: newConfig }));
    return newConfig;
  }
  return invoke<AppConfig>("update_config", { newConfig });
}

export async function updateWidgetGeometry(
  id: string,
  x: number,
  y: number,
  width: number,
  height: number
): Promise<void> {
  if (!isTauriEnv()) {
    const cfg = readMockConfig();
    cfg.widgets = cfg.widgets.map((w) =>
      w.id === id ? { ...w, x, y, width, height } : w
    );
    writeMockConfig(cfg);
    return;
  }
  await invoke("update_widget_geometry", { id, x, y, width, height });
}

export async function updateOrganizerGeometry(
  id: string,
  x: number,
  y: number,
  width: number,
  height: number
): Promise<void> {
  if (!isTauriEnv()) return;
  await invoke("update_organizer_geometry", { id, x, y, width, height });
}

export async function getMonitors(): Promise<MonitorInfo[]> {
  if (!isTauriEnv()) {
    return [
      {
        index: 0,
        name: "DISPLAY1 (Preview)",
        x: 0,
        y: 0,
        width: 1920,
        height: 1080,
        isPrimary: true,
      },
    ];
  }
  return invoke<MonitorInfo[]>("get_monitors");
}

export async function scanInstalledApps(): Promise<InstalledApp[]> {
  if (!isTauriEnv()) {
    return [
      { name: "文件资源管理器", path: "explorer.exe", category: "系统" },
      { name: "Microsoft Edge", path: "msedge.exe", category: "网络" },
      { name: "Windows 终端", path: "wt.exe", category: "开发" },
      { name: "Visual Studio Code", path: "code", category: "开发" },
      { name: "Spotify", path: "spotify.exe", category: "媒体" },
      { name: "记事本", path: "notepad.exe", category: "工具" },
    ];
  }
  return invoke<InstalledApp[]>("scan_installed_apps");
}

export async function listRunningApps(): Promise<string[]> {
  if (!isTauriEnv()) {
    return ["explorer.exe", "code.exe", "msedge.exe"];
  }
  try {
    return await invoke<string[]>("list_running_apps");
  } catch {
    return [];
  }
}

export async function getCursorPosition(): Promise<[number, number]> {
  if (!isTauriEnv()) return [0, 0];
  return invoke<[number, number]>("get_cursor_position");
}

export async function getCurrentWindowRect(): Promise<{
  x: number;
  y: number;
  width: number;
  height: number;
}> {
  const win = getCurrentWindow();
  const pos = await win.outerPosition();
  const size = await win.innerSize();
  return { x: pos.x, y: pos.y, width: size.width, height: size.height };
}

export async function onWindowMoved(cb: () => void): Promise<() => void> {
  if (!isTauriEnv()) return () => {};
  return getCurrentWindow().onMoved(() => cb());
}

export async function launchAppTarget(target: string): Promise<void> {
  if (!isTauriEnv()) {
    console.info("[Preview] Launch target:", target);
    return;
  }
  await invoke("launch_app_target", { target });
}

export async function toggleLaunchpad(): Promise<void> {
  if (!isTauriEnv()) return;
  await invoke("toggle_launchpad");
}

export async function listDirectoryEntries(
  folderPath: string,
  filter: string
): Promise<DirectoryEntry[]> {
  if (!isTauriEnv()) {
    const sample: DirectoryEntry[] = [
      { name: "项目文档", path: "C:\\Demo\\项目文档", isDir: true, ext: "", sizeBytes: 0 },
      { name: "设计稿", path: "C:\\Demo\\设计稿", isDir: true, ext: "", sizeBytes: 0 },
      { name: "AuraDesk.exe", path: "C:\\Demo\\AuraDesk.exe", isDir: false, ext: "exe", sizeBytes: 18400200 },
      { name: "桌面方案.md", path: "C:\\Demo\\桌面方案.md", isDir: false, ext: "md", sizeBytes: 4200 },
      { name: "壁纸预览.png", path: "C:\\Demo\\壁纸预览.png", isDir: false, ext: "png", sizeBytes: 2450100 },
    ];
    return sample.filter((e) => {
      if (filter === "folders") return e.isDir;
      if (filter === "apps") return ["exe", "lnk"].includes(e.ext);
      if (filter === "docs") return ["md", "pdf", "txt"].includes(e.ext);
      if (filter === "images") return ["png", "jpg", "webp"].includes(e.ext);
      return true;
    });
  }
  return invoke<DirectoryEntry[]>("list_directory_entries", { folderPath, filter });
}

export async function getMediaState(): Promise<MediaState> {
  if (!isTauriEnv()) {
    return {
      active: true,
      title: "Midnight City (Preview)",
      artist: "AuraDesk Audio Engine",
      album: "Neon Horizons",
      isPlaying: true,
      thumbnailBase64: null,
      sourceApp: "Spotify.exe",
    };
  }
  return invoke<MediaState>("get_media_state");
}

export async function controlMedia(action: "toggle" | "next" | "prev"): Promise<void> {
  if (!isTauriEnv()) return;
  await invoke("control_media", { action });
}

export async function pickFile(filters: { name: string; extensions: string[] }[]): Promise<string | null> {
  if (!isTauriEnv()) return null;
  const res = await openDialog({ multiple: false, filters });
  return typeof res === "string" ? res : null;
}

export async function pickFolder(): Promise<string | null> {
  if (!isTauriEnv()) return null;
  const res = await openDialog({ directory: true, multiple: false });
  return typeof res === "string" ? res : null;
}

export function resolveLocalMediaSrc(path: string): string {
  if (!path) return "";
  if (path.startsWith("http://") || path.startsWith("https://") || path.startsWith("data:")) {
    return path;
  }
  return isTauriEnv() ? convertFileSrc(path) : path;
}

export async function setAutostart(enabled: boolean): Promise<void> {
  if (!isTauriEnv()) return;
  if (enabled) await enableAutostart();
  else await disableAutostart();
}

export async function getAutostart(): Promise<boolean> {
  if (!isTauriEnv()) return false;
  try {
    return await isAutostartEnabled();
  } catch {
    return false;
  }
}

export async function startWindowDragging(): Promise<void> {
  if (!isTauriEnv()) return;
  await getCurrentWindow().startDragging();
}

export async function closeCurrentWindow(): Promise<void> {
  if (!isTauriEnv()) return;
  await getCurrentWindow().close();
}

export async function saveCurrentWindowBounds(
  kind: "widget" | "organizer",
  id: string
): Promise<void> {
  if (!isTauriEnv()) return;
  const win = getCurrentWindow();
  const pos = await win.outerPosition();
  const size = await win.innerSize();
  const scale = await win.scaleFactor();
  const x = Math.round(pos.x / scale);
  const y = Math.round(pos.y / scale);
  const w = Math.round(size.width / scale);
  const h = Math.round(size.height / scale);
  if (kind === "widget") {
    await updateWidgetGeometry(id, x, y, w, h);
  } else {
    await updateOrganizerGeometry(id, x, y, w, h);
  }
}

export function subscribeConfigUpdates(cb: (cfg: AppConfig) => void): () => void {
  if (!isTauriEnv()) {
    const handler = (e: Event) => cb((e as CustomEvent<AppConfig>).detail);
    window.addEventListener("auradesk:config", handler);
    return () => window.removeEventListener("auradesk:config", handler);
  }
  let unlisten: UnlistenFn | null = null;
  listen<AppConfig>("config://updated", (event) => cb(event.payload)).then((fn) => {
    unlisten = fn;
  });
  return () => {
    if (unlisten) unlisten();
  };
}

export function subscribeWallpaperStatus(
  cb: (status: { ok: boolean; message: string }) => void
): () => void {
  if (!isTauriEnv()) return () => {};
  let unlisten: UnlistenFn | null = null;
  listen<{ ok: boolean; message: string }>("wallpaper://status", (event) =>
    cb(event.payload)
  ).then((fn) => {
    unlisten = fn;
  });
  return () => {
    if (unlisten) unlisten();
  };
}

export function subscribeTelemetry(cb: (t: SystemTelemetry) => void): () => void {
  if (!isTauriEnv()) {
    const timer = window.setInterval(() => {
      const now = Date.now() / 600;
      const bands = Array.from({ length: 16 }, (_, i) =>
        Number((0.2 + 0.65 * Math.abs(Math.sin(now + i * 0.45))).toFixed(2))
      );
      cb({
        cpuUsage: 18 + Math.sin(now * 0.5) * 8,
        memUsedGb: 11.4,
        memTotalGb: 32.0,
        memPercent: 35.6,
        diskPercent: 52.1,
        netRxKbps: 145 + Math.abs(Math.cos(now)) * 320,
        netTxKbps: 38 + Math.abs(Math.sin(now)) * 60,
        audioPeak: 0.56,
        audioBands: bands,
      });
    }, 500);
    return () => window.clearInterval(timer);
  }
  let unlisten: UnlistenFn | null = null;
  listen<SystemTelemetry>("system://telemetry", (event) => cb(event.payload)).then((fn) => {
    unlisten = fn;
  });
  return () => {
    if (unlisten) unlisten();
  };
}

export function subscribeMediaState(cb: (m: MediaState) => void): () => void {
  if (!isTauriEnv()) {
    getMediaState().then(cb);
    return () => {};
  }
  let unlisten: UnlistenFn | null = null;
  listen<MediaState>("media://state", (event) => cb(event.payload)).then((fn) => {
    unlisten = fn;
  });
  return () => {
    if (unlisten) unlisten();
  };
}

export async function emitIslandToast(title: string, detail: string): Promise<void> {
  if (!isTauriEnv()) {
    window.dispatchEvent(new CustomEvent("auradesk:toast", { detail: { title, detail } }));
    return;
  }
  await emit("island://toast", { title, detail });
}
