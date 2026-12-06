# AL Music Desktop · 领域模型

> 2026-12-04：产品更名 **AL Music**（1.0 正式版），安装目录 `D:\AL Music`；Tauri identifier 仍为 `com.alrecords.desktop` 以保留许可证与用户数据。

## 1.0.0 正式版（2026-12-04）

- **产品名**：界面、窗口标题、托盘、安装包与 License Desk 统一为 AL Music；减少装饰性 `AL` 重复（STAFF PICK、店主签名、目录号显示去掉 `AL-` 前缀），内部 cat / identifier 不变。
- **扫码登录风控**：网易云在扫码确认后可能返回 `8821`（需要行为验证）。服务端解析 `data.verifyId/verifyType/verifyToken/params`，用 weapi 加密调用 `/weapi/frontrisk/verify/getqrcode` 生成第二张验证二维码；客户端在登录弹窗内提示「再扫一次完成安全验证」，继续轮询原 key，验证后返回 803 自动登录。轮询改为 3–4 秒并带退避。
- **扫码通道升级（2026-12-04 晚）**：weapi `type=1` 已被网易云风控（8821「请切换其他登录方式或升级新版本再试」且无 verify 数据）。主流程改为 **eapi + PC 客户端身份 + `type=3`**（`interfacepc.music.163.com/eapi/login/qrcode/*`，AES-ECB/eapi 加密，device-id 持久化），weapi 仅作创建失败回退；8821 无验证数据时停止轮询并自动展开「手动粘贴 Cookie 登录」，不再无限重试。Cookie 登录 `POST /api/netease/cookie` 会合并 MUSIC_U/__csrf、拉取账号，失败回滚旧会话。
- **首页换榜**：货架头部新增 热歌 / 新歌 / 飙升 / 原创 切换，榜单列表来自 `/api/netease/charts`（网易云 toplist），曲目走 `/api/netease/playlist?id=`；选择持久化到 `state.chartId/chartName` 与货架缓存，失败时保留原榜单。
- **搜索扩展**：`/api/search/all` 并行返回单曲、专辑、歌手；搜索页新增「网易云歌手」「网易云专辑」分区，卡片直接打开对应详情页。
- **搜索布局 v2（2026-12-04 晚）**：新增 综合 / 单曲 / 专辑 / 歌手 分类 tabs；综合页按「单曲 → 专辑横向一行 → 歌手横向一行」排列，专辑/歌手在综合页只展示前 8 个并可横向滑动，点 tab 查看完整分类与数量。
- **拖拽入队修复 / 禁止选中**：`attachDrag` 的 pointerup 先计算 deck / drop-queue 命中，再移除 `body.dragging`（此前先隐藏 46px 的队列投放区，导致命中永远失败）；全站 `user-select:none`、图片禁用原生拖拽，仅 input/textarea/许可证设备码允许选中文本。
- **歌手页**：头像、别名/译名、作品数/专辑数/粉丝、简介（可展开）、热门歌曲（最多 50 首）、近期专辑网格；专辑卡片可继续进入专辑页。
- **专辑页**：封面、专辑名、歌手（可跳转歌手页）、发行日期、公司、版本类型、简介、完整曲目与播放全部。
- **手机联动**：设置页新增「手机联动」组，说明与手机端 AL Music 共用 `{ musicSheets, plugins }` 备份格式，并提供导出/导入入口。
- **B 面修复**：翻面后只有当前朝向的一面接收点击（`pointer-events`），修复正面音量条拦截「翻回正在播放」按钮的问题。
- **B 面可读性 / 拖动进度（2026-12-04）**：B 面曲目字号提升到 12.5px（时长 10.5px、栏目标题 11px、翻回按钮 10px）；唱机、沉浸、歌词进度条支持鼠标/触控拖动实时预览，松手提交 `currentTime`，拖动时关闭进度过渡；支持键盘 ←/→ 每次 5 秒与 `aria-valuenow`。
- **构建**：`package-release.ps1` 一条龙构建、暂存、Inno 安装包、便携 zip 与 SHA-256；安装包 `D:\ALRecords-Dev\dist\ALMusic-Setup-1.0.0.exe`，默认安装到 `D:\AL Music`（同一 AppId 升级，不保留旧目录）。
- **1.0 正式版收尾（2026-12-04 晚）**：版本统一 1.0.0；详情页返回栈（最多 10 层、恢复滚动、Esc/Backspace 逐层退）；歌词翻译（服务端 translation 已在用，默认开、可关、持久化）；搜索最近 8 条 + 分类分页加载更多 + 5 分钟结果缓存 + tab 方向键；迷你播放器缩为 360×116，进度可拖、静音、悬停时间；Cookie 一键化（打开网页版、剪贴板粘贴、清理 `Cookie:` 前缀、失效非阻塞提示）；窗口大小/位置/最大化持久化，关闭到托盘首次提示，托盘增加播放/暂停/上一首/下一首；全站图片加载失败回退本地封面；详情页/搜索页/迷你窗/设置页排版对比度与 hover/focus/pressed 统一。

