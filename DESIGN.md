# ALmusic — 设计规范索引

Updated: 2026-12-18
适用：ALmusic（React Native 0.76.5 / Android）当前上线主题与基础主题。

## 真相来源（优先级从高到低）

1. 当前主题的配色代码：`src/core/themePresets.ts`（`scene` + `colors`，以及 `THEME_PRESETS` / `RETIRED_THEME_IDS`）；主题专属材质色在 `src/pages/themes/disc/theme.ts`（`D`）、`src/pages/themes/pod/theme.ts`（`P`）、`src/pages/themes/cupertino/components.tsx`（`C`）。
2. 设计稿：`design/themes/cupertino-records.html`、`al-disc.html`、`al-pod.html`；当前仅 `design/themes/cupertino-records.tokens.json` 有独立 token JSON。
3. 本文件（解释与规则，不替代 token 代码）。

**范围**：`THEME_PRESETS` 当前只启用 `cupertino-records`、`al-disc`、`al-pod`。`RETIRED_THEME_IDS`（`after-hours-orbit`、`picture-palace`、`paper-record-store`、`al-folio`）已下架，其 `design/themes/*`、`src/pages/themes/{orbit,palace,paper,folio}/` 不得作为新设计依据，也不得在未确认前删除。基础主题 `p-light` / `p-dark` / `custom` 仍可选，定义在 `src/core/theme.ts`；未保存主题时默认 `p-dark`。

## Tokens — Colors

三套上线典藏主题均为 **light 模式**（基础 `p-dark` 是独立的深色主题，不是这三套的 dark 变体）。

| 角色 | Cupertino Records | AL·DISC | AL·POD |
|---|---|---|---|
| `scene.bg` / 页面底色 | `#F3EFE8` | `#DDE1DF` | `#EEECE7` |
| `colors.pageBackground` | `#F3EFE8` | `#DDE1DF` | `#ECE9E3` |
| `scene.surface` | `#FFFFFF` | `#E8EBE9` | `#F8F6F2` |
| `colors.surface` | `#FFFFFF` | `#E8EBE9` | `#F4F2EE` |
| `scene.raised` | `#F7F1E7` | `#F3F5F4` | `#FFFFFF` |
| `scene.raised2` | `#EFE7D9` | `#CFD5D3` | `#E6E2DA` |
| `scene.line` | `rgba(28,28,30,0.08)` | `rgba(20,28,34,0.16)` | `rgba(58,54,46,0.1)` |
| `scene.text` | `#1C1C1E` | `#182126` | `#191B20` |
| `scene.text2` | `#6E6E73` | `#4A555B` | `#5A616C` |
| `scene.text3` | `#8A8A8F` | `#748085` | `#818892` |
| `scene.lime` / `accent`（唯一主操作色） | `#FF7A45` | `#D9540F` | `#2E6BE6` |
| `limeInk` / `onPrimary` | `#FFFFFF` | `#FFFFFF` | `#FFFFFF` |
| `scene.ai`（AI 专属色） | `#7A5AF8` | `#1F7A96` | `#245BD0` |
| `scene.danger` | `#E5484D` | `#C94F0E` | `#E0485C` |
| `scene.success` | `#2E9E5B` | `#2C8A5A` | `#2F9A68` |

**材质扩展色（局部，不在 `scene` 中）**

