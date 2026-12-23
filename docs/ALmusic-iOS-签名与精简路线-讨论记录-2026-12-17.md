# ALmusic iOS 路线讨论记录（背景播放 / 签名 / 5s / 砍 RN 方案 B）

> 2026-12-17（接续 `ALmusic-Web-iOS-构想-2026-12-17.md`）
> 状态：讨论记录，**尚未拍板，未写代码**
> 核心结论：**方案 B（极薄原生壳 WKWebView + HTML 前端）是「砍 RN 并复用 UI」的推荐落地形态**；5s 上可做到「iOS 12 年代的 Apple 品质」，做不到 iOS 18 的玻璃/触感级。

---

## 1. iOS 后台播放的事实边界（对构想文档 §0/§3 的细化）

- **普通 Safari 标签页**：部分 iOS 版本下 `<audio>` 锁屏/后台仍会继续响，Media Session 能在锁屏/控制中心显示歌名封面和切歌按钮。但这是 Safari 自己的后台媒体特权，**不稳定、随版本变**；一旦接 Web Audio（AnalyserNode 可视化）或切到主屏 PWA 独立模式基本就停。不能当功能承诺。
- **主屏 PWA（standalone）**：长期明确是断的——WebKit bug 198277（并入 232909）；iOS 16/17 仍有反复报告（261858）。
- **第三方 iOS 浏览器**：全 WebKit，同样锁屏即停（Firefox iOS #30864，2025-11）。
- **Wake Lock** 只保「屏幕不自动熄灭」，**Media Session** 只保「锁屏有封面与切歌按钮」，**保不了合上盖子还出声**。
- 参考：[WebKit 198277](https://bugs.webkit.org/show_bug.cgi?id=198277) · [203293](https://bugs.webkit.org/show_bug.cgi?id=203293) · [261858](https://bugs.webkit.org/show_bug.cgi?id=261858) · [Webventures 时间线](https://webventures.rejh.nl/blog/2024/history-of-safari-show-stoppers/) · [Firefox iOS #30864](https://github.com/mozilla-mobile/firefox-ios/issues/30864)
- 推论：**要 iPhone 锁屏出声，必须原生 App**；网页版定位只能是「亮屏前台沉浸屏」或「PC 出声时的手机遥控 + 歌词屏」。

## 2. 签名问题（全能签一类工具）

- 全能签/轻松签只做「给现成 `.ipa` 重签并装到 iPhone」，**不解决 IPA 从哪来**，也不保证不掉签。
  - 企业/共享证书：随时被吊销（掉签闪退），付费「稳定签」同样不可控；全能签自身也靠企业证书安装，会掉签。
  - Apple ID 免费自签：**7 天有效、最多 3 个 App**、iOS 16+ 需开发者模式；要交 Apple ID 账号密码给第三方 App（建议小号）。到期重签；掉签后只能重装。
  - 付费「个人证书/超签」：本质仍是租借企业资质，跑路/封禁风险同上。
- 项目现状：**已有 unsigned IPA**（Phase 9，GitHub Actions macOS 构建，`MusicFree-unsigned.ipa` 12.5MB，ModelScope + 阿里云盘有），可直接拿去签。但它是 **2026-10-31 的 0.7.x**；iOS 目录此后未动，0.12.1 的网易云歌单融合/取链解耦等都没进 iOS 包。要最新版需推 `master` 触发 `.github/workflows/ios.yml`（macos-15 / `-quiet` / unsigned）重新出包。
- 原生包装好后**锁屏/后台播放是系统级支持的**（Info.plist 已配 `UIBackgroundModes: audio`，react-native-track-player 原生播放）——这正是网页版给不了的。
- 风险：10-31 的 IPA 从未在 iOS 26 真机验证（RN 0.76.5 + 旧 Xcode）；黑屏/闪退是兼容问题，签名工具救不了。
- 更干净替代：$99/年 开发者账号 ad-hoc（1 年有效、100 台）/ TestFlight；或 Sideloadly/AltStore（开源，需电脑）。

## 3. iPhone 5s + 越狱评估

- 越狱能**彻底解决签名**（AppSync Unified / 越狱后随便装 IPA，不过期），checkra1n/unc0ver 支持 5s iOS 12.5.7（semi-tethered，重启后需重新引导）。
- **但 5s 对 ALmusic 是死路**（与 AI 无关）：
  - 最高 iOS 12.5.7 vs 现工程 **RN 0.76.5 最低 iOS 15.1**（0.72–0.75 最低 13.4，只有 ≤0.71 才支持 iOS 12.4）。现成 IPA 装不上。
  - 1GB RAM + A7 双核：本地 3B 模型 Q2 1.27GB / Q4 1.93GB 无法加载（6GB RAM 才推 Q2、8GB 推 Q4）。
  - 4 寸 640×1136（320×568pt）：UI 全要压紧。
  - iOS 12 多年停更，安全风险；别登主 Apple ID。
- 若必须 iPhone + 永久签名：**iPhone 8 / X + iOS 16.0–16.6.1 → TrollStore**（免越狱永久签），或 **palera1n** 越狱（checkm8，A11 及更早，iOS 15+）。满足 iOS 15.1+，App 主体可跑，但 2–3GB RAM 跑不了本地模型（AI 只能云端 GLM / 电脑 llama-server）。
- 若只是要便宜专用听歌机：二手安卓（6–8GB RAM + 64/128GB）直接跑 0.12.1 APK，完胜 5s。

## 4. 砍掉 AI 的「无 AI 精简版」

- AI 代码量：`src/pages/aiChat` 16 文件 ~4,972 行、`src/pages/aiDaily` 9 文件 ~5,098 行、`src/core/model` 4 文件 ~988 行；`aiProfile.ts` 262、`aiSkip.ts` 102、`aiJsonParse.ts` 86 行；另有 50 个文件含 AI 引用（多为路由/抽屉/首页卡/主题入口，删入口或隐藏）。
- 删 `llama.rn` 是最大利好：Podfile 注释写明 `RCT_NEW_ARCH_ENABLED=0` 就是因为它（老架构原生模块）；Android 侧同理少一个重原生依赖。
- APK 体积基本不变（现 49.7MB/0.12.1，模型本来就不打包，首启下载）；省的是依赖复杂度与启动负担。
- 成本：**约 0.5 天，低风险**（对 Android/iOS 现有 RN 工程都是净收益）。

## 5. 「复用 UI，砍掉 RN」的两条路

先澄清：**RN 的 UI 不是可复用代码**——`pages` ~59.8k 行 TSX（四主题占 35k 行：cupertino 7.9k / orbit 6.6k / palace 7.5k / paper 11.1k / shared 1.8k）+ components 11k 行 + core 10k 行；离开 RN 跑不起来。真正能搬的是 `design/*.html` 30 个原型（视觉参考）、纯 JS 的网易云插件 `netease-clean.js`、插件沙箱（`src/core/pluginManager/plugin.ts` 1028 行 + `index.ts` 614 行，用 `new Function` 注入 require/axios/env/console → 搬到 iOS 自带 JavaScriptCore 可行）以及 ~2–3k 行框架无关业务规则。

### 方案 A：原生 UIKit 重写（5s 是 iOS 12，SwiftUI 要 iOS 13+，只能 UIKit）
- 要重写：首页/搜索/歌单/榜单/播放器/歌词/队列/抽屉/设置/本地；播放换 AVPlayer + MPNowPlayingInfoCenter/MPRemoteCommandCenter；存储换 UserDefaults/SQLite。
- 粗估：一套主题 **2–4 周**；每多一套主题 +3–5 天；四主题 1.5–2 个月。之后每条功能 Android/iOS 两份代码。
- 优点：后台/锁屏原生稳、1GB 无压力、纯系统框架 CI 极简、越狱后 AppSync 随便装。

### 方案 B：极薄原生壳 + HTML 前端（**推荐**，最省且与昨晚网页版构想合并）
- HTML/CSS/JS 重写一份 UI（即网页版 UI），塞进几百行 Swift WKWebView 壳。
- 壳内 **原生 AVPlayer + AVAudioSession(.playback) + UIBackgroundModes: audio** 播放 → 后台/锁屏 100% 可靠；锁屏/控制中心走 MPNowPlayingInfoCenter + MPRemoteCommandCenter（播放/暂停/切歌/拖进度/封面）；来电打断、拔耳机暂停、路由变化走 AVAudioSession 通知转 JS。
- 网易云插件在壳内用 JavaScriptCore 跑（`new Function` 沙箱 + NSURLSession 桥），HTTP 走原生，**不依赖电脑 Host**。
- JS 与壳用 WKScriptMessageHandler 桥接；登录态/缓存本地存储（WKWebView 的 IndexedDB/localStorage 在 iOS 12 可用，或壳侧文件）。
- 同一份 HTML 同时服务：5s 壳（iOS 12 精简档）、现代 iPhone Safari/PWA（现代 iPhone 完整档/真毛玻璃/真频谱/Wake Lock）、PC 网页版 `/remote` /歌词大屏（与昨晚构想合流）。
- 粗估：HTML 前端（一套主题、复刻现有结构）**1–2 周** + 壳与播放/插件桥 **3–5 天**。
- 代价：UI 仍是重写（换成 HTML），以后维护 Android RN + Web 两套；5s 上壳体验不如原生顺滑。

### 对比
- 对「只要 5s 能听歌 + 现有界面」：**降 RN 到 0.71（3–7 天）最省**（估 3–7 工作日，乐观 2–3 天，悲观 1–2 周；同一套代码全主题保留；需整套依赖退回 2022–2023 版：react 18.2、expo SDK 47–48、track-player 3.x/4.0、reanimated ~3.0、screens 3.x、gesture-handler 2.1x、flash-list 1.4/1.5、svg 13、webview 12 等；CI 的 macos-15 + 新 Xcode 编 0.71 可能需补丁或旧 runner）。
- 方案 A 投入最大、最不划算。方案 B 适合本来就认可网页版方向的情况；**当前讨论倾向 B**（用户关注 B 的沉浸式/Apple 感）。
- 无论哪条，4 寸屏适配都省不掉。
- 参考：[RN 0.76 公告（最低 iOS 15.1）](https://reactnative.dev/blog/2024/10/23/release-0.76-new-architecture) · [讨论 #812](https://github.com/react-native-community/discussions-and-proposals/discussions/812)

## 6. 方案 B 的「沉浸式 / 高科技 / Apple 感」可行性

**壳给的（真原生）**
- 原生 LaunchScreen 启动屏；状态栏样式/隐藏控制；禁用回弹/长按菜单/缩放。
- 锁屏/控制中心完整「正在播放」（同系统音乐 App）：封面/标题/进度/播放暂停切歌拖进度；来电打断、拔耳机暂停、路由切换。
- 原生 AVPlayer + Background Audio。
- 壳可选做边缘手势返回/弹出动效。

**Web UI 给的**
- 系统字体 SF Pro + PingFang SC（iOS 12 自带）；大标题/细字重、精确字距行距。
- iOS 弹性曲线（如 `cubic-bezier(0.32, 0.72, 0, 1)`）；切歌 800ms 背景/主色过渡、歌词逐行浮起、按压缩放；只动 transform/opacity → A7 可 60fps。
- 玻璃质感：iOS 12 WKWebView 支持 `-webkit-backdrop-filter`，但 A7 上忌大面积；用渐变 + 半透明 + 细描边 + 低分辨率预模糊封面替代（切歌时低分辨率 canvas 一次算好模糊图/或壳原生生成）。
- 图标：SF Symbols 在 iOS 12 没有 → 内联 SVG 线性图标（1.5–2px、圆端）。
- 环境光主色：壳内取封面字节（原生桥绕跨域）→ 算主色作 CSS 变量，800ms 过渡。
- 所有列表虚拟滚动、控图层、少 `will-change`（1GB RAM）。

**5s 上会打折的**
- 无 Taptic Engine（iPhone 6s 才有）→ 无触觉反馈。
- 无全面屏/手势条/灵动岛，4 寸 320×568pt：设计要压紧，观感更像 iOS 9–10 的精致，而非 iOS 18 玻璃。
- 大模糊滤镜贵 → 预模糊方案。
- 实时频谱可视化：原生 AVPlayer 音频 Web Audio 分析不了（除非壳里做 `MTAudioProcessingTap` 把频谱送出，工程量大）；5s 版先做主色呼吸光晕意象可视化，现代 iPhone Safari `<audio>` 版再上真频谱。

**分档策略**：同一套 HTML 分「效果档位」——5s 壳按 UA/特性检测走精简档（少模糊、30/60fps 自适应），现代 iPhone Safari/PWA 走完整档（真毛玻璃、真频谱、Wake Lock）。5s 上是「经典版」，现代设备是昨晚构想的 After Hours / 影院酒红完整沉浸。

**结论**：能——5s 上做到「iOS 12 年代的 Apple 品质」没问题；要 iOS 18 级玻璃+触感+全面屏冲击力要现代 iPhone 走 Safari/PWA 那条。

---

## 7. 进展（2026-12-18）：方案 B 第一步已出 5s HTML 原型

- 用户拍板：**先出 5s HTML 原型**；5s 机器已有、可越狱/已越狱。
- 交付：`C:\MusicFree\design\al-5s-prototype.html`（单文件、零外部请求、无框架、无 `flex gap` / `inset` / `aspect-ratio` / `clamp()`，避免 Page 级 `backdrop-filter`，图标全部内联 SVG `xlink:href`，事件用 touch/mouse 而非 Pointer Events，兼容 iOS 12.5.7 WKWebView）。
- 桌面打开即见 5s 机身（320×568 屏 + 上下边框/Home 键），顶部有一排跳转按钮（首页/抽屉/AI 日推/卡组试听/播放器/歌词/播放队列/更多面板/搜索/歌单列表）；窄屏（真 5s）自动去机身全屏。
- 已实现并可交互：启动页（自动 1.35s 淡出，可点跳过）、首页（问候/我的歌单 rail/AI 日推卡/排行榜/推荐歌单/迷你播放条）、抽屉（歌单/音乐库/云端 AI/系统设置/关于）、AI 日推（每日 30 首 + 懂你的无限听两 tab、重新生成确认与生成中态、行内收藏/不喜欢）、卡组试听（出现即播 30s 模拟、右滑入队/左滑跳过/上滑收藏 + 按钮兜底、试听结束「继续听整首」、完成页）、播放器 A+D（封面环境色渐变、进度拖动、循环模式、六个快捷操作）、歌词（逐行高亮、点句跳转、翻译、字号、偏移、搜词/歌词源）、功能面板 12 项（收藏/音质/下载/倍速/评论/分享/下一首播放/添加到歌单/关联歌词/定时关闭/查看原图/清除缓存）、队列 sheet（跳播/移除/清空）、搜索（关键词过滤、热门词、点按即播）、歌单列表与榜单/推荐歌单分组、云端 AI 设置（预设/Key/启用）、系统设置（常亮/默认音质/定时/翻译/清空历史）、关于 ALmusic。
- 演示数据：30 首曲目、8 套 CSS 渐变封面、中英文各一套原创演示歌词（带译文）；播放/试听/下载为模拟，壳内由 AVPlayer / JavaScriptCore 插件接管。
- 已用 Edge headless + Playwright 在 320×568 与 1440×960 两种视口回归：0 JS 报错、无横向溢出；截图在 `C:\MusicFree\tmp\5s-test\out\`。
- 未做（下一步候选）：薄壳 Swift（WKWebView + AVPlayer + AVAudioSession + JavaScriptCore 插件桥 + 锁屏控制）尚未开始；主题切换（5s 精简档先固定 Mono Lime 暗色）；本地媒体库读取。

---

## 8. 待拍板 / 下一步（2026-12-17 原始记录，保留）

1. 路线未定：① 先做「无 AI 精简版」（0.5 天，对现工程有净收益）→ ② 是否走方案 B（HTML 前端 + 薄壳，先出 5s 尺寸 320×568pt 的 HTML 原型看效果）；③ 或先做 RN 0.71 降级探路分支；④ 或先触发 iOS CI 用现成旧 IPA 给越狱机/全能签验证。
2. 尚未确认：5s 是已有闲置机还是打算买；目标 iPhone 型号/iOS 版本；iOS 版是自用还是给别人装。
3. 未写任何代码。（2026-12-18 更新：已按用户选择完成 ② 的 5s HTML 原型，见 §7。）

---

## 9. 新 UI 方向探索（2026-12-18，grilling 后拍板）

- 用户提出「转变思维，给 5s 做一个新 UI」，不再一比一复刻现有界面；经过两轮追问确认边界：
  - **三层全推翻**：视觉、交互、信息架构一起重来；功能能力不减，但入口/页面/手势可重排。
  - **定位**：5s 独立产品线（ALmusic Pocket 心态，不背安卓 0.12.1 与四主题包袱），可作下一代 UI 试验田。
  - **砍 AI**：彻底没有 AI 日推 30 首、懂你的无限听、云端 AI 设置/Key、AI 文案与入口。
  - **每日推荐**改为联动**网易云每日推荐**（沿用现有 App 的方案）+ 规则聚合，不再由大模型生成。
  - **保留** ALmusic 名称与 AL Monogram 图标；**解绑 Mono Lime** 色板，颜色/字体/布局全部重新设计。
  - **挑歌卡组**保留并独立为「挑歌」（不再挂在 AI 日推下），与网易云每日推荐联动。
  - 其余非 AI 能力全留：播放/歌词全套/搜索/歌单（收藏、最近、自建、导入）/排行榜与推荐歌单/下载与本地/更多面板各项/设置/关于。
  - 仍走「HTML 原型 → 方案 B 薄壳 WKWebView」。
- 交付：`C:\MusicFree\design\al-5s-directions.html`（单文件，3 个方向，每个方向含 首页 + 播放器 两台 320×568 可点 5s）：
  - **A 封面剧场（Cover Theatre）**：打开即舞台（全屏封面 + 封面主色环境渐变），衬线大字、点封面翻面看歌词、底部「上滑 · 后台」拉出每日推荐/我的歌单/排行榜/挑歌卡组/搜索；播放器为「演出中」（大字幕歌词 + 歌词/队列/收藏）。
  - **B 随身器材（Pocket Instrument）**：阳极黑 + 琥珀信号色硬件面板；首页控制台四颗硬件大键（每日推荐/资料库/挑歌/搜索，弹出模块列表）；播放器有可绕圈拖动的琥珀进度环（SCRUB）、硬件播放键、LYRIC/QUEUE/FAV/MENU 功能键（菜单含音质/倍速/定时/下载/收藏/清缓存）。
  - **C 年代经典（iPhone 5s Era）**：白底 iOS 7 质感，底部 4 tab（精选/资料库/搜索/正在听）+ 迷你播放条；精选 = 网易云每日推荐 + 分组列表（我的歌单 / 网易云 / 挑歌）；歌单详情、搜索（输入+热门词）、挑歌视图；播放器大封面 + 蓝色细进度 + 歌词遮层 + 队列/更多操作表。
  - 共同：演示数据 8 首曲目 + `design/assets/covers/cover1..8.jpg` 真实封面 + 原创演示歌词；进度/播放模拟；卡组 30 秒倒计时自动换下一张；点歌/入队/收藏/搜索/拖进度/拨盘均为真实交互。
  - 回归：Edge headless + Playwright 三种方向全流程点击/拖动，0 JS 报错、0 横向溢出；截图 `C:\MusicFree\tmp\5s-dir\out\`。
- 待用户看完三个方向后：选定一个（或混搭）→ 铺该方向全部页面的 320×568 全流程原型 → 再看是否做薄壳。

---

## 10. 追加复古硬件方向 D/E/F（2026-12-18，第二轮 grilling 后）

- 用户反馈 A/B/C「做的还行」，要求再推几个类目，并点名想做仿真随身听 / 老款索尼随身听 / CD 机；继续 grilling 确认边界：
  - 形式：只把这轮 3 个复古硬件方向（D/E/F）追加进同一张概念板 `al-5s-directions.html`，仍是「首页 + 播放器」两台 320×568 可点 5s，先预览再选；非硬件类目（黑胶、FM 收音机、MD、组合音响、唱片店/杂志等）留作候补。
  - 三台机器：D 磁带随身听、E CD 随身听、F 滚轮数字随身听。
  - 品牌：只取年代气质与结构，不出现 Sony / WALKMAN / iPod 字样；铭牌全部 ALmusic：AL Monogram + AL·CASSETTE / AL·DISC / AL·POD + MODEL 5S；不做无功能映射的摆设机械件（无 REC 键、双耳机孔等）。
  - 整机隐喻：首页也是器材（磁带柜 / 碟架 / Cover Flow），播放器是机身正面；非 AI 功能入口保留，只是换外形。
  - 机械件只留有真实行为者；不加机械音效；动画只动 transform/opacity 保 5s 流畅。
  - 去掉 iOS 状态栏、满屏机身；干净「收藏级旧机器」成色，不做划痕污渍破损。
- 交付（同一文件 `C:\MusicFree\designl-5s-directions.html` 内新增 D/E/F 三节 + 顶栏跳转，共六方向）：
  - **D 磁带随身听（AL·CASSETTE）**：深海军蓝 + 拉丝铝窗框 + 橙色 PLAY 键。首页磁带柜（今日推荐带 + 我的磁带 + 网易云 + 试听/搜索带，点带即装入）；播放器：磁带窗（卷带轴随进度变大变小、播放转动、翻面反向）、A/B 翻面与面尾自动翻面、REW/FF ±10s、STOP 回曲首、PLAY 锁存、EJECT 选带、磁带窗/拨钮切手写体歌词纸、机械 3 位计数器、音量轮纵向拖动 (0–20)、FUNC 叠层（当前磁带曲目 + 收藏/下载/音质/倍速/定时/清缓存）；NEXT 提示条。
  - **E CD 随身听（AL·DISC）**：钛银拉丝 + 橙色环标 + 冷水蓝背光 LCD。首页碟架（今日推荐 jewel case + 8 张碟，点碟入碟）；播放器：244px 圆盖内印封面光盘播放时旋转、点机盖播放/暂停、LCD 在曲目信息（时间/可拖进度条/曲名）与三行歌词间切换（LCD 键）、PREV/PLAY/NEXT、OPEN 弹本碟曲目、FUNC（收藏/下载/音质/倍速/定时/清缓存）；NEXT 提示条。
  - **F 滚轮数字随身听（AL·POD）**：奶油白 + 钢圈点击轮 + 蓝灰背光 LCD 顶栏。首页 Cover Flow（9 张：每日推荐/夜晚兜风/学习专注/最近播放/飙升榜/热歌榜/新歌榜/挑歌卡组/搜索；3D 透视、循环翻页）；滚轮环拖动翻封面（约 29° 一格）、中央 AL 键选中/播放或打开卡组/搜索、左右键翻封面、下键播放暂停、MENU 主菜单；封面可点（侧卡移至中央、中央卡选中）。播放器：208px 封面；滚轮环拖动拧进度、左右键切歌、下键播放暂停、中央键切封面/五行可点歌词页、拖进度条、MENU 队列与功能（收藏/下载/音质/倍速/定时/清缓存）。
  - 均含 30 秒挑歌卡组倒计时（跳过/入队/收藏/再挑一组）与搜索实时过滤；演示数据仍为 8 首 + 本地封面 + 原创歌词；无 AI。
  - 回归：`tmp/5s-dir/verify.py` 扩到六方向，结果 **OVERFLOW 0 / ERRORS 0**，320 宽视口 scrollWidth 320；截图 `tmp/5s-dir/out/`（D 70–77、E 80–86、F 90–97）。构建脚本 `tmp/5s-dir/build.py`（分片在 `tmp/5s-dir/part*`）。
- 待用户从 A–F 中选一个或混搭后，再铺该方向全流程 320×568 原型；薄壳 Swift 仍未开始。

---

## 11. 5s 产品线停止；E/F 转为安卓主 App 第 5、6 套主题（2026-12-18，两轮 grilling 拍板）

- 用户决定：**5s 不做了**（Swift 薄壳 / 方案 B / 5s 独立产品线停止）；保留 **E CD 随身听（AL·DISC）** 与 **F 滚轮数字随身听（AL·POD）** 两个方向，转为 **安卓 ALmusic 主 App 的第 5、6 套独立主题**。5s 原型与概念板继续留在 `design/` 作存档。
- 第一轮拍板：`1a` 落点安卓主 App 第 5、6 套主题；`2a` 与现有四套（Cupertino Records / After Hours Orbit / AL Cinema / 纸本唱片店）同规格全量覆盖；`3a` 主 App 全部功能保留（AI 日推 / 无限听 / AI 聊天 / 本地模型 / 网易云账号与每日推荐 / 试听卡组等）只换皮；`4a` 保留系统状态栏（底色随主题机身，内容从状态栏下方开始，手势条区域同色），整机感靠满屏材质；`5a` 签名手势全部保留（E：点机盖播放暂停、盘面旋转、LCD 切曲目/歌词、可拖进度条、拉出曲目册；F：滚轮环拖动翻 Cover Flow / 拧进度、中央键切歌词、MENU 主菜单、封面卡可点）；`6a` 铭牌去掉 MODEL 5S 改 `MODEL AL`，保留 AL·DISC / AL·POD，主题名「AL·DISC · CD 随身听」「AL·POD · 滚轮随身听」。
- 第二轮拍板：`1a` 先出两套主题 390×860 全流程高保真 HTML 原型（按 `design/themes/` 现有规格，主屏 + 二级页全做，可点可拖），确认后再照保真度管线落 RN；`2a` HTML 阶段 E/F 同批出稿，RN 阶段先 E 整套（0.13.0，五套主题）再 F（0.14.0，六套主题）；`3a` 每套补主题封面图 + 各自默认启动页（E：银灰拉丝 + 光盘环 + AL·DISC；F：奶油白 + 滚轮环 + AL 标）；`4a` 首页保留 E/F 概念板骨架、把主 App 功能按隐喻塞进槽位（E 碟架 = AI 日推大碟 + 网易云每日推荐大碟 + 我的歌单/网易云歌单/榜单/最近播放小碟 + 底排 试听卡组/搜索/FUNC；F Cover Flow 9–11 张卡 = AI 日推、网易云每日推荐、我的歌单、最近播放、榜单、无限听、试听卡组、AI 聊天、搜索，其余在 MENU）；`5b` AI 功能主题化命名 + 原功能名副标题（E：AI 日推=「AI 选碟」、无限听=「整晚放送」、AI 聊天=「点唱台」；F 沿用页面标题、MENU 写原名）；`6a` 每套落 RN 后构建 APK 上传阿里云盘根目录、不主动动线上更新清单。
- 现有主题实现清单（代码核实）：home / aiDaily（含 infinite）/ player（共享 ThemedLyricsPanel、队列·音质·更多面板）/ search / library / sheetDetail / settings / aiChat / drawer + 9 个二级页（topList / recommendSheets / artistDetail / albumDetail / topListDetail / history / localMusic / downloading / pluginSheetDetail）+ themeAssets 主题封面图 + THEME_DEFAULT_SPLASH 启动页。工程已有 react-native-gesture-handler 2.25 / reanimated 3.17 / svg 15 / webview 13，滚轮环与 Cover Flow 手势落 RN 无障碍。
- 下一步：产出 `design/themes/al-disc.html` 与 `design/themes/al-pod.html`（390×860 全流程可点原型）。

- 进展（2026-12-18）：两套 390×860 全流程高保真 HTML 原型已交付 —— `C:\MusicFree\design	hemesl-disc.html`（主题 05，172 KB，20 屏：启动页/首页碟架/抽屉/播放器/AI 选碟（AI 日推+整晚放送）/搜索/点唱台/资料库/歌单详情/本地音乐/下载管理/最近播放/网易云账号/榜单/榜单详情/推荐歌单/歌手/专辑/插件歌单详情/设置）与 `C:\MusicFree\design	hemesl-pod.html`（主题 06，159 KB，20 屏：启动页 Cover Flow/首页/主菜单/播放器/AI 日推（每日 30 首+无限听）/搜索/AI 聊天/资料库/歌单详情/本地/下载/最近/网易云账号/榜单/榜单详情/推荐歌单/歌手/专辑/插件歌单详情/设置）。全部可点可拖：E 点机盖播放暂停、盘面旋转、LCD 切曲目/歌词、拖 LCD 进度条、OPEN 曲目单、FUNC 面板与歌词册页（翻译/字号/±0.2s 偏移/校准）；F 滚轮环拖动翻 Cover Flow（10 张循环）与拧进度、中央键选中/切歌词、左右键翻页、下键播放暂停、MENU 主菜单、五行可点歌词页与歌词偏移面板；两套均含 30 秒试听卡组倒计时、实时搜索（单曲/专辑/歌手）、占位可播 AI 聊天（本地 AI / 本机指令）、下载进度推进与暂停/继续、网易云登录/退出两态、设置开关/循环项/清缓存、本地模型校验/切档。回归：Playwright + Edge headless（1560 与 1440 视口）0 JS 报错、0 屏内横向溢出、文档无横向滚动；截图 `C:\MusicFree	mp\ef-themes\out\`（`E-*.png`、`F-*.png`、`00-disc-full.png`、`00-pod-full.png`），构建分片与测试脚本在 `C:\MusicFree	mp\ef-themes\`（`build.py`、`e_*.{css,html,js}`、`f_*.{css,html,js}`、`test_e.py`、`test_f.py`、`shots.py`）。下一步：用户确认原型 → 先落 E（0.13.0，五套主题）再落 F（0.14.0，六套主题）。

- 进展（2026-12-18，F 原型修订 1/2/4/6/7）：参考 UltraPod 落地 5 项修改 —— ① 播放页封面氛围背景（随封面模糊染色、切歌交叉淡入，滚轮区保持奶油）；② 播放器 MENU 新增「待机」全屏待机态（模糊封面背景 + 大时钟 + 大封面 + 单行当前歌词 + 电量，轻触任意处唤醒）；④ 滚轮环过格（0.5 rad ≈ 29°，每格 Vibration 触感 + WebAudio 咔嗒声，设置新增「滚轮触感」「滚轮咔嗒声」两个真实开关）+ 松手惯性滑行 1–3 格 + 环上高光随转动；⑥ Cover Flow 中央卡镜像倒影 + 斜向高光扫过 + 侧卡压暗降饱和 + 标题 / 副标题淡入淡出 + 右上角刻度点替代「01 / 10」；⑦ 首页做减法：首次拨动后提示缩成一行小字、首页去掉底标、封面上方留白加大。重打包 `design/themes/al-pod.html`（174 KB）；回归：Playwright 1560 / 1440 视口 0 报错、0 屏内溢出、文档无横向滚动；新截图 `tmp/ef-themes/out/F-home-flow3.png`、`F-player-amb-red.png`、`F-player-standby.png` 等。下一步仍待用户确认后落 RN（先 E 0.13.0 再 F 0.14.0）。

- 进展（2026-12-18，F 原型修订第二轮：质感升级 + 跟手滚轮 / 马达）：质感融合 iPod 经典与当代氛围风 —— 首页新增随当前卡片晕染的封面氛围色（模糊封面 + tint 光晕，切入特殊卡用对应色调）、毛玻璃状态条（backdrop-filter）、浮层 / 歌词卡毛玻璃、全屏细颗粒、卡片 12px 圆角 + 玻璃顶高光 + 封面色投影、进度条玻璃轨道 + 发光填充 + 光晕旋钮、点击轮重做材质（拉丝纹 + 锥形高光 + 内阴影倒角 + 浮雕字 + 外圈刻纹环随转动旋转）、中心键玻璃质感、启动页轮盘同步材质、封面框玻璃高光 + 歌曲色调投影。滚轮手感：首页改为连续跟手（F.selF 浮点，指尖转多少封面实时移多少，无跳变；`.f-flow.drag` 时关闭过渡，松手惯性续滑后吸附整格并回弹动画，吸附时切回过渡），每过一格 6ms 马达震动 + 咔嗒声、吸附 14ms + 低音 thock、轮盘按键按下 12ms + 轻响；提示行新增蓝色触感 LED 脉冲用于桌面端可视示意；播放器仍每格约 7 秒 + 惯性。重打包 `design/themes/al-pod.html`（184 KB）。回归：Playwright 1560/1440 视口 0 报错、0 屏内溢出、文档无横向滚动；跟手抽查：亚格拖动 0.435 rad 时中心卡连续位移 translate3d(12.8px,0,-13.6px) rotateY(-7.3deg)、drag 类 true，松手后归整。新截图 `tmp/ef-themes/out/F-home-middrag.png`、`F-home-menu.png`、`F-player-amb-red.png`、`F-home-flow3.png` 等。下一步仍待用户确认后落 RN（先 E 0.13.0 再 F 0.14.0）。
- 进展（2026-12-18，F 原型修订第三轮：整体换黑钛深色 + 去掉滚轮刻纹）：按用户「UI 整体换更有质感的颜色和对比度、滚轮不要刻度」——AL·POD 全部 20 屏从奶油浅色改为**黑钛曜石深色**：机身底 `#2b3038→#0b0c0f` 径向渐变 + 细颗粒 overlay；正文 `#f2f4f8` / 次要 `#98a1ac` / 强调蓝 `#7db2ff`（高对比）；卡片与浮层改深色金属渐变 `#262a32→#1a1d23` + 发丝高光 + 深投影；次级按钮（返回 / 试听卡组 / 换一组等）改**银色实体键**（`#f5f6f8→#c2c6ce` + 3D 压边），主按钮保留蓝色渐变并加深压边；点击轮改黑钛拉丝金属（径向 + conic 高光 + 同心拉丝纹，无刻纹环），中央 AL 键深色玻璃，MENU / 方向键浅灰浮雕字；启动页轮盘同步黑钛；**删除 `.f-wring` 刻度环**（HTML 元素 / CSS / JS 旋转代码一并移除；滚轮跟手、过格、惯性、马达反馈不变）；首页与播放页氛围色在深底上更浓（`.f-hamb img.on` .55、`.f-amb img.on` .64、tint 光晕）；待机态同步深色。重新打包 `design/themes/al-pod.html`（186 KB）。回归：test_f → OVERFLOW 0 / DOC 1560=1560 / ERRORS 0 / `.f-wring` 0；test_e → OVERFLOW 0 / ERRORS 0；shots.py 1440 两页 0 报错。

- 进展（2026-12-18，F 原型修订第四轮 + RN 落成 0.14.0）：按用户「还是给我白色吧但是要有质感的 + 页面看颜色 + 其他页面按钮配色」——先出静态配色预览 `design/themes/al-pod-white-preview.html`（首页陶瓷白 + 按钮配色板），用户确认「直接构建吧」后把 AL·POD 全部 20 屏切回**质感白**：陶瓷白径向底 `#FFFFFF→#F8F6F2→#EEEAE4→#E0DCD4` + 细颗粒 + 斜向缎光；高对比石墨字 `#191B20`/`#5A616C`、强调蓝 `#2E6BE6`；主操作蓝色渐变键（`#5B97FF→#245BD0` + `#173F96` 压边）、次操作/硬件键**深钛石墨键**（`#3C424D→#1B1F26`，白底对比最强）、辅助键**珍珠白凸起键**（`#FFFFFF→#E1DED8`）；透白毛玻璃状态条、卡片白瓷渐变（`#FFFFFF→#F3F1EC`）、浅色分段标签 / 珍珠 chip / 开关 / 浅底状态标签（喜欢玫红 / 播放中绿 / 试听橙）；滚轮为珍珠白拉丝金属 + 珍珠白 AL 键 + 深灰浮雕字，**无刻度**；首页/播放页/待机态氛围色改为浅晕染压白；`test_f` 回归 OVERFLOW 0 / DOC 1560=1560 / ERRORS 0 / `.f-wring` 0，`test_e` 与 `shots.py` 0 报错；重打包 `design/themes/al-pod.html`（188 KB）。
- 进展（2026-12-18，Phase 19 落 RN + 0.14.0 发版）：两套主题一次落 RN（同时落地，直接用最终版本号 **0.14.0 / 400041**，六套主题）：新增 `src/pages/themes/disc/`（AL·DISC：home 碟架 / player CD 机身（点盖播放暂停、盘面旋转、背光 LCD 曲目↔三行歌词、拖进度条、OPEN 曲目单、FUNC 叠层 / 歌词册页翻译·字号·±0.2s 偏移·校准）/ aiDaily（AI 选碟=AI 日推 + 整晚放送=无限听）/ search / library / sheetDetail / settings / drawer / secondary 九页）与 `src/pages/themes/pod/`（AL·POD：质地白 Cover Flow 首页 + 圆环滚轮（连续跟手 / 0.5 rad 过格 Vibration / 松手惯性吸附；按键震动；MENU 主菜单）/ player（随封面氛围背景、中央键封面↔五行可点歌词、滚轮回拧进度约 7 秒一格、队列与功能 MENU（收藏/下载/音质/倍速/定时/循环/歌词页/待机/清缓存）/ 全屏待机大时钟+封面+歌词+轻触唤醒）/ aiDaily / search / library / sheetDetail / settings / drawer / secondary 九页）；主题注册：`themePresets`（al-disc / al-pod 浅色调色板）、`themeSpecData`（controls disc/wheel）、`themeAssets`（主题封面与启动页预览 jpg）、`splashTypes/registry/ThemeSplashes`（DiscSplash / PodSplash 默认启动页）、`panelChrome`、`chatTheme` + chatHeader/inputBar/messageBubble（disc/pod 聊天皮肤）、`persistStatus`（theme.lyricOffset / theme.lyricSize / pod.wheelHaptic）；路由 `ai-daily` 新增 `tab` 参数；所有页面用真实数据与行为（AI 日推 generate/feedback、无限听 infiniteService、网易云每日推荐/云歌单、搜索、试听卡组 Deck、下载器、歌词偏移、播放器控制器、保持唤醒）。验证：`tsc --noEmit` src 0 报错；eslint 改动文件 0 error（少量 warning）；Jest 12 suites / 86 tests 全过（themePresets / themeSpec 单测更新为六套）。APK：`app-arm64-v8a-release.apk` 49,900,125 B，sha256 `c8dd6de52f03b81141196b761e04d9081a38ae3caa946d8b92e3016035c2730c`，sha1 `11CA30C5BE5832AF16C1F52539F79842DDA1B77B`，versionName 0.14.0 / versionCode 400041（bundle 已校验含 AL·DISC / AL·POD / 点唱台 / 整晚放送 / 滚轮触感 / 待机中 等文案）。已上传阿里云盘根目录 `ALmusic-0.14.0-arm64.apk`：file_id `6b2450142383b1b73d6d46e6bf7f627c2fa5c199`，size 49,900,125，hash 一致（脚本 `tmp/ali_upload_0140.py`）。未装真机（adb 无设备，未真机验证）；在线更新清单未动；git 未提交。清理：删除 `android/app/build/{intermediates,generated,kotlin,tmp}`、`android/.gradle`、`tmp/ef-themes/out`（截图）、临时补丁脚本与 `design/themes/al-pod-white-preview.html`，保留下载后的 release outputs、`tmp/ef-themes` 构建源与 `design/themes` 原型。
（最终覆盖包：FastImage 缺图兜底改走 placeholderSource 后重建并覆盖上传，49,900,125 B；旧 50,003,837 B 构建已覆盖）

- 真机修复（2026-12-18，PLG110 adb 联调 AL·POD）：① 点击任意带马达反馈的控件闪退 —— logcat 为 `SecurityException: vibrate: Neither user ... has android.permission.VIBRATE`（`VibrationModule.vibrate`），修复：`AndroidManifest.xml` 增加 `<uses-permission android:name="android.permission.VIBRATE" />` + `podHaptic` 包 try/catch。② 首页氛围光晕为硬边大圆 + 封面下方方形镜像条 —— RN `Image blurRadius` 不柔和，改为 `react-native-svg` RadialGradient 柔光（pod 首页 / 播放器 / 待机态），并删除首页镜像块；真机截图确认陶瓷白首页 / 主菜单正常。该修复版 0.14.0 APK 未上传（随后被 0.15.0 取代）。

---

## 12. AL·FOLIO 主题（第 7 套，2026-12-18）

- 用户要求：按自己对整体 App 的直觉做一个**最有设计感、独特**的 UI 主题，不模拟任何场景/器物，可适当 WebSearch，2 小时内完成构建并上传阿里云盘。
- 方向：**AL·FOLIO · 动态乐志（id `al-folio`）** —— 编辑部杂志 / 瑞士海报 / 动态排版，纸白 `#F2EFE7` + 墨黑 `#111111` + 信号朱红 `#FF3B1F` + 钴蓝 `#2A3CFF` + 酸性荧光黄 `#E2FF3F`；直角 0 圆角、墨线边框、硬底边、大号浓缩标题 + 等宽数字编号；不借用任何硬件/场景隐喻。
- 实现：新增 `src/pages/themes/folio/`（由 pod 逻辑层复制改名后重写视觉）：
  - `theme.ts` 新色板 + `DISPLAY_FONT`（sans-serif-condensed）；
  - `components.tsx` 全重写（方形封面 Cover、纸底 Screen、墨线报头 StatusStrip、实心印刷按键 Key(red/ink/paper)、Tag、SectionHead、方形 SegTabs、FolioSwitch、反色 TrackRow、LibRow、EntryRow、纸页 Overlay、OvOpt/OvTrackRow、方形滑钮 SeekBar）；
  - `home.tsx`：报头「乐志 / VOL.07 · 动态乐志」+ 墨黑封面故事大卡（AI 日推）+ 本期目录 2 列色块卡片网格（网易云红 / 歌单纸 / 最近播放钴蓝 / 榜单酸黄 / 无限听墨黑 / 等）+ 固定底部 NOW PLAYING 黑条（播放/暂停 + 跳播放页），菜单进 FolioDrawer，挑歌卡组 Deck；
  - `player.tsx`：墨黑海报播放页 —— 顶部纸色报头 StatusStrip + 酸黄走马灯色带 + 大号曲目序号 + 巨幅曲名 + 红偏移块方形封面（轻触封面翻到词页 3 行歌词）+ 朱红粗进度条（酸黄方形滑钮）+ `‹ 上一首 | ▶ 播放 | 下一首 › | MENU` 印刷按键 + 队列与功能 Overlay（收藏/下载/音质/倍速/定时/循环/歌词页/待机大字报/清缓存）+ 歌词页（翻译/字号/±0.2s/校准）+ 墨黑待机大字报（超大时钟/封面/歌词/轻触唤醒）；
  - `drawer.tsx` 纸页编辑部主菜单；`aiDaily / search / library / sheetDetail / settings / secondary`（9 二级页）沿用真实逻辑并统一改成直角墨线卡片、朱红强调；
  - 注册：`themePresets`（al-folio 浅色调色板）、`themeSpecData`（controls `folio`，radius 全 0）、`themeAssets`（`al-folio.jpg` 780×546 主题封面 + `splash/previews/al-folio.jpg` 390×860 启动页预览，Edge+Playwright 渲染）、`splashTypes/registry/ThemeSplashes`（`theme-folio` + `FolioSplash` 纸底大字 AL/FOLIO + 红块 ✳ + 酸黄顶条）、`panelChrome` / `chatTheme` 复用 paper 皮肤、页面 dispatch（home/musicDetail/searchPage/sheetDetail/library/aiDaily/setting）+ `secondaryRegistry` 九页 + splash 设置 AUTO_TILES、`persistStatus` 加 `folio.wheelHaptic`；单测更新为七套主题并断言 `al-folio` controls=folio。
- 滚动 bug 修复（用户追加：pod「全部入口」界面部分区域不能滑动，CD 主题同样）：`Screen` 的 ScrollView、`Overlay` 的 ScrollView、`pod/disc/folio` 抽屉 Modal 里的 ScrollView 均缺 `flex:1`，内容超出屏幕时下部被裁切且无法滚动；全部补 `style={styles.flex1/scroll}`；folio 首页 ScrollView 补 flex:1；folio 搜索页外层 Screen 改 `scroll={false}`（原来嵌套两层纵向 ScrollView 导致结果列表无法正常滚动）。
- 验证：`tsc --noEmit` src 0 报错；eslint 改动文件 0 error（少量 warning）；Jest 12 suites / 86 tests 全过。APK（0.15.0 / 400042）：`app-arm64-v8a-release.apk` 49,999,897 B，sha256 `28ae79ac67cd4d6574ff27b1892f693dbab0bd964002d1c60bc262994737bc8e`，sha1 `F7A6AB4A36B27B55EB68D5ABF50343A3291ECA78`（bundle 已核对含 al-folio / theme-folio / FolioHome / FolioSplash / FF3B1F）。已上传阿里云盘根目录 `ALmusic-0.15.0-arm64.apk`：file_id `6b24553bb885ff10df834a7e9b8e9931ba80b4d7`，size 49,999,897，sha1 一致（脚本 `tmp/ali_upload_0150.py`）。构建期间 PLG110 adb 已断开，0.15.0 与 folio 主题**未做真机验证**；阿里云盘旧 `ALmusic-0.14.0-arm64.apk` 仍是无 VIBRATE 修复的旧包（未删除）。在线更新清单未动；git 未提交。清理：停止 gradle daemon，删除 `android/app/build/{intermediates,generated,kotlin,tmp,snapshot}`、`android/.gradle`、`tmp/folio_assets`、临时补丁脚本、`tmp/bundle015.js`、`tmp/adb-check`；保留 release outputs 与 `tmp/ali_upload_0150.py`。
