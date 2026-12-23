# ALmusic Web（iOS 沉浸网页版）构想

> 2026-12-17 · 状态：构想文档，待拍板
> 一句话：**电脑当主机与大脑，iPhone 浏览器当一块沉浸式屏幕 + 音箱，电脑还能反过来当遥控台。**
> 不做签名、不做 IPA、不做 7 天续签——改完代码刷新一下就生效的「iOS 版」。

---

## 0. 为什么是它

iOS 原生路线已搁置：需要 Mac/Xcode、Sideloadly 免费签名 7 天过期、1.9GB 模型文件分发麻烦，且无法在 Windows 上验证。网页版绕开了全部这些：

- **零安装**：iPhone Safari 打开 `http(s)://<电脑IP>:<端口>` 即用，可「添加到主屏幕」变成类原生全屏图标。
- **零签名**：没有证书、没有过期、不用续签；给谁用就发一个地址。
- **零等待迭代**：HTML/CSS/JS 改完，手机刷新即可，不用出包。
- **国内直连**：不依赖任何外网资源；所有静态资源由电脑本地提供，字体用系统 PingFang。
- **复用桌面端成果**：`C:\MusicFree\desktop\server\server.js` 已有插件搜索、取链（母带/无损/320K）、歌词、网易云扫码登录态、每日推荐、榜单、音频 Range 代理、512MB 缓存；`design/` 里有整套主题原型（纸本唱片店 / After Hours / 影院酒红 / 每日磁带）。网页版几乎是「给现成后端加一层沉浸式前端」。

**要诚实接受的一个代价**：iOS 上所有浏览器（都是 WebKit）都不允许网页在**锁屏或切到后台**后继续播放。网页版是「亮屏沉浸前台」体验，不是后台音乐 App——用屏幕常亮（Wake Lock）+ Media Session 锁屏显示来把体验做足，但合上盖子就会停（回到页面自动续播）。

---

## 1. 角色与形态（三端，双向）

```
                    ┌─────────────────────────────────────────────┐
                    │           Host：Windows PC（AL Music）       │
                    │  server.js（0.0.0.0:41234）                  │
                    │  ├ 插件 / 搜歌 / 取链 / 歌词 / 网易云登录态  │
                    │  ├ 音频 Range 代理 + 磁盘缓存                │
                    │  ├ 静态托管 web/（Player 页面）              │
                    │  └ WebSocket 房间（权威状态：队列/进度/主题） │
                    └───────▲───────────────────────▲─────────────┘
               HTTP/WS      │                       │   HTTP/WS
        ┌───────────────────┴────┐        ┌─────────┴───────────────────┐
        │ Player：iPhone Safari  │        │ Remote：PC 浏览器 /remote    │
        │ （或主屏 PWA）          │  ◀──▶  │ 搜索点歌 · 拖队列 · 进度     │
        │ 全屏沉浸播放 · 歌词 ·   │  同步   │ 音量 · 歌词大屏 · 主题 ·     │
        │ 可视化 · 手势 · 收藏    │        │ 音质 · 定时 · AI 日推推送    │
        └────────────────────────┘        └─────────────────────────────┘
```

- **Host（电脑）**：大脑。音乐数据、账号、取链、缓存、队列都在这里；电脑休眠 = 音乐停。
- **Player（iPhone）**：眼睛和嗓子。负责全屏渲染与出声（iOS 要求音频必须由手机页面发声）；本地操作也实时上报房间。
- **Remote（电脑）**：遥控台。可以是 PC 浏览器打开 `/remote`（成本最低，P0 就做），后续可内嵌进桌面 AL Music 窗口。
- **对称玩法**：桌面 AL Music 在自己放歌时，iPhone 也可以切到「遥控/歌词屏」角色——同一套房间协议，谁放歌谁是 Player。

---

## 2. 连接方式：三条路

| 路线 | 地址形态 | 延迟 | HTTPS 能力 | 适用 |
|---|---|---|---|---|
| **A. 家庭 Wi-Fi 局域网** | `http://192.168.x.x:41234` | 最低（<10ms） | 否（非安全上下文：无 Wake Lock / 无 Service Worker / 不能装 PWA 壳） | 在家、追求最稳最快 |
| **B. Tailscale HTTPS（推荐）** | `https://<机器名>.<tailnet>.ts.net`（`tailscale serve https / http://127.0.0.1:41234` 一条命令发证书） | 20–80ms | **是**：Wake Lock、PWA 独立全屏、离线外壳全解锁 | 主力；在家在外都能用，仅自己 tailnet 可达，不暴露公网 |
| **C. 手机热点直连** | `http://192.168.137.1:41234` | 低 | 否 | 外出无 Tailscale / 校园网客户端隔离时的兜底 |