- Cupertino：`C.bg #F3EFE8`、`C.card #FFFFFF`、`C.card2 #F7F1E7`、`C.ink #1C1C1E`、`C.muted #6E6E73`、`C.faint #8A8A8F`、`C.accent #F26D35`、`C.accentSoft rgba(242,109,53,0.12)`、`C.blue #5B7CFA`、`C.green #2E9E5B`、`C.danger #E5484D`、`C.glass rgba(255,255,255,0.86)`。
- AL·DISC：`D.body0 #E9ECEA`、`D.body1 #D2D7D6`、`D.body2 #B3B9B8`、`D.ink #182126`、`D.orange #D9540F`、`D.orangeDeep #B8430A`、`D.aqua #7FE6FF`、`D.lcdBg0 #06141B`、`D.lcdBg1 #0A1D26`、`D.lcdText #8FE8FF`、`D.keyHi #3D474E`、`D.keyMid #232B31`、`D.keyLo #151B20`、`D.silverHi #DFE4E6`、`D.silverLo #A9B1B5`。
- AL·POD：`P.body0 #FFFFFF`、`P.body1 #F8F6F2`、`P.body2 #EEEAE4`、`P.body3 #E0DCD4`、`P.ink #191B20`、`P.ink2 #5A616C`、`P.ink3 #818892`、`P.blue #2E6BE6`、`P.blueDeep #245BD0`、`P.blueHi #5B97FF`、`P.darkHi #3C424D`、`P.darkMid #262B33`、`P.darkLo #1B1F26`、`P.pearlHi #FFFFFF`、`P.pearlMid #F0EEEA`、`P.pearlLo #E1DED8`、`P.red #E0485C`、`P.green #2F9A68`、`P.orange #C07018`。**重设计 v6（光晕陶瓷 · 滚轮舞台）新增**：正文级状态色 `P.redInk #C23A4F`（4.68:1）、`P.greenInk #237A52`（4.72:1）、`P.orangeInk #9A5510`（5.10:1）（待机层已于 2026-12-23 移除，`P.sgbg/sbCard/sbText/sbMuted/sbBlue` 同步删除）；玻璃/发丝线 `P.glassHi/glassLo/glassLine/glassCapsule/hairline/scrim/inkSoftBg/inkTrack`；封面染色兜底 `POD_DYE_FALLBACK #466EDC`。

**使用规则**

- `scene.lime` 是当前主题唯一主强调色：只用于主操作、选中态、进度、可交互高亮；AI 内容用 `scene.ai`，不要混用。
- `scene.rail.*` 是歌单/入口分类色（`starred` / `created` / `history` / `daily` / `netease`），只用于入口色标，不用于正文或按钮。
- 主题的 `scene` 通过 `Theme.setup()` / `Theme.setTheme()` 注入 `SCENE_COLORS`；不要在页面里直接读 `Config.getConfig("theme.selectedTheme")` 拼颜色。
- 禁止在屏幕/组件中新增散落 hex；新增颜色先进入对应主题的 palette，并同步 `themePresets.ts` 与该主题 `theme.ts`。

## Tokens — Typography

- 字体族：
  - Cupertino：系统默认字体；数字/代码感元信息用 `monospace`。
  - AL·DISC（`src/pages/themes/disc/theme.ts`）：`NARROW_FONT` = Android `sans-serif-condensed`（标题、标签、LCD 文案）；`MONO_FONT` = `monospace`（时间、编号、读数）；`SERIF_FONT` = `serif`（封面/装饰字）。
  - AL·POD（`src/pages/themes/pod/theme.ts`）：正文/按钮默认系统字体；`MONO_FONT` = `monospace`（时间、编号、硬件读数）；`SERIF_FONT` = `serif`（滚轮/封面装饰字）。
- 共享场景字阶：`SCENE_TYPE = { caption: 11, small: 12, body: 13, title: 18, display: 23 }`（`src/pages/home/components/sceneHome/palette.ts`，通过 `htmlPx()` 使用）。
- 主题局部字号：实际集中在 8–14.5；行标题 `14–14.5`、大写标签/元信息 `8–12`、展示字 `19–24`；组字距常用 `letterSpacing 0.2–3`。
- 数字：时间/时长/序号必须用等宽或 `fontVariant: ['tabular-nums']`，避免跳动。
- 字号是现有实现值，不是强制完整字阶；见 Open questions。

## Tokens — Spacing & Shapes

- 缩放单位：`rpx(n) = n / 750 * min(windowWidth, windowHeight)`；另有 `vh/vw/vmin/vmax/sh/sw`（`src/utils/rpx.ts`）。主题布局优先用 `rpx()`；`sceneHome` 使用 `htmlPx(SCENE_TYPE.*)`。
- 间距没有全局 token；当前实现以 4/8 的倍数为目标，常见水平边距 16/20/24（`rpx`），卡片与分区间距约 10–24。新增布局沿用所在主题文件的既有节奏，不引入新的孤立数值。
- 圆角：
  - 共享场景：`SCENE_RADIUS = { sm: 12, md: 20, full: 999 }`。
  - 主题硬件：Cupertino 常见 18/20/22/24；DISC 常见 4/6/9/10/11/12 与 `999`；POD 常见 8/10/12/15/16 与 `999`。同一组件族内保持一致，不把别套主题的圆角带过来。
