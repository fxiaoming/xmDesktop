import { useEffect, useMemo, useState } from "react";
import { Search, X } from "lucide-react";
import type { DockAppItem, InstalledApp } from "../../types/config";
import {
  closeCurrentWindow,
  launchAppTarget,
  scanInstalledApps,
} from "../../lib/tauriBridge";
import { AppIcon } from "../shared/AppIcon";

interface LaunchpadViewProps {
  pinnedApps: DockAppItem[];
  onPreviewClose?: () => void;
}

const ACCENTS = [
  "#6366f1",
  "#38bdf8",
  "#10b981",
  "#f472b6",
  "#f59e0b",
  "#a855f7",
];

export function LaunchpadView({ pinnedApps, onPreviewClose }: LaunchpadViewProps) {
  const [query, setQuery] = useState("");
  const [installed, setInstalled] = useState<InstalledApp[]>([]);

  useEffect(() => {
    scanInstalledApps().then(setInstalled);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (onPreviewClose) onPreviewClose();
        else closeCurrentWindow();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onPreviewClose]);

  const combined = useMemo(() => {
    const pinnedEntries = pinnedApps
      .filter((p) => p.path !== "internal:launchpad")
      .map((p) => ({
        name: p.name,
        path: p.path,
        category: "已固定",
        iconKey: p.iconKey,
        accent: p.accent,
      }));
    const seen = new Set(pinnedEntries.map((i) => i.name.toLowerCase()));
    const scanned = installed
      .filter((a) => !seen.has(a.name.toLowerCase()))
      .map((a, idx) => ({
        name: a.name,
        path: a.path,
        category: a.category,
        iconKey: "app",
        accent: ACCENTS[idx % ACCENTS.length],
      }));
    const all = [...pinnedEntries, ...scanned];
    const q = query.trim().toLowerCase();
    if (!q) return all;
    return all.filter(
      (i) =>
        i.name.toLowerCase().includes(q) ||
        i.category.toLowerCase().includes(q)
    );
  }, [pinnedApps, installed, query]);

  const handleClose = () => {
    if (onPreviewClose) onPreviewClose();
    else closeCurrentWindow();
  };

  const handleOpen = async (path: string) => {
    await launchAppTarget(path);
    handleClose();
  };

  return (
    <div
      onClick={handleClose}
      className="w-full h-full bg-slate-950/75 backdrop-blur-3xl flex flex-col items-center pt-16 px-8 select-none"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-4xl flex flex-col items-center gap-8"
      >
        <div className="w-full max-w-md relative">
          <Search
            size={18}
            className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
          />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="搜索已安装的 Windows 应用、快捷方式..."
            className="w-full pl-11 pr-10 py-3 rounded-2xl bg-white/10 border border-white/15 text-sm text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-400/60"
          />
          <button
            type="button"
            onClick={handleClose}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
          >
            <X size={16} />
          </button>
        </div>

        <div className="w-full max-h-[70vh] overflow-y-auto grid grid-cols-4 sm:grid-cols-6 gap-6 p-2">
          {combined.map((item) => (
            <button
              key={`${item.name}-${item.path}`}
              type="button"
              onClick={() => handleOpen(item.path)}
              className="group flex flex-col items-center gap-2.5 p-3 rounded-2xl hover:bg-white/10 transition cursor-pointer"
            >
              <div
                className="w-16 h-16 rounded-2xl flex items-center justify-center text-white shadow-xl border border-white/20 group-hover:scale-105 transition"
                style={{
                  background: `linear-gradient(145deg, ${item.accent}dd, ${item.accent}55)`,
                }}
              >
                <AppIcon iconKey={item.iconKey} size={30} />
              </div>
              <span className="text-xs text-slate-200 text-center line-clamp-2 leading-tight">
                {item.name}
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
