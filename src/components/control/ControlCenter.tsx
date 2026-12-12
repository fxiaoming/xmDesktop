import { useEffect, useState } from "react";
import {
  AppWindow,
  Cpu,
  Eye,
  FolderKanban,
  LayoutGrid,
  MonitorPlay,
  Music,
  PanelBottom,
  Settings,
  Sparkles,
  X,
} from "lucide-react";
import type { AppConfig, MediaState, SystemTelemetry } from "../../types/config";
import {
  isTauriEnv,
  subscribeMediaState,
  subscribeTelemetry,
} from "../../lib/tauriBridge";
import { WallpaperTab } from "./WallpaperTab";
import { DockTab } from "./DockTab";
import { IslandTab } from "./IslandTab";
import { WidgetsTab } from "./WidgetsTab";
import { TaskbarTab } from "./TaskbarTab";
import { OrganizerTab } from "./OrganizerTab";
import { SettingsTab } from "./SettingsTab";
import { WallpaperView } from "../wallpaper/WallpaperView";
import { DockView } from "../dock/DockView";
import { IslandView } from "../island/IslandView";
import { WidgetView } from "../widgets/WidgetView";
import { OrganizerView } from "../organizer/OrganizerView";
import { LaunchpadView } from "../dock/LaunchpadView";

interface ControlCenterProps {
  config: AppConfig;
  onUpdate: (next: AppConfig) => void;
}

type TabId =
  | "overview"
  | "wallpaper"
  | "dock"
  | "island"
  | "widgets"
  | "taskbar"
  | "organizer"
  | "settings";

const NAV_ITEMS: { id: TabId; label: string; icon: typeof LayoutGrid }[] = [
  { id: "overview", label: "控制台概览", icon: LayoutGrid },
  { id: "wallpaper", label: "壁纸引擎", icon: MonitorPlay },
  { id: "dock", label: "Dock 与启动台", icon: AppWindow },
  { id: "island", label: "灵动岛与音频", icon: Music },
  { id: "widgets", label: "桌面小组件", icon: Sparkles },
  { id: "taskbar", label: "任务栏美化", icon: PanelBottom },
  { id: "organizer", label: "桌面收纳盒", icon: FolderKanban },
  { id: "settings", label: "系统与构建", icon: Settings },
];

