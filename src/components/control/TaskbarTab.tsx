import type { AppConfig, TaskbarConfig } from "../../types/config";

interface Props {
  config: AppConfig;
  onUpdate: (next: AppConfig) => void;
}

const STYLES: { id: TaskbarConfig["style"]; name: string; desc: string }[] = [
  { id: "default", name: "系统默认", desc: "恢复 Windows 原始任务栏外观" },
  { id: "clear", name: "完全透明", desc: "移除背景与磨砂，纯享动态壁纸" },
  { id: "blur", name: "高斯模糊", desc: "经典 Win10/11 柔和背景模糊" },
  { id: "acrylic", name: "亚克力 (Acrylic)", desc: "高质感半透明亚克力纹理" },
  { id: "opaque", name: "纯色着色", desc: "不透明自定义色调背景" },
];

export function TaskbarTab({ config, onUpdate }: Props) {
  const tb = config.taskbar;

  const patch = (partial: Partial<TaskbarConfig>) => {
    onUpdate({ ...config, taskbar: { ...tb, ...partial } });
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between glass-card p-4 rounded-2xl">
        <div>
          <h3 className="text-base font-semibold">任务栏美化 (SetWindowCompositionAttribute)</h3>
          <p className="text-xs text-slate-400 mt-0.5">
            动态修改主副屏任务栏 Shell_TrayWnd 材质，退出程序时自动还原系统状态
          </p>
        </div>
        <button
          type="button"
          onClick={() => patch({ enabled: !tb.enabled })}
          className={`px-4 py-2 rounded-xl text-xs font-semibold transition ${
            tb.enabled
              ? "bg-indigo-500 text-white"
              : "bg-white/10 text-slate-300"
          }`}
        >
          {tb.enabled ? "已启用" : "已关闭"}
        </button>
      </div>

      <div className="grid grid-cols-2 gap-3">
        {STYLES.map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={() => patch({ style: s.id })}
            className={`p-3.5 rounded-2xl border text-left transition ${
              tb.style === s.id
                ? "bg-indigo-500/20 border-indigo-400 text-white"
                : "glass-card border-white/10 text-slate-300 hover:bg-white/10"
            }`}
          >
            <div className="text-sm font-medium">{s.name}</div>
            <div className="text-[11px] text-slate-400 mt-0.5">{s.desc}</div>
          </button>
        ))}
      </div>

      <div className="glass-card p-4 rounded-2xl space-y-4 text-xs">
        <div className="flex items-center justify-between">
          <span className="text-slate-300">背景色调 (RRGGBBAA 十六进制)</span>
          <div className="flex items-center gap-2">
            <input
              type="color"
              value={tb.tintColor.slice(0, 7)}
              onChange={(e) =>
                patch({ tintColor: `${e.target.value}${tb.tintColor.slice(7) || "88"}` })
              }
              className="w-8 h-7 rounded bg-transparent border-0 cursor-pointer"
            />
            <input
              value={tb.tintColor}
              onChange={(e) => patch({ tintColor: e.target.value })}
              className="w-28 px-2.5 py-1 rounded-lg bg-black/30 border border-white/10 font-mono"
            />
          </div>
        </div>

        <label className="flex items-center justify-between cursor-pointer pt-2 border-t border-white/10">
          <div>
            <div className="text-slate-200">最大化窗口时自动切换任务栏样式</div>
            <div className="text-[11px] text-slate-400">
              桌面状态保持透明，当有窗口最大化时切换为亚克力或纯色以保证文字清晰
            </div>
          </div>
          <input
            type="checkbox"
            checked={tb.dynamicOnMaximize}
            onChange={(e) => patch({ dynamicOnMaximize: e.target.checked })}
            className="accent-indigo-500 w-4 h-4"
          />
        </label>

        {tb.dynamicOnMaximize && (
          <div className="flex items-center justify-between">
            <span className="text-slate-300">最大化时切换为</span>
            <select
              value={tb.maximizedStyle}
              onChange={(e) =>
                patch({
                  maximizedStyle: e.target.value as TaskbarConfig["maximizedStyle"],
                })
              }
              className="px-3 py-1.5 rounded-lg bg-slate-900 border border-white/15"
            >
              <option value="acrylic">亚克力 (Acrylic)</option>
              <option value="blur">高斯模糊 (Blur)</option>
              <option value="opaque">纯色不透明 (Opaque)</option>
            </select>
          </div>
        )}
      </div>
    </div>
  );
}
