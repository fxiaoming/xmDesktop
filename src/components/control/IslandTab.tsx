import { Sparkles } from "lucide-react";
import type { AppConfig, IslandConfig } from "../../types/config";
import { emitIslandToast } from "../../lib/tauriBridge";

interface Props {
  config: AppConfig;
  onUpdate: (next: AppConfig) => void;
}

export function IslandTab({ config, onUpdate }: Props) {
  const island = config.island;

  const patch = (partial: Partial<IslandConfig>) => {
    onUpdate({ ...config, island: { ...island, ...partial } });
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between glass-card p-4 rounded-2xl">
        <div>
          <h3 className="text-base font-semibold">灵动岛与 WASAPI 音频律动</h3>
          <p className="text-xs text-slate-400 mt-0.5">
            通过 WinRT SMTC 读取系统播放曲目，并采集 WASAPI 实时系统音频峰值绘制频谱
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => emitIslandToast("AuraDesk 通知", "灵动岛实时通信测试成功")}
            className="px-3 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-medium flex items-center gap-1.5"
          >
            <Sparkles size={14} className="text-cyan-300" />
            发送测试通知
          </button>
          <button
            type="button"
            onClick={() => patch({ enabled: !island.enabled })}
            className={`px-4 py-2 rounded-xl text-xs font-semibold transition ${
              island.enabled
                ? "bg-indigo-500 text-white"
                : "bg-white/10 text-slate-300"
            }`}
          >
            {island.enabled ? "已启用" : "已关闭"}
          </button>
        </div>
      </div>

      <div className="glass-card p-4 rounded-2xl space-y-4 text-xs">
        <div className="flex items-center justify-between">
          <span className="text-slate-300">灵动岛材质主题</span>
          <div className="flex gap-2">
            {(["obsidian", "frost", "neon"] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => patch({ theme: t })}
                className={`px-3 py-1.5 rounded-lg border ${
                  island.theme === t
                    ? "bg-indigo-500 border-indigo-400 text-white"
                    : "border-white/10 text-slate-300 hover:bg-white/10"
                }`}
              >
                {t === "obsidian" ? "黑曜石" : t === "frost" ? "磨砂玻璃" : "霓虹光环"}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between">
          <span className="text-slate-300">频谱可视化样式</span>
          <div className="flex gap-2">
            {(["bars", "wave", "ring"] as const).map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => patch({ visualizerStyle: v })}
                className={`px-3 py-1.5 rounded-lg border ${
                  island.visualizerStyle === v
                    ? "bg-indigo-500 border-indigo-400 text-white"
                    : "border-white/10 text-slate-300 hover:bg-white/10"
                }`}
              >
                {v === "bars" ? "柱状频谱" : v === "wave" ? "渐变波浪" : "脉冲圆环"}
              </button>
            ))}
          </div>
        </div>

        <label className="block space-y-1.5">
          <div className="flex justify-between text-slate-300">
            <span>胶囊基准宽度</span>
            <span>{island.width}px</span>
          </div>
          <input
            type="range"
            min={260}
            max={460}
            step={10}
            value={island.width}
            onChange={(e) => patch({ width: Number(e.target.value) })}
            className="w-full accent-indigo-500"
          />
        </label>

        <div className="pt-2 border-t border-white/10 space-y-2.5">
          <label className="flex items-center justify-between cursor-pointer">
            <span className="text-slate-300">显示实时时间</span>
            <input
              type="checkbox"
              checked={island.showClock}
              onChange={(e) => patch({ showClock: e.target.checked })}
              className="accent-indigo-500 w-4 h-4"
            />
          </label>
          <label className="flex items-center justify-between cursor-pointer">
            <span className="text-slate-300">同步 SMTC 媒体播放信息</span>
            <input
              type="checkbox"
              checked={island.showMedia}
              onChange={(e) => patch({ showMedia: e.target.checked })}
              className="accent-indigo-500 w-4 h-4"
            />
          </label>
        </div>
      </div>
    </div>
  );
}