- **为什么 HTTPS 重要**：`navigator.wakeLock`（屏幕常亮）、Service Worker（离线壳 / 添加到主屏的可靠缓存）都只在安全上下文可用。局域网 http 也能听歌、能控制，只是少了常亮锁和 PWA 能力（退化为 20 秒无操作提示轻触防熄灭 / 亮度降低）。
- **安全**：监听 `0.0.0.0` 必须加配对令牌（见 §5.2）；不在校园网/公共 Wi-Fi 裸奔 http；首选 Tailscale，因为没有端口暴露面。
- **iOS 本地网络权限**：iOS 14+ 首次访问局域网地址会弹「本地网络」授权，点允许即可。校园网的 AP 隔离 / mDNS 不通早已踩过，所以热点与 Tailscale 作为常备路线。

---

## 3. iOS Safari 硬限制与对策

| 限制 | 对策 |
|---|---|
| **禁止自动播放音频**（必须有用户手势） | 首屏是「Gate」入场页：全屏 Monogram + 今日预告 + 一个大按钮「开始聆听」。点一下同时解锁 AudioContext 并开始播放/衔接队列。 |
| **锁屏 / 切后台立即暂停**（WebKit 全浏览器） | 接受它；用 **Screen Wake Lock** 保持亮屏；用 **Media Session API** 让锁屏/控制中心显示歌名封面和上一首/播放/下一首；切回来时 `visibilitychange` 自动恢复（状态都在服务端）。 |
| **HTTPS 页面不能播 http 音频**（混合内容） | 所有音频统一走同源代理 `/api/audio/:key`（桌面端已有 Range 206 代理），页面 https 则音频也 https。 |
| **Canvas 取色被跨域污染 / Web Audio 不能分析跨域音频** | 封面与音频都走同源（或 `crossOrigin="anonymous"`）；主色建议服务端 `/api/palette` 一次性算好，前端零开销。 |
| **Safari 后台会回收页面** | 服务端是唯一事实源：刷新/重开页面 `hello` 一发即恢复当前曲目、进度 ±1s、队列、主题。 |
| **耗电 / 发热** | 动画帧率两档（60 / 30fps），`visibilitychange` 隐藏即暂停全部 rAF；低电量模式自动关粒子特效留 CSS 光晕；DPR 上限 2。 |
| **H.264/AAC、MP3、FLAC 原生支持** | 无需转码；网易云音源直接透传。 |

---

## 4. 沉浸式体验设计（核心）

### 4.1 主视觉方向建议：「After Hours · 夜幕深空」

延续设计探索里用户点过赞的方向：**近黑底 + 封面驱动的环境色 + 大字号衬线标题 + 玻璃层 + 声场可视化**。四套主题做成可切换的「场」，一套底子换皮不换骨：

1. **After Hours（默认）**：夜幕黑玻璃 #0B0B0F，封面主色作环境光，细玻璃底栏，声场同心环。
2. **影院酒红 Wine Velvet**：深酒红 + 黄铜 + 奶油纸字幕；横屏 = 银幕 + 齿孔胶片进度条 + 双卷盘转动；卡拉 OK 歌词大屏绝配。
3. **纸本唱片店**：纸底 #EDE4D1 + 店招橙；播放器直接复刻桌面端「实木唱机」——黑胶上盘可拖动、唱臂、33/45 调速（1.36x playbackRate）。
4. **每日磁带**：A 面 = 每日推荐 30 首，B 面 = 无限听；卷轴转动、liner note 内页（复用 `design/al-mixtape.html`）。

### 4.2 进入（Gate）

- 全屏 Monogram 描边生长动画（沿用启动页 Draw 动效，纯 SVG），下方一行「AL Music · 只属于你」+ 今日日推首曲预告。
- 中央「轻触开始聆听」——一次手势同时满足自动播放解锁。
- 若之前在听，直接续播，Gate 简化为淡入淡出。

### 4.3 播放主屏（竖屏）

