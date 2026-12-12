# AuraDesk

参考 [HloongDev/Lumedesktop](https://github.com/HloongDev/Lumedesktop) 理念打造的模块化 **Windows 桌面定制与美化套件**，基于 **Tauri 2 + Rust (Win32 / WinRT / WASAPI) + React + TypeScript + Tailwind CSS** 构建。

## 核心功能模块

1. **壁纸引擎 (`WorkerW` 底层注入)**
   - 通过 Win32 `Progman` / `WorkerW`（兼容 Windows 10 与 Windows 11 24H2+）将渲染层嵌入桌面图标后方
   - 支持内置高帧率着色器（极光流影、深空星海、霓虹落日、流体波纹）、本地视频（MP4/WebM）、高清图片及交互式网页壁纸
   - 支持模糊度、暗角遮罩、鼠标视差及多显示器选择

2. **macOS 风格 Dock 栏与启动台 (`Launchpad`)**
   - 图标悬停抛物线放大、运行指示灯、点击弹跳动画、底部/左侧/右侧停靠
   - 自动扫描 Windows 开始菜单快捷方式，支持全局快捷键 `Alt + Space` 呼出全屏启动台搜索启动

3. **灵动岛与音频律动 (`Dynamic Island`)**
   - 集成 Windows WinRT `SMTC` (`GlobalSystemMediaTransportControlsSessionManager`)，同步播放曲目、歌手、封面及播放/暂停/切歌控制
   - 通过 Windows Core Audio `WASAPI` (`IAudioMeterInformation`) 采集实时系统音频峰值，支持柱状/波浪/脉冲圆环可视化与专注番茄钟

4. **任务栏美化 (`Taskbar Studio`)**
   - 调用 `SetWindowCompositionAttribute` 动态修改 `Shell_TrayWnd` 与副屏 `Shell_SecondaryTrayWnd` 材质（全透明、高斯模糊、亚克力、纯色着色）
   - 支持检测前台窗口最大化状态自动切换样式，程序退出时自动还原系统默认任务栏

5. **桌面小组件与桌面收纳盒 (`Widgets & Organizer`)**
   - 独立透明桌面层窗口：数字时钟、桌面日历、待办清单、系统资源监控 (`sysinfo`)、媒体卡片、磨砂便签
   - 桌面收纳盒（Fences 风格）：映射桌面或任意本地目录，支持按文件夹/应用/文档/图片分类过滤、折叠与双击启动

---

## 本地开发与预览（macOS / Windows 通用）

```bash
npm install
npm run dev
```

在 macOS 或普通浏览器中运行 `npm run dev` 后，点击左侧栏的 **「实时桌面效果预览」**，即可直接体验动态壁纸、灵动岛、小组件、收纳盒、Dock 栏与启动台的交互效果；在 Windows 上运行 `npm run tauri dev` 则会激活全部 Win32 / WinRT 原生桌面能力。

## 通过 GitHub Actions 自动打包 Windows 安装包

仓库已配置 [`.github/workflows/build-windows.yml`](.github/workflows/build-windows.yml)：

1. 将本仓库推送到 GitHub（`main` 或 `master` 分支）。
2. 打开仓库的 **Actions -> Build Windows Installer**，等待 `windows-latest` 构建完成，即可在 **Artifacts** 中下载 `auradesk-windows-installer`（包含 NSIS `.exe` 安装程序、`.msi` 安装包以及便携版 `auradesk.exe`）。
3. 如需自动创建 GitHub Release，只需打 tag 并推送：
   ```bash
   git tag v0.1.0
   git push origin v0.1.0
   ```
