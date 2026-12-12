import { useEffect, useState } from "react";
import { Film, Globe, Image as ImageIcon, Monitor, Sparkles } from "lucide-react";
import type { AppConfig, MonitorInfo, WallpaperConfig } from "../../types/config";
import {
  getMonitors,
  pickFile,
  subscribeWallpaperStatus,
} from "../../lib/tauriBridge";

interface Props {
  config: AppConfig;
  onUpdate: (next: AppConfig) => void;
}

const SHADERS: { id: WallpaperConfig["shaderPreset"]; name: string; desc: string }[] = [
  { id: "aurora", name: "极光流影", desc: "动态混合极光光晕" },
  { id: "starfield", name: "深空星海", desc: "微光闪烁星空漂移" },
  { id: "neongrid", name: "霓虹落日", desc: "赛博朋克透视网格" },
  { id: "fluid", name: "流体波纹", desc: "低功耗深海层叠波浪" },
];

export function WallpaperTab({ config, onUpdate }: Props) {
  const [monitors, setMonitors] = useState<MonitorInfo[]>([]);
  const [status, setStatus] = useState<{ ok: boolean; message: string } | null>(
    null
  );
  const wp = config.wallpaper;

  useEffect(() => {
    getMonitors().then(setMonitors);
    return subscribeWallpaperStatus(setStatus);
  }, []);

  const patch = (partial: Partial<WallpaperConfig>) => {
    onUpdate({ ...config, wallpaper: { ...wp, ...partial } });
  };

  const handlePickMedia = async (kind: "video" | "image") => {
    const filters =
      kind === "video"
        ? [{ name: "视频文件", extensions: ["mp4", "webm", "mov", "mkv"] }]
        : [{ name: "图片文件", extensions: ["png", "jpg", "jpeg", "webp", "gif"] }];
    const file = await pickFile(filters);
    if (file) {
      patch({ mode: kind, sourcePath: file, enabled: true });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between glass-card p-4 rounded-2xl">
        <div>
          <h3 className="text-base font-semibold">壁纸引擎 (WorkerW 底层注入)</h3>
          <p className="text-xs text-slate-400 mt-0.5">
            在 Windows 桌面图标底层渲染动态着色器、MP4 视频或交互式网页
          </p>
          {status && (
            <p
              className={`text-[11px] mt-1.5 ${
                status.ok ? "text-emerald-300" : "text-rose-300"
              }`}
            >
              {status.message}
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={() => patch({ enabled: !wp.enabled })}
          className={`px-4 py-2 rounded-xl text-xs font-semibold transition ${
            wp.enabled
              ? "bg-indigo-500 text-white"
              : "bg-white/10 text-slate-300 hover:bg-white/15"
          }`}
        >
          {wp.enabled ? "已启用" : "已关闭"}
        </button>
      </div>

      {/* Mode Selector */}
      <div className="grid grid-cols-4 gap-3">
        {[
          { id: "shader" as const, label: "内置着色器", icon: Sparkles },
          { id: "video" as const, label: "动态视频", icon: Film },
          { id: "image" as const, label: "高清图片", icon: ImageIcon },
          { id: "web" as const, label: "网页壁纸", icon: Globe },
        ].map((item) => {
          const Icon = item.icon;
          const active = wp.mode === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => patch({ mode: item.id })}
              className={`p-3.5 rounded-2xl border text-left transition ${
                active
                  ? "bg-indigo-500/20 border-indigo-400 text-white"
                  : "glass-card border-white/10 text-slate-300 hover:bg-white/10"
              }`}
            >
              <Icon size={18} className={active ? "text-indigo-300" : "text-slate-400"} />
              <div className="mt-2 text-xs font-medium">{item.label}</div>
            </button>
          );
        })}
      </div>

      {wp.mode === "shader" && (
        <div className="glass-card p-4 rounded-2xl space-y-3">
          <div className="text-xs font-semibold text-slate-300">选择内置动态着色器</div>
          <div className="grid grid-cols-2 gap-3">
            {SHADERS.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => patch({ shaderPreset: s.id })}
                className={`p-3 rounded-xl border text-left transition ${
                  wp.shaderPreset === s.id
                    ? "border-indigo-400 bg-indigo-500/20"
                    : "border-white/10 bg-white/[0.03] hover:bg-white/[0.07]"
                }`}
              >
                <div className="text-sm font-medium">{s.name}</div>
                <div className="text-[11px] text-slate-400 mt-0.5">{s.desc}</div>
              </button>
            ))}
          </div>
        </div>
      )}

      {(wp.mode === "video" || wp.mode === "image") && (
        <div className="glass-card p-4 rounded-2xl space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-300">
              {wp.mode === "video" ? "本地视频路径 (.mp4 / .webm)" : "本地图片路径"}
            </span>
            <button
              type="button"
              onClick={() => handlePickMedia(wp.mode === "video" ? "video" : "image")}
              className="px-3 py-1.5 rounded-lg bg-indigo-500 hover:bg-indigo-400 text-xs font-medium text-white"
            >
              选择文件
            </button>
          </div>
          <input
            value={wp.sourcePath}
            onChange={(e) => patch({ sourcePath: e.target.value })}
            placeholder="输入本地文件路径或直接点击右上角选择..."
            className="w-full px-3 py-2 rounded-xl bg-black/30 border border-white/10 text-xs text-slate-200 focus:outline-none focus:border-indigo-400"
          />
        </div>
      )}

      {wp.mode === "web" && (
        <div className="glass-card p-4 rounded-2xl space-y-2">
          <div className="text-xs font-semibold text-slate-300">交互式网页 URL</div>
          <input
            value={wp.webUrl}
            onChange={(e) => patch({ webUrl: e.target.value })}
            placeholder="https://example.com/shader-wallpaper"
            className="w-full px-3 py-2 rounded-xl bg-black/30 border border-white/10 text-xs text-slate-200 focus:outline-none focus:border-indigo-400"
          />
        </div>
      )}

      {/* Visual Parameters */}
      <div className="glass-card p-4 rounded-2xl space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <label className="space-y-1.5 text-xs">
            <div className="flex justify-between text-slate-300">
              <span>模糊度</span>
              <span>{wp.blur}px</span>
            </div>
            <input
              type="range"
              min={0}
              max={24}
              step={1}
              value={wp.blur}
              onChange={(e) => patch({ blur: Number(e.target.value) })}
              className="w-full accent-indigo-500"
            />
          </label>

          <label className="space-y-1.5 text-xs">
            <div className="flex justify-between text-slate-300">
              <span>暗角遮罩</span>
              <span>{Math.round(wp.dim * 100)}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={0.8}
              step={0.02}
              value={wp.dim}
              onChange={(e) => patch({ dim: Number(e.target.value) })}
              className="w-full accent-indigo-500"
            />
          </label>
        </div>

        <div className="flex items-center justify-between pt-2 border-t border-white/10">
          <div className="flex items-center gap-2 text-xs text-slate-300">
            <Monitor size={15} className="text-sky-400" />
            <span>目标显示器</span>
          </div>
          <select
            value={wp.monitorIndex}
            onChange={(e) => patch({ monitorIndex: Number(e.target.value) })}
            className="px-3 py-1.5 rounded-lg bg-slate-900 border border-white/15 text-xs"
          >
            {monitors.map((m) => (
              <option key={m.index} value={m.index}>
                #{m.index + 1} {m.name} ({m.width}×{m.height})
              </option>
            ))}
          </select>
        </div>

        <label className="flex items-center justify-between text-xs cursor-pointer">
          <span className="text-slate-300">鼠标视差微动 (Parallax)</span>
          <input
            type="checkbox"
            checked={wp.parallax}
            onChange={(e) => patch({ parallax: e.target.checked })}
            className="accent-indigo-500 w-4 h-4"
          />
        </label>
      </div>
    </div>
  );
}