## 1.0.1 歌单元数据修复（2026-12-05）

- **问题**：登录网易云后导入歌单，大歌单大量曲目显示「未知歌曲/未知歌手」。根因是 `/api/netease/playlist` 的补全路径双重转换：`fetchSongsByIds()` 内部已把原始曲目转成 `{title, artist, ...}`，拼回 `pl.tracks` 后又统一 `songToItem()` 一次；第二次转换读不到 `song.name` / `song.ar`，全部落到未知兜底。
- **触发条件**：`v6/playlist/detail` 对非本人收藏的歌单只返回前 20 首完整曲目，其余走 `fetchSongsByIds()` 补全，所以订阅的大歌单几乎整单变未知；本人歌单超过 1000 首的缺口同样受影响。
- **修复**：`fetchSongsByIds()` 改为返回网易云原始 song 对象，只在 `/api/netease/playlist` 出口统一 `songToItem()` 一次。
- **验证**：358 首歌单未知 338 → 0；100 首歌单未知 80 → 0；103 首歌单未知 83 → 0。少数网易云自身 `ar[0].name = null` 的曲目（如 `Purple Bikini`）仍按真实情况显示未知歌手，不属于此 bug。
- **旧数据**：修复前已导入的曲目仍存在 localStorage，需在网易云账号弹窗重新点「导入所选歌单」覆盖（同名歌单会合并，不会重复创建）。
- **产物（2026-12-05）**：版本升至 1.0.1；`D:\ALRecords-Dev\dist\ALMusic-Setup-1.0.1.exe` SHA-256 `0F70A13771BDDCD30F981C849DC3D0BC09F7FAABC57063C920FDF4276990A945`，`ALMusic-Portable-1.0.1.zip` SHA-256 `54B5533C3EBE000F9B0D2ABDBC4F58A680624472D79905957C26879455F98A5C`。安装包内 `AL Music.exe` 文件/产品版本均为 1.0.1，`server/server.js` 与源码 SHA-256 一致。

## 1.0.2 在线更新（2026-12-05）

- **更新源**：ModelScope `again121212/almusic-desktop-builds` 的 `version.json` 与 `ALMusic-Setup-<version>.exe`，格式沿用手机端：`version` / `changeLog[]` / `download[]` / `sha256` / `sizeBytes` / `publishedAt`。
- **服务端**：`server.js` 新增 `/api/update/status|check|download|cancel|install`。下载到 `%TEMP%\ALMusic-update`，校验大小与 SHA-256 后，用 `/SILENT /CLOSEAPPLICATIONS /NORESTART /UPDATE=1` 启动 Inno 安装包；安装器通过 `IsUpdateInstall` 在静默更新后自动重启。更新接口不占许可证限制，过期许可证也可更新。
- **版本来源**：Rust 启动 sidecar 时传 `ALRECORDS_APP_VERSION=env!("CARGO_PKG_VERSION")`；独立运行 server 时回退读 `server/package.json`。
- **前端**：设置页新增「更新」组：当前版本、自动检查开关、检查、更新日志、大小、下载进度、取消、安装并重启。启动 4 秒后静默检查，发现新版本 toast 一次；用户点「下载并安装」后自动完成下载→校验→安装→退出重启。
- **安装器**：`ALMusic.iss` 增加 `[Code] IsUpdateInstall` 与静默更新 `[Run]`；`UsePreviousAppDir=yes`，自定义安装目录也能就地更新。版本号统一 1.0.2。
- **兼容**：1.0.0/1.0.1 没有更新器，需要手动安装 1.0.2 一次；之后版本可应用内自动更新。旧版本数据在 `%APPDATA%\com.alrecords.desktop`，升级不丢。
- **产物（2026-12-05）**：`D:\ALRecords-Dev\dist\ALMusic-Setup-1.0.2.exe` SHA-256 `1B6817A077749C3CA9D44D0637D4E92B6441662DA49E31F45B685BF153C63F9C`；`ALMusic-Portable-1.0.2.zip` SHA-256 `CE739385C285E9CDE708FB1D031F7F6DF2F182C162F4BA38468498FF96B77EE7`；`dist\version.json` 已生成。ModelScope 仓库 `https://modelscope.cn/models/again121212/almusic-desktop-builds`，清单 `.../resolve/master/version.json`，安装包 `.../resolve/master/ALMusic-Setup-1.0.2.exe`。
- **更新链路自测（2026-12-05）**：线上临时发布 1.0.3 测试清单指向 1.0.2 安装包；已安装的 1.0.2 在设置页发现 1.0.3 → 下载 26,382,812 B → SHA-256 校验 → 静默安装 → 自动重启，应用回到 1.0.2；随后恢复线上清单为 1.0.2，检查结果为“已是最新”。安装版 `D:\AL Music` 已更新，`AL Music.exe` 文件/产品版本 1.0.2，`server/server.js` 与源码 SHA-256 一致（`801A3BF1…`）。
- **后续发版**：`tools/make-update-manifest.ps1 -Version 1.0.3 -ChangeLog @(...)` 生成 `dist\version.json`；把新 Setup 与 version.json 上传到同一个 ModelScope 仓库即可。上传脚本模板 `C:\MusicFree\tmp\ms_upload_desktop_update.py`（token 在 `.ai-train`，不进仓库）。

