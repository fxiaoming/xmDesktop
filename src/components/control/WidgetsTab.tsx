import { Calendar, CheckSquare, Clock, Cpu, Music, Plus, StickyNote, Trash2 } from "lucide-react";
import type { AppConfig, WidgetInstance, WidgetKind } from "../../types/config";

interface Props {
  config: AppConfig;
  onUpdate: (next: AppConfig) => void;
}

const TEMPLATES: {
  kind: WidgetKind;
  title: string;
  w: number;
  h: number;
  icon: typeof Clock;
  data: Record<string, unknown>;
}[] = [
  { kind: "clock", title: "数字时钟", w: 300, h: 150, icon: Clock, data: { showSeconds: true } },
  { kind: "calendar", title: "桌面日历", w: 300, h: 250, icon: Calendar, data: {} },
  {
    kind: "todo",
    title: "待办清单",
    w: 290,
    h: 260,
    icon: CheckSquare,
    data: { items: [{ id: "1", text: "完成今日计划", done: false }] },
  },
  { kind: "sysmon", title: "系统监视器", w: 300, h: 196, icon: Cpu, data: {} },
  { kind: "media", title: "音乐控制卡", w: 310, h: 110, icon: Music, data: {} },
  { kind: "note", title: "磨砂便签", w: 280, h: 220, icon: StickyNote, data: { text: "记录随手笔记..." } },
];

export function WidgetsTab({ config, onUpdate }: Props) {
  const addWidget = (tpl: (typeof TEMPLATES)[number]) => {
    const idx = config.widgets.length;
    const item: WidgetInstance = {
      id: `${tpl.kind}-${Date.now()}`,
      kind: tpl.kind,
      title: tpl.title,
      enabled: true,
      x: 64 + (idx % 4) * 40,
      y: 64 + (idx % 4) * 36,
      width: tpl.w,
      height: tpl.h,
      opacity: 0.86,
      locked: false,
      alwaysOnTop: false,
      data: tpl.data,
    };
    onUpdate({ ...config, widgets: [...config.widgets, item] });
  };

  const patchWidget = (id: string, patch: Partial<WidgetInstance>) => {
    onUpdate({
      ...config,
      widgets: config.widgets.map((w) => (w.id === id ? { ...w, ...patch } : w)),
    });
  };

  const removeWidget = (id: string) => {
    onUpdate({
      ...config,
      widgets: config.widgets.filter((w) => w.id !== id),
    });
  };

  return (
    <div className="space-y-6">
      <div className="glass-card p-4 rounded-2xl">
        <h3 className="text-base font-semibold">桌面小组件中心</h3>
        <p className="text-xs text-slate-400 mt-0.5">
          每个小组件作为独立透明窗口悬浮在桌面层，支持拖拽定位、锁定防误触与置顶
        </p>

        <div className="mt-4 grid grid-cols-3 gap-2.5">
          {TEMPLATES.map((tpl) => {
            const Icon = tpl.icon;
            return (
              <button
                key={tpl.kind}
                type="button"
                onClick={() => addWidget(tpl)}
                className="flex items-center justify-between p-3 rounded-xl bg-white/[0.04] hover:bg-indigo-500/20 border border-white/10 text-xs transition"
              >
                <span className="flex items-center gap-2">
                  <Icon size={15} className="text-indigo-300" />
                  {tpl.title}
                </span>
                <Plus size={14} className="text-slate-400" />
              </button>
            );
          })}
        </div>
      </div>

      <div className="space-y-2.5">
        {config.widgets.map((w) => (
          <div
            key={w.id}
            className="glass-card p-3.5 rounded-2xl flex items-center justify-between gap-4 text-xs"
          >
            <div className="min-w-0 flex-1">
              <div className="font-semibold flex items-center gap-2">
                <span>{w.title}</span>
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-white/10 text-slate-300">
                  {w.x}, {w.y}
                </span>
              </div>
              <div className="mt-2 flex items-center gap-4 text-slate-300">
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={w.alwaysOnTop}
                    onChange={(e) =>
                      patchWidget(w.id, { alwaysOnTop: e.target.checked })
                    }
                    className="accent-indigo-500"
                  />
                  置顶显示
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={w.locked}
                    onChange={(e) => patchWidget(w.id, { locked: e.target.checked })}
                    className="accent-indigo-500"
                  />
                  锁定位置
                </label>
                <label className="flex items-center gap-2">
                  <span>透明度</span>
                  <input
                    type="range"
                    min={0.35}
                    max={1}
                    step={0.05}
                    value={w.opacity}
                    onChange={(e) =>
                      patchWidget(w.id, { opacity: Number(e.target.value) })
                    }
                    className="w-20 accent-indigo-500"
                  />
                </label>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => patchWidget(w.id, { enabled: !w.enabled })}
                className={`px-3 py-1.5 rounded-lg font-medium ${
                  w.enabled
                    ? "bg-indigo-500 text-white"
                    : "bg-white/10 text-slate-300"
                }`}
              >
                {w.enabled ? "显示中" : "已隐藏"}
              </button>
              <button
                type="button"
                onClick={() => removeWidget(w.id)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-white/10"
              >
                <Trash2 size={14} />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