- 描边：优先 1px hairline，用主题 `line` / `lineStrong`；不要用阴影代替分组线。
- 按压反馈：`PRESSED = { opacity: 0.68 }`（Cupertino）、`0.72`（DISC/POD）；`SCENE_PRESS_OPACITY = 0.7`。POD 滚轮/按键另有 `translateY: 1` 硬件按压位移。
- 触控目标：Android 最小 48×48dp；图标按钮需有可读 `accessibilityLabel`，图标-only 控件必须有命中区域扩展。

## Components

按主题目录各有一套共享组件；优先复用，不跨主题复制组件。

- Cupertino：`Cover`、`RoundButton`、`Screen`、`TabBar`、`Header`、`SectionHead`、`ShelfCard`、`SongRow`（`src/pages/themes/cupertino/components.tsx`）。
- AL·DISC：`Cover`、`Case`（CD 盒）、`Screen`、`HomeTop`、`SubTop`、`Key`、`Tag`、`SectionHead`、`SegTabs`、`DiscSwitch`、`TrackRow`、`LibRow`、`EntryRow`、`Overlay`、`OvOpt`、`OvTrackRow`、`SeekBar`（`src/pages/themes/disc/components.tsx`）。
- AL·POD（2026-12-18 重设计 v6「光晕陶瓷 · 滚轮舞台」）：`PodDevice`（主页面外壳：状态条 + 屏幕区舞台/侧边栏/播放器层 + 下方 `WheelDeck`；`src/pages/themes/pod/device.tsx`）、舞台层 `home.tsx`（Cover Flow 10 卡 + 封面染色 + 倒影 + 扫光）、侧边栏 `sidebar.tsx`（根菜单四组 → 子菜单，滚轮翻行）、播放器层 `player.tsx`（封面↔歌词 3D 翻转 + 轮缘进度环 + `SlideOverlay` 队列与功能 / 全屏歌词；播放器 MENU 含收藏/下一首播放/添加到歌单/下载/音质/倍速/循环/分享/歌手/专辑/歌曲信息(MusicItemOptions)/全屏歌词/定时关闭/清缓存；待机层已移除）、全屏二级页外壳 `PodPage`（`DeviceBar` + 可滚内容 + 底部 `MiniPlayer`，无滚轮）、`Screen`/`StatusStrip`/`drawer` 已移除（`CeramicBg` / `DeviceBar` / `GlassCard` / `StateBlock` / `InlineError` / `OfflineNote` / `SkeletonRows` / `AmbientDye` / `MiniPlayer` / `EqBars` / `IconButton` / `Cover` / `Key` / `Tag` / `SectionHead` / `SegTabs` / `PodSwitch` / `TrackRow` / `LibRow` / `EntryRow` / `Overlay:` `SlideOverlay` + `OvLabel` / `OvOpt` / `OvTrackRow` / `SeekBar` / `Wheel` / `WheelDeck`）；设计稿 `design/themes/al-pod-redesign.html` + 提案 `design/proposals/2026-12-18-al-pod-redesign.md`。滚轮声 `PodSoundModule`（SoundPool，仅 `res/raw/pod_tick.wav`，设置项 `pod.wheelSound`）。
- 共用场景首页：`src/pages/home/components/sceneHome/`（`SceneHome`、`CollectionScene`、`DailyScene`、`SCENE_*`）。

**组件规则**

- 弹层/抽屉统一走主题的 `Overlay` / `drawer`；层级只用 `src/constants/layers.ts` 的 `Z_INDEX` / `ELEVATION`，不写魔法数。
- **Modal 内的 ScrollView 必须用 `@/pages/themes/shared/ModalScrollView`**：RN 0.76 旧架构 Android 回归（Modal 首次挂载 ScrollView 不可滚动），不要改回直接 `<ScrollView>`。
- 所有开关/按钮/入口必须有真实行为；装饰性控件删除或隐藏（“不要死按钮”）。
- 图标统一走 `@/components/base/icon`，不混用 emoji 作为 UI 图标。
- 列表行必须处理长文本 `numberOfLines` / 截断与空值；`TrackRow` / `LibRow` / `EntryRow` 为各主题标准列表入口。
- POD 的 `Wheel` 与 DISC 的 `Case` 是主题签名的硬件隐喻组件；改动前先过 Design Gate，不把它们替换成普通圆按钮。

## Layout

