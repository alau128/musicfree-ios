# 0002 技术栈：Windows-only + Electron + React + TypeScript

- 状态：已接受
- 日期：2026-12-03

## 背景

候选方案：Electron、Tauri、react-native-windows、PWA。核心约束：插件引擎是 JS，需要无 CORS 的网络访问；用户只有 Windows 环境；桌面不复用手机主题代码。

## 决策

- 平台：仅 Windows（不承诺 macOS / Linux）。
- 框架：Electron + React + TypeScript，新写桌面 UI。
- 播放器：Electron 侧适配器（HTMLAudio，后续可替换 mpv）。
- 复用：纯 TS 共享核心；不复用 RN 原生模块。

## 后果

- 安装包约 120–180MB，内存占用偏高——可接受。
- 插件引擎在 Node 环境运行，axios / cheerio 原生可用，无 CORS 问题。
- 托盘、媒体键、自动更新等桌面集成的生态最成熟。