- **背景层**：当前封面放大 1.4×、`filter: blur(64px) saturate(1.4)` + 暗角渐变 + 细颗粒噪点（SVG feTurbulence，不占带宽）；封面切换时背景与 CSS 变量 `--accent / --accent-2` 用 800ms 过渡到新主色。
- **主体**：大封面（300–340pt，圆角 28，轻触翻转到歌词视图；长按看大图/更多）；或黑胶转盘（纸本主题）。
- **文字**：标题 28pt 衬线（Songti SC / 系统衬线）+ 歌手/专辑 14pt 次级灰；入场做 12px 上浮淡入。
- **底部玻璃 sheet**：进度条（可拖、拖时放大成胶囊显示时间）、循环模式 + 上一首 + **大播放键（发光主色）** + 下一首 + 队列；第二行快捷项：收藏（红心）、音质、歌词、更多（定时/倍速/设备/分享）。
- **迷你播放条**：其他页面（书架/搜索/队列）底部常驻条，点开回到主屏。

### 4.4 歌词视图（同页第二视图）

- 逐行大字号滚动，当前句加粗 + 主色微光，上下句透明度递减；点任意句 seek；支持双语（原文 + 译文两行）、手动微量 lyric offset。
- 横屏「影院模式」：90° 自动布局——左侧唱片/封面 + 右侧银幕字幕，胶片齿孔做的进度条；点一下隐藏全部控件，只剩字幕与氛围光（真正的「沉浸」）。
- **歌词大屏**：Remote 可以把当前歌词推到电脑全屏窗口，客厅/投影做卡拉 OK 字幕。

### 4.5 实时可视化（同源 + AnalyserNode 真实频谱）

三档，主题各取其一，设置里可关：

- **声场环**：SVG/Canvas 同心环，低频驱动外环呼吸，中高频做细环涟漪（After Hours 默认）。
- **星河粒子**：Canvas 2D 数百粒子随能量上升/漂散，封面主色着色（低开销，DPR 限制）。
- **唱机脉搏**：纸本主题下唱臂随低频轻颤、唱片纹理高光游走。

### 4.6 手势

- 封面区左右滑：切歌；上滑：展开歌词/全屏；下滑：收起回书架（主屏不是页面栈，是「场」）。
- 队列抽屉：从底部上拉的玻璃面板，曲目可拖拽排序、左滑移除、点按即播。
- 长按封面：看大图 / 看这首歌的信息 / 加歌单。
- 双击进度区：收藏。

### 4.7 待机 / 桌面模式

- 歌词时钟屏：大号时间 + 当前歌词一行 + 环境色呼吸（复用 Wake Lock，白天当桌面摆件/床边屏）。

### 4.8 性能预算

- 首屏关键资源（HTML+CSS+JS 核心）< **150KB**（gzip 前），无外链字体/无 CDN、无框架运行时。
- 封面：`loading=lazy` + 主色占位；音频：预加载下一首的 1–2 个 Range 分片（拿到元数据与前几百 KB，切换零等待）。

---

## 5. 「电脑控制」设计

### 5.1 典型场景

电脑在书房接网线，iPhone 在客厅连蓝牙音箱（或耳机）。人在电脑前：搜歌、翻歌单、把 10 首歌拖进队列、看歌词、调音质、换主题——手机只负责出画面和声音。反过来，手机端操作时电脑上的控制台也实时显示同一份状态。

### 5.2 配对与房间

- 服务端维护 `room:main`（够用；房间号预留可扩展）；权威状态：
  ```json
  {
    "rev": 42,
    "queue": [{"songId":"...","title":"...","artist":"...","cover":"..."}],
    "index": 3,
    "playing": true,
    "position": 71.2,
    "serverTime": 1797500000000,
    "mode": "loop_all", "quality": "master", "theme": "after-hours",
    "volume": 0.8, "lyricOffsetMs": 0, "sleepTimerEnd": null,
    "player": {"online": true, "device": "iPhone · Safari"}
  }
  ```
- **配对**：Player 全屏 Gate 下方显示 6 位配对码（或二维码）；Remote 首次打开输入一次，服务端发 token，存 `localStorage`。之后同设备免配对。token 同时保护所有 `/api/*` 与 `/ws`，防同网段陌生人。
- 单 Player 多 Remote；后连入的 Remote 收到全量 `room.state`。

### 5.3 控制台功能（Remote）