export function ControlCenter({ config, onUpdate }: ControlCenterProps) {
  const [tab, setTab] = useState<TabId>("overview");
  const [previewOpen, setPreviewOpen] = useState(false);
  const [launchpadOpen, setLaunchpadOpen] = useState(false);
  const [telemetry, setTelemetry] = useState<SystemTelemetry | null>(null);
  const [media, setMedia] = useState<MediaState | null>(null);

  useEffect(() => {
    const u1 = subscribeTelemetry(setTelemetry);
    const u2 = subscribeMediaState(setMedia);
    return () => {
      u1();
      u2();
    };
  }, []);

  const enabledWidgets = config.widgets.filter((w) => w.enabled);
  const enabledOrganizers = config.organizers.filter((o) => o.enabled);

  return (
    <div className="w-full h-full bg-slate-950 text-slate-100 flex overflow-hidden select-none">
      {/* Sidebar */}
      <aside className="w-60 border-r border-white/10 bg-slate-900/60 flex flex-col p-4">
        <div className="flex items-center gap-3 px-2 py-2 mb-5">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-500 via-sky-500 to-cyan-400 flex items-center justify-center shadow-lg shadow-indigo-500/25">
            <Sparkles size={18} className="text-white" />
          </div>
          <div>
            <div className="font-bold text-sm tracking-wide">AuraDesk</div>
            <div className="text-[11px] text-slate-400">
              {isTauriEnv() ? "Windows 引擎已连接" : "Mac / 浏览器预览模式"}
            </div>
          </div>
        </div>

        <nav className="flex-1 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-medium transition ${
                  active
                    ? "bg-indigo-500/20 text-indigo-200 border border-indigo-400/30"
                    : "text-slate-300 hover:bg-white/[0.06] border border-transparent"
                }`}
              >
                <Icon size={16} className={active ? "text-indigo-300" : "text-slate-400"} />
                {item.label}
              </button>
            );
          })}
        </nav>

        <button
          type="button"
          onClick={() => setPreviewOpen(true)}
          className="mt-4 w-full py-2.5 px-3 rounded-xl bg-gradient-to-r from-indigo-500 to-sky-500 hover:brightness-110 text-xs font-semibold text-white flex items-center justify-center gap-2 shadow-lg shadow-indigo-500/20 transition"
        >
          <Eye size={15} />
          实时桌面效果预览
        </button>
      </aside>

      {/* Main Content */}
      <main className="flex-1 overflow-y-auto p-6 bg-[radial-gradient(ellipse_at_top_right,_rgba(99,102,241,0.12),_transparent_55%)]">
        <div className="max-w-4xl mx-auto">
          {tab === "overview" && (
            <div className="space-y-6">
              <div>
                <h1 className="text-2xl font-bold tracking-tight">桌面定制控制台</h1>
                <p className="text-xs text-slate-400 mt-1">
                  参考 Lume Desktop 打造的模块化 Windows 桌面美化与效率套件（Tauri 2 + Rust + Win32）
                </p>
              </div>

              {/* Telemetry Banner */}
              <div className="grid grid-cols-3 gap-3">
                <div className="glass-card p-4 rounded-2xl">
                  <div className="text-xs text-slate-400 flex items-center gap-1.5">
                    <Cpu size={14} className="text-sky-400" /> CPU / 内存占用
                  </div>
                  <div className="mt-2 text-lg font-bold tabular-nums">
                    {Math.round(telemetry?.cpuUsage ?? 0)}% ·{" "}
                    {Math.round(telemetry?.memPercent ?? 0)}%
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5">
                    {(telemetry?.memUsedGb ?? 0).toFixed(1)} /{" "}
                    {(telemetry?.memTotalGb ?? 0).toFixed(0)} GB RAM
                  </div>
                </div>

                <div className="glass-card p-4 rounded-2xl">
                  <div className="text-xs text-slate-400 flex items-center gap-1.5">
                    <Music size={14} className="text-indigo-400" /> 当前媒体会话 (SMTC)
                  </div>
                  <div className="mt-2 text-sm font-semibold truncate">
                    {media?.active ? media.title : "等待媒体播放"}
                  </div>
                  <div className="text-[11px] text-slate-400 truncate mt-0.5">
                    {media?.active ? media.artist || media.sourceApp : "支持系统媒体按键同步"}
                  </div>
                </div>

                <div className="glass-card p-4 rounded-2xl">
                  <div className="text-xs text-slate-400">已激活桌面模块</div>
                  <div className="mt-2 text-lg font-bold tabular-nums">
                    {[
                      config.wallpaper.enabled,
                      config.dock.enabled,
                      config.island.enabled,
                      config.taskbar.enabled,
                    ].filter(Boolean).length +
                      enabledWidgets.length +
                      enabledOrganizers.length}{" "}
                    项
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5">
                    小组件 {enabledWidgets.length} · 收纳盒 {enabledOrganizers.length}
                  </div>
                </div>
              </div>

              {/* Quick Module Toggles */}
              <div className="grid grid-cols-2 gap-3">
                {[
                  {
                    title: "动态壁纸引擎",
                    sub: `模式：${config.wallpaper.mode.toUpperCase()}`,
                    enabled: config.wallpaper.enabled,
                    toggle: () =>
                      onUpdate({
                        ...config,
                        wallpaper: {
                          ...config.wallpaper,
                          enabled: !config.wallpaper.enabled,
                        },
                      }),
                    goto: "wallpaper" as TabId,
                  },
                  {
                    title: "macOS 风格 Dock 栏",
                    sub: `位置：${config.dock.position} · ${config.dock.pinnedApps.length} 个应用`,
                    enabled: config.dock.enabled,
                    toggle: () =>
                      onUpdate({
                        ...config,
                        dock: { ...config.dock, enabled: !config.dock.enabled },
                      }),
                    goto: "dock" as TabId,
                  },
                  {
                    title: "灵动岛 & 音频律动",
                    sub: `样式：${config.island.theme} · ${config.island.visualizerStyle}`,
                    enabled: config.island.enabled,
                    toggle: () =>
                      onUpdate({
                        ...config,
                        island: { ...config.island, enabled: !config.island.enabled },
                      }),
                    goto: "island" as TabId,
                  },
                  {
                    title: "任务栏透明/亚克力美化",
                    sub: `效果：${config.taskbar.style}`,
                    enabled: config.taskbar.enabled,
                    toggle: () =>
                      onUpdate({
                        ...config,
                        taskbar: { ...config.taskbar, enabled: !config.taskbar.enabled },
                      }),
                    goto: "taskbar" as TabId,
                  },
                ].map((card) => (
                  <div
                    key={card.title}
                    className="glass-card p-4 rounded-2xl flex items-center justify-between"
                  >
                    <button
                      type="button"
                      onClick={() => setTab(card.goto)}
                      className="text-left hover:opacity-85 transition"
                    >
                      <div className="text-sm font-semibold">{card.title}</div>
                      <div className="text-xs text-slate-400 mt-0.5">{card.sub}</div>
                    </button>
                    <button
                      type="button"
                      onClick={card.toggle}
                      className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition ${
                        card.enabled
                          ? "bg-indigo-500 text-white"
                          : "bg-white/10 text-slate-300"
                      }`}
                    >
                      {card.enabled ? "已开启" : "已关闭"}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === "wallpaper" && <WallpaperTab config={config} onUpdate={onUpdate} />}
          {tab === "dock" && <DockTab config={config} onUpdate={onUpdate} />}
          {tab === "island" && <IslandTab config={config} onUpdate={onUpdate} />}
          {tab === "widgets" && <WidgetsTab config={config} onUpdate={onUpdate} />}
          {tab === "taskbar" && <TaskbarTab config={config} onUpdate={onUpdate} />}
          {tab === "organizer" && <OrganizerTab config={config} onUpdate={onUpdate} />}
          {tab === "settings" && <SettingsTab config={config} onUpdate={onUpdate} />}
        </div>
      </main>

      {/* Fullscreen Interactive Desktop Preview Modal */}
      {previewOpen && (
        <div className="fixed inset-0 z-50 bg-black flex flex-col">
          <div className="relative flex-1 overflow-hidden">
            {config.wallpaper.enabled ? (
              <WallpaperView config={config.wallpaper} />
            ) : (
              <div className="w-full h-full bg-gradient-to-br from-slate-900 to-slate-950" />
            )}

            {/* Preview Island */}
            {config.island.enabled && (
              <div className="absolute top-2 left-0 right-0 flex justify-center pointer-events-none">
                <div className="pointer-events-auto">
                  <IslandView config={config.island} />
                </div>
              </div>
            )}

            {/* Preview Widgets */}
            <div className="absolute top-16 left-6 flex flex-wrap gap-4 pointer-events-none">
              {enabledWidgets.map((w) => (
                <div
                  key={w.id}
                  style={{ width: Math.min(w.width, 300), height: Math.min(w.height, 240) }}
                  className="pointer-events-auto"
                >
                  <WidgetView widget={w} fullConfig={config} previewMode />
                </div>
              ))}
            </div>

            {/* Preview Organizers */}
            <div className="absolute top-16 right-6 flex flex-col gap-4 pointer-events-none">
              {enabledOrganizers.map((box) => (
                <div
                  key={box.id}
                  style={{ width: box.width, height: box.collapsed ? 44 : 320 }}
                  className="pointer-events-auto"
                >
                  <OrganizerView boxConfig={box} fullConfig={config} previewMode />
                </div>
              ))}
            </div>

            {/* Preview Dock */}
            {config.dock.enabled && (
              <div className="absolute bottom-3 left-0 right-0 flex justify-center pointer-events-none">
                <div className="pointer-events-auto">
                  <DockView
                    config={config.dock}
                    previewMode
                    onOpenLaunchpadPreview={() => setLaunchpadOpen(true)}
                  />
                </div>
              </div>
            )}

            {/* Preview Launchpad */}
            {launchpadOpen && (
              <div className="absolute inset-0 z-20">
                <LaunchpadView
                  pinnedApps={config.dock.pinnedApps}
                  onPreviewClose={() => setLaunchpadOpen(false)}
                />
              </div>
            )}

            {/* Close Preview Button */}
            <button
              type="button"
              onClick={() => {
                setLaunchpadOpen(false);
                setPreviewOpen(false);
              }}
              className="absolute top-4 right-4 z-30 px-3.5 py-2 rounded-xl bg-black/70 hover:bg-black/90 border border-white/20 text-xs font-medium text-white flex items-center gap-1.5 backdrop-blur-md"
            >
              <X size={14} /> 退出预览
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