- 导航：React Navigation 6，路由在 `src/core/router`，页面在 `src/pages/`；主题屏幕入口为各主题目录的 `home` / `player` / `search` / `library` / `aiDaily` / `settings` / `secondary` / `sheetDetail` / `drawer`。
- 安全区：页面 `Screen` 使用 `react-native-safe-area-context` 的 `useSafeAreaInsets`；不要用 `react-native` 核心 `SafeAreaView`。底部常驻播放器/操作栏要让最后一行滚动可见。
- 状态栏：项目自定义 `@/components/base/statusBar`（绝对定位、只覆盖状态栏高度），页面顶部需预留 inset。
- 层级：页面内容 < 迷你播放器 30 < 纸本播放器宿主 40 < Panel 41 / Dialog 42 < Portal / Toast 43（`src/constants/layers.ts`；纸本播放器虽已无入口，层级约束仍保留给旧 WebView）。
- 方向与尺寸：竖屏优先；`rpx` 以短边为基准，平板/横屏适配未定义，改动前先确认。
- 架构约束：RN 0.76.5 旧架构，不用 new-arch-only API；动画用现有 `react-native-reanimated` 3.x 写法，不引入 Reanimated 4 API 或新 UI 库。

## Do's and Don'ts

- **Do** 改 UI 前读本文件 + 对应主题 `theme.ts` / `components.tsx` 和 `themePresets.ts`。
- **Do** 保持三套上线主题各自的材质隐喻：Cupertino = 暖白编辑感；AL·DISC = 钛银 CD 机 + 橙色环标 + 冷水蓝 LCD；AL·POD = 白陶瓷 + 珍珠白滚轮 + 蓝色主操作 + 深钛硬件键。
- **Do** 复用现有 `Screen` / `Overlay` / 列表行组件；先改共享组件再改单个页面。
- **Do** 按 `al-design-gate` 流程：设计确认前不改 `src/`；实现后必须真机/模拟器截图并跑只读审查。
- **Don't** 修改、恢复或引用已下架主题（`RETIRED_THEME_IDS`）；不要改 `design/themes/` 里的退役产物。
- **Don't** 引入第二套 styled 系统、UI kit、NativeWind、新字体或新依赖。
- **Don't** 把 Cupertino 的暖橙、DISC 的橙、POD 的蓝互相串用；不要把不同主题的圆角/字族混到同一屏。
- **Don't** 只做“换色板”；「一比一还原」是字面要求：布局、材质、排版、按压反馈都要落地。
- **Don't** 加占位假数据/死按钮/“敬请期待”。

## Agent Prompt Guide

> 在 ALmusic 做任何 UI 改动前，先读 `DESIGN.md`，再读目标主题的 `theme.ts` 与 `components.tsx`。当前上线主题只有 `cupertino-records`、`al-disc`、`al-pod`；已下架主题不要碰。先走 Design Gate（设计 brief + 状态表 + 390×860 原型，等待用户确认，不改 `src/`），确认后再实现；实现必须复用现有组件与 token，遵守 RN 0.76.5 旧架构和 React Navigation 6，不新增依赖。最后用真机或 `tmp/fidelity/` 截图走 Visual Gate：亮/暗、空/加载/错误/离线/权限拒绝/长文本/200% 字号逐项检查，`mobile-screen-review` 只读报告，最多 3 轮。

## Open questions

1. **调色板双写不一致**：`themePresets.ts` 与局部组件常量存在差异，例如 Cupertino `scene.lime/accent #FF7A45` vs `C.accent #F26D35`；AL·POD `scene.bg #EEECE7` vs `colors.pageBackground #ECE9E3`、`scene.surface #F8F6F2` vs `colors.surface #F4F2EE`。建议确认每个主题的唯一真相来源后再统一。
2. **退役主题残留**：`design/themes/` 仍有已下架主题的 HTML/JSON/ZIP，`src/pages/themes/{orbit,palace,paper,folio}/` 也仍存在。应归档到独立目录还是保留隐藏源码？
3. **间距/圆角/字号未 token 化**：三套主题各自使用字面量，字号 8–24、圆角多档并存。是否需要下一次 Design Gate 统一成每套主题一份 scale？
4. **`rpx` 短边缩放**：平板/横屏下的表现未定义；是否只支持竖屏手机？
5. **`ThemePresetId` 类型仍含退役 ID**：这是为旧配置回退保留的兼容设计，后续是否拆成 `RetiredThemeId` 子类型？
6. **基础 `p-dark`**：三套典藏主题均为 light；`p-dark` 的深色规则是否也要纳入后续主题设计标准？