| 功能 | 说明 |
|---|---|
| 播放/暂停/上一首/下一首/进度拖动/音量 | 指令下发，< 300ms 内手机生效（局域网；Tailscale 约 20–80ms 额外） |
| 队列 | 搜索/歌单/每日推荐结果直接「加入队列」（拖拽或点 +）；队列内拖动排序、移除、跳到某首 |
| 搜索点歌 | 复用 `/api/search/all`（单曲/专辑/歌手）+ 正在播放时点歌默认「下一首播放」或「立即播放」二选一 |
| 歌词大屏 | 在 PC 打开 `/lyric-screen` 全屏字幕窗口（卡拉 OK 字幕），由手机播放进度驱动 |
| 主题/音质/定时/循环随机 | 全部服务端字段，一键作用于 Player |
| AI 日推 | 生成结果直接推入队列，一键「今晚就听这批」 |
| 播放端状态 | 实时显示手机在线状态、当前曲、缓冲、电量（Media Session 拿不到就只显示在线/离线） |

### 5.4 同步协议（WebSocket，JSON）

- 上行（Player/Remote → Server）：
  - `hello {role:"player"|"remote", token}`
  - `cmd {type:"play"|"pause"|"next"|"prev"|"seek"|"volume"|"mode"|"quality"|"theme"|"enqueue"|"remove"|"reorder"|"jump"|"lyricOffset"|"sleepTimer", ...}`
  - `player.progress {position, playing, trackId}`（播放中每 1s 上报）
  - `player.ended {trackId}` / `player.error {trackId, code}`（取链失败 → 服务端自动跳过并广播提示）
  - `ping {t}`
- 下行（Server → 全部）：`room.state`（全量）、`room.patch`（增量 + rev）、`pong {t}`、`toast {text}`。
- **时钟与漂移**：`ping/pong` 估 `clockOffset`；Remote 显示进度用 `serverTime` 推算；Player 本地进度与服务端估算差 > 1.5s 才执行 seek（避免频繁校正卡顿）。
- **重连**：指数退避 1s→2s→5s→10s；连上先收 `room.state` 全量覆盖；断线期间服务端队列不丢；Player 恢复按 `playing/position/trackId` 原位续播。
- **切换播放端**：同一时刻只允许一个 active player（新 player 的 `hello` 抢占，旧 player 收到 `player.kicked` 显示「已由 iPhone 接管」）。

---

## 6. 服务端改造（基于 desktop/server）

**直接复用（已有）**

| 能力 | 接口 |
|---|---|
| 搜索（单曲/专辑/歌手，分页） | `/api/search`、`/api/search/all` |
| 专辑 / 歌手详情 | `/api/album`、`/api/artist` |
| 取链（母带→无损→320K→128K） | `/api/resolve` |
| 歌词（含翻译） | `/api/lyric` |
| 音频 Range 代理 + 磁盘缓存 | `/api/audio/:key`、`/api/cache/*` |
| 网易云登录态 / 扫码 / 歌单 / 每日推荐 / 榜单 | `/api/netease/*` |
| 插件（1.5.1，带 relay 超时） | `plugins/netease-clean.js` |

**新增**

- `GET /`、`/remote`、`/lyric-screen`：静态托管 `desktop/web/`。
- `GET /api/palette?cover=<url>`：服务端取封面主色（带缓存），返回 `{accent, accent2, dark}`，免去浏览器 canvas 跨域。
- `POST /api/auth/pair`：配对码换 token；`GET /api/auth/check`。
- `WS /ws`（建议引入 `ws` 依赖；Node 原生 upgrade 亦可）：房间与权威状态机，代码量约 300–400 行。
- `GET/PUT /api/web/library`：网页端收藏、最近播放、自建歌单、主题/音量偏好，存 `server/.data/web-state.json`（也可与桌面端 `%APPDATA%\com.alrecords.desktop` 数据合并，二期）。
- （可选 P2）`POST /api/ai/daily`、`/api/ai/chat`：转发到电脑上的 llama-server（8080，已有 Qwen2.5-3B 微调模型）或云端 GLM-4.5-Flash（key 存 `.data`，不进前端）。

**网络与运行**

- 监听地址：默认保持 `127.0.0.1`；设置环境变量 `ALRECORDS_LAN=1`（或开关 `--lan`）时改 `0.0.0.0`，首次需在 Windows 防火墙放行 Node 的专用网络入站。
- 启动方式二选一：① 随 AL Music 桌面端 Tauri 壳自动拉起（已自带 server.js 子进程）；② 独立 `node server.js --web --lan`（可做计划任务开机自启，不依赖打开桌面窗口）。
- 音质策略：局域网默认无损/母带；检测到 Tailscale 远端（或测速低）建议 320K，Remote 显示当前码率/缓冲。

