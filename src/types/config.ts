export interface WallpaperConfig {
  enabled: boolean;
  mode: "shader" | "video" | "image" | "web";
  shaderPreset: "aurora" | "starfield" | "neongrid" | "fluid";
  sourcePath: string;
  webUrl: string;
  blur: number;
  dim: number;
  volume: number;
  parallax: boolean;
  monitorIndex: number;
}

export interface DockAppItem {
  id: string;
  name: string;
  path: string;
  iconKey: string;
  accent: string;
  kind: "app" | "system" | "url";
}

export interface DockConfig {
  enabled: boolean;
  position: "bottom" | "left" | "right";
  iconSize: number;
  magnification: number;
  autoHide: boolean;
  glassOpacity: number;
  showRunningDots: boolean;
  launchpadShortcut: string;
  pinnedApps: DockAppItem[];
}

export interface IslandConfig {
  enabled: boolean;
  theme: "obsidian" | "frost" | "neon";
  visualizerStyle: "bars" | "wave" | "ring";
  showClock: boolean;
  showMedia: boolean;
  autoExpandOnTrack: boolean;
  width: number;
}

export interface TaskbarConfig {
  enabled: boolean;
  style: "default" | "clear" | "blur" | "acrylic" | "opaque";
  tintColor: string;
  dynamicOnMaximize: boolean;
  maximizedStyle: "acrylic" | "opaque" | "blur";
}

export type WidgetKind =
  | "clock"
  | "calendar"
  | "todo"
  | "sysmon"
  | "media"
  | "note";

export interface WidgetInstance {
  id: string;
  kind: WidgetKind;
  title: string;
  enabled: boolean;
  x: number;
  y: number;
  width: number;
  height: number;
  opacity: number;
  locked: boolean;
  alwaysOnTop: boolean;
  data: Record<string, unknown>;
}

export interface OrganizerBox {
  id: string;
  title: string;
  folderPath: string;
  filter: "all" | "folders" | "apps" | "docs" | "images";
  enabled: boolean;
  collapsed: boolean;
  x: number;
  y: number;
  width: number;
  height: number;
  opacity: number;
}

export interface GeneralConfig {
  launchAtStartup: boolean;
  minimizeToTray: boolean;
  themeAccent: string;
}

export interface AppConfig {
  wallpaper: WallpaperConfig;
  dock: DockConfig;
  island: IslandConfig;
  taskbar: TaskbarConfig;
  widgets: WidgetInstance[];
  organizers: OrganizerBox[];
  general: GeneralConfig;
}

export interface SystemTelemetry {
  cpuUsage: number;
  memUsedGb: number;
  memTotalGb: number;
  memPercent: number;
  diskPercent: number;
  netRxKbps: number;
  netTxKbps: number;
  audioPeak: number;
  audioBands: number[];
}

export interface MediaState {
  active: boolean;
  title: string;
  artist: string;
  album: string;
  isPlaying: boolean;
  thumbnailBase64: string | null;
  sourceApp: string;
}

export interface MonitorInfo {
  index: number;
  name: string;
  x: number;
  y: number;
  width: number;
  height: number;
  isPrimary: boolean;
}

export interface InstalledApp {
  name: string;
  path: string;
  category: string;
}

export interface DirectoryEntry {
  name: string;
  path: string;
  isDir: boolean;
  ext: string;
  sizeBytes: number;
}
