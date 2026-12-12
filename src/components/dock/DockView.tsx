import { useEffect, useState } from "react";
import type { DockAppItem, DockConfig } from "../../types/config";
import { launchAppTarget, listRunningApps } from "../../lib/tauriBridge";
import { AppIcon } from "../shared/AppIcon";

interface DockViewProps {
  config: DockConfig;
  previewMode?: boolean;
  onOpenLaunchpadPreview?: () => void;
}

export function DockView({
  config,
  previewMode = false,
  onOpenLaunchpadPreview,
}: DockViewProps) {
  const [pointerPos, setPointerPos] = useState<number | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [bouncingId, setBouncingId] = useState<string | null>(null);
  const [runningApps, setRunningApps] = useState<string[]>([]);

  const isVertical = config.position === "left" || config.position === "right";
  const baseSize = config.iconSize;
  const maxScale = config.magnification;

  useEffect(() => {
    let alive = true;
    const tick = async () => {
      const apps = await listRunningApps();
      if (alive) setRunningApps(apps);
    };
    tick();
    const timer = window.setInterval(tick, 4000);
    return () => {
      alive = false;
      window.clearInterval(timer);
    };
  }, []);

  const isItemRunning = (item: DockAppItem) => {
    if (item.kind !== "app") return false;
    const base = item.path.split(/[\\/]/).pop()?.toLowerCase() ?? "";
    if (!base) return false;
    const target = base.endsWith(".exe") ? base : `${base}.exe`;
    return runningApps.includes(target) || runningApps.includes(base);
  };

  const handleLaunch = async (item: DockAppItem) => {
    setBouncingId(item.id);
    window.setTimeout(() => setBouncingId(null), 550);
    if (previewMode && item.path === "internal:launchpad" && onOpenLaunchpadPreview) {
      onOpenLaunchpadPreview();
      return;
    }
    await launchAppTarget(item.path);
  };

  const getScale = (index: number) => {
    if (pointerPos === null) return 1;
    const dist = Math.abs(pointerPos - index);
    if (dist > 2.2) return 1;
    const factor = Math.cos((dist / 2.2) * (Math.PI / 2));
    return 1 + (maxScale - 1) * Math.max(0, factor);
  };

  return (
    <div
      className={`w-full h-full flex ${
        isVertical
          ? "flex-col items-center justify-center"
          : "items-end justify-center pb-3"
      } select-none bg-transparent`}
    >
      <div
        onMouseLeave={() => {
          setPointerPos(null);
          setHoveredId(null);
        }}
        className={`flex ${
          isVertical ? "flex-col py-3 px-2.5" : "flex-row px-3.5 py-2.5"
        } items-center gap-2.5 rounded-2xl border border-white/15 shadow-2xl transition-all duration-200`}
        style={{
          backgroundColor: `rgba(15, 23, 42, ${config.glassOpacity})`,
          backdropFilter: "blur(24px) saturate(180%)",
        }}
      >
        {config.pinnedApps.map((item, idx) => {
          const scale = getScale(idx);
          const dim = Math.round(baseSize * scale);
          const isRunning = isItemRunning(item);
          const isHovered = hoveredId === item.id;
          const isBouncing = bouncingId === item.id;

          return (
            <div
              key={item.id}
              className="relative flex flex-col items-center justify-center"
              onMouseEnter={() => {
                setPointerPos(idx);
                setHoveredId(item.id);
              }}
              onMouseMove={() => setPointerPos(idx)}
            >
              {isHovered && !isVertical && (
                <div className="absolute -top-10 px-2.5 py-1 rounded-lg bg-slate-900/90 border border-white/15 text-xs text-white whitespace-nowrap shadow-lg pointer-events-none">
                  {item.name}
                </div>
              )}

              <button
                type="button"
                onClick={() => handleLaunch(item)}
                style={{
                  width: dim,
                  height: dim,
                  background: `linear-gradient(145deg, ${item.accent}dd, ${item.accent}66)`,
                }}
                className={`rounded-2xl flex items-center justify-center text-white shadow-lg border border-white/20 transition-all duration-150 ease-out cursor-pointer hover:brightness-110 active:scale-95 ${
                  isBouncing ? "-translate-y-3" : ""
                }`}
                title={item.name}
              >
                <AppIcon iconKey={item.iconKey} size={Math.round(dim * 0.5)} />
              </button>

              {config.showRunningDots && (
                <span
                  className={`mt-1 h-1 w-1 rounded-full transition-opacity ${
                    isRunning ? "bg-sky-300 opacity-100" : "opacity-0"
                  }`}
                />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
