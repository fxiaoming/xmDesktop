import { useEffect, useMemo, useState } from "react";
import type { AppConfig } from "./types/config";
import {
  DEFAULT_CONFIG,
  getConfig,
  subscribeConfigUpdates,
  updateConfig,
} from "./lib/tauriBridge";
import { ControlCenter } from "./components/control/ControlCenter";
import { WallpaperView } from "./components/wallpaper/WallpaperView";
import { DockView } from "./components/dock/DockView";
import { LaunchpadView } from "./components/dock/LaunchpadView";
import { IslandView } from "./components/island/IslandView";
import { WidgetView } from "./components/widgets/WidgetView";
import { OrganizerView } from "./components/organizer/OrganizerView";

export function App() {
  const [config, setConfig] = useState<AppConfig>(DEFAULT_CONFIG);
  const [loaded, setLoaded] = useState(false);

  const params = useMemo(() => new URLSearchParams(window.location.search), []);
  const windowKind = params.get("window") || "control";
  const targetId = params.get("id") || "";

  useEffect(() => {
    getConfig().then((cfg) => {
      setConfig(cfg);
      setLoaded(true);
    });
    return subscribeConfigUpdates((next) => {
      setConfig(next);
    });
  }, []);

  const handleUpdate = async (next: AppConfig) => {
    setConfig(next);
    await updateConfig(next);
  };

  if (!loaded && windowKind === "control") {
    return (
      <div className="w-full h-full bg-slate-950 flex items-center justify-center text-slate-400 text-sm">
        正在加载 AuraDesk 引擎...
      </div>
    );
  }

  switch (windowKind) {
    case "wallpaper":
      return <WallpaperView config={config.wallpaper} />;
    case "dock":
      return <DockView config={config.dock} />;
    case "launchpad":
      return <LaunchpadView pinnedApps={config.dock.pinnedApps} />;
    case "island":
      return <IslandView config={config.island} />;
    case "widget": {
      const widget = config.widgets.find((w) => w.id === targetId);
      if (!widget) return null;
      return <WidgetView widget={widget} fullConfig={config} />;
    }
    case "organizer": {
      const box = config.organizers.find((b) => b.id === targetId);
      if (!box) return null;
      return <OrganizerView boxConfig={box} fullConfig={config} />;
    }
    default:
      return <ControlCenter config={config} onUpdate={handleUpdate} />;
  }
}

export default App;
