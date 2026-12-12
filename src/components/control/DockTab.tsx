import { useEffect, useState } from "react";
import { Plus, Rocket, Trash2 } from "lucide-react";
import type {
  AppConfig,
  DockAppItem,
  DockConfig,
  InstalledApp,
} from "../../types/config";
import { scanInstalledApps, toggleLaunchpad } from "../../lib/tauriBridge";

interface Props {
  config: AppConfig;
  onUpdate: (next: AppConfig) => void;
}

export function DockTab({ config, onUpdate }: Props) {
  const [installed, setInstalled] = useState<InstalledApp[]>([]);
  const [customName, setCustomName] = useState("");
  const [customPath, setCustomPath] = useState("");
  const dock = config.dock;

  useEffect(() => {
    scanInstalledApps().then(setInstalled);
  }, []);

  const patch = (partial: Partial<DockConfig>) => {
    onUpdate({ ...config, dock: { ...dock, ...partial } });
  };

  const addApp = (name: string, path: string) => {
    if (!name.trim() || !path.trim()) return;
    const item: DockAppItem = {
      id: `app-${Date.now()}`,
      name: name.trim(),
      path: path.trim(),
      iconKey: "app",
      accent: "#38bdf8",
      kind: "app",
    };
    patch({ pinnedApps: [...dock.pinnedApps, item] });
  };

  const removeApp = (id: string) => {
    patch({ pinnedApps: dock.pinnedApps.filter((a) => a.id !== id) });
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between glass-card p-4 rounded-2xl">
        <div>
          <h3 className="text-base font-semibold">macOS 风格 Dock 栏与启动台</h3>
          <p className="text-xs text-slate-400 mt-0.5">
            支持图标抛物线放大、运行指示灯，快捷键 Alt+Space 呼出全屏启动台
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => toggleLaunchpad()}
            className="px-3 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-medium flex items-center gap-1.5"
          >
            <Rocket size={14} className="text-indigo-300" />
            测试启动台
          </button>
          <button
            type="button"
            onClick={() => patch({ enabled: !dock.enabled })}
            className={`px-4 py-2 rounded-xl text-xs font-semibold transition ${
              dock.enabled
                ? "bg-indigo-500 text-white"
                : "bg-white/10 text-slate-300"
            }`}
          >
            {dock.enabled ? "已启用" : "已关闭"}
          </button>
        </div>
      </div>

      {/* Layout & Appearance */}
      <div className="glass-card p-4 rounded-2xl space-y-4">
        <div className="flex items-center justify-between text-xs">
          <span className="text-slate-300">停靠位置</span>
          <div className="flex gap-2">
            {(["bottom", "left", "right"] as const).map((pos) => (
              <button
                key={pos}
                type="button"
                onClick={() => patch({ position: pos })}
                className={`px-3 py-1.5 rounded-lg border transition ${
                  dock.position === pos
                    ? "bg-indigo-500 border-indigo-400 text-white"
                    : "border-white/10 text-slate-300 hover:bg-white/10"
                }`}
              >
                {pos === "bottom" ? "底部" : pos === "left" ? "左侧" : "右侧"}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-3 gap-4 text-xs">
          <label className="space-y-1.5">
            <div className="flex justify-between text-slate-300">
              <span>图标大小</span>
              <span>{dock.iconSize}px</span>
            </div>
            <input
              type="range"
              min={36}
              max={68}
              value={dock.iconSize}
              onChange={(e) => patch({ iconSize: Number(e.target.value) })}
              className="w-full accent-indigo-500"
            />
          </label>
          <label className="space-y-1.5">
            <div className="flex justify-between text-slate-300">
              <span>悬停放大倍数</span>
              <span>{dock.magnification.toFixed(2)}×</span>
            </div>
            <input
              type="range"
              min={1.0}
              max={2.0}
              step={0.05}
              value={dock.magnification}
              onChange={(e) => patch({ magnification: Number(e.target.value) })}
              className="w-full accent-indigo-500"
            />
          </label>
          <label className="space-y-1.5">
            <div className="flex justify-between text-slate-300">
              <span>玻璃透明度</span>
              <span>{Math.round(dock.glassOpacity * 100)}%</span>
            </div>
            <input
              type="range"
              min={0.2}
              max={0.95}
              step={0.05}
              value={dock.glassOpacity}
              onChange={(e) => patch({ glassOpacity: Number(e.target.value) })}
              className="w-full accent-indigo-500"
            />
          </label>
        </div>
      </div>

      {/* Pinned Apps */}
      <div className="glass-card p-4 rounded-2xl space-y-3">
        <div className="text-xs font-semibold text-slate-300">已固定应用</div>
        <div className="grid grid-cols-2 gap-2">
          {dock.pinnedApps.map((item) => (
            <div
              key={item.id}
              className="flex items-center justify-between px-3 py-2 rounded-xl bg-white/[0.04] border border-white/10 text-xs"
            >
              <div className="min-w-0">
                <div className="font-medium truncate">{item.name}</div>
                <div className="text-[11px] text-slate-400 truncate">{item.path}</div>
              </div>
              <button
                type="button"
                onClick={() => removeApp(item.id)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-white/10"
              >
                <Trash2 size={14} />
              </button>
            </div>
          ))}
        </div>

        {/* Custom App Add */}
        <div className="pt-3 border-t border-white/10 flex gap-2">
          <input
            value={customName}
            onChange={(e) => setCustomName(e.target.value)}
            placeholder="应用名称"
            className="w-36 px-3 py-1.5 rounded-lg bg-black/30 border border-white/10 text-xs"
          />
          <input
            value={customPath}
            onChange={(e) => setCustomPath(e.target.value)}
            placeholder="可执行文件路径 / URL (如 notepad.exe)"
            className="flex-1 px-3 py-1.5 rounded-lg bg-black/30 border border-white/10 text-xs"
          />
          <button
            type="button"
            onClick={() => {
              addApp(customName, customPath);
              setCustomName("");
              setCustomPath("");
            }}
            className="px-3 py-1.5 rounded-lg bg-indigo-500 hover:bg-indigo-400 text-xs font-medium flex items-center gap-1"
          >
            <Plus size={14} /> 添加
          </button>
        </div>

        {/* Quick add from scanned Start Menu */}
        {installed.length > 0 && (
          <div className="pt-2">
            <div className="text-[11px] text-slate-400 mb-2">
              从系统开始菜单快速添加：
            </div>
            <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto">
              {installed.slice(0, 18).map((app) => (
                <button
                  key={app.path}
                  type="button"
                  onClick={() => addApp(app.name, app.path)}
                  className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-indigo-500/25 border border-white/10 text-[11px] text-slate-200"
                >
                  + {app.name}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
