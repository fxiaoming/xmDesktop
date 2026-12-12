import { useEffect, useState } from "react";
import {
  CheckSquare,
  Cpu,
  GripHorizontal,
  Lock,
  Pause,
  Play,
  Plus,
  SkipForward,
  Square,
  Trash2,
  Unlock,
  X,
} from "lucide-react";
import type {
  AppConfig,
  MediaState,
  SystemTelemetry,
  WidgetInstance,
} from "../../types/config";
import {
  controlMedia,
  onWindowMoved,
  saveCurrentWindowBounds,
  startWindowDragging,
  subscribeMediaState,
  subscribeTelemetry,
  updateConfig,
} from "../../lib/tauriBridge";

interface WidgetViewProps {
  widget: WidgetInstance;
  fullConfig: AppConfig;
  previewMode?: boolean;
}

interface TodoItem {
  id: string;
  text: string;
  done: boolean;
}

export function WidgetView({
  widget,
  fullConfig,
  previewMode = false,
}: WidgetViewProps) {
  const [now, setNow] = useState(() => new Date());
  const [telemetry, setTelemetry] = useState<SystemTelemetry | null>(null);
  const [media, setMedia] = useState<MediaState | null>(null);
  const [todoInput, setTodoInput] = useState("");
  const [noteText, setNoteText] = useState(
    (widget.data?.text as string) || "在此记录桌面备忘、灵感或快捷指令..."
  );

  useEffect(() => {
    const t = window.setInterval(() => setNow(new Date()), 1000);
    const unsubTel =
      widget.kind === "sysmon" ? subscribeTelemetry(setTelemetry) : () => {};
    const unsubMedia =
      widget.kind === "media" ? subscribeMediaState(setMedia) : () => {};
    return () => {
      window.clearInterval(t);
      unsubTel();
      unsubMedia();
    };
  }, [widget.kind]);

  const mutateWidget = async (patch: Partial<WidgetInstance>) => {
    const next: AppConfig = {
      ...fullConfig,
      widgets: fullConfig.widgets.map((w) =>
        w.id === widget.id ? { ...w, ...patch } : w
      ),
    };
    await updateConfig(next);
  };

  const handleDragStart = async () => {
    if (widget.locked || previewMode) return;
    await startWindowDragging();
  };

  // 拖动结束后再落盘，不再依赖固定 350ms 的猜测时序。
  useEffect(() => {
    if (previewMode) return;
    let unlisten: (() => void) | undefined;
    let timer = 0;
    onWindowMoved(() => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        saveCurrentWindowBounds("widget", widget.id);
      }, 420);
    }).then((fn) => {
      unlisten = fn;
    });
    return () => {
      window.clearTimeout(timer);
      if (unlisten) unlisten();
    };
  }, [previewMode, widget.id]);

  const todos: TodoItem[] = Array.isArray(widget.data?.items)
    ? (widget.data.items as TodoItem[])
    : [];

  const toggleTodo = (id: string) => {
    const items = todos.map((t) =>
      t.id === id ? { ...t, done: !t.done } : t
    );
    mutateWidget({ data: { ...widget.data, items } });
  };

  const addTodo = () => {
    const text = todoInput.trim();
    if (!text) return;
    const items = [...todos, { id: String(Date.now()), text, done: false }];
    setTodoInput("");
    mutateWidget({ data: { ...widget.data, items } });
  };

  const removeTodo = (id: string) => {
    const items = todos.filter((t) => t.id !== id);
    mutateWidget({ data: { ...widget.data, items } });
  };

  return (
    <div
      style={{ opacity: widget.opacity }}
      className="group w-full h-full rounded-2xl glass-panel text-slate-100 flex flex-col overflow-hidden shadow-2xl select-none"
    >
      {/* Hover Header Toolbar */}
      <div
        onMouseDown={handleDragStart}
        className={`flex items-center justify-between px-3 py-1.5 border-b border-white/10 bg-white/[0.03] ${
          widget.locked ? "cursor-default" : "cursor-grab active:cursor-grabbing"
        }`}
      >
        <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-300">
          <GripHorizontal size={13} className="text-slate-400" />
          <span>{widget.title}</span>
        </div>
        <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
          <button
            type="button"
            onClick={() => mutateWidget({ locked: !widget.locked })}
            className="p-1 rounded hover:bg-white/10 text-slate-300"
            title={widget.locked ? "解锁拖拽" : "锁定位置"}
          >
            {widget.locked ? <Lock size={12} /> : <Unlock size={12} />}
          </button>
          <button
            type="button"
            onClick={() => mutateWidget({ enabled: false })}
            className="p-1 rounded hover:bg-rose-500/30 text-slate-300 hover:text-rose-200"
            title="隐藏组件"
          >
            <X size={12} />
          </button>
        </div>
      </div>

      {/* Widget Content */}
      <div className="flex-1 p-3.5 overflow-y-auto">
        {widget.kind === "clock" && (
          <div className="h-full flex flex-col justify-center">
            <div className="text-4xl font-bold tracking-tight tabular-nums bg-gradient-to-r from-white via-sky-100 to-indigo-200 bg-clip-text text-transparent">
              {now.toLocaleTimeString("zh-CN", {
                hour: "2-digit",
                minute: "2-digit",
                second: widget.data?.showSeconds === false ? undefined : "2-digit",
                hour12: false,
              })}
            </div>
            <div className="mt-1.5 text-xs text-slate-300">
              {now.toLocaleDateString("zh-CN", {
                year: "numeric",
                month: "long",
                day: "numeric",
                weekday: "long",
              })}
            </div>
          </div>
        )}

        {widget.kind === "calendar" && (
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs font-semibold text-indigo-300">
              <span>
                {now.getFullYear()} 年 {now.getMonth() + 1} 月
              </span>
              <span>第 {Math.ceil(now.getDate() / 7)} 周</span>
            </div>
            <div className="grid grid-cols-7 gap-1 text-center text-[10px] text-slate-400">
              {["一", "二", "三", "四", "五", "六", "日"].map((d) => (
                <span key={d}>{d}</span>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-1 text-center text-[11px]">
              {Array.from({ length: 28 }, (_, i) => i + 1).map((day) => (
                <span
                  key={day}
                  className={`py-1 rounded-md ${
                    day === now.getDate()
                      ? "bg-indigo-500 text-white font-bold"
                      : "text-slate-300 hover:bg-white/10"
                  }`}
                >
                  {day}
                </span>
              ))}
            </div>
          </div>
        )}

        {widget.kind === "sysmon" && (
          <div className="space-y-2.5 text-xs">
            <div>
              <div className="flex justify-between mb-1">
                <span className="text-slate-300 flex items-center gap-1">
                  <Cpu size={12} className="text-sky-400" /> CPU 占用
                </span>
                <span className="tabular-nums font-semibold">
                  {Math.round(telemetry?.cpuUsage ?? 0)}%
                </span>
              </div>
              <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-sky-400 to-indigo-500 transition-all duration-300"
                  style={{ width: `${Math.min(100, telemetry?.cpuUsage ?? 0)}%` }}
                />
              </div>
            </div>

            <div>
              <div className="flex justify-between mb-1">
                <span className="text-slate-300">内存使用</span>
                <span className="tabular-nums font-semibold">
                  {(telemetry?.memUsedGb ?? 0).toFixed(1)} /{" "}
                  {(telemetry?.memTotalGb ?? 0).toFixed(0)} GB
                </span>
              </div>
              <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-emerald-400 to-cyan-400 transition-all duration-300"
                  style={{ width: `${Math.min(100, telemetry?.memPercent ?? 0)}%` }}
                />
              </div>
            </div>

            <div className="pt-1 flex justify-between text-[11px] text-slate-400">
              <span>磁盘 {Math.round(telemetry?.diskPercent ?? 0)}%</span>
              <span className="tabular-nums">
                ↓ {(telemetry?.netRxKbps ?? 0).toFixed(0)} KB/s · ↑{" "}
                {(telemetry?.netTxKbps ?? 0).toFixed(0)} KB/s
              </span>
            </div>
          </div>
        )}

        {widget.kind === "todo" && (
          <div className="flex flex-col h-full gap-2">
            <div className="flex gap-1.5">
              <input
                value={todoInput}
                onChange={(e) => setTodoInput(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && addTodo()}
                placeholder="添加待办事项..."
                className="flex-1 px-2.5 py-1 rounded-lg bg-white/10 border border-white/10 text-xs focus:outline-none focus:border-indigo-400"
              />
              <button
                type="button"
                onClick={addTodo}
                className="p-1.5 rounded-lg bg-indigo-500 hover:bg-indigo-400 text-white"
              >
                <Plus size={13} />
              </button>
            </div>
            <div className="flex-1 space-y-1.5 overflow-y-auto">
              {todos.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-2 px-2 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-xs"
                >
                  <button
                    type="button"
                    onClick={() => toggleTodo(item.id)}
                    className="flex items-center gap-2 text-left flex-1 min-w-0"
                  >
                    {item.done ? (
                      <CheckSquare size={14} className="text-emerald-400 shrink-0" />
                    ) : (
                      <Square size={14} className="text-slate-400 shrink-0" />
                    )}
                    <span
                      className={`truncate ${
                        item.done ? "line-through text-slate-400" : "text-slate-100"
                      }`}
                    >
                      {item.text}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => removeTodo(item.id)}
                    className="text-slate-400 hover:text-rose-400"
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {widget.kind === "media" && (
          <div className="h-full flex items-center justify-between gap-3">
            <div className="min-w-0 flex-1">
              <div className="text-sm font-semibold truncate">
                {media?.active ? media.title : "暂无媒体播放"}
              </div>
              <div className="text-xs text-slate-400 truncate mt-0.5">
                {media?.active ? media.artist || media.sourceApp : "支持 SMTC 媒体同步"}
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => controlMedia("toggle")}
                className="p-2 rounded-full bg-indigo-500 hover:bg-indigo-400 text-white"
              >
                {media?.isPlaying ? <Pause size={14} /> : <Play size={14} />}
              </button>
              <button
                type="button"
                onClick={() => controlMedia("next")}
                className="p-2 rounded-full bg-white/10 hover:bg-white/20 text-white"
              >
                <SkipForward size={14} />
              </button>
            </div>
          </div>
        )}

        {widget.kind === "note" && (
          <textarea
            value={noteText}
            onChange={(e) => setNoteText(e.target.value)}
            onBlur={() => mutateWidget({ data: { ...widget.data, text: noteText } })}
            className="w-full h-full bg-transparent resize-none text-xs leading-relaxed text-slate-200 focus:outline-none"
          />
        )}
      </div>
    </div>
  );
}
