# 上下文地图

本仓库包含两个限界上下文：

| 上下文 | 位置 | 说明 |
|---|---|---|
| 手机端（ALmusic Android） | `src/`、`android/` | 基于 MusicFree 的 React Native 0.76.5 Android App：四套主题、本地 AI、插件引擎。领域文档待建（懒创建）。 |
| 桌面端（ALmusic Desktop） | `desktop/` | Tauri 2 + WebView2 桌面播放器（原生 HTML/CSS/JS 前端），复用手机端数据与设计语言。领域模型见 `desktop/CONTEXT.md`。 |

跨上下文规则：

- 共享核心（`src/core`）只依赖平台适配接口，不直接 import `react-native*` / `expo-*` / `@/native`（见 `docs/adr/0003-same-repo-adapter-layer.md`）。
- 手机端与桌面端共用一个 git 仓库、一条版本线。