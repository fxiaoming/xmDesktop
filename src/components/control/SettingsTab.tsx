import { useEffect, useState } from "react";
import { Download, RotateCcw, Upload } from "lucide-react";
import type { AppConfig } from "../../types/config";
import {
  DEFAULT_CONFIG,
  getAutostart,
  setAutostart,
} from "../../lib/tauriBridge";

interface Props {
  config: AppConfig;
  onUpdate: (next: AppConfig) => void;
}

export function SettingsTab({ config, onUpdate }: Props) {
  const [startup, setStartup] = useState(config.general.launchAtStartup);

  useEffect(() => {
    getAutostart().then(setStartup);
  }, []);

  const toggleStartup = async (val: boolean) => {
    setStartup(val);
    await setAutostart(val);
    onUpdate({
      ...config,
      general: { ...config.general, launchAtStartup: val },
    });
  };

  const exportJson = () => {
    const blob = new Blob([JSON.stringify(config, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "auradesk-profile.json";
    a.click();
    URL.revokeObjectURL(url);
  };

  const importJson = (file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as AppConfig;
        if (parsed && parsed.wallpaper && parsed.dock) {
          onUpdate(parsed);
        }
      } catch {
        // ignore invalid json
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="space-y-6 text-xs">
      <div className="glass-card p-4 rounded-2xl space-y-4">
        <h3 className="text-base font-semibold">系统集成与启动设置</h3>

        <label className="flex items-center justify-between cursor-pointer">
          <div>
            <div className="text-sm font-medium text-slate-200">Windows 开机自启动</div>
            <div className="text-[11px] text-slate-400">
              登录后自动后台启动并恢复壁纸、Dock 与任务栏样式
            </div>
          </div>
          <input
            type="checkbox"
            checked={startup}
            onChange={(e) => toggleStartup(e.target.checked)}
            className="accent-indigo-500 w-4 h-4"
          />
        </label>

        <label className="flex items-center justify-between cursor-pointer pt-3 border-t border-white/10">
          <div>
            <div className="text-sm font-medium text-slate-200">关闭主窗口时最小化到系统托盘</div>
            <div className="text-[11px] text-slate-400">
              点击托盘图标可重新打开控制中心，从托盘退出会自动还原任务栏和壁纸层
            </div>
          </div>
          <input
            type="checkbox"
            checked={config.general.minimizeToTray}
            onChange={(e) =>
              onUpdate({
                ...config,
                general: { ...config.general, minimizeToTray: e.target.checked },
              })
            }
            className="accent-indigo-500 w-4 h-4"
          />
        </label>
      </div>

      <div className="glass-card p-4 rounded-2xl space-y-3">
        <h3 className="text-sm font-semibold">配置备份与迁移</h3>
        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={exportJson}
            className="px-3.5 py-2 rounded-xl bg-indigo-500 hover:bg-indigo-400 text-white font-medium flex items-center gap-1.5"
          >
            <Download size={14} /> 导出配置 JSON
          </button>

          <label className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-slate-200 font-medium flex items-center gap-1.5 cursor-pointer">
            <Upload size={14} /> 导入配置 JSON
            <input
              type="file"
              accept="application/json"
              onChange={(e) => importJson(e.target.files?.[0])}
              className="hidden"
            />
          </label>

          <button
            type="button"
            onClick={() => onUpdate(structuredClone(DEFAULT_CONFIG))}
            className="px-3.5 py-2 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 text-rose-200 font-medium flex items-center gap-1.5"
          >
            <RotateCcw size={14} /> 恢复默认预设
          </button>
        </div>
      </div>

      <div className="glass-card p-4 rounded-2xl space-y-2 text-slate-300 leading-relaxed">
        <div className="text-sm font-semibold text-white">GitHub Actions 自动构建 Windows 安装包</div>
        <p className="text-slate-400">
          仓库已预置 <code className="text-indigo-300">.github/workflows/build-windows.yml</code>。
          将代码推送到 GitHub 后，Workflow 会在 <code className="text-indigo-300">windows-latest</code> 云端环境自动编译 Rust + Win32 原生模块与 React 前端，并产出 <code className="text-indigo-300">.exe (NSIS)</code> 与 <code className="text-indigo-300">.msi</code> 安装包。
        </p>
      </div>
    </div>
  );
}
