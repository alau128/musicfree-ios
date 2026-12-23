# ALmusic — Claude Code 交接说明

基于 maotoumao/MusicFree（React Native 0.76.5，AGPL-3.0）二次开发的 Android 音乐 App。
当前版本 **0.8.9 / versionCode 400033**，四套独家主题：Cupertino Records / After Hours Orbit / AL Cinema / 纸本唱片店。0.8.8 为安全修复版（插件沙箱移出 `global.mmkv`、授权码改 Ed25519）；0.8.9 为 P2 播放修复版（403 音源换源重试、AI 歌曲回退、启动恢复）。

## 接手第一步

先完整阅读 **`PROJECT_SUMMARY_2026-11-07.md`**（工程根目录，70KB 全景文档：架构、代码地图、Phase 1→18.16 编年史、待办、风险）。
设计稿在 `design/themes/*.html`（四套主题 + 启动页），保真度对比脚本在 `tmp/fidelity/`。

## 三条不可违背的产品规则

1. **不要死按钮**：任何按钮/开关/入口必须有真实行为；没功能就删掉或隐藏。
2. **「一比一还原」是字面要求**：主题要落完整布局、材质、排版，不能只换色板。
3. **本地优先 / 0 流量**：AI 推荐不依赖云端；模型、更新、授权不得强制联网。

## 当前优先级

1. **P0 已完成并真机回归**：纸本播放器 RN 浮层点击穿透。层级已统一收口到 `src/constants/layers.ts`（迷你播放器 30 / WebView 宿主 40 / Panel 41 / Dialog 42 / Portal·Toast 43）；2026-11-08 在 OnePlus PHB110 验证音质/倍速/更多/队列/歌词面板均不穿透，遮罩与关闭正常。
2. **0.8.9 / 400033 已构建并装机**（2026-12-01 00:50，49,630,869 B，sha256 `A07789E5…4D9A6`）；0.8.9 修复 P2：403 音源按音质换源重试、AI 歌曲核验失败保留原始推荐、启动恢复 async 化；2026-12-02 在 PHB110 真机验证三项全部通过（换源为受控死链测试）。0.8.8 为安全版（插件 `global.mmkv` 与授权码 Ed25519），0.8.7 的 PHB110 回归记录见 PROJECT_SUMMARY。
3. P1/P2 见总结文档 §8.2。

## 构建

```powershell
$env:JAVA_HOME="C:\Program Files\Eclipse Adoptium\jdk-17.0.19.10-hotspot"
$env:ANDROID_HOME="C:\Android"
$env:Path="$env:JAVA_HOME\bin;C:\Android\platform-tools;$env:Path"
cd C:\MusicFree\android
./gradlew assembleRelease -PreactNativeArchitectures=arm64-v8a
```

- APK：`android\app\build\outputs\apk\release\app-arm64-v8a-release.apk`
- 真机：OnePlus PHB110（Android 17，adb serial `8daf48a0`）；另有 OPPO PLG110（`3B162B001DD00000`）
- 只做代码审阅/主题开发时不需要 Android SDK，直接读 `src/` 与 `design/`。

## 注意

- Git 基线 `94b74f4`（0.8.7）；0.8.8/0.8.9 的改动已提交（见最新 commit），工作区另有未跟踪截图/杂物不要入库。
- `src/core/license/` 仍在 `.gitignore` 中；现在只含 Ed25519 公钥与校验逻辑，不再含签名私钥。私钥在 `.ai-train/license/ed25519_private.hex`，**严禁外传**；生成器 APK 内嵌私钥，同样不能分享。
- 授权码生成器 APK：`C:\MusicFree\.ai-train\license\html-app\app\build\outputs\apk\release\app-release.apk`（包名 `fun.upup.licensegen`，无网络权限，内嵌私钥，禁止分享）。
- 线上更新清单仍是 0.7.8，本地是 0.8.8，别把线上当最新版。

## UI 设计门禁（2026-12-18 新增）

- UI 改动前先读 `DESIGN.md`、`src/core/themePresets.ts` 和对应主题的 `theme.ts` / `components.tsx`。当前上线主题只有 `cupertino-records`、`al-disc`、`al-pod`；`RETIRED_THEME_IDS` 中的主题不要碰。
- **Design Gate**：任何 UI 改动先产出设计 brief / 状态表 / 390×860 原型，等待用户明确确认后才能修改 `src/`。使用 `.claude/skills/al-design-gate/SKILL.md` 编排（主：`mobile-design-brief`；辅：`design-md`、`ui-states`）。
- **Visual Gate**：必须用真机或 `tmp/fidelity/` 截图，调用 `mobile-screen-review` 只读审查，结合 `ui-states` 检查状态完整性并按 rubric 迭代，最多 3 轮；不得仅凭代码声称通过。
- 现有 skill 优先级：`react-native-design` 保留作 RN token/对比度/平台约束库；`react-native-best-practices` 管性能；`review-frontend-production` 仅用于代码/Web 审查；**`design-taste-frontend` 不用于 ALmusic 移动端 UI**。
- 调用 fluxnative skills 时把路由视为 React Navigation 6（`src/pages` / `src/core/router`），不采用 Expo Router 示例；RN 0.76.5 旧架构，不新增依赖。