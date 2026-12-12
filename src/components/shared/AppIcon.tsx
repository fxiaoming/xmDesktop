import {
  Code2,
  Folder,
  Globe,
  LayoutGrid,
  Music,
  Settings,
  Sparkles,
  Terminal,
  FileText,
  AppWindow,
} from "lucide-react";

interface AppIconProps {
  iconKey: string;
  size?: number;
  className?: string;
}

export function AppIcon({ iconKey, size = 24, className = "" }: AppIconProps) {
  switch (iconKey) {
    case "layout-grid":
      return <LayoutGrid size={size} className={className} />;
    case "folder":
      return <Folder size={size} className={className} />;
    case "globe":
      return <Globe size={size} className={className} />;
    case "terminal":
      return <Terminal size={size} className={className} />;
    case "code-2":
      return <Code2 size={size} className={className} />;
    case "sparkles":
      return <Sparkles size={size} className={className} />;
    case "music":
      return <Music size={size} className={className} />;
    case "settings":
      return <Settings size={size} className={className} />;
    case "file":
      return <FileText size={size} className={className} />;
    default:
      return <AppWindow size={size} className={className} />;
  }
}