> 自 2026-12-03 起。定位与决策记录见 `../docs/adr/`。

## 术语表

| 术语 | 定义 |
|---|---|
| 桌面端 | 本上下文的主角：运行在 Windows 上的 Tauri 2 + WebView2 应用，Rust 壳 + 原生 HTML/CSS/JS 前端；Electron 便携版保留为回退。 |
| 手机端 | 现有 ALmusic Android App（`src/`），基于 MusicFree / React Native 0.76.5。 |
| 共享核心 | `src/core` 中平台无关的 TS 业务逻辑：插件引擎、歌单、搜索、AI 编排、备份。 |
| 适配层 | 共享核心唯一的平台依赖出口；核心只 import 接口，不 import `react-native*`。 |
| 平台实现 | Android（RN 原生模块）与 Electron（Node / HTMLAudio）各自对适配接口的实现。 |
| 插件源 | MusicFree 格式的 JS 插件，提供搜索 / 详情 / 音源解析。 |
| 桌面布局 | 桌面端独立的 UI 布局，不复刻手机端四套主题的逐屏布局。 |
| 备份 JSON | 手机端导出的数据格式：`{ musicSheets, plugins }`（`src/core/backup.ts`）。 |

## 已定决策（摘要）

1. **定位**：大屏主力播放器——插件源搜索/播放、歌单、歌词、AI 聊天与日推；不做完整平权，不搬四套主题。→ `docs/adr/0001`
2. **平台与技术栈**：Windows-only；2026-12-04 起主架构为 Tauri 2 + WebView2 + Rust（原生 HTML/CSS/JS 前端），Electron 便携版保留回退；原 Electron + React + TS 方案见 `docs/adr/0002`。
3. **代码组织**：同仓库 `desktop/`，核心经适配层契约共享；ESLint 禁止核心直接 import RN；后续可晋升 `packages/core`。→ `docs/adr/0003`
4. **v1 范围**：核心播放 + 桌面专属集成；AI 聊天/日推移出 v1（运行时选型推迟到 v2）；本地曲库与下载留 v1.1。→ `docs/adr/0004`
5. **数据互通**：兼容现有备份 JSON，手动导入/导出；不做自动同步。→ `docs/adr/0005`
6. **主界面结构**：七套布局原型待选定（沉浸剧场 / 杂志 / iOS 玻璃 / Material You / 经典三栏 / 高密度表格 / DJ 工作台），预览 `desktop/previews/theme-directions.html`。→ `docs/adr/0006`

## 已搁置

- AI 运行时：复用 PC 上的 llama-server / 内置 sidecar / 云端 API（v2 再定）。

## 待定问题

- 视觉气质：已选定「纸本唱片店 + 实木复古唱机」（预览 `previews/player-variants.html` 变体 2）
- 分发与更新方式；是否接入离线授权