---

## 7. 前端技术选型

- **原生 ES Modules + CSS 变量 + Canvas/SVG**，不引框架、不引外链 CDN、系统字体（PingFang SC / Songti SC）；可用 esbuild 打一个 bundle 也可直接原生加载（文件数少）。目录：`desktop/web/{index.html, remote.html, lyric-screen.html, app.js, player.js, lyrics.js, visual.js, ws.js, themes/*.css, manifest.webmanifest, sw.js, icons/}`。
- 目标是 **iOS 16.4+ Safari**（Wake Lock）；15–16.3 优雅降级（无 Wake Lock，其余全功能）。
- **PWA**：`viewport-fit=cover` + `apple-mobile-web-app-capable` + `theme-color` + `env(safe-area-inset-*)` 适配刘海/灵动岛和底部横条；HTTPS 下注册 Service Worker 缓存外壳（离线打开可见书架缓存，联网自动更新）。
- 尽量直接搬 `design/` 里已有原型的视觉与 DOM 思路：`al-theme-four-v2.html`（结构/配色）、`al-mixtape.html`（磁带）、`al-record-app.html`（交互流）、`desktop/previews/record-store.*`（唱机/唱片店细节）。

---

## 8. 功能清单与分期

### P0 · MVP（约 3–5 个工作日）

| 功能 | 验收 |
|---|---|
| Gate 入场页 + 配对码显示 | iPhone 打开页面出现 Gate，点按后出声 |
| 沉浸播放主屏（After Hours）：模糊封面背景、主色环境光、大封面、进度、控制、收藏 | 切歌背景与主色 800ms 过渡；拖进度正确 seek |
| 歌词视图（LRC 滚动 + 点句 seek + 翻译） | 当前句高亮、滚动平滑 |
| 队列抽屉 + 搜索页（单曲/专辑/歌手）点歌入队 | 搜索结果真实可播（复用桌面端取链） |
| Remote 控制台 `/remote`（配对、播放控制、进度、音量、队列、搜索点歌、主题切换） | PC 点下一首 ≤300ms 手机切歌；手机点歌 PC 实时显示 |
| 服务端：WS 房间 + 权威状态 + token + 局域网监听开关 | 刷新恢复曲目与进度 ±1s；断线 10s 内重连 |
| Tailscale HTTPS 访问指引（一条 `tailscale serve` 命令） | 手机从蜂窝经 HTTPS 正常播放 + Wake Lock 生效 |

### P1 · 完整沉浸（约 1–1.5 周）

- 4 套主题切换（After Hours / 影院酒红 / 纸本唱片店唱机 / 每日磁带）+ 主题存服务端。
- 横屏影院模式 + 歌词大屏 `/lyric-screen`（PC 全屏卡拉 OK 字幕）。
- 实时可视化（AnalyserNode 三档）+ 低电量降级。
- 手势（封面滑动切歌/上滑歌词/下滑书架）、长按大图、队列拖拽排序。
- 每日推荐 / 榜单 / 歌单库页面（复用 `/api/netease/daily`、`/charts`、`/playlists`）。
- 收藏/最近播放/偏好持久化到服务端；下一首预加载。
- PWA：图标、manifest、Service Worker 外壳、独立全屏。

### P2 · 延伸

- 电脑 AI 接入：每日推荐（种子歌手 + 歌单共现逻辑迁移）、自然语言点歌聊天（llama-server 或 GLM）。
- 待机歌词时钟屏；一起听多人房（多 Remote 点歌投票）；离线外壳增强。
- 桌面端 AL Music 内嵌 Remote（同一协议，不做两套）。
- Android 手机浏览器也能用同一页面（Chrome 可后台播放，体验反而更完整）。

---

## 9. 验收清单（可逐条测）

1. iPhone Safari 打开 Tailscale HTTPS 地址 → 出现 Gate → 点按 → 3 秒内出声。
2. 播放中锁屏：控制中心显示歌名/封面，可切歌（锁屏暂停为已知限制，测后自动恢复）。
3. PC `/remote` 点「下一首」→ 手机 ≤300ms 切歌；拖 PC 进度条 → 手机跳转。
4. 手机端搜索并点播 → PC 控制台当前曲目/队列同步更新。
5. 手机刷新页面 → 恢复原曲目、播放态、进度误差 ≤1s、队列与主题不变。
6. 关 Wi-Fi 再开 → 10 秒内自动恢复控制，不重复播放。
7. 连续切 3 首不同封面：背景主色过渡自然、无可感知卡顿（中端 iPhone 60fps，低电量 30fps）。
8. 首屏关键资源 < 150KB；无任何外部域名请求（除网易云封面图）。
9. 取链失败（403）歌曲：Toast 提示并自动跳下一首，Remote 同步显示。
10. 横屏旋转：影院布局正常，安全区无遮挡；锁屏/解锁后 UI 状态一致。

