import { useEffect, useState } from "react";
import {
  Disc3,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  Timer,
  Volume2,
} from "lucide-react";
import type { IslandConfig, MediaState, SystemTelemetry } from "../../types/config";
import {
  controlMedia,
  subscribeMediaState,
  subscribeTelemetry,
} from "../../lib/tauriBridge";

interface IslandViewProps {
  config: IslandConfig;
}

export function IslandView({ config }: IslandViewProps) {
  const [expanded, setExpanded] = useState(false);
  const [media, setMedia] = useState<MediaState>({
    active: false,
    title: "",
    artist: "",
    album: "",
    isPlaying: false,
    thumbnailBase64: null,
    sourceApp: "",
  });
  const [telemetry, setTelemetry] = useState<SystemTelemetry | null>(null);
  const [now, setNow] = useState(() => new Date());
  const [pomodoroSec, setPomodoroSec] = useState(0);
  const [pomodoroRunning, setPomodoroRunning] = useState(false);
  const [toast, setToast] = useState<{ title: string; detail: string } | null>(null);

  useEffect(() => {
    const unsubMedia = subscribeMediaState((m) => setMedia(m));
    const unsubTel = subscribeTelemetry((t) => setTelemetry(t));
    const clockTimer = window.setInterval(() => setNow(new Date()), 1000);
    const onToast = (e: Event) => {
      const detail = (e as CustomEvent<{ title: string; detail: string }>).detail;
      setToast(detail);
      setExpanded(true);
      window.setTimeout(() => setToast(null), 3500);
    };
    window.addEventListener("auradesk:toast", onToast);
    return () => {
      unsubMedia();
      unsubTel();
      window.clearInterval(clockTimer);
      window.removeEventListener("auradesk:toast", onToast);
    };
  }, []);

  useEffect(() => {
    if (!pomodoroRunning) return;
    const t = window.setInterval(() => {
      setPomodoroSec((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => window.clearInterval(t);
  }, [pomodoroRunning]);

  const bands = telemetry?.audioBands ?? Array.from({ length: 16 }, () => 0.12);
  const timeStr = now.toLocaleTimeString("zh-CN", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });

  const themeClass =
    config.theme === "frost"
      ? "bg-slate-900/65 backdrop-blur-2xl border-white/20"
      : config.theme === "neon"
      ? "bg-slate-950/90 border-indigo-400/40 shadow-[0_0_24px_rgba(99,102,241,0.35)]"
      : "bg-black/92 border-white/12";

  const pillWidth = expanded ? Math.max(360, config.width + 40) : Math.min(280, config.width - 40);

  return (
    <div className="w-full h-full flex items-start justify-center pt-1 select-none bg-transparent">
      <div
        onMouseEnter={() => setExpanded(true)}
        onMouseLeave={() => setExpanded(false)}
        style={{ width: pillWidth }}
        className={`rounded-[26px] border text-white shadow-2xl transition-all duration-300 ease-out overflow-hidden ${themeClass} ${
          expanded ? "px-4 py-3.5" : "px-3.5 py-2"
        }`}
      >
        {/* Compact Top Row */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            {media.thumbnailBase64 ? (
              <img
                src={media.thumbnailBase64}
                alt="Cover"
                className="w-6 h-6 rounded-full object-cover shrink-0 border border-white/15"
              />
            ) : (
              <div
                className={`w-6 h-6 rounded-full bg-gradient-to-tr from-indigo-500 to-cyan-400 flex items-center justify-center shrink-0 ${
                  media.isPlaying ? "animate-spin" : ""
                }`}
                style={{ animationDuration: "5s" }}
              >
                <Disc3 size={13} />
              </div>
            )}
            <div className="min-w-0">
              <div className="text-xs font-medium truncate">
                {toast
                  ? toast.title
                  : config.showMedia && media.active
                  ? media.title
                  : "AuraDesk 灵动岛"}
              </div>
              {expanded && (
                <div className="text-[11px] text-slate-400 truncate">
                  {toast
                    ? toast.detail
                    : media.active
                    ? media.artist || media.sourceApp
                    : `CPU ${Math.round(telemetry?.cpuUsage ?? 0)}% · RAM ${Math.round(
                        telemetry?.memPercent ?? 0
                      )}%`}
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {/* Compact spectrum indicator */}
            {config.visualizerStyle === "ring" ? (
              <div
                className="w-5 h-5 rounded-full border-2 border-cyan-400/80 transition-transform"
                style={{
                  transform: `scale(${0.8 + (telemetry?.audioPeak ?? 0) * 0.45})`,
                }}
              />
            ) : (
              <div className="flex items-end gap-[2px] h-4">
                {bands.slice(0, 6).map((b, i) => (
                  <span
                    key={i}
                    className="w-[2.5px] rounded-full bg-gradient-to-t from-indigo-400 to-cyan-300 transition-all duration-150"
                    style={{ height: `${Math.max(20, b * 100)}%` }}
                  />
                ))}
              </div>
            )}

            {config.showClock && (
              <span className="text-xs font-semibold tabular-nums text-slate-200">
                {timeStr}
              </span>
            )}
          </div>
        </div>

        {/* Expanded Section */}
        {expanded && (
          <div className="mt-3 pt-3 border-t border-white/10 space-y-2.5">
            {/* Full 16-band Audio Visualizer */}
            <div className="flex items-end justify-between gap-1 h-7 px-1">
              {bands.map((b, idx) => (
                <div
                  key={idx}
                  className="flex-1 rounded-full bg-gradient-to-t from-indigo-500 via-sky-400 to-emerald-300 transition-all duration-150"
                  style={{
                    height: `${Math.max(12, b * 100)}%`,
                    opacity: config.visualizerStyle === "wave" ? 0.55 + b * 0.45 : 0.9,
                  }}
                />
              ))}
            </div>

            {/* Media & Focus Timer Controls */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => controlMedia("prev")}
                  className="p-1.5 rounded-full hover:bg-white/10 text-slate-300 hover:text-white transition"
                  title="上一首"
                >
                  <SkipBack size={14} />
                </button>
                <button
                  type="button"
                  onClick={() => controlMedia("toggle")}
                  className="p-1.5 rounded-full bg-white text-slate-950 hover:bg-slate-200 transition"
                  title="播放/暂停"
                >
                  {media.isPlaying ? <Pause size={14} /> : <Play size={14} />}
                </button>
                <button
                  type="button"
                  onClick={() => controlMedia("next")}
                  className="p-1.5 rounded-full hover:bg-white/10 text-slate-300 hover:text-white transition"
                  title="下一首"
                >
                  <SkipForward size={14} />
                </button>
              </div>

              <div className="flex items-center gap-2 text-[11px] text-slate-300">
                <span className="flex items-center gap-1 text-slate-400">
                  <Volume2 size={12} />
                  {Math.round((telemetry?.audioPeak ?? 0) * 100)}%
                </span>
                <button
                  type="button"
                  onClick={() => {
                    if (pomodoroSec === 0) setPomodoroSec(25 * 60);
                    setPomodoroRunning((v) => !v);
                  }}
                  className="flex items-center gap-1 px-2 py-1 rounded-full bg-white/10 hover:bg-white/15 transition"
                >
                  <Timer size={12} className="text-amber-300" />
                  <span className="tabular-nums">
                    {pomodoroSec > 0
                      ? `${String(Math.floor(pomodoroSec / 60)).padStart(2, "0")}:${String(
                          pomodoroSec % 60
                        ).padStart(2, "0")}`
                      : "25m 专注"}
                  </span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