## 音源服务（2026-12-03）

- `server/server.js`：本地插件宿主，端口 41234，仅监听 127.0.0.1。
- 能力：插件搜索；master → super → high → standard 取链；音频 Range 代理；网易云扫码登录；「我的歌单」读取与一键导入；`/api/lyric?id=` 读取 LRC 歌词。
- 登录 Cookie 存 `server/.data/netease.json`（已 gitignore，不外传）。
- 启动：由 `AL Records Launcher.ps1` 在 Electron 启动前用系统 Node 拉起；Electron 主进程不再 spawn（本机不稳定）。
- 默认货架从热歌榜（歌单 3778678）拉取前 18 首真实曲目（真实 songId/封面/歌词），缓存到 `localStorage["alrecords-shelf-v2"]`；无网络时回退到缓存或内置离线陈列，并明确显示「离线陈列 / 无音源」。

## 播放器与设置（2026-12-03）

- 播放器为「实木复古唱机」：胡桃木纹、黄铜螺丝、VU 表（播放时指针动）、33/45 开关（45 = 1.36x playbackRate）、START/STOP 实体键。
- 设置页：音质偏好（自动/母带/无损/320K/128K）、音频缓存统计与清理（上限 512MB）、应用数据大小与重置、音源/账号状态、悬浮歌词开关。
- 音频缓存位于 `server/.data/audio-cache`，索引 `cache.json`；clear 接口删除全部缓存文件。

## 第三版修正（2026-12-04）

- 搜索：本地货架即时过滤 + 网易云 `/api/search` 远程结果（最多 30 条，300ms 防抖，序号防乱序）；远程结果可直接播放、入队、收藏、加入歌单，入队/收藏时写入 `state.importedTracks` 持久化。
- 歌词界面：唱机栏的「歌词」打开右侧全曲歌词面板——全曲滚动、当前行居中高亮、点歌词行 seek、底部进度与上一首/播放/下一首；面板内「悬浮」切换悬浮歌词，「← 唱机」或 Esc 返回。悬浮歌词仍可用 `Y` / 设置开关。
- 可访问性：导航 tab、唱片卡、列表行、队列行、歌单卡、B 面曲目、队列胶囊支持键盘 Enter/Space；唱片卡/列表行 Shift+F10 打开菜单；补充 `:focus-visible` 焦点样式。
- 新增 `/api/lyric` 依赖插件 `getLyric`；歌词制作信息（作词/作曲/编曲/制作人）在解析时过滤。

## Tauri 2 主架构（2026-12-04）

