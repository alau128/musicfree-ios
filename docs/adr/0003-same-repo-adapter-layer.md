# 0003 代码组织：同仓库 + 适配层契约

- 状态：已接受
- 日期：2026-12-03

## 背景

共享核心 `src/core` 共 35 个文件，其中 15 个直接依赖 RN/原生模块（MMKV、RNFS、device-info、track-player、mp3Util）。候选方案：裸 shim、适配层契约、pnpm workspace 抽包、独立仓库复制。

## 决策

- 桌面端代码放在同仓库 `desktop/`。
- 先做适配层：把 15 个耦合文件收敛到约 6 类平台接口（存储、文件系统、设备信息、播放器、原生工具、路由/日志），共享核心只依赖接口。
- ESLint `no-restricted-imports` 禁止 `src/core` 直接 import `react-native*` / `expo-*` / `@/native`。
- 暂不抽 `packages/core`；待桌面端稳定、接口收敛后再评估晋升。

## 后果

- 前期多花 1–2 天机械改造。
- 平台差异在编译期暴露，而非运行期。
- 避免两套构建系统的隐式契约与行为漂移；未来抽包是低风险搬迁。