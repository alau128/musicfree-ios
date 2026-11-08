# ALmusic — Claude Code 交接说明

基于 maotoumao/MusicFree（React Native 0.76.5，AGPL-3.0）二次开发的 Android 音乐 App。
当前版本 **0.8.7 / versionCode 400031**，四套独家主题：Cupertino Records / After Hours Orbit / AL Cinema / 纸本唱片店。

## 接手第一步

先完整阅读 **`PROJECT_SUMMARY_2026-11-07.md`**（工程根目录，70KB 全景文档：架构、代码地图、Phase 1→18.16 编年史、待办、风险）。
设计稿在 `design/themes/*.html`（四套主题 + 启动页），保真度对比脚本在 `tmp/fidelity/`。

## 三条不可违背的产品规则

1. **不要死按钮**：任何按钮/开关/入口必须有真实行为；没功能就删掉或隐藏。
2. **「一比一还原」是字面要求**：主题要落完整布局、材质、排版，不能只换色板。
3. **本地优先 / 0 流量**：AI 推荐不依赖云端；模型、更新、授权不得强制联网。

## 当前优先级

1. **P0 已完成并真机回归**：纸本播放器 RN 浮层点击穿透。层级已统一收口到 `src/constants/layers.ts`（迷你播放器 30 / WebView 宿主 40 / Panel 41 / Dialog 42 / Portal·Toast 43）；2026-11-08 在 OnePlus PHB110 验证音质/倍速/更多/队列/歌词面板均不穿透，遮罩与关闭正常。
2. **0.8.7 / 400031 已构建并装机**（2026-11-08 16:32，49,610,537 B，sha256 `0e16b917…`）；PHB110 真机回归通过：四主题切换、纸本播放器、AI 日推生成/重新生成/首页即时刷新、AI 聊天本地回复；logcat 无 FATAL。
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

- Git HEAD `ff16326`（0.7.8）；**Phase 17.2→18.16 全部改动仍未提交**，工作区才是最新状态。接手后建议先提交基线。
- `src/core/license/` 在 `.gitignore` 中（含混淆密钥），**不要推送到任何公开仓库**；`.ai-train/` 下的密钥/token 同样严禁外传。
- 线上更新清单仍是 0.7.8，本地是 0.8.7，别把线上当最新版。