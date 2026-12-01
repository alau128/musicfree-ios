# ALmusic 项目全景与进度文档

> 文档日期：2026-11-08（2026-12-02 更新至 0.8.9）　|　工程：`C:\MusicFree`（Windows 11）
> 当前版本：**0.8.9 / versionCode 400033**
> 最新 APK：`android/app/build/outputs/apk/release/app-arm64-v8a-release.apk`
> 　49,630,869 字节　sha256 `A07789E5CCB06744B661CF58FA23FF02610032F6E70A7DAF0E3A688D1534D9A6`（2026-12-01 00:50，P2 播放修复版）
> GitHub 最后提交：`94b74f4`（0.8.7，2026-11-08）；0.8.8/0.8.9 改动已提交（见最新 commit）
> 本文件用途：把项目完整交接给桌面端 Claude Code（CC），使其无需翻阅历史会话即可继续开发。

---

## 0. 给桌面端 CC 的 5 分钟接手摘要

### 0.1 这是什么

**ALmusic** 是基于开源项目 [maotoumao/MusicFree](https://github.com/maotoumao/MusicFree)（React Native 0.76.5，AGPL-3.0）二次开发的 Android 音乐 App。核心卖点：

1. **本地 AI**：Qwen2.5-3B（QLoRA 微调）以 GGUF 形式跑在手机端（llama.rn），聊天点歌、AI 日推、无限听、歌单导语全部可离线、0 流量（音频流本身除外）。
2. **四套完整独家主题**：Cupertino Records / After Hours Orbit / AL Cinema（原 Picture Palace）/ 纸本唱片店。每套不是换色，而是 7 个主页面 + 二级页的独立布局。
3. **国产网络可用**：模型/更新走 ModelScope 直连，插件用自建网易云源，不依赖 VPN。
4. **离线授权**：Ed25519 设备绑定，一次性激活，未激活整 App 锁定。

### 0.2 现在做到哪了

- Android 端功能完整；0.8.6 曾在 OPPO Find X9 Pro / PLG110 上通过多轮真机冒烟；0.8.7 已构建；0.8.8（2026-12-01）为安全修复版并已覆盖安装 PLG110：插件沙箱移除 `global.mmkv`、授权码改 Ed25519（旧 12 位码仅对已激活设备兼容）。**0.8.9（2026-12-02）为 P2 播放修复版**：403 音源换源重试、AI 歌曲核验失败保留原始推荐、启动恢复 async 化；已装 PHB110 并真机验证三项通过。
- 四套主题全部落地；IMAX Deep Field 已在 Phase 18.9 删除，不再维护。
- 纸本播放器（WebView）已完成预加载秒开、封面飞入、无黑边、状态栏适配。
- **P0 纸本浮层点击穿透已于 2026-11-08 修复**（§8.1）：浮层 elevation 提到 41/42，并收口到 `src/constants/layers.ts`。41/42 版本曾在 OnePlus PHB110 真机验证；本次层级常量整理后尚未重新真机回归。

### 0.3 三条不可违背的产品规则（用户明确拍板）

1. **不要死按钮**：任何按钮/开关/入口必须有真实行为；没有功能就删掉或隐藏。历史上已因此删过多套主题里的假开关。
2. **「一比一还原」是字面要求**：主题必须落完整布局、材质、排版，不能只换色板。设计稿在 `design/themes/*.html`。
3. **本地优先 / 0 流量**：AI 推荐不依赖云端；云端 AI 只是可选增强；模型、更新、授权均不得强制联网。

### 0.4 第一步做什么

按优先级：

1. §8.1 的纸本浮层点击穿透已修复；下一步按 §8.2 补主题化。
2. 版本号已 bump 到 0.8.9 / 400033 并完成构建；0.8.9 已装 PHB110，P2 三项真机验证通过。
3. 继续 §8.2 的 P1/P2（设置子页主题化、panels 主题化、AI 链路边界）。
4. 不要把线上更新清单误当成最新版：线上仍是 0.7.8，本地是 0.8.9。

### 0.5 解压后的路径与首次启动

- 压缩包根目录：`MusicFree-src-2026-11-07/`。
- **工程根是包内的 `MusicFree/`**；本文档里所有 `C:\MusicFree\...` 是本机原路径，桌面端请替换成解压后的实际路径。
- 包内**不含** `node_modules/`、`android/app/build/`、模型 GGUF、`.git/`；首次需要：
  1. `cd <解压路径>/MusicFree`
  2. `npm install`（会自动执行 `patch-package` 应用两个补丁）
  3. 确认 `JAVA_HOME` / `ANDROID_HOME` 指向 JDK 17 与 Android SDK（`android/local.properties` 未打包，可用环境变量）
  4. `cd android && ./gradlew assembleRelease`
- 模型不需要随包：App 首次启动会从 ModelScope 下载；只想编译/看 UI 的话不装模型也能跑（AI 入口会被门控）。
- 桌面端如果只做代码审阅/主题开发，可以不装 Android SDK，直接读 `src/` 与 `design/`。

---

## 1. 项目概述

### 1.1 目标

做一个「只属于自己」的本地 AI 音乐 App：

- 用自然语言聊天点歌：模型理解情绪/场景 → 推荐歌曲 → 真实音源搜索 + 验源 → 直接播放/建歌单。
- 每日 AI 日推：结合收藏、播放历史、❤️/👎 反馈、常听歌手，生成 30 首可听歌单。
- 无限听：根据当前心情持续续歌，不重复、可保存。
- 完全离线可用：模型在手机本地，飞行模式下聊天/日推正常。
- 视觉上提供四套「像独立 App」的主题，而不是一套皮肤的四种配色。

### 1.2 项目沿革（一句话版）

2026-10-29 从 MusicFree 源码起步 → 10-30 打通本地推理与日推 → 10-31 完成 QLoRA 微调、iOS CI、模型在线化、应用内更新 → 11-01 品牌 ALmusic + 离线授权 + 新首页 → 11-04 起进入「主题化」阶段，四套主题逐屏落地 → 11-06 完成 AL Cinema 改版与共享歌词面板 → 11-08 修复纸本浮层穿透并在新机 PHB110（Android 17）验证。

---

## 2. 当前状态快照（2026-11-07）

### 2.1 构建与设备

| 项目 | 值 |
|---|---|
| App 名称 | ALmusic（`app.json` name 仍为 `MusicFree`，原生注册名不能改） |
| 包名 | `fun.upup.musicfree` |
| 版本 | 0.8.9 / versionCode **400033** |
| 构建类型 | Release，arm64-v8a 单 ABI（`splits` + `reactNativeArchitectures=arm64-v8a`） |
| 签名 | 本地无 `keystore.properties` 时回退 `debug.keystore`；证书 SHA-256 前缀 `fac61745…` |
| 最新 APK | 49,630,869 B；sha256 `A07789E5CCB06744B661CF58FA23FF02610032F6E70A7DAF0E3A688D1534D9A6`（0.8.9，2026-12-01 00:50） |
| 真机 | OPPO Find X9 Pro（PLG110），adb serial `3B162B001DD00000`；另有 OnePlus PHB110 验证记录 |
| 装机状态 | 0.8.9（2026-12-01 构建）已覆盖安装 OnePlus PHB110（Android 17）并完成 P2 真机验证（启动恢复/AI 回退/受控 403 换源）；0.8.8 曾覆盖安装 OPPO PLG110；生成器 APK `fun.upup.licensegen` 已安装 |
| 测试基线 | 2026-11-08 本次检查：tsc 0 error；eslint 0 error / 143 warning；Jest 9 suites / 74 tests 通过 |

### 2.2 功能状态矩阵

| 模块 | 状态 | 说明 |
|---|---|---|
| 本地 AI 推理 | ✅ | llama.rn 0.8.3 源码编译；模型在线下载，不内置 APK |
| 云端 AI | ✅ | OpenAI 兼容协议，智谱 GLM-4.5-Flash 免费预设，默认关闭 |
| AI 聊天 | ✅ | 流式、多轮、会话持久化、重试、接地真实歌曲、来源标签 |
| AI 日推 | ✅ | 30 首目标、种子歌手 + UGC 歌单共现、重新生成、保存真实歌单 |
| 无限听 | ✅ | 独立模块，自动续批、心情标签、保存歌单 |
| 模型管理 | ✅ | Q2_K / Q4_K_M / Q6_K 三档，按 RAM/存储推荐，SHA256 校验 |
| 网易云插件 | ✅ | 1.3.0，支持 music/sheet/artist/album 搜索与详情、推荐歌单、榜单 |
| 四套主题 | ✅ | 7 主屏 + 二级页；Mono 作为兜底 |
| 纸本播放器 | ✅ | 常驻预加载 WebView、封面飞入、歌词面板、无黑边；浮层穿透已修（§8.1） |
| 共享歌词面板 | ✅ | Cupertino/Orbit/AL Cinema 共用；翻译/字号/自动校准/偏移/高亮 |
| 离线授权 | ✅ | v2 Ed25519 `AL2-` 长码；旧 12 位码仅对已激活设备兼容；生成器 APK 已装 PLG110 |
| 应用内更新 | ⚠️ | 客户端逻辑完整；线上清单停留在 0.7.8，不要用它验证 0.8.9 |
| iOS | ⏸️ | Phase 9 出过 unsigned IPA；Phase 12 后未再构建，0.8.x 主题未移植 |
| 阿里云网盘 | ⚠️ | 根目录有 0.8.9 包（49,630,869 B，file_id `6b0daa49…`）；线上清单未更新 |

### 2.3 关键路径

- 工程根：`C:\MusicFree`
- 最新 APK：`C:\MusicFree\android\app\build\outputs\apk\release\app-arm64-v8a-release.apk`
- 训练工程：`C:\MusicFree\.ai-train`
- 设计稿：`C:\MusicFree\design`（主题包在 `design/themes`）
- 保真度管线：`C:\MusicFree\tmp\fidelity`（脚本随源码包放在 `tools/fidelity/`）
- 授权密钥：`C:\MusicFree\.ai-train\license\license_secret.txt`（**不在源码包内**）

---

## 3. 技术栈与环境

| 层 | 选型 / 版本 |
|---|---|
| 框架 | React Native 0.76.5、React 18.3.1、TypeScript 5.x、Jotai、MMKV |
| 播放 | react-native-track-player 4.1.1（patch-package 补丁）、MusicFree 插件体系 |
| 端侧推理 | llama.rn **0.8.3**（源码编译模式，`newArchEnabled=false`；0.12.9 与 RN 0.76 不兼容） |
| 模型 | Qwen2.5-3B-Instruct → QLoRA 微调 → GGUF：Q2_K / Q4_K_M / Q6_K |
| 训练 | LLaMA-Factory + PyTorch，RTX 4060 Laptop 8GB，QLoRA 4bit |
| 云端 | OpenAI 兼容 `/chat/completions`；智谱 GLM-4.5-Flash（免费）/ DeepSeek / 自定义 |
| Android | AGP 8、JDK 17（Temurin 17.0.19）、NDK 26.1.10909125、Gradle、本地 Maven `local-repo` + 阿里云镜像 |
| iOS | RN 0.76.5、iOS 15.1+、CocoaPods、GitHub Actions macos-15、无签名 IPA |
| 存储 | MMKV 多个库：`ai.Chat` / `ai.Daily` / `ai.Model` / `ai.modelSetup` / `ai.activeModel` / `ai.License` / `ai.SheetNote` / `plugin-meta` 等 |
| 列表 | FlashList 1.7.1、RecyclerListView |
| 其他 | react-native-svg、linear-gradient、webview、device-info、RNFS、expo-keep-awake、crypto-js |

### 3.1 本机环境（Windows）

- Node v24.15.0；Git 2.49；JDK 17：`C:\Program Files\Eclipse Adoptium\jdk-17.0.19.10-hotspot`
- Android SDK：`C:\Android`（platforms 34/36、build-tools 34/35/36、CMake 3.22.1、NDK 25.2.9519653 + 26.1.10909125 + 27.1.12297006 共存）
- `JAVA_HOME` / `ANDROID_HOME` 已设用户级；**harness 的 PowerShell 会话不继承新环境变量**，命令里需手动注入。
- 工程必须在短路径 `C:\MusicFree`：Windows 260 字符路径上限会让 reanimated/CMake 失败。
- Python 3.12 在 `C:\Program Files\Python312`；项目 venv 在 `.ai-train\venv`（modelscope/aligo 的安装位置见 §10）。
- 本机 Python 进程被系统策略禁止写 D 盘；ModelScope 凭据目录用 `MODELSCOPE_HOME=C:\MusicFree\.ai-train\ms-home`。

---

## 4. 系统架构

### 4.1 总体分层

```
┌──────────────────────────────────────────────────────────────┐
│ UI 层                                                         │
│  src/entry/index.tsx  ── LicenseGate / ErrorBoundary / Splash │
│  src/core/router/routes.tsx ── 按 theme.id 分流主题页面        │
│  src/pages/themes/{cupertino,orbit,palace,paper} ── 四套 UI    │
│  src/pages/{aiChat,aiDaily,musicDetail,...} ── Mono 通用页面   │
├──────────────────────────────────────────────────────────────┤
│ 业务层                                                        │
│  aiService / llamaService / aiDailyService / infiniteService  │
│  aiProfile / songResolve / modelManager / license / update     │
├──────────────────────────────────────────────────────────────┤
│ 核心层                                                        │
│  pluginManager（音源插件）→ TrackPlayer（播放）                │
│  musicSheet（歌单）/ musicHistory / lyricManager / mediaCache  │
├──────────────────────────────────────────────────────────────┤
│ 原生层                                                        │
│  llama.rn（JNI/NDK）· ApkInstaller(Kotlin) · FileProvider      │
│  NativeUtils / LyricUtil / Mp3Util（Android/iOS 分支）         │
└──────────────────────────────────────────────────────────────┘
```

### 4.2 AI 聊天链路

按优先级逐级回退，气泡上带来源标签：

1. **云端 AI**（默认关闭）：OpenAI 兼容协议，`response_format=json_object`；智谱额外 `thinking:{type:"disabled"}`；400/404/422 自动去掉扩展参数重试；超时 45s。
2. **本地 AI**：llama.rn 加载当前 `activeModel` 的 GGUF，FIFO 队列（聊天/日推共用 context），json_schema 约束，流式上屏。
3. **电脑 AI**：局域网 HTTP（早期 `10.4.124.86:8080`，llama-server + RTX 4060），仅开发验证。
4. **离线兜底**：`mock.ts`。

关键文件：

- `src/pages/aiChat/aiService.ts`：链路编排、history（最近 6 轮，含推荐歌曲摘要）、`onStatus`、错误日志。
- `src/pages/aiChat/llamaService.ts`：流式 completion、json_schema、prompt 进度、模型加载与 FIFO 队列。
- `src/pages/aiChat/cloudConfig.ts`：云端预设（智谱/DeepSeek/自定义）与配置读写。
- `src/utils/aiJsonParse.ts`：JSON 清洗/解析、`extractStreamingText`（流式只上屏 `text` 字段）。
- `src/pages/aiChat/songResolve.ts`：接地 —— 模型推荐歌名逐首搜索（歌名匹配 + `getMediaSource` 验源）替换为真实条目；不足 3 首用 `keywords[]` 搜真实歌曲补齐（25s 预算）；离线跳过。
- `src/pages/aiChat/components/`：`messageBubble`（来源标签/pending/重试）、`songCard`（去重/两级搜索/失败 Toast）、`inputBar`、`modelDownloadOverlay`。

输出 Schema 必填：`text`、`songs[]`、`keywords[]`。

### 4.3 AI 日推（`aiDailyService.ts`）

- 画像 `src/core/aiProfile.ts`（MMKV `ai.Daily`）：收藏、播放历史（上限 50）、日推反馈（❤️/👎）。
- `buildProfileSeeds()`：
  - `likedArtists` 最多 8（权重：点赞 3 / 收藏 2 / 历史 1 / 拉黑 -2）
  - `dislikedArtists` 6
  - `knownSignatures`：收藏 + 历史 + 反馈的 `title|artist` 归一化
- 选歌策略（Phase 15 后参数）：
  - 主体：种子歌手搜未听曲（最多 10 位，单歌手全局上限 2）
  - 探索：AI 关键词 4 个（每词 ≤2 首，过滤标题=关键词的同名烂歌）
  - 共现：UGC 歌单（最多 5 个探索位，见 §4.8）
  - 总数目标 30；降级目标 24；预算 180s；种子并发 3
  - 统一过滤已听/拉黑/批内重复
- 触发：Home 父组件 + bootstrap Done 门控；每天自动一次；手动可重试/重新生成。
- 结果保存为真实歌单「AI日推 YYYY-MM-DD」；删除歌单清 `lastGeneratedDate` 允许重生成。
- 状态机：`idle / generating{model-init,thinking,searching,saving} / done / failed`。
- `regenerate.ts`：删除今日旧歌单+记录后重跑；`useAiDailyAutoTrigger.ts` 防自动重试。

### 4.4 无限听（`infiniteService.ts`）

- 复用 `generateDiscoverBatch`，不落库，独立进度回调。
- atoms：`active/busy/status`；剩 5 首自动续批；`moodHint` 接入 prompt。
- UI：`src/pages/themes/*/infinite.tsx`（各主题独立）+ AI 日推页 tab/入口。
- 保存歌单、换一组、结束；`useInfiniteAutoExtend` 挂在 Home，切页也能续。

### 4.5 模型管理（`src/core/model/`）

- `modelCatalog.ts`：三档模型 + ModelScope 直链 + 大小 + SHA256 + 许可。
  - Q2_K：1,274,755,392 B
  - Q4_K_M：1,929,902,400 B（默认推荐 8GB 机型）
  - Q6_K：2,538,158,400 B（推荐 16GB 机型）
- `deviceCapability.ts`：RAM/存储/系统版本/64 位；8GB 机型留 10% 容差（`minRamGB` 容差 0.9）。
- `modelManager.ts`：状态机 `none/downloading/verifying/installed/skipped/failed`；下载/取消/重试/SHA 校验/删除；MMKV `ai.modelSetup` / `ai.activeModel`。
- 推荐规则：先排除存储 < 2.5× 的档位，再排除 RAM 不足，剩余里选质量最高。
- 首启 Modal：`modelDownloadOverlay.tsx`；已安装态即管理（重新校验/删除/许可）。
- 门控：聊天入口/聊天页/Home 日推卡/日推页/自动触发/服务层防御。
- 模型不内置 APK（Phase 11 起），包体从 1.97GB 降到 ~40MB（Phase 18 因纸本衬线字体涨到 ~49.6MB）。

### 4.6 主题系统

核心思想：`theme.id` 决定整棵页面树走哪套组件，而不是只换颜色。

- `src/core/themePresets.ts`：4 套 preset（导航色 + 场景色板 + accent + mode）。
- `src/core/theme.ts`：preset 应用、`useThemeRevision`、背景信息。
- `src/pages/home/components/sceneHome/palette.ts`：`SCENE_COLORS/SCENE_TYPE/SCENE_RADIUS/SCENE_PRESS_OPACITY`，模块加载时按已存主题初始化。
- `src/pages/themes/shared/themeSpec.ts`：字体/字号/间距/圆角/动效/播放器 token。
- 七个主入口按 `theme.id` 分流：home / aiDaily / searchPage / musicDetail / library / sheetDetail / setting。
- 二级页：`src/pages/themes/secondaryRegistry.tsx` 按 `theme.id` 注册 `topList / recommendSheets / artistDetail / localMusic / downloading / topListDetail / albumDetail / history / pluginSheetDetail`；Mono 兜底。
- 切主题：Cupertino 可即时切换；其余主题需 `NativeUtils.restartApp`（设置页 Alert 提示）。
- 启动页：`src/entry/splash/`（PressedSplash 真黑压印银字 + ThemeSplashes 四主题）；`SplashOverlay` 按 `theme.splash` 解析（auto 跟随主题，否则固定），MIN 1500ms / MAX 3600ms；原生 splash 已改为纯黑无图标。

四套主题：

| id | 名称 | 风格 | 主要文件 |
|---|---|---|---|
| `cupertino-records` | Cupertino Records | 暖白小组件、浮动 Tab、橙色动作、iOS 日光 | `themes/cupertino/`（12 文件） |
| `after-hours-orbit` | After Hours Orbit | 深夜轨道、空间音频、红色信号、星图 | `themes/orbit/`（10 文件） |
| `picture-palace` | **AL Cinema** | 现代影院、黑金 LED、烟熏玻璃、左侧中文 Rail | `themes/palace/`（10 文件） |
| `paper-record-store` | 纸本唱片店 | 纸本货架、店招橙、衬线标题、WebView 唱机 | `themes/paper/`（19 文件） |
| （mono） | 默认 Mono | 真黑扁平、lime 强调，通用兜底 | 各通用页面 |

IMAX Deep Field 已在 Phase 18.9 删除；设计稿 `design/themes/imax-deep-field.*` 仅归档。

### 4.7 纸本播放器（WebView）架构

纸本主题的播放器不是 RN 组件，而是常驻的 WebView + HTML：

- `android/app/src/main/assets/paper-player.html`（152KB，含唱机/转盘/歌词/控制台样式）。
- `src/pages/themes/paper/playerStore.ts`：模块级 open 状态 + `useSyncExternalStore`。
- `src/pages/themes/paper/playerHost.tsx`：Paper 主题下常驻挂载 WebView，关闭时 `opacity 0 / pointerEvents none`；打开 300ms、关闭 220ms；硬件返回关闭；导航状态变化自动关闭。**elevation 40 / zIndex 40**。
- `src/pages/themes/paper/webPlayer.tsx`：
  - `fit()` 按宽度缩放（`innerWidth/390`）+ 动态 `.phone` 高度，消除左右黑边。
  - `hidden/immersive/onClose` props；隐藏时给 HTML 加 `almusic-asleep` 暂停 CSS 动画。
  - `sendState` 仅在内容签名变化时注入（进度按秒、percent 取整），封面 URL 不变不重写 `backgroundImage`。
  - CSS 覆盖：背景 blur 56→20px、移除按钮 backdrop-filter、`.tt-record` 加 `will-change`、`.player-skin` 加 `contain`。
  - hero：MiniPlayer 打开前 `measureInWindow` 封面写入 origin，WebView 回传 `.tt-record` 矩形，占位层封面飞入 260ms。
  - 注入 CSS 隐藏假状态栏 `.statusbar/.punch`，用 AppStatusBar + `insets.top`。
  - 进度条目前只支持点击 seek，不支持拖拽。
- `src/pages/themes/paper/LyricsPanel.tsx`：纸本专属歌词面板（毛玻璃深底、实时高亮、自动滚动、底部控制）。
- App 根挂载 `PaperMiniPlayer`（zIndex 30 / elevation 30），`MiniPlayer` 改用 `navigationRef`。
- `src/pages/themes/paper/drawer.tsx`、`collectionPage.tsx`、`topList/recommendSheets/artistDetail/localMusic/downloading` 等纸本次级页。

### 4.8 插件与音源

- 自建网易云插件 **1.3.0**：`android/app/src/main/assets/plugins/netease-clean.js`（16.9KB）。
- 支持搜索类型：`music / sheet / artist / album`；`getMusicSheetInfo`、`importMusicSheet`、`getRecommendSheetTags`、`getRecommendSheetsByTag`、`getTopLists`、`getTopListDetail`、`getAlbumInfo`、`getArtistWorks`。
- 启动时 `src/utils/bundledPlugins.ts` 把 assets 插件复制到 `ExternalDirectoryPath/plugins/`，并清理同名旧副本；iOS 用 `src/utils/bundledPluginSource.ts`（`generator/embed-plugin.mjs` 生成）。
- 插件沙箱无 `fs/fetch`，HTTP 用 `require('axios')`。
- UGC 歌单共现：常听歌手 → 搜歌单 → 只采纳「含种子歌手 + ≥2 位常听歌手 + ≥5 首未听新歌」的混合歌单，权重 = 命中歌手数 + 标题命中 + 种子密度，最多贡献 5 个探索位。
- 音源 403 是插件生态常态；播放前逐个 `getMediaSource` 验源，失败 Toast 而非静默。

### 4.9 授权 / 更新 / 分发

**离线授权（Phase 17/17.1，2026-12-01 改为 Ed25519）**

- 设备码：`DeviceInfo.getUniqueIdSync()` 大写，每 4 位加 `-`（如 `B0D4-3A08-74A4-394E`）。
- 新版授权码：`AL2-` + Ed25519 签名（hex），签名内容 `v2|<设备码去分隔符大写>`，永久有效。
- App 只内置公钥（`src/core/license/verify.ts`）；私钥只在 `.ai-train/license/ed25519_private.hex`，绝不进包。
- 旧版 12 位 HMAC 码：仅对已激活设备（本地已保存）继续有效；新设备/清除数据后不再接受。
- 未激活：`src/entry/index.tsx` 只渲染 `LicenseGate`，整 App 锁定。
- 生成器：`node .ai-train/license/gen_license_v2.mjs <设备码>`；旧的 `gen_license.py` / `gen_license.html` 仅生成旧码，不要再用于新设备。
- `.ai-train/license/` 仍为私密目录；`src/core/license/` 现在只有公钥与校验逻辑。

**应用内更新（Phase 12）**

- `src/core/update/updateManifest.ts` + `updateService.ts` + `updateDialog.tsx`。
- 清单字段：version / versionCode / changeLog / download[]，versionCode 优先。
- 下载源：清单 ModelScope → gh-proxy → GitHub；APK ModelScope → gh-proxy → ghproxy.net → GitHub。
- 下载后 SHA-256/大小校验；`src/native/apkInstaller`（Kotlin）+ FileProvider `fun.upup.musicfree.apkupdate` + `REQUEST_INSTALL_PACKAGES`。
- 线上清单状态见 §10。

**分发**

- ModelScope（国内直连）：模型仓库 `again121212/qwen2.5-3b-music-gguf`；构建仓库 `again121212/musicfree-android-builds`。
- GitHub：`alau128/musicfree-ios`（iOS CI + 早期 Release）。
- 阿里云盘（aligo）：根目录 APK、`MusicFree-iOS 安装包`、`MusicFree-源码备份`。**分享链接 API 固定 403**（服务端策略），只能在阿里云盘 App 内手动分享。

---

## 5. 代码地图

```
C:\MusicFree\
├── src\                                   # 514 个文件（业务代码）
│   ├── entry\
│   │   ├── index.tsx                      # App 根：LicenseGate / Navigation / Paper 宿主 / Splash
│   │   ├── SplashOverlay.tsx              # RN 启动页（monogram + 1500~3600ms）
│   │   ├── splash\{PressedSplash,ThemeSplashes,registry,splashTypes}.tsx
│   │   └── bootstrap\{bootstrap.ts,BootstrapComponent.tsx,bootstrap.atom.ts}
│   ├── core\
│   │   ├── aiProfile.ts                   # 画像/种子
│   │   ├── themePresets.ts / theme.ts     # 四套主题 preset
│   │   ├── model\{modelCatalog,deviceCapability,modelManager}.ts
│   │   ├── license\{license.ts,LicenseGate.tsx}   # 含混淆密钥，勿公开
│   │   ├── update\{updateManifest,updateService}.ts
│   │   ├── router\{index.ts,routes.tsx,navigationRef.ts}
│   │   ├── pluginManager\ / musicSheet\ / trackPlayer\ / lyricManager.ts
│   │   └── musicHistory.ts / mediaCache.ts / backup.ts / downloader.ts
│   ├── pages\
│   │   ├── aiChat\                        # 聊天（aiService/llamaService/cloudConfig/songResolve/mock）
│   │   ├── aiDaily\                       # 日推（aiDailyService/infiniteService/regenerate/useAiDailyAutoTrigger）
│   │   ├── themes\
│   │   │   ├── cupertino\                 # 12 文件：Island 已删，TabBar/Header/ShelfCard/SongRow...
│   │   │   ├── orbit\                     # 10 文件：轨道首页/场域搜索/空间音频/星图资料库...
│   │   │   ├── palace\                    # 10 文件：AL Cinema 门厅/LED 场次牌/左侧 Rail/黑金播放器...
│   │   │   ├── paper\                     # 19 文件：纸本首页/搜索箱/唱机/歌词/抽屉/二级页
│   │   │   ├── shared\                    # themeSpec / ThemedLyricsPanel / playerHero / usePlayerController
│   │   │   └── secondaryRegistry.tsx      # 主题二级页路由
│   │   ├── setting\settingTypes\themeSetting\  # 主题/启动页/背景设置（presetCard/splash/themeCard）
│   │   ├── musicDetail\                   # 通用播放器（Mono 兜底）
│   │   ├── home\components\sceneHome\     # Mono 首页 + palette
│   │   └── ...
│   ├── components\                        # base/icon.tsx、panels、dialogs、toast...
│   ├── hooks\ / service\ / native\ / utils\ / assets\
│   └── ...
├── android\                               # 原生工程（不含 build）
│   ├── app\src\main\assets\
│   │   ├── paper-player.html              # 纸本播放器 HTML
│   │   ├── fonts\NotoSerifSC.ttf          # 纸本衬线字体（15MB）
│   │   ├── plugins\netease-clean.js       # 内置网易云插件 1.3.0
│   │   ├── ggml-hexagon\                  # llama.rn Hexagon 资源
│   │   └── models\                        # 空（模型在线下载）
│   ├── app\src\main\java\fun\upup\musicfree\  # MainActivity/ApkInstaller/...
│   └── app\build.gradle                   # versionCode 400033 / splits arm64
├── ios\                                   # RN iOS 工程（Phase 9 适配）
├── patches\
│   ├── react-native-track-player+4.1.1.patch
│   └── llama.rn+0.8.3.patch               # 修 Activity 重建后线程池 Terminated 崩溃
├── generator\embed-plugin.mjs             # 生成 iOS 嵌入插件源码
├── local-repo\                            # kotlinaudio v2.1.0 本地 Maven（构建必需）
├── design\                                # 设计稿（HTML 原型 + tokens；源码包含文本版）
├── .github\workflows\ios.yml              # iOS CI
└── .ai-train\                             # QLoRA 训练工程（源码包含脚本/配置/数据）
```

### 5.1 路由清单（`src/core/router/index.ts`）

`home / music-detail / search-page / local-sheet-detail / album-detail / artist-detail / top-list / top-list-detail / setting / local / downloading / search-music-list / music-list-editor / file-selector / recommend-sheets / plugin-sheet-detail / history / set-custom-theme / permissions / ai-chat / ai-daily / library / infinite`

### 5.2 关键数据流

**日推**：Home 触发 → `useAiDailyAutoTrigger` → `aiDailyService` 检查模型/画像 → 种子歌手并行搜歌 → 关键词/歌单探索 → 统一过滤 → `MusicSheet.addSheet` 存「AI日推 日期」→ atom 更新 → 卡片/页面渲染。

**聊天**：输入 → `aiService` 选链路 → 模型输出 JSON → `extractStreamingText` 流式上屏 → `songResolve` 接地 → `songCard` 播真实音源 → 会话写 MMKV。

**播放**：`songCard`/列表 → `pluginManager.getMediaSource` → TrackPlayer 队列 → `musicDetail`/主题播放器；纸本额外通过 WebView 状态同步。

**主题**：`theme.id` → `routes.tsx` 渲染对应主题页面 → 主题内 `useCurrentMusic/useProgress` 订阅播放 → 共享 `ThemedLyricsPanel`/`themeSpec`。

---

## 6. 阶段进度编年史

> 日期均为本地时间；「✅」表示已真机验证，「⚠️」表示构建/逻辑完成但未验证，「❌」表示失败/回滚。

### Phase 1（2026-10-29）— AI 数据链路验证

- CoreA 生成 JSON Feed（Schema v1.0.0）→ 桥接插件读取 → MusicFree `search(query,page,type)` 消费。
- 插件沙箱无 fs/fetch：feed 经本地 HTTP(8765) 暴露 + 兜底数据；必须 `require('axios')`。
- Node 测试 PASS（HTTP 5 条 + 兜底 1 条）；逐项核对 API 契约（`searchMusic` 已废弃）。
- 交付：`MusicAI/phase1/`（feed、schema、bridge、serve、test）。

### Phase 2（2026-10-29）— Android APK 编译打通

- 产物：`app-arm64-v8a-debug.apk` 27.5MB。
- 关键坑与解法：
  - jitpack 被墙 → kotlinaudio 源码从 `codeload.github.com` 直连下载 → 本地构建 aar → 项目内 Maven `local-repo`；**版本目录必须带 v 前缀（v2.1.0）**。
  - AGP 8 禁止 library 模块 `fileTree` 引本地 aar → 本地 maven url 是正规解。
  - Windows 260 路径上限 → 工程移到 `C:\MusicFree`。
  - 移动工程必须清 `.gradle/.cxx/build/~/.expo` 缓存。
  - harness 会话不读新环境变量 → 手工注入 `JAVA_HOME/ANDROID_HOME/PATH`。

### Phase 3（2026-10-29）— AI 聊天 UI

- `src/pages/aiChat/`：气泡、歌单卡片、输入栏；主页搜索栏右侧入口；路由 `ai-chat`。
- 固化 `patch-package`（track-player 4.1.1）。
- 独立 Release APK arm64 17.1MB。

### Phase 4（2026-10-29～30）— 电脑端 AI 验证环境

- llama.cpp + Qwen2.5-3B，RTX 4060 GPU 推理 1.6s；真机热点联调通过。
- 结论：3B 模型歌名/专辑知识不准 → 前端真实音源搜索兜底。
- 下载通道实测：ModelScope 11MB/s 首选；objects.githubusercontent.com 被墙；hf-mirror 240KB/s。

### Phase 5（2026-10-30）— 手机本地推理，0 流量达成

- llama.rn 降级 **0.8.3** 源码编译；模型入 assets（gguf 不压缩）；gradle 堆 `-Xmx8192m`。
- 增量编译 2m10s（`-PreactNativeArchitectures=arm64-v8a`）。
- APK 2.0GB；真机验证：模型加载、流式逐字、来源标签「本地 AI」、飞行模式正常。
- 纠错：实际生效 NDK 是 **26.1.10909125**（rootProject 原值），不是 27.1。

### Phase 6（2026-10-30）— AI 日推

- 规划 + 全部代码落地：`aiDailyService`、`useAiDailyAutoTrigger`、`aiDaily` 页面、Home 卡片、路由。
- 状态机 atom、MMKV `ai.Daily`、FIFO 队列。
- Release 构建成功（2.0GB 包）；首次打开自动生成 + 存真实歌单。
- 阿里云盘分发打通（aligo，扫码登录态落盘；分享链接 API 固定 403）。

### Phase 7（2026-10-30）— QLoRA 微调 Qwen2.5-3B

- 数据：教师模型智谱 GLM-4.5-flash；日推 accepted 1867（目标 2000，拒 133）、聊天 291（目标 350）；finalize 后 train 2074 / eval 84。
- 训练：2 epochs、lr 1e-4、accum 16、packing + 梯度检查点；108 步 / 36m15s（0.49s/样本，8GB 显存极限，GPU 97%）。
- 结果：train_loss 1.435 → eval_loss 1.041；基座「把歌手名当关键词」被修复（微调后 0 例），聊天 100% 输出 3-4 首 + aiComment。
- 导出：merge → f16 GGUF 5.75GB → q4_k_m 1.93GB（17s）。
- APK 1,969,404,712 B；真机日推 486 tokens/21s，聊天 10.3 tok/s。

### Phase 8（2026-10-30）— 日推口味修复 + 聊天/云端/插件迭代

**8.0 口味修复**（用户反馈「品味太差」）
- 根因：只搜风格关键词 → 命中「歌名就叫电子流行」的烂歌；画像里的真实歌手未参与选歌。
- 解法：口味锚定混合（种子歌手主体 + 关键词探索 2 位）；装机验证歌单 = Brent Faiyaz / Drake / SZA / Central Cee / SOLOMON 等，与用户口味一致 ✅。
- 旧模型清理：files 目录仅剩当前模型 1.93GB，清单 `files/model_cleanup.json`。

**8.1 聊天 v2**
- 首条消息加载进度、流式只上屏正文、多轮记忆、失败重试、会话持久化（MMKV ≤40 条）、快捷场景词、歌曲去重、两级搜索、失败 Toast。
- 修复消息 id 跨重启冲突（两条相同回复 bug）。

**8.2 云端通道 + 接地**
- 智谱 GLM-4.5-Flash 免费通道；密钥不内置 APK，App 内填写（默认关闭）。
- 链路：云端 → 本地 → 电脑 → mock；来源标签新增「云端 AI」。
- 接地：模型推荐逐首替换为真实可播条目，不足补关键词搜索；实机验证 GLM 推荐全部替换成功 ✅。

**8.3 网易云自建插件内置**
- 插件源进 assets，启动自动部署去重，清理旧手动副本。

**8.4 通用大模型 API + 打包优化**
- OpenAI 兼容协议 + 预设（智谱/DeepSeek/自定义）+「测试连接」。
- gradle 只出 arm64 单包（`universalApk false`）。
- 清理 32GB 中间产物（190→222GB 可用）。
- 用户要求停止阿里云盘 APK 上传（网盘 APK 停留在 Phase 6 版本）。

**8.5 UGC 歌单共现推荐（小号协同过滤降级版）**
- 插件 1.1.0 增加 `sheet` 搜索与 `getMusicSheetInfo/importMusicSheet`。
- 日推增加歌单共现探索位；Node 冒烟通过；APK 构建成功；手机未连接未装机。

### Phase 9（2026-10-31）— iOS 版

- 方案：GitHub Actions 公开仓库出 **unsigned IPA**（国内网络、无需借 Mac）；模型不内置，首启从 ModelScope 下载（一次性 1.9GB）。
- 适配：NativeUtils/LyricUtil/Mp3Util iOS 兜底；权限仅 Android；模型扫描 Documents；内置插件嵌入源码；Info.plist（ATS 允许 http/后台播放/文件共享/局域网/相册）；Bundle ID `fun.upup.musicfree.ios`；iPhone-only；AppIcon 合成。
- `modelDownload.ts` + `modelDownloadOverlay.tsx`（进度/校验/防锁屏/重试）。
- 仓库 `github.com/alau128/musicfree-ios`（master）；推送走 **SSH over 443 + Deploy Key**（HTTPS 被墙）。
- CI run `41100069535` success；pod install 约 20 分钟；`MusicFree-unsigned.ipa` 12,516,611 B，sha256 `b4182db1…f326972`。
- 分发：ModelScope + 阿里云盘「MusicFree-iOS 安装包」（AltStore 2.3 / AltInstaller / 安装说明）。
- 未做模拟器/真机验证；iOS 26.x 兼容风险未排除。**2026-11-03 起 iOS 搁置**。

### Phase 10（2026-10-31）— 首启模型安装引导 + 模型管理

- `src/core/model/{modelCatalog,deviceCapability,modelManager}.ts`；状态机与 MMKV keys。
- 首启 Modal：设备信息 + 推荐 + 大小 + Wi-Fi 提示；主 CTA「下载并启用离线 AI」；跳过二次确认；进度/取消/失败重试；已安装态管理（重新校验/删除/许可）。
- 门控：聊天入口/聊天页/Home 日推卡/日推页/自动触发/服务层。
- 设置入口：抽屉「本地模型」+ AI 设置弹窗；`llamaService` 改读 `activeModel`。
- 真机验证：覆盖安装保留旧模型、自动识别已安装；删除后门控正确；Android 内置资产提示正确 ✅。

### Phase 11（2026-10-31）— 模型不内置 + 多档在线选择

- 三档量化：Q2_K 1,274,755,392 / Q4_K_M 1,929,902,400 / Q6_K 2,538,158,400；ModelScope 直链。
- 推荐规则：存储 < 2.5× 排除 → RAM 不足（容差 0.9）排除 → 剩余选质量最高；16GB→Q6，8GB→Q4，6GB→Q2。
- APK 删除 assets 模型，1.97GB → 39,543,513 B。
- Jest 17/17；真机飞行模式「本地 AI」回复 ✅。
- 后续三档均已上传 ModelScope；用户手动测手机蜂窝下载，结果未反馈。

### Phase 12（2026-10-31）— 应用内 APK 更新

- 方案演进：阿里云 OSS（未开通）→ GitHub Release + gh-proxy（404）→ **ModelScope 国内直连 + GitHub 备用**。
- 客户端 `updateManifest.ts` / `updateService.ts` / `updateDialog.tsx` + Kotlin `apkInstaller` + FileProvider。
- 下载源：清单 ModelScope → gh-proxy → GitHub；APK ModelScope → gh-proxy → ghproxy.net → GitHub。
- 版本 0.6.3 / 400012；Jest 28/28；APK 已确认权限与 provider。
- 阿里云盘 + ModelScope + GitHub Release `app-updates` 同步。

### Phase 13（2026-10-31）— ALmusic 品牌 / 图标 / 日推数量

- 定名 **ALmusic**，图标 06 AL Monogram（A 柠檬绿 + L 淡紫），字标 `ALmusic`。
- 改 Android `strings.xml` / iOS `CFBundleDisplayName` / `app.json` displayName；包名签名不变。
- 生成 Android 全尺寸图标 + 自适应前景 + iOS AppIcon。
- 删除「关于 MusicFree」入口。
- 日推目标 15→20；版本 0.6.4 / 400013；APK 39,549,596 B。

### Phase 14（2026-10-31）— 新首页 / 发现卡组 / 抽屉落 RN + 0.7.0

- 新文件 `sceneHome/{palette.ts,index.tsx,scenes.tsx,discoverModal.tsx}`。
- 首页：AL 头像抽屉、搜索直达、发现入口、我的歌单横排、场景流、底部 MusicBar。
- 发现：全屏 Modal，为你挑/推荐歌单/榜单，右滑入队/左滑跳过/上滑收藏。
- 抽屉重写：全部歌单 + 音乐库 + AI 聊天/本地模型 + 系统设置 + 软件。
- 关于 ALmusic 页；MusicBar scene 变体与队列徽标。
- **0.7.0 启动崩溃**：`app.json` name 改成 ALmusic，原生 `getMainComponentName()` 仍是 MusicFree → `"MusicFree" has not been registered`。0.7.1 修复（name 恢复 MusicFree，displayName 保持 ALmusic）。
- 0.7.1 真机验证 ✅；APK 39,564,816 B。

### Phase 15（2026-10-31 深夜）— 图标比例 / 日推 30 / 发现页 AI 再来一组 / 插件 1.2.0

- 图标尺寸调整（播放条主控制 42→50、队列 56→44、AppBar 32→36、首页搜索 32→34）。
- 日推扩容 30：`MAX_HITS_TOTAL=30`、种子 10、探索 4、共现 5、并发 3、预算 180s、降级 24。
- `generateCandidates` 抽出；`regenerateToday`；`generateDiscoverBatch`。
- UI：日推页「重新生成」、首页日推卡「重新生成」、发现页「AI 再来一组」。
- 插件 1.2.0：推荐歌单标签/分页、榜单 19 个白名单。
- 0.7.3 / 400017；APK 40,040,873 B；未装机。

### Phase 16（2026-11-01）— NEXT 02 设计全部落 RN + 启动页重做 + 0.7.4

- 首页砍「发现」入口与 DiscoverModal；新增 `pluginSections.tsx`（排行榜/推荐歌单前 3，5 分钟缓存）；底部播放条安全区修复。
- 日推页 tab「每日 30 首 / 懂你的无限听」；卡组迁到 `aiDaily/components/deck.tsx`；自动试听（`playPreview/pausePreview/stopPreview`，不写历史/画像，退出恢复原曲）。
- 播放器 A+D：`musicDetail` 新布局（大封面 + 玻璃 sheet + quickActions + 同页歌词视图）；更多面板功能核对齐全。
- 无限听 `infiniteService.ts` + `useInfiniteAutoExtend`。
- 启动页：原生 Android 12 splash 改 monogram 矢量；RN SplashOverlay（monogram + 词标 + 进度线）；iOS LaunchScreen 同步。
- 0.7.4 / 400018；APK 40,092,241 B；未真机验证。

### Phase 16.1（2026-11-01）— 全量对齐 HTML 审核表 + 0.7.5

- AI 日推页自定义 topBar/hero/deckEntry/songRow（40 封面、why pill、时长、❤️👎）；无限听 pane 重做。
- 播放器 navBar/seekBar/playControl/quickActions/albumCover/background/歌词页/更多面板逐项对齐。
- 首页 MusicBar `.mini`、pluginSections `.chart-card`。
- **构建坑（重要）**：PowerShell `Set-Content -Encoding utf8` 写 BOM → expo autolinking `JSON.parse` 失败；改版本号后必须去 BOM。
- 0.7.5 / 400019；APK 40,100,805 B；未真机验证。

### Phase 17（2026-11-01）— 离线许可系统 + 0.7.6

- 最初为 HMAC-SHA256 设备绑定；2026-12-01 升级为 Ed25519（见 §4.9）。
- 0.7.6 / 400020；APK 40,104,497 B；三渠道发布。
- 用户反馈 39 位码手输报错 → 0.7.7 简化为 12 位十六进制 `XXXX-XXXX-XXXX`。

### Phase 17.1（2026-11-01）— 激活校验 bug 修复 + 0.7.8

- 根因：清理正则 `[^A-Za-z0-9_-]` 保留连字符 → 14 字符 ≠ 12 → 永远格式错误。改为 `[^0-9A-Fa-f]`。
- 0.7.8 / 400022；APK 40,103,981 B；真机激活 + force-stop 持久化验证 ✅。
- 发布：ModelScope + 阿里云盘；**用户指定 GitHub 不再上传**；version.json 只留 ModelScope 直链。
- `src/core/license/` 加入 `.gitignore`；git 提交 `ff16326`（Phase 12–17.1，未推送）。
- 授权码生成器 HTML（内嵌密钥，严禁外传）放手机 Download；未做 APK 形态。

### Phase 17.2（2026-11-02）— 方向 A「克制编辑感 True-Black Flat」+ 0.7.9

- token 体系：`SCENE_COLORS/SCENE_TYPE/SCENE_RADIUS/SCENE_PRESS_OPACITY`；无渐变/光晕/玻璃/装饰阴影；lime 仅主 CTA/进度/队列徽标/激活态；所有 Pressable 加 pressed；触控 ≥44×44pt；文本 ≥11pt；WCAG 对比实测。
- aiChat 批 + 全应用审计（fallback 删除、scrim 统一、装饰阴影删除、toast/timingClose/musicItem/linkText/LicenseGate 对齐）。
- 0.7.9 / 400023；APK 40,105,261 B；未真机验证（2026-11-03 用户取消该项验证）。

### Phase 17.3（2026-11-04）— 四主题设计包 + 主题切换 UI

- 设计包 `design/themes/`：Cupertino Records / After Hours Orbit / Picture Palace（酒红）/ IMAX Deep Field，各 7 屏 + 2.4s 四主题启动页 + tokens + 预览。
- App 主题切换 UI：`themeSetting/themeCard.tsx` 大卡、`background.tsx` 三卡、`mode.tsx` 跟随系统卡。
- 版本仍 0.7.8 / 400023；APK 40,108,333 B（主题 UI 包）。

### Phase 18.0（2026-11-04）— 启动页系统 + 主题框架 + 0.8.0

- 用户拍板：默认启动页「真黑压印（金属银）」；主题 5 套要**完整独家布局**，分批落地。
- `src/entry/splash/` 五套启动页；`SplashOverlay` 按 `theme.splash` 解析。
- `themePresets.ts` 5 套 preset；`theme.ts` 支持 preset + `useThemeRevision`；切主题需重启。
- 设置 UI：典藏主题 5 卡 + 启动页 6 卡。
- 0.8.0 / 400024；APK 40,591,433 B；未真机验证。

### Phase 18.1（2026-11-04）— Cupertino 完整 7 屏 + 0.8.1

- 用户反馈「只换色是大问题，必须一比一还原」。
- 新增 `src/pages/themes/cupertino/`：12 文件，全部接真实数据。
- 路由：Cupertino 下 HOME 绕过 drawer；新增 `ROUTE_PATH.LIBRARY`；AI/搜索/播放器/歌单/设置按 `theme.id` 分支；Cupertino 即时切换。
- 0.8.1 / 400025；APK 40,627,001 B；未真机验证。

### Phase 18.2（2026-11-04）— Cupertino 真机反馈修复 + 0.8.2

- 反馈：进歌单卡顿、首页大空白、不要灵动岛、AI 日推滑动选歌消失、重新生成偶发卡退、播放页空白/挤。
- 修复：删 Island；首页三行固定布局；歌单详情改 FlashList；进度条拆 NowProgress；恢复 Deck 卡组 Modal；重新生成/无限听防重入；播放器 padding/封面/歌词卡 388–528 高；队列上限 100。
- 0.8.2 / 400026；APK 40,628,469 B；未真机验证。

### Phase 18.3（2026-11-04）— 播放器空白/重复入口 + 卡组状态栏（0.8.3 已装机）

- 播放器封面 272→320（歌词态 168）、间距加大、底部空白 344→122px；歌词卡 flexGrow 420–760、15.5/24 字号。
- 去重：只留「正在播放 / 歌词」；队列走控制栏；快捷操作只留收藏/音质/下载/倍速；「更多」只在右上。
- Deck Modal 加 safe-area padding。
- 0.8.3 / 400027；真机覆盖安装验证 ✅。

### Phase 18.4（2026-11-04）— AI 日推重新生成卡退根因修复 + 0.8.4

- logcat FATAL：`RejectedExecutionException ... ThreadPoolExecutor[Terminated] at RNLlama.initContext(RNLlama.java:96)`。
- 根因：llama.rn 0.8.3 `onHostDestroy()` 会 `executorService.shutdown()`；Activity 销毁重建但进程存活后，`initContext` 提交到已终止线程池。
- 修复：`patches/llama.rn+0.8.3.patch` —— `onHostDestroy` 保留 contexts release/清理，不再 shutdown 线程池；javap 校验编译产物。
- 0.8.4 / 400028；真机覆盖安装，logcat 无 FATAL ✅。

### Phase 18.5（2026-11-04）— 无限听独立模块 + 设置返回 + 店员 AI 推荐 + 0.8.5

- 资料库右上角加号改为「创建歌单」（`showPanel("CreateMusicSheet")`）。
- 设置子页从 `navigate` 改 `push`，修复无法返回/卡顿。
- 新增 `useSheetNote.ts`：MMKV `ai.SheetNote` 按歌单缓存 40–70 字本机 AI 导语；未装模型回退描述/艺人拼句；真机实测生成成功 ✅。
- 启动图标：原生 splash 改透明 `splashscreen_blank.xml`，冷启动前只剩纯黑底。
- 0.8.5 / 400029；APK 40,637,477 B；真机验证 ✅。

### Phase 18.6（2026-11-04）— 四套主题独家布局全量落地 + 在线歌单 + 插件 1.3.0 + 0.8.6

- After Hours Orbit：`themes/orbit/` 7 屏（轨道节点/场域网格/空间音频/藏品星图/同频序列/玻璃抽屉）。
- Picture Palace：`themes/palace/` 7 屏（门厅灯箱/场次牌/黄铜 rail/票根播放器/节目册/售票口/档案卡柜）。
- IMAX Deep Field：`themes/imax/` 7 屏（后被删除）。
- 纸本唱片店：`themes/paper/` 7 屏（店招/台账/纸箱搜索/转盘唱机/前台/抽出唱片/服务台）。
- 七入口全部分流；`themeSetting` 文案更新。
- 插件 1.3.0：artist/album 搜索 + 专辑/歌手详情 + 推荐歌单/榜单。
- Cupertino 在线歌单模块补回 `useOnlineSheets.ts`；各主题首页展示在线歌单；搜索并发 music/sheet/artist/album。
- 0.8.6 / 400030；APK 40,747,381 B（初版崩溃）→ 修复版 40,747,565 B，sha256 `25fbda6b…`。**首版崩溃根因：Orbit 用了图标名 `musical-notes`（应为 `musical-note`）、`clock`（应为 `clock-outline`），`iconMap[name]` 为 undefined 导致整页 ErrorBoundary。** 已用脚本全量比对 `src/pages/themes/**/*.tsx` 的图标字面量。
- 修复版已真机冒烟：Orbit/Palace 主要页面、IMAX 首页/AI、在线歌单加载 ✅；IMAX 其余页与纸本留给用户。

### Phase 18.7（2026-11-05）— 纸本全屏复刻 + 播放器预加载秒开

- 用户拍板：不要整页 fade + 飞行封面，改为**常驻预加载 WebView + 300ms 上滑淡入**。
- 新增 `playerStore.ts` + `playerHost.tsx`；MiniPlayer 直接 `openPaperPlayer()`，不再 measure/navigate；iOS 仍走 native PaperPlayer。
- `webPlayer.tsx` 增加 `hidden/immersive/onClose`；隐藏时 `almusic-asleep` 暂停动画；关闭用 `navigationRef`。
- 纸本逐屏对齐：插件/在线歌单详情改纸本抽出唱片；Deck 状态栏改 RN 原生；转盘中心纸质标签；设置页九组 tab；搜索占位文案；首页 AL 图标黑点。
- 播放器「歌词」快捷项接 `paper/LyricsPanel.tsx`。
- 剩余二级路由（TOP_LIST/RECOMMEND_SHEETS/ALBUM_DETAIL/ARTIST_DETAIL/LOCAL/下载/历史）仍 Mono。

### Phase 18.8（2026-11-05）— 主题二级页全量补齐 + 纸本常驻迷你播放器 + 搜索拖动

- 新增 `secondaryRegistry.tsx`；五个入口页统一走 registry，Mono 兜底。
- 纸本新增 `topList/recommendSheets/artistDetail/localMusic/downloading`。
- 其余主题各 5 页 + `details.tsx` 四个详情页（topListDetail/albumDetail/history/pluginSheetDetail）。
- 纸本搜索改 8 张/页横向分页，木箱 lip `1/N` + ‹ ›；真机 1/15→5/15 ✅。
- 纸本 MiniPlayer 改 App 根常驻（zIndex 30 / elevation 30）。
- APK 49,593,637 B（字体加入后包体增大）；真机验证纸本/ Cupertino/Orbit/Palace 多页 ✅。

### Phase 18.9（2026-11-05）— IMAX 下线 + 保真度管线 + 还原审计

- IMAX 主题删除（用户拍板），清理 themePresets/themeSpec/splash/入口/二级页/设置过滤；剩四套。
- 保真度管线 `tmp/fidelity/`：Playwright+Edge 导出 390×860、adb 截图/层级、compare/bands/offset/crop；设备 1272×2772，换算 390 宽 ÷3.2615。
- 审计结论（当时未修）：
  - Palace 系统性底色/材质/纸张色偏差、首页 ADMIT ONE 与 NO.031 位置、封面滤镜、AI 海报高度、详情数字样式。
  - Orbit 音乐库节点跳 `LOCAL` 而非 `LIBRARY`、首页整体下移、播放器 7.1.4 与进度弧重叠、搜索空态留白。
  - 差异均值：Orbit 9.1–45.9，Palace 25.2–67.3。
- 注意：390 设计稿 vs PLG110 363dp 会整体放大 1.073，后续对比需宽度归一。

### Phase 18.10（2026-11-05/06）— Palace/Orbit 还原修复 + 可拖进度条 + 纸本状态栏

- Palace 氛围层：底色 `#1C0A0E→#130709→#0B0405`、玫瑰/酒红光、vignette、双 projector、grain；PaperCard 改 `#F4E7C9→#E4D2AC→#D8C299` 渐变；新增 `CineCover`（SVG 灰阶+棕褐）；首页 ADMIT ONE 红章 / NO.031 右上；AI 海报 206；详情大号数字 + 长标题自适应。
- Orbit：音乐库节点/抽屉跳 `LIBRARY`，计数改歌单曲目总数；播放器 stage 全宽、ATMOS/7.1.4 回两侧；搜索空态 2×2 发现卡组 + RECENT FIELD 下移。
- 播放器进度可拖：Palace 透明 Slider 叠胶片条；Orbit 细进度条 + 时间；均 `onSeekingComplete → seekTo`。
- 纸本播放器：隐藏 `.statusbar/.punch`，AppStatusBar + insets，修复顶部重叠。
- APK 49,593,069 B；真机验证 Palace/Orbit/纸本 ✅。
- 保真度说明：整体下移主要是 363dp vs 390 换算差异。

### Phase 18.11（2026-11-06）— P0 优化（纸本播放器三连 + 入口逻辑）

- 纸本黑边：`fit()` 按宽度缩放 + 动态高度，唱盘区 flex 收缩。
- 纸本卡顿：`sendState` 按内容签名节流（约 1 次/秒）；封面 URL 不变不重写；blur 56→20、移除按钮 backdrop-filter、`will-change`、`contain`。
- 纸本转场：接上 `setPlayerHeroOrigin`；MiniPlayer measure 封面写 origin；WebView 回传 `.tt-record` 矩形；占位层封面飞入 260ms；已截到飞行中帧。
- 队列入口：`music-detail` 路由 `{ open?: "queue" }`；Orbit「查看队列」/Palace 票根队列直达队列页签；纸本迷你条队列直接开 PlayList。
- 资料库入口：`library` 路由 `tab` 参数；Orbit「我的歌单」→ sheets /「音乐库」→ recent；Palace Archive「歌单」→ playlists。
- 真机验证 ✅；APK 49,594,349 B。

### Phase 18.12（2026-11-06）— 影院主题改版 AL Cinema + 三主题歌词 + 去死按钮

- Palace 整体改为 **现代影院 AL Cinema**（黑金 LED/烟熏玻璃，避杜比商标）：
  - `palace/components.tsx` 调色板：`bg #050608 / brass #E8B464 / panel #0B0D11 / text #F2EEE5`。
  - 氛围层：顶部琥珀光 + 侧光 + vignette（撤 grain/projector）；`CineCover` 撤 sepia；PaperCard 改深色玻璃；Marquee 玻璃条 LED 线；Rail/文案中文化。
  - `themePresets` 名称 AL Cinema（kicker MODERN · LED，描述 现代影院 · 黑金 LED · 烟熏玻璃）；启动页注册同步；封面/预览图重生成；全主题清除 Dolby/杜比/ATMOS 字样。
- Palace 播放器：移除 screenArea maxHeight（修底部空白），stage flex:1 minHeight:300；玻璃控制面板；快捷行只留收藏/音质/下载/倍速；删队列控制按钮；进度条透明 Slider；歌词页签渲染共享歌词面板。
- Orbit 播放器同样移除 stage maxHeight、快捷行去重。
- **共享歌词面板** `src/pages/themes/shared/player/ThemedLyricsPanel.tsx`：
  - Modal：模糊封面底 + 三段 scrim + 状态栏；顶部曲目行；工具栏 翻译/字号/自动校准/更多；偏移 −0.2/+0.2s；点歌词 seek；自动滚动居中；上下渐隐；当前句 Spotify 式高亮（正文色、+2~3 字号、700、opacity 1；非当前句 .55）。
  - AL Cinema（琥珀/黑）、Orbit（红/黑）、Cupertino（白/暖白）三主题替换原有内联歌词 UI。
- 死按钮清理：Palace Settings 假开关删除、倍速接 `showPanel("PlayRate")`、本地模型卡接 `openModelSetup`；Orbit 假开关删除、加本地模型行；纸本 WebView CSS 隐藏头部共享按钮与最后一个重复 quick-action。
- 构建并覆盖安装（APK 49,589,977 B，2026-11-06 02:54）；bundle 校验含「自动校准/AL Cinema/歌词偏移/现代影院」，无 DOLBY/杜比/ATMOS。
- 真机验证：AL Cinema 首页/播放器/歌词面板（自动校准 −2.4s、+0.2s 生效、Spotify 高亮）、Orbit 播放器/歌词（偏移 −2.0s 跨主题持久化）、Cupertino 播放器/共享歌词面板 ✅。
- ~~发现新 P0（未修）~~：纸本播放器浮层点击穿透已于 2026-11-08 修复，详见 §8.1。

### Phase 18.13（2026-11-08）— 纸本浮层穿透修复 + 新机 PHB110 验证

- 根因：`PaperPlayerHost` elevation 40 > `PanelBase` wrapper 20 / 遮罩 0，Android 原生层级压住 RN 浮层。
- 修复：`panelBase.tsx` mask/kbContainer/wrapper → 41；`panelFullscreen.tsx` mask/wrapper → 41；`dialogs/.../base/index.tsx` backContainer → 42。
- 构建：tsc 0；assembleRelease 1m16s；APK 49,589,933 B，sha256 `75e0fb6692058c7340de9742b2f928c77f8db3d79a1a68648e3f00c3108a274b`；版本仍 0.8.6/400030。
- 新手机：OnePlus PHB110（Android 17 / API 37，1440×3216 + 1080×2412 双屏），全新安装；激活机器码 8BC0-8F67-B37B-E571 → 授权码 0508-7015-402B。
- 真机验证：音质「超高」、遮罩、倍速 1.3x、更多「下一首播放」、队列面板全部正常；无穿透、无假状态栏/黑边/重复更多；logcat 无 FATAL。
- 未上传阿里云盘。

### Phase 18.16（2026-11-08）— 代码收敛：层级常量 / ESLint 清零 / 真实控件 / AI 边界

- 版本：package.json 0.8.7，`build.gradle` versionCode 400031；最终 APK 49,609,925 B（2026-11-08 15:03，sha256 `0ce98a54…`），未装机验证。
- 层级：新增 `src/constants/layers.ts`，Panel/Dialog/Portal·Toast 改用常量；纸本宿主 40 / Panel 41 / Dialog 42 / Portal·Toast 43。
- 静态检查：ESLint 从 21 error 降到 0 error（143 warning）；tsc 0；Jest 从 2 suites / 28 tests 扩到 9 suites / 74 tests。
- Hook/并发：专辑详情、榜单详情、搜索、榜单列表改为请求序号 + mounted 标记 + 直接读 store，修掉旧闭包与分页竞态；音质/倍速面板统一走 `openPlayRatePanel`。
- AI：Release 禁用电脑 HTTP 兜底并加 8s 超时；本地生成支持 AbortSignal（离开页面即停止）；模型初始化失败给出明确错误；日推模型初始化/生成加 90s/120s 超时；重新生成先占锁再删旧数据；无限听加会话令牌防止旧结果覆盖。
- 死按钮：纸本设置页 9 组全部接真实 Config / 导航 / 清缓存；纸本资料库检查更新/关于/本地模型接真实动作；纸本原生播放器进度条支持拖拽 seek、「看歌词」可点；Cupertino 自动下载改为真实的移动网络下载开关；权限页开关可点击请求权限；删除 Orbit 假刷新图标、Cupertino 假拖动文案、AI 日推装饰性 33/45（改为真实倍速）。
- 主题分流：纸本榜单/专辑/历史二级页抽到 `paper/collectionRoutes.tsx` 并补齐 `secondaryRegistry` 四主题映射；纸本 AI 日推移除指向 Cupertino 无限听的跨主题入口。
- 2026-11-08 真机回归补充：发现 Orbit/Palace/Paper 首页未挂 `useAiDailyAutoTrigger` / `useInfiniteAutoExtend`，已补齐；`getLatestRecord()` 现在过滤掉歌单已删除或 0 首的旧记录；四套主题 AI 日推页只读取「今天」的记录，移除 `|| 30` 假数量与硬编码日期；`autoGenerateIfNeeded` 改为生成完成后再写 `autoAttemptDate`，进程中途被杀可在下次启动补跑。

---

## 7. 当前功能清单（按用户路径）

### 7.1 首页

- 四套主题各自首页；Mono 首页作为兜底（sceneHome）。
- 我的歌单横排：我喜欢的、我创建的、最近播放、AI 日推、全部本地/收藏歌单。
- 场景流：AI 日推四态卡、我的收藏、最近播放、插件模块（排行榜/推荐歌单前 3，5 分钟缓存）。
- 底部 MusicBar：封面/标题/副行、队列徽标、点击进播放详情；纸本为常驻迷你条。
- 抽屉（主题各自实现）：全部歌单、音乐库、AI 聊天、本地模型、系统设置、检查更新、关于 ALmusic、返回桌面/退出。

### 7.2 AI 聊天

- 链路：云端（可选）→ 本地（默认）→ 电脑 HTTP（仅 `__DEV__`，8s 超时）→ 清晰错误/离线兜底；来源标签「云端 AI / 本地 AI / 电脑 AI / 离线兜底」。
- 多轮记忆（6 轮）、会话持久化（≤40 条）、清空、快捷场景词、失败重试、pending 状态。
- 模型推荐先接地为真实歌曲；不足 3 首用关键词搜真实歌曲补齐；歌曲卡片可播、显示封面；失败 Toast。
- 云端设置：预设智谱/DeepSeek/自定义，Base URL + 模型 + Key，测试连接。

### 7.3 AI 日推

- 每日 30 首目标；自动生成（每天一次）；手动重试/重新生成；删除今日歌单可重生成。
- 种子歌手（画像）+ 关键词探索 + UGC 歌单共现。
- 卡组（Deck）：滑动选歌、右滑入队/左滑跳过/上滑收藏、自动试听 30 秒、可继续听整首、失败跳下一张、下一张预加载。
- 无限听 tab：开始/暂停、接下来列表、心情标签、换一组、保存歌单、结束；剩 5 首自动续批。

### 7.4 播放器

- 每主题独立播放器 + Mono 兜底。
- 共享功能：封面、标题/歌手/专辑、进度、上一首/播放/下一首、队列、收藏、音质、下载、倍速、歌词、更多。
- 歌词：各主题 UI；共享 `ThemedLyricsPanel` 支持翻译、字号三档、自动校准、偏移 ±0.2s、点行 seek、当前句高亮。
- 纸本：WebView 唱机、封面飞入、纸本歌词面板、队列面板、无黑边、状态栏适配。

### 7.5 其他

- 搜索：各主题一次并发 music/sheet/artist/album；艺人/专辑结果与详情；纸本唱片箱分页拖动。
- 资料库：歌单/最近/本地/下载；主题按 `tab` 参数初始化。
- 歌单详情：真实数据、AI 导语（`useSheetNote`）、播放全部、批量编辑。
- 设置：主题/启动页/背景/模式、插件、基本设置、定时、语言、备份、权限、检查更新、关于。
- 本地音乐/下载/历史/榜单/推荐歌单/歌手/专辑详情：主题二级页 + Mono 兜底。

---

## 8. 已知问题与待办

### 8.1 ✅ 已修复：纸本播放器浮层点击穿透（2026-11-08）

**现象（修复前）**：纸本主题播放器里点「音质」打开 RN 面板后，点击面板会穿透到 WebView 下层按钮：点「超高音质」实际触发底层「下载」；点面板行把收藏切成已收藏；点遮罩区直接关闭播放器。

**根因**：Android 上 `elevation` 决定原生命中顺序：`src/pages/themes/paper/playerHost.tsx` 宿主 `elevation: 40`，而 `src/components/panels/base/panelBase.tsx` 面板 `elevation: 20`、遮罩 0。

**修复**：
- 新增 `src/constants/layers.ts`：把 WebView 宿主 / Panel / Dialog / Portal·Toast 的层级收口成常量。
- `src/pages/themes/paper/playerHost.tsx`：宿主 `elevation: 40`（`ELEVATION.paperPlayerHost`）。
- `src/components/panels/base/panelBase.tsx`：maskWrapper / kbContainer / wrapper → `ELEVATION.panel`（41）。
- `src/components/panels/base/panelFullscreen.tsx`：maskWrapper / wrapper → `ELEVATION.panel`（41）。
- `src/components/dialogs/components/base/index.tsx`：backContainer → `ELEVATION.dialog`（42）。
- `src/components/base/portal.tsx` / `toast.tsx`：提到 43，避免提示被 WebView 宿主盖住。

**验证（2026-11-08，OnePlus PHB110 / Android 17）**：音质面板「超高音质」→ 标签变「超高」，未触发下载、未关播放器；遮罩点击仅关面板；倍速 1.25x → 1.3x；更多面板「下一首播放」生效；迷你条队列面板打开/关闭正常；播放器无假状态栏/黑边，头部无共享按钮、快捷行无重复「更多」；logcat 无 FATAL/JavascriptException。APK 49,589,933 B，sha256 `75e0fb6692058c7340de9742b2f928c77f8db3d79a1a68648e3f00c3108a274b`，版本仍 0.8.6/400030。

**2026-11-08 复验（0.8.7 / PHB110 内屏）**：安装 15:40 构建后重跑纸本播放器：音质面板在 WebView 之上正常显示，选择「超高」后标签变为「超高」且未触发下载；倍速面板选择 1.25x 后标签 1.3x；更多面板、队列面板（30 首）、歌词面板均正常覆盖且不穿透；在 WebView 进度条上从 1:09 拖到 2:13，真实 seek 生效；关闭歌词/播放器后回到纸本首页，迷你播放器仍在；logcat 无 FATAL/JavascriptException。该次复验对应构建包含层级常量与纸本进度条修改。

### 8.2 P1：主题化未覆盖的通用页面

- 设置子页（插件/基本/备份/权限等）头部已主题化（`SettingsSubHeader`），正文仍是 Mono 样式；需要按主题拆正文外壳。
- 纸本 `musicDetail` 在 Android 仍可能创建第二个 WebView（当前入口基本不会触发）。
- 纸本 WebView 已支持 pointer 拖拽 seek；纸本原生详情播放器本次补了可拖拽进度条与真实 seek。
- panels（音质/倍速/更多/队列）仍是 Mono 样式。
- 纸本视觉回归截图未入库；保真度管线需要宽度归一后再对比。

### 8.3 P2：产品/工程债

- 版本号已 bump 到 0.8.7/400031；0.8.7 尚未上传任何渠道。
- 线上更新清单仍是 0.7.8；阿里云盘有 0.8.9 包（2026-12-01 上传），ModelScope/GitHub 清单未更新。
- iOS 自 Phase 9 后未重建；0.8.x 主题/共享歌词/AL Cinema 均未移植；iOS 26.x 真机兼容未验证。
- 3B 模型仍有歌名幻觉（聊天接地兜底；日推用歌手搜索不受影响）。
- 关键词搜索可能命中「标题=关键词」的烂歌（已过滤大部分）。
- 音源 403 是插件生态常态；播放前验源 + Toast。
- 阿里云盘分享链接 API 固定 403，只能 App 内手动分享。
- 0.8.8/0.8.9 改动已提交（此前基线 `94b74f4` = 0.8.7）；`src/core/license/` 被 gitignore；工作区未跟踪的截图/杂物不要入库。
- 应用内更新清单下载源里的 gh-proxy/ghproxy.net 可能失效，需要时改用 ModelScope 直链。

### 8.4 已验证/未验证清单

**已真机验证**：0.7.8 授权、0.8.3 播放器/卡组、0.8.4 崩溃补丁、0.8.5 无限听/设置返回/店员推荐、0.8.6 修复版 Orbit/Palace/在线歌单、18.7 纸本预加载/插件歌单/九 tab、18.8 纸本二级页/搜索拖动/常驻迷你条、18.10 Palace/Orbit 还原/拖动 seek/纸本状态栏、18.11 纸本黑边/卡顿/飞入/入口、18.12 AL Cinema/共享歌词/自动校准、2026-11-08 0.8.7 纸本浮层/音质/倍速/更多/队列/歌词/WebView 拖拽 seek/四主题切换、16:32 最终包 0.8.7 四主题重启切换、AI 日推生成/重新生成/首页即时刷新、AI 聊天本地回复与真实歌曲接地（PHB110 内屏）、2026-12-02 0.8.9 P2 三项（启动恢复 / AI 推荐回退 / 受控 403 换源重试，PHB110）。

**未验证**：0.7.9 真机（用户取消）、0.8.0/0.8.1/0.8.2（无设备）、IMAX 其余页与纸本部分页（主题已删/用户自验）、iOS 0.8.x、线上更新 0.6.3→0.8.x 全链路。

---

## 9. 构建、测试与复现

### 9.1 环境变量（每个新 shell 都要注入）

```powershell
$env:JAVA_HOME = 'C:\Program Files\Eclipse Adoptium\jdk-17.0.19.10-hotspot'
$env:ANDROID_HOME = 'C:\Android'
$env:Path = "$env:JAVA_HOME\bin;C:\Android\platform-tools;$env:Path"
```

### 9.2 Android Release 出包

```powershell
Set-Location C:\MusicFree\android
.\gradlew.bat assembleRelease --no-daemon -PreactNativeArchitectures=arm64-v8a
```

- 产物：`android/app/build/outputs/apk/release/app-arm64-v8a-release.apk`
- 首次编译 llama.cpp 需 15–40 分钟；增量约 2–3 分钟。
- 模型不内置；`android/app/src/main/assets/models/` 应为空。
- `android/app/build.gradle` 的 `versionCode` 是硬编码 `400033`；`versionName` 读 `package.json` 的 `version`。改版本要同时改两处。
- `splits` 只出 arm64；`universalApk false`。
- Release 签名回退 `debug.keystore`（`fac61745…`）；可覆盖安装旧包并保留数据。

### 9.3 打包缓存/文件坑（高频）

1. **BOM**：PowerShell `Set-Content -Encoding utf8` 会写 BOM，导致 expo-modules-autolinking `JSON.parse` 报 `Unexpected token '﻿'`。改 `package.json`/`build.gradle` 后用字节检查 `EF BB BF`，必要时用 .NET `UTF8Encoding($false)` 或 Python 写。
2. **Metro bundle 缓存**：只改 `app.json` 时 Gradle 可能仍判 `createBundleReleaseJsAndAssets` UP-TO-DATE，装出来的还是旧 bundle。必须删除：
   - `android/app/build/generated/assets/createBundleReleaseJsAndAssets`
   - `android/app/build/intermediates/sourcemaps/react/release`
   - `%TEMP%\metro-cache`
3. **图标名审计**：主题里写图标名（`name`/`icon` 字面量）必须与 `IIconName` 联合类型一致；否则 `iconMap[name]` 为 undefined → 整页 ErrorBoundary。已有脚本比对全部 `src/pages/themes/**/*.tsx`。常见错误：`musical-notes`→`musical-note`、`clock`→`clock-outline`。
4. **npm install**：会重置 `node_modules`；`patch-package` 自动应用 `patches/` 两个补丁。若 llama.rn 的 NDK 属性被重置，确认 `node_modules/llama.rn/android/gradle.properties` 的 `RNLlama_ndkversion` 或 rootProject `ndkVersion=26.1.10909125`。
5. **路径**：工程必须在短路径；移动后清 `.gradle/.cxx/build/~/.expo`。
6. **adb 设备**：`adb devices` 无设备时先重启 adb server / 换 USB 口；OPPO 的 logcat 缓冲在 USB 重连时可能被清空，但 App 进程不崩。

### 9.4 测试命令

```powershell
cd C:\MusicFree
npx tsc --noEmit
npx eslint src --ext .ts,.tsx
npx jest --silent
```

- 最近记录：tsc 0、eslint 0 error、Jest 28/28（Phase 16.1）。后续主题改动主要靠真机冒烟 + 截图。
- Jest 配置忽略 `.ai-train` 的 llama.cpp e2e。

### 9.5 真机安装与截图

```powershell
adb install -r "C:\MusicFree\android\app\build\outputs\apk\release\app-arm64-v8a-release.apk"
adb shell am force-stop fun.upup.musicfree
adb shell monkey -p fun.upup.musicfree 1
adb logcat -d | Select-String "FATAL|JavascriptException|ErrorBoundary"
```

- 保真度截图：`tmp/fidelity/capture_device.ps1`、`ui_dump.ps1`；设备 1272×2772，390px 设计稿宽 = 1272/3.2615≈390。
- 对比脚本：`compare.py`（差异板）、`bands.py`（横向条带）、`offset.py`（偏移）、`crop.py`（裁剪放大）。源码包内放在 `tools/fidelity/`（不含截图）。

### 9.6 授权码生成（仅本机，私钥不进包）

```powershell
node C:\MusicFree\.ai-train\license\gen_license_v2.mjs <设备码>
```

- 设备码形如 `B0D4-3A08-74A4-394E`；输出 `AL2-<128 位 hex 签名>`。
- 私钥：`.ai-train/license/ed25519_private.hex`；丢失后无法补发新码。
- 轮换密钥需要重新生成 Ed25519 密钥对、替换 `verify.ts` 公钥并发布新版 App；旧码会全部失效。
- `license_secret.txt` 与 `gen_license.html` 是旧版 HMAC 遗产，别再用于新设备。

### 9.7 iOS（暂停）

- 工程自带 `ios/`，Phase 9 适配仍在；`llama.rn 0.8.3` 有 podspec。
- CI：`.github/workflows/ios.yml`（macos-15、pod install、xcodebuild 无签名、artifact）。
- 推送：SSH over 443 + Deploy Key（`C:\MusicFree\tmp\gh_ed25519`，仅本机）。
- 0.8.x 主题未移植；恢复前先决定是否继续维护 iOS。

---

## 10. 分发渠道现状

| 渠道 | 当前内容 | 说明 |
|---|---|---|
| 本地 APK | 0.8.7 / 49,609,925 B（2026-11-08 15:03） | 包含本次代码整理；未装机验证、未上传 |
| 阿里云盘根目录 | `ALmusic-0.8.6-arm64.apk` 40,747,565 B | 2026-11-04 19:12 上传的 18.6 修复版；**不含 18.7→18.12** |
| 阿里云盘「MusicFree-iOS 安装包」 | IPA + AltStore/AltInstaller + 说明 | Phase 9 |
| 阿里云盘「MusicFree-源码备份」 | 2026-10-31 源码 zip + 总结 | 旧版；本次需另行上传 |
| ModelScope 更新清单 | **0.7.8**（versionCode 400022） | 应用内更新会提示升级到 0.7.8；不要用它验证 0.8.7 |
| ModelScope 模型仓库 | Q2/Q4/Q6 三档 | `again121212/qwen2.5-3b-music-gguf` |
| GitHub Release `app-updates` | 早期版本（0.7.6/0.7.7 附近） | 0.7.8 起用户要求不再上传 GitHub |
| GitHub `alau128/musicfree-ios` | iOS CI + 源码镜像（停在 Phase 9） | 桌面端如需推送，需重新配置 Deploy Key |

**分发注意**：
- 阿里云盘分享链接 API 固定 403（「请升级至最新版本使用此功能」），只能 App 内手动分享。
- 旧包 `ALmusic-0.7.0` 是崩溃包、`0.7.6/0.7.7` 已作废，不要再用。
- 若要发新版本：先 bump version/versionCode，再构建、校验、上传 ModelScope（APK + version.json）和阿里云盘。0.8.9 仅上传了阿里云盘，线上清单未动。

---

## 11. 桌面端接手建议（按顺序）

1. ~~先修 P0 浮层穿透（§8.1）~~ **已于 2026-11-08 修复；41/42 版本已真机验证，层级常量整理后的构建未复验**。
2. **0.8.7 / 400031 已 bump 并构建**（15:03，49,609,925 B）；真机回归四套主题的关键路径（首页/日推/搜索/播放器/歌词/设置/二级页）待做。
3. **补 P1 主题化**：设置子页共享主题外壳（当前仅头部主题化，正文仍是 Mono）；panels 主题化。
4. **补 P2 工程债**：把 Phase 17.2→18.15 提交 git（建议拆成 3–4 个 commit：主题框架/四主题/纸本/AL Cinema+歌词）；更新线上清单到 0.8.7；整理 README/许可（AGPL 署名）。
5. **不要**在没有真机验证的情况下直接发版；主题改动容易触发图标名/布局/层级问题。
6. **不要**把 `license_secret.txt`、`gen_license.html`、API key、ModelScope token、阿里云登录态、GitHub Deploy Key 放进任何源码包/公开仓库。
7. 如果要做 iOS：先确认是否继续维护，再按 Phase 9 的 CI 链路重建；0.8.x 主题需要逐屏移植，工作量大。

---

## 12. 本次源码包说明

### 12.1 包内容

```
MusicFree-src-2026-11-07/
├── PROJECT_SUMMARY.md            # 本文件
├── MANIFEST.md                   # 包清单与排除项
├── GIT_STATE.md                  # Git 状态与恢复说明（不含 .git）
├── MusicFree/                    # 完整工作区源码（最新状态）
│   ├── src/                      # 514 文件（含 src/core/license/，见下）
│   ├── android/                  # 源码 + gradle 配置（不含 build/.gradle/models）
│   ├── ios/                      # iOS 工程
│   ├── patches/                  # track-player + llama.rn 补丁
│   ├── generator/                # 插件嵌入生成器
│   ├── local-repo/               # kotlinaudio v2.1.0 本地 Maven
│   ├── .github/ .husky/ .bundle/ # CI / hooks / bundler 配置
│   ├── design/                   # 设计稿文本版（HTML/tokens/covers/refs；不含大预览图/zip）
│   └── 根配置文件                  # package.json/lock、app.json、babel/metro/tsconfig/jest 等
├── ai-train/                     # 训练工程（脚本/配置/数据/eval/插件）
│   └── license/gen_license_v2.mjs  # Ed25519 生成器（gen_license.py 为旧版）
├── phase1/                       # Phase 1 Feed 桥接验证
├── build-notes/                  # llama.rn 修改后的 gradle.properties 原件
├── docs/                         # iOS 安装说明
└── tools/
    ├── fidelity/                 # 保真度对比脚本（不含截图）
    └── ops/                      # ModelScope/阿里云上传脚本（凭据外置）
```

### 12.2 明确排除

- `node_modules/`（8.6GB，`npm install` 重建）
- `android/app/build/`、`android/build/`、`android/.gradle/`、`.cxx/`（构建缓存）
- `android/app/src/main/assets/models/*.gguf`（模型在线下载）
- `.ai-train/venv`、`models`、`out`、`hf-cache`、`llama-src`、`ms-home`、`tools`、`license-app`、`torchinductor_*`
- `tmp/` 全部（含 SSH 私钥、APK、截图、日志）；仅保留 `fidelity`/`ops` 脚本副本到 `tools/`
- `design/themes/previews/`、`design/themes/*.zip`、`design/themes/*.png`、`design/*.png`（大预览图）
- 根目录 `截图/`、`捕获*.PNG`
- 所有密钥/token/登录态：`.ai-train/api_key.txt`、`ms_token.txt`、`license/ed25519_private.hex`、`license/license_secret.txt`（旧版）、`license/gen_license.html`（旧版）、`~/.aligo/aligo.json`、`tmp/gh_ed25519`
- `.git/`（Git 提交已含 0.8.9，见最新 commit）

### 12.3 关于 `src/core/license/`

- 源码包**包含** `src/core/license/license.ts`、`verify.ts` 与 `LicenseGate.tsx`，否则工程无法通过编译（`src/entry/index.tsx` 直接 import）。
- 2026-12-01 起已移除 `SK_A/SK_B`；`src/core/license/` 只含 Ed25519 公钥与校验逻辑，不含任何签名私钥，可以随源码公开。
- `.gitignore` 目前仍排除 `src/core/license/`；若要公开发布源码，可自行移除该规则。
- 私钥在 `.ai-train/license/ed25519_private.hex`，**属于机密**，不进源码包、不进公开仓库。
- 旧的 `license_secret.txt` 与内嵌密钥的 `gen_license.html` 仅用于旧 12 位码，不建议继续使用。

### 12.4 压缩包校验

- 文件名：`MusicFree-src-2026-11-07.zip`
- 生成后附：字节数、sha256（见最终回复/`MANIFEST.md`）。

---

## 13. 附录

### 13.1 模型与训练

- 基座：`Qwen2.5-3B-Instruct`；微调：QLoRA（LLaMA-Factory）。
- 数据：`.ai-train/data/{daily_samples.jsonl,chat_samples.jsonl,music_train.json,music_eval.json}`。
- 配置：`.ai-train/configs/qlora_full.yaml`（2 epochs、lr 1e-4、accum 16、packing、GC、eval_steps 20、best by eval_loss）。
- 训练结果：108 步 / 36m15s；train_loss 1.435、eval_loss 1.041。
- 导出：merge → f16 GGUF → `llama-quantize q4_k_m`；三档量化已上传 ModelScope。
- 评测脚本：`.ai-train/scripts/eval_compare.py`；结论：微调后 0 例歌手名当关键词，聊天 100% 输出 3-4 首 + aiComment；3B 仍有歌名幻觉。

### 13.2 保真度管线

- 基准：设计稿 HTML 390×860，`capture_html.py` 用 Playwright+Edge 逐 `.phone` 导出 + 节点坐标 manifest。
- 真机：`capture_device.ps1` 截图、`ui_dump.ps1` 层级。
- 对比：`compare.py` 差异板、`bands.py` 横向条带、`offset.py` 偏移、`crop.py` 裁剪放大、`summary.py` 汇总。
- 参考：`ref/{orbit,palace}` 7 屏；真机 `dev/*`（截图不入源码包）。
- 设备 1272×2772；390 设计宽 ÷3.2615。注意 390 vs 363dp 的 1.073 整体放大。

### 13.3 关键常量/路径

| 项 | 值 |
|---|---|
| AI 日推目标 | 30（降级 24，预算 180s，种子 10，探索 4，共现 5） |
| 聊天 history | 最近 6 轮 |
| 会话持久化 | MMKV `ai.Chat` ≤40 条 |
| 模型存储 | App filesDir；APK assets 不含模型 |
| 模型下载 | ModelScope 直链；SHA256 校验 |
| 纸本播放器 | `assets/paper-player.html`；宿主 elevation 40；面板 41 / 对话框 42 / Toast 43（`src/constants/layers.ts`） |
| 主题数 | 4（+ Mono 兜底） |
| 包名/签名 | `fun.upup.musicfree` / debug `fac61745…` |
| 版本 | 0.8.7 / 400031 |
| 最新 APK | 49,609,925 B / sha256 `0CE98A54…72A8EBE00`（2026-11-08 15:03） |
| 线上更新 | 0.7.8 / 400022（ModelScope） |

### 13.4 术语

- **Core A / Core B**：AI Brain（模型/推荐）与 Player Engine（插件音源/播放）的解耦。
- **接地（songResolve）**：把模型编造的歌名替换成真实可播条目。
- **种子歌手**：画像里权重最高的常听歌手，用于搜真实未听曲。
- **共现歌单**：UGC 歌单里同时出现多位常听歌手，作为「小号协同过滤」。
- **Deck/卡组**：AI 日推的滑动试听卡片。
- **Mono**：默认真黑扁平主题，作为通用页面兜底。
- **Paper Host**：纸本主题常驻的 WebView 播放器宿主。

---

*文档结束。若与代码不一致，以 `C:\MusicFree` 工作区代码为准。*