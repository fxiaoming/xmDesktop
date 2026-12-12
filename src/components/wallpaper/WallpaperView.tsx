import { useEffect, useRef, useState } from "react";
import type { WallpaperConfig } from "../../types/config";
import {
  getCurrentWindowRect,
  getCursorPosition,
  isTauriEnv,
  resolveLocalMediaSrc,
} from "../../lib/tauriBridge";

interface WallpaperViewProps {
  config: WallpaperConfig;
}

export function WallpaperView({ config }: WallpaperViewProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [offset, setOffset] = useState({ x: 0, y: 0 });

  useEffect(() => {
    if (!config.parallax) {
      setOffset({ x: 0, y: 0 });
      return;
    }

    if (!isTauriEnv()) {
      const onMove = (e: MouseEvent) => {
        const nx = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 18;
        const ny = (e.clientY / Math.max(1, window.innerHeight) - 0.5) * 18;
        setOffset({ x: -nx, y: -ny });
      };
      window.addEventListener("mousemove", onMove);
      return () => window.removeEventListener("mousemove", onMove);
    }

    // 壁纸窗口在桌面图标之下，收不到 mousemove，只能轮询全局光标位置。
    let alive = true;
    const tick = async () => {
      try {
        const [cx, cy] = await getCursorPosition();
        const rect = await getCurrentWindowRect();
        if (!alive || rect.width <= 0 || rect.height <= 0) return;
        const nx = (cx - rect.x) / rect.width - 0.5;
        const ny = (cy - rect.y) / rect.height - 0.5;
        setOffset({ x: -nx * 18, y: -ny * 18 });
      } catch {
        // 忽略偶发的 IPC 失败
      }
    };
    const timer = window.setInterval(tick, 90);
    tick();
    return () => {
      alive = false;
      window.clearInterval(timer);
    };
  }, [config.parallax]);

  useEffect(() => {
    if (config.mode !== "shader") return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let raf = 0;
    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const onResize = () => {
      if (!canvas) return;
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };
    window.addEventListener("resize", onResize);

    const stars = Array.from({ length: 140 }, () => ({
      x: Math.random(),
      y: Math.random(),
      z: 0.2 + Math.random() * 0.8,
      r: 0.6 + Math.random() * 1.8,
    }));

    const start = performance.now();
    const draw = (now: number) => {
      const t = (now - start) / 1000;

      if (config.shaderPreset === "aurora") {
        const bg = ctx.createLinearGradient(0, 0, width, height);
        bg.addColorStop(0, "#050816");
        bg.addColorStop(0.5, "#0b132b");
        bg.addColorStop(1, "#090d1e");
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, width, height);

        const blobs = [
          { cx: 0.25 + Math.sin(t * 0.35) * 0.14, cy: 0.35 + Math.cos(t * 0.28) * 0.12, r: 0.45, color: "rgba(99, 102, 241, 0.38)" },
          { cx: 0.72 + Math.cos(t * 0.31) * 0.14, cy: 0.3 + Math.sin(t * 0.24) * 0.14, r: 0.48, color: "rgba(14, 165, 233, 0.32)" },
          { cx: 0.5 + Math.sin(t * 0.21) * 0.18, cy: 0.72 + Math.cos(t * 0.29) * 0.1, r: 0.46, color: "rgba(168, 85, 247, 0.28)" },
          { cx: 0.38 + Math.cos(t * 0.42) * 0.12, cy: 0.55 + Math.sin(t * 0.33) * 0.12, r: 0.35, color: "rgba(16, 185, 129, 0.2)" },
        ];
        ctx.globalCompositeOperation = "screen";
        for (const b of blobs) {
          const gx = b.cx * width;
          const gy = b.cy * height;
          const rad = b.r * Math.max(width, height);
          const grad = ctx.createRadialGradient(gx, gy, 0, gx, gy, rad);
          grad.addColorStop(0, b.color);
          grad.addColorStop(1, "rgba(0,0,0,0)");
          ctx.fillStyle = grad;
          ctx.fillRect(0, 0, width, height);
        }
        ctx.globalCompositeOperation = "source-over";
      } else if (config.shaderPreset === "starfield") {
        ctx.fillStyle = "#030712";
        ctx.fillRect(0, 0, width, height);

        const glow = ctx.createRadialGradient(
          width * 0.5,
          height * 0.5,
          10,
          width * 0.5,
          height * 0.5,
          Math.max(width, height) * 0.65
        );
        glow.addColorStop(0, "rgba(56, 189, 248, 0.14)");
        glow.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = glow;
        ctx.fillRect(0, 0, width, height);

        for (const s of stars) {
          const sx = ((s.x + t * 0.015 * s.z) % 1) * width;
          const sy = ((s.y + t * 0.005 * s.z) % 1) * height;
          const twinkle = 0.45 + 0.55 * Math.sin(t * 2.5 + s.x * 20);
          ctx.fillStyle = `rgba(224, 242, 254, ${twinkle * s.z})`;
          ctx.beginPath();
          ctx.arc(sx, sy, s.r * s.z, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (config.shaderPreset === "neongrid") {
        const bg = ctx.createLinearGradient(0, 0, 0, height);
        bg.addColorStop(0, "#090418");
        bg.addColorStop(0.55, "#1a0b2e");
        bg.addColorStop(1, "#050711");
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, width, height);

        const horizon = height * 0.54;
        const sunGrad = ctx.createLinearGradient(0, horizon - 140, 0, horizon + 10);
        sunGrad.addColorStop(0, "#fb7185");
        sunGrad.addColorStop(1, "#a855f7");
        ctx.fillStyle = sunGrad;
        ctx.beginPath();
        ctx.arc(width * 0.5, horizon - 35, Math.min(width, height) * 0.14, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = "rgba(56, 189, 248, 0.35)";
        ctx.lineWidth = 1;
        for (let i = -14; i <= 14; i++) {
          ctx.beginPath();
          ctx.moveTo(width * 0.5 + i * 28, horizon);
          ctx.lineTo(width * 0.5 + i * 165, height);
          ctx.stroke();
        }
        for (let j = 0; j < 14; j++) {
          const p = ((j / 14 + (t * 0.22) % (1 / 14)) % 1);
          const y = horizon + Math.pow(p, 2.1) * (height - horizon);
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.lineTo(width, y);
          ctx.stroke();
        }
      } else {
        // fluid waves
        ctx.fillStyle = "#060b16";
        ctx.fillRect(0, 0, width, height);
        for (let wave = 0; wave < 4; wave++) {
          ctx.beginPath();
          ctx.moveTo(0, height);
          for (let x = 0; x <= width; x += 24) {
            const y =
              height * (0.42 + wave * 0.11) +
              Math.sin(x * 0.004 + t * (0.7 + wave * 0.2) + wave) * 48 +
              Math.cos(x * 0.009 - t * 0.4) * 24;
            ctx.lineTo(x, y);
          }
          ctx.lineTo(width, height);
          ctx.closePath();
          const colors = [
            "rgba(99, 102, 241, 0.24)",
            "rgba(56, 189, 248, 0.20)",
            "rgba(168, 85, 247, 0.18)",
            "rgba(15, 23, 42, 0.72)",
          ];
          ctx.fillStyle = colors[wave];
          ctx.fill();
        }
      }

      raf = requestAnimationFrame(draw);
    };

    raf = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", onResize);
    };
  }, [config.mode, config.shaderPreset]);

  const mediaSrc = resolveLocalMediaSrc(config.sourcePath);
  const filterStyle = {
    filter: config.blur > 0 ? `blur(${config.blur}px)` : undefined,
    transform: config.parallax
      ? `scale(1.04) translate3d(${offset.x}px, ${offset.y}px, 0)`
      : undefined,
    transition: "transform 0.18s ease-out",
  };

  return (
    <div className="relative w-full h-full overflow-hidden bg-slate-950 select-none">
      {config.mode === "shader" && (
        <canvas
          ref={canvasRef}
          className="w-full h-full block"
          style={filterStyle}
        />
      )}

      {config.mode === "video" && mediaSrc && (
        <video
          src={mediaSrc}
          autoPlay
          loop
          muted={config.volume <= 0.01}
          playsInline
          className="w-full h-full object-cover"
          style={filterStyle}
          ref={(el) => {
            if (el) el.volume = Math.min(1, Math.max(0, config.volume));
          }}
        />
      )}

      {config.mode === "image" && mediaSrc && (
        <img
          src={mediaSrc}
          alt="Wallpaper"
          className="w-full h-full object-cover"
          style={filterStyle}
        />
      )}

      {config.mode === "web" && config.webUrl && (
        <iframe
          src={config.webUrl}
          title="Web Wallpaper"
          className="w-full h-full border-0"
          style={filterStyle}
        />
      )}

      {(config.mode === "video" || config.mode === "image") && !mediaSrc && (
        <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-slate-950 via-indigo-950 to-slate-900 text-slate-400 text-sm">
          请在控制中心选择本地壁纸文件
        </div>
      )}

      {config.dim > 0 && (
        <div
          className="absolute inset-0 pointer-events-none bg-black"
          style={{ opacity: Math.min(0.85, Math.max(0, config.dim)) }}
        />
      )}
    </div>
  );
}