- 主交付：`D:\AL Records\AL Records.exe`（Tauri 2.13 + WebView2 + Rust，约 5.4MB），同目录附带 `server\` 与 `node\` sidecar；桌面快捷方式已指向它。
- Electron 便携版 `C:\MusicFree\desktop\portable` 保留为回退，不再作为主入口；旧启动器 `AL Records Launcher.ps1` 仍可用。
- 前端：`previews/` 原样嵌入（`build.frontendDist: ../previews`），窗口 1280×880 / 最小 1280×840，`useHttpsScheme: false`；生产页 URL 为 `http://tauri.localhost/record-store.html`。
- Rust 壳：`src-tauri/`；`setup` 启动 Node sidecar——找 `resource_dir/server/server.js` 或 exe 同级 `server/server.js`，以 server 目录为 cwd，只传相对参数 `server.js`（规避空格路径）；Node 用 `resource_dir/node/node.exe` 或系统 Node；`ALRECORDS_DATA_DIR=%APPDATA%\com.alrecords.desktop`；`CREATE_NO_WINDOW`；应用退出时 kill。
- 工具链（均装到 D 盘）：Rust 1.100.1 → `D:\Rust`；VS Build Tools 2022（MSVC 14.44 + SDK 26100）→ `D:\Microsoft Visual Studio\2022\BuildTools`；Tauri CLI 2.13（npm，npmmirror）；`CARGO_TARGET_DIR=D:\ALRecords-Dev\target`；rustup 用清华镜像、cargo 用 rsproxy、npm 用 npmmirror。
- 构建：`prepare-tauri.ps1`（复制 server 并排除 `.data`、复制 node.exe/图标）→ `build-tauri.ps1 -Action check/dev/build-nobundle` → `assemble-tauri.ps1` 输出 `D:\AL Records`。NSIS 安装包暂缓：GitHub 工具下载超时，当前交付免安装目录。
- 已验证：Tauri release 自行拉起 Node（health ok）、真实热歌榜/母带播放/真实歌词/远程搜索；关闭窗口后 Node 退出。Tauri dev 也通过同一套验收。
- 系统集成（2026-12-04）：单实例插件（二次启动聚焦已有窗口）；系统托盘（显示 / 退出）；关闭窗口隐藏到托盘；Web Media Session 提供 Windows 媒体键/SMTC 元数据与播放控制。
- 安装包（2026-12-04）：Inno Setup 6.7.3 装于 `D:\Inno Setup 6`，脚本 `installer/ALRecords.iss`，输出 `D:\ALRecords-Dev\installer\ALRecords-Setup-1.0.0.exe`（约 28MB）；默认安装到 `D:\AL Records`，创建桌面/开始菜单快捷方式和卸载器；`PrivilegesRequired=lowest`，无需管理员。安装器界面暂为英文（Inno 未自带 ChineseSimplified.isl，后续可补中文语言文件）。
- 扫码登录修复（2026-12-04）：`qr/new` 改用 `ncmGet` 保留网易云下发的 Cookie；`qr/poll` 在 803 后容错补拉账号；`/api/netease/me` 与歌单接口在 uid 缺失时可重试；客户端显示 801/802/803/800 和轮询失败，不再静默。
- 缓存上限（2026-12-04）：设置页提供 128MB / 256MB / 512MB / 1GB / 2GB / 4GB / 8GB；服务端 `POST /api/cache/limit?mb=` 持久化到 `cache-config.json`，降低上限立即 `pruneCache()` 清理最旧缓存；统计显示「已用 / 上限 · 首数」。
- 审核 / 授权（2026-12-04）：已实现方案 A 离线签名许可证（Ed25519）。私钥在 `D:\ALRecords-Dev\license`（不随包、不进仓库），公钥嵌入 `server.js`；设备码 = MachineGuid + App Data `install-id`；App 启动先验 `/api/license/status`，无证显示激活页；`server.js` 对 `/api/netease/*`、`/api/search`、`/api/resolve`、`/api/lyric`、`/api/audio/*` 返回 403。管理 CLI `license-admin/license-admin.js` 支持 keygen/issue/inspect；当前机器已签发 owner 许可证（365 天）。详细方案与局限见 `docs/licensing-review.md`；在线审核、心跳、吊销、远程音源仍属阶段 2/3。
- 管理端 GUI（2026-12-04）：桌面「AL 激活码生成器」→ `license-admin\start-tool.ps1`；本地签名服务 `127.0.0.1:41300`（`tool-server.js`，私钥不出服务），窗口优先 Electron（`electron-app/` + `electron-profile`）。Tauri 窗口版 `AL License Desk.exe` 本机 WebView2 初始化报 `0x8000FFFF`，保留但不用。生成结果可复制/下载 JSON，另提供许可证验签。`/api/issue`、`/api/inspect` 冒烟通过，桌面快捷方式正式启动路径已验证。
- 端到端激活验证（2026-12-04）：备份并移除 `%APPDATA%\com.alrecords.desktop\license.json`（保留 install-id）→ 重启后激活页显示设备码 `105B-F999-DBB6-E305-5AAA-6CF5`，`/api/search` 返回 403 → 工具签发 1 天 `e2e-test` 许可证 → 激活页粘贴并点「激活」→ 页面解锁、货架加载 18 张；`/api/license/status` 有效、搜索/歌词返回真实数据、`/api/audio` Range 返回 206 与 MP4 头。篡改签名与错误设备许可证均被 400 拒绝且不改动现有许可证。验证后已还原 owner 许可证（SHA-256 与备份一致），应用正常重启。

## 窗口与体验打磨（2026-12-04）