---

## 10. 风险与限制（实话实说）

1. **不能后台/锁屏播放**（iOS WebKit 铁律）：它是「沉浸式前台播放器 + 遥控」；要锁屏听歌仍然是 Android App。
2. **电脑必须开机、不休眠、在线**：Host 是 PC 本身；可设置电源计划禁止休眠（或只关屏）。
3. **网络可达性**：校园网/公共 Wi-Fi 常开客户端隔离（已踩坑 mDNS 不通）；家庭路由器需允许设备互访；兜底 = 手机热点或 Tailscale。
4. **蜂窝上传带宽**：远端经 Tailscale 听母带（FLAC 约 20–40Mbps）可能卡；自动建议 320K。
5. **网易云取链波动 / 风控**：复用桌面端 failover；偶发 403 自动跳曲并提示。
6. **明文 http 安全**：同网段可嗅探 token 与音频；仅限可信家庭 Wi-Fi，公共网络用 Tailscale。配对 token + 不暴露公网。
7. **浏览器版本差异**：Wake Lock、`dvh`、backdrop-filter 在旧 iOS 上降级可用；目标 16.4+。
8. **版权/分发**：个人自用工具，不公开分发、不商用（与项目一贯立场一致）。

---

## 11. 现有资产复用映射

| 资产 | 位置 | 在网页版里的角色 |
|---|---|---|
| 桌面服务端（插件 / 取链 / 歌词 / 网易云 / 缓存 / 代理） | `C:\MusicFree\desktop\server\server.js` + `plugins\netease-clean.js` 1.5.1 | Host，直接加静态托管 + WS + 配对 |
| 桌面唱机 / 唱片店原型 | `desktop\previews\record-store.*`、`pet-window` 思路 | 纸本主题播放器与「唱机」组件 |
| 四主题 / 三方向 / 磁带 / 影院原型 | `design\al-theme-four-v2.html`、`al-three-deep.html`、`al-mixtape.html`、`themes\` | 主题视觉与动效直接移植 |
| 交互参考 | `design\al-record-app.html`、`al-record-cupertino.html` | 播放器/日推/搜索信息架构 |
| 图标与 Monogram | `design\app-identity.html`、`src\assets\splash\monogram.png` | Gate 动画、PWA 图标 |
| 安卓网易云插件 1.5.1（取链解耦） | `C:\MusicFree\...\netease-clean.js` | 同桌面端插件，无需改动 |
| 发布/分发习惯 | 阿里云盘 + ModelScope；本机 `aligo` 登录态 | 文档与后续安装包走阿里云盘 |
| 桌面 AI 模型 / 云端 Key 机制 | `llama-server` 8080、GLM-4.5-Flash 免费通道 | P2 的 AI 日推与点歌 |

---

## 12. 待拍板（5 个问题）

1. **默认主题主视觉**：推荐 **After Hours 夜幕深空** 做默认，影院酒红做横屏/歌词大屏；纸本唱片店与每日磁带作为可切换主题。是否同意？
2. **主访问方式**：推荐 **Tailscale HTTPS** 为主力（可远程、可 Wake Lock/PWA），家庭 Wi-Fi http 为备用。你是否愿意在电脑上开 `tailscale serve`？
3. **控制台形态**：P0 先做 PC 浏览器 `/remote` 页面（成本最低），后续再内嵌进桌面 AL Music 窗口。可以吗？
4. **是否把电脑 AI 接进来**（P2）：用本机 llama-server 的 Qwen2.5-3B 微调模型，还是云端 GLM-4.5-Flash 免费通道，或两者回退？
5. **下一步**：确认后我直接出「可点击的高保真 HTML 原型」（Gate + 播放主屏 + 歌词 + 队列 + Remote 联动示意），还是直接搭 `desktop/web/` 的 P0 真实代码？

---

*文档位置：`C:\MusicFree\docs\ALmusic-Web-iOS-构想-2026-12-17.md` · 已同步阿里云盘根目录*