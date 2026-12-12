import { useCallback, useEffect, useState } from "react";
import {
  ChevronDown,
  ChevronUp,
  File,
  Folder,
  GripHorizontal,
  Image as ImageIcon,
  RefreshCw,
  X,
} from "lucide-react";
import type { AppConfig, DirectoryEntry, OrganizerBox } from "../../types/config";
import {
  launchAppTarget,
  listDirectoryEntries,
  onWindowMoved,
  saveCurrentWindowBounds,
  startWindowDragging,
  updateConfig,
} from "../../lib/tauriBridge";

interface OrganizerViewProps {
  boxConfig: OrganizerBox;
  fullConfig: AppConfig;
  previewMode?: boolean;
}

const FILTERS: { id: OrganizerBox["filter"]; label: string }[] = [
  { id: "all", label: "全部" },
  { id: "folders", label: "文件夹" },
  { id: "apps", label: "应用" },
  { id: "docs", label: "文档" },
  { id: "images", label: "图片" },
];

export function OrganizerView({
  boxConfig,
  fullConfig,
  previewMode = false,
}: OrganizerViewProps) {
  const [entries, setEntries] = useState<DirectoryEntry[]>([]);

  const reload = useCallback(() => {
    listDirectoryEntries(boxConfig.folderPath, boxConfig.filter).then(setEntries);
  }, [boxConfig.folderPath, boxConfig.filter]);

  useEffect(() => {
    reload();
  }, [reload]);

  const mutateBox = async (patch: Partial<OrganizerBox>) => {
    const next: AppConfig = {
      ...fullConfig,
      organizers: fullConfig.organizers.map((b) =>
        b.id === boxConfig.id ? { ...b, ...patch } : b
      ),
    };
    await updateConfig(next);
  };

  const handleDrag = async () => {
    if (previewMode) return;
    await startWindowDragging();
  };

  useEffect(() => {
    if (previewMode) return;
    let unlisten: (() => void) | undefined;
    let timer = 0;
    onWindowMoved(() => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        saveCurrentWindowBounds("organizer", boxConfig.id);
      }, 420);
    }).then((fn) => {
      unlisten = fn;
    });
    return () => {
      window.clearTimeout(timer);
      if (unlisten) unlisten();
    };
  }, [previewMode, boxConfig.id]);

  return (
    <div
      style={{ opacity: boxConfig.opacity }}
      className="w-full h-full rounded-2xl glass-panel text-slate-100 flex flex-col overflow-hidden shadow-2xl select-none"
    >
      {/* Title Bar */}
      <div
        onMouseDown={handleDrag}
        className="flex items-center justify-between px-3 py-2 border-b border-white/10 bg-white/[0.04] cursor-grab active:cursor-grabbing"
      >
        <div className="flex items-center gap-2 text-xs font-semibold truncate">
          <GripHorizontal size={14} className="text-slate-400 shrink-0" />
          <span className="truncate">{boxConfig.title}</span>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={reload}
            className="p-1 rounded hover:bg-white/10 text-slate-300"
            title="刷新目录"
          >
            <RefreshCw size={12} />
          </button>
          <button
            type="button"
            onClick={() => mutateBox({ collapsed: !boxConfig.collapsed })}
            className="p-1 rounded hover:bg-white/10 text-slate-300"
            title={boxConfig.collapsed ? "展开" : "收起"}
          >
            {boxConfig.collapsed ? <ChevronDown size={13} /> : <ChevronUp size={13} />}
          </button>
          <button
            type="button"
            onClick={() => mutateBox({ enabled: false })}
            className="p-1 rounded hover:bg-rose-500/30 text-slate-300"
            title="隐藏收纳盒"
          >
            <X size={12} />
          </button>
        </div>
      </div>

      {!boxConfig.collapsed && (
        <>
          {/* Filter Bar */}
          <div className="flex items-center gap-1 px-2.5 py-2 border-b border-white/10 overflow-x-auto">
            {FILTERS.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => mutateBox({ filter: f.id })}
                className={`px-2 py-0.5 rounded-md text-[11px] whitespace-nowrap transition ${
                  boxConfig.filter === f.id
                    ? "bg-indigo-500 text-white font-medium"
                    : "text-slate-300 hover:bg-white/10"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          {/* Grid Items */}
          <div className="flex-1 p-2.5 overflow-y-auto grid grid-cols-3 gap-2 content-start">
            {entries.map((entry) => (
              <button
                key={entry.path}
                type="button"
                onDoubleClick={() => launchAppTarget(entry.path)}
                title={`${entry.name}\n双击打开`}
                className="flex flex-col items-center gap-1.5 p-2 rounded-xl hover:bg-white/10 transition text-center"
              >
                {entry.isDir ? (
                  <Folder size={26} className="text-sky-400" />
                ) : ["png", "jpg", "jpeg", "webp", "gif", "svg"].includes(entry.ext) ? (
                  <ImageIcon size={24} className="text-emerald-300" />
                ) : (
                  <File size={24} className="text-indigo-300" />
                )}
                <span className="text-[11px] text-slate-200 line-clamp-2 break-all leading-tight">
                  {entry.name}
                </span>
              </button>
            ))}
            {entries.length === 0 && (
              <div className="col-span-3 py-8 text-center text-xs text-slate-400">
                当前过滤条件下无文件
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