- 窗口改为无边框（`decorations:false`）、内容铺满窗口：唱片店横条即标题栏，右上角为最小化/最大化/关闭；横条可拖动窗口、双击最大化，边缘可拖拽缩放；DWM 圆角；关闭默认隐藏到托盘。
- 迷你播放器为真实 `420×148` 置顶小窗（`set_mini_mode`），可展开恢复 `1280×880`；设置页「窗口」组提供置顶切换与迷你入口。
- 播放控制改为圆形按钮：主播放键 54px 实心朱砂圆、前后/收藏为无边框圆形图标键，队列保持纸本胶囊；SVG 图标替换文本符号。沉浸模式打开时隐藏窗口按钮与缩放层，避免与沉浸关闭键重叠。
- NOW SPINNING 面板新增 `UP NEXT` / `STORE PICKS`（队列为空时推荐 5 首，可点击播放）；视图/弹层/队列增加过渡动效，并尊重系统「减少动画」。
- 歌单页重做为 `MY SHELVES`：本周热歌、我喜欢的音乐、最近播放、自建歌单与新货架各占一层木架；唱片可直接点击播放，架子上的「播放全部 / 打开」和「+N 查看全部」保留原有详情与编辑能力。
- 搜索页重做为 `SEARCH THE CRATE`：大号搜索卡、建议词、唱片网格（本地「在架唱片」与网易云「仓库调货」分区）、悬停播放/入队/喜欢/更多操作，支持清空与回车搜索。
- 启动不再闪激活页：HTML 初始只显示「正在整理唱片…」启动屏，授权状态确认有效后才挂载主界面；只有无证/过期/服务不可用时才打开激活卡片。
- 实现：`src-tauri/src/main.rs` 新增 `window_*` / `set_mini_mode` 命令；`capabilities/default.json` 增加 `core:window:allow-start-dragging`、`allow-start-resize-dragging`；`previews/record-store-shell.css` 负责窗口壳、启动屏、搜索/歌单新布局与动效；`main.js` 监听新 CSS。
- 验证：无边框窗口拖动、边缘缩放、最大化/还原、置顶切换、迷你窗 `420×148` 与恢复、真实播放/暂停图标、音频缓存均通过；正式版已重建并覆盖 `D:\AL Records`。

## 交付形态（2026-12-03 Electron 回退版）

- 产品名 / 窗口标题：AL Records；桌面快捷方式使用 `app\assets\app.ico` 自定义图标。
- 桌面快捷方式：`C:\Users\Aga1n\Desktop\AL Records.lnk` → `AL Records Launcher.ps1`（隐藏 PowerShell 窗口）。
- 启动器职责：探活 `http://127.0.0.1:41234/api/health`，未启动则用系统 Node 拉起 `server.js`；再启动 `portable\electron.exe app --user-data-dir=portable\userdata --no-sandbox`；若窗口已存在则置前（窗口标题按 `AL Records` 匹配）。
- 便携目录 `desktop\portable\`：Electron 33.4.11 运行时 + `app\`（main.js、previews、server、assets）+ `userdata\`，约 278 MB。
- 关键约束：本机 Electron 必须在**命令行**传 `--no-sandbox`；在 main.js 里 `appendSwitch` 太晚，会以 `0x80000003` 中止。默认 profile 同样会崩，必须用独立 `--user-data-dir`。
- 已验证：桌面快捷方式冷启动、窗口正常渲染、本地服务健康（插件 1.4.0）、真实热歌榜 18 首、母带取链 / Range 播放 / 缓存 / 真实歌词 / 网易云歌单导入。
- 已移除：`dist\` 打包版（本机不稳定）、`portable\AL Records.exe` 重复副本、临时 profile 目录；`build-portable.ps1` 保留但打包产物不交付。

## 第二版修正（2026-12-03）

- 默认货架：热歌榜真实 18 首，真实封面、songId、歌词；离线缓存 + 内置离线陈列回退。
- 歌词：服务端 `/api/lyric`，悬浮歌词与沉浸模式使用真实 LRC，按进度滚动 5 行窗口；过滤作词/作曲等制作信息。
- 队列：待播箱为主入口；顶部队列胶囊、播放器「队列」、迷你「队列」、`Q` 键都进入待播箱，再按一次打开「队列列表」；待播箱内新增「列表排序」。
- 布局：窗口 `minWidth 1280 / minHeight 840`；迷你播放器改为 flex 布局成员，不再遮挡内容；悬浮歌词改为深色半透明卡片，保证米色纸面上的可读性。
- 登录弹窗：修复 `hidden` 被 CSS 覆盖导致的破图二维码；关闭 × 移回弹窗内；二维码生成有加载/失败状态；遮罩点击与 Esc 可关闭并清理轮询。
- 列表：搜索/详情行改为「标题 + 歌手 + 专辑 + 时长」，去掉重复歌手列；功能字号与点击区域整体上调。
- 播放：真实曲目未取链时角标显示「待播放」，失败显示「无音源」并停止，不再静默回退模拟进度；播放按钮会先取链再播放。