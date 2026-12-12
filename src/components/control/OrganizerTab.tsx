import { FolderOpen, Plus, Trash2 } from "lucide-react";
import type { AppConfig, OrganizerBox } from "../../types/config";
import { pickFolder } from "../../lib/tauriBridge";

interface Props {
  config: AppConfig;
  onUpdate: (next: AppConfig) => void;
}

export function OrganizerTab({ config, onUpdate }: Props) {
  const addBox = async () => {
    const folder = (await pickFolder()) || "";
    const box: OrganizerBox = {
      id: `org-${Date.now()}`,
      title: folder ? folder.split(/[/\\]/).pop() || "文件夹收纳" : "新建收纳盒",
      folderPath: folder,
      filter: "all",
      enabled: true,
      collapsed: false,
      x: 840,
      y: 80 + config.organizers.length * 40,
      width: 320,
      height: 360,
      opacity: 0.85,
    };
    onUpdate({ ...config, organizers: [...config.organizers, box] });
  };

  const patchBox = (id: string, patch: Partial<OrganizerBox>) => {
    onUpdate({
      ...config,
      organizers: config.organizers.map((b) =>
        b.id === id ? { ...b, ...patch } : b
      ),
    });
  };

  const removeBox = (id: string) => {
    onUpdate({
      ...config,
      organizers: config.organizers.filter((b) => b.id !== id),
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between glass-card p-4 rounded-2xl">
        <div>
          <h3 className="text-base font-semibold">桌面图标收纳盒 (Fences 风格)</h3>
          <p className="text-xs text-slate-400 mt-0.5">
            将桌面或任意目录映射为可折叠、可按类型筛选的透明磨砂收纳格，双击即可打开文件
          </p>
        </div>
        <button
          type="button"
          onClick={addBox}
          className="px-4 py-2 rounded-xl bg-indigo-500 hover:bg-indigo-400 text-xs font-semibold text-white flex items-center gap-1.5"
        >
          <Plus size={14} /> 新建收纳盒
        </button>
      </div>

      <div className="space-y-3">
        {config.organizers.map((box) => (
          <div key={box.id} className="glass-card p-4 rounded-2xl space-y-3 text-xs">
            <div className="flex items-center justify-between gap-3">
              <input
                value={box.title}
                onChange={(e) => patchBox(box.id, { title: e.target.value })}
                className="font-semibold text-sm bg-transparent border-b border-white/10 focus:border-indigo-400 focus:outline-none pb-0.5"
              />
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => patchBox(box.id, { enabled: !box.enabled })}
                  className={`px-3 py-1.5 rounded-lg font-medium ${
                    box.enabled
                      ? "bg-indigo-500 text-white"
                      : "bg-white/10 text-slate-300"
                  }`}
                >
                  {box.enabled ? "显示中" : "已隐藏"}
                </button>
                <button
                  type="button"
                  onClick={() => removeBox(box.id)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-white/10"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <input
                value={box.folderPath}
                onChange={(e) => patchBox(box.id, { folderPath: e.target.value })}
                placeholder="默认读取系统桌面路径，可填写任意本地目录..."
                className="flex-1 px-3 py-1.5 rounded-lg bg-black/30 border border-white/10"
              />
              <button
                type="button"
                onClick={async () => {
                  const dir = await pickFolder();
                  if (dir) patchBox(box.id, { folderPath: dir });
                }}
                className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 flex items-center gap-1"
              >
                <FolderOpen size={13} /> 浏览
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
