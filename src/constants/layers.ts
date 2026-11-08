/**
 * 全局层级常量。
 *
 * Android 上 `elevation` 决定同一父容器内子视图的绘制与触摸顺序，`zIndex`
 * 只在 React Native 的兄弟视图之间生效，不能跨父容器比较。纸本播放器的
 * WebView 宿主是本层级的基准，所有需要盖住它的 RN 浮层必须使用更高的
 * elevation，否则触摸事件会落进 WebView。
 *
 * 顺序（从低到高）：
 *   页面内容 < 迷你播放器 < 纸本播放器宿主 < Panel 遮罩/面板
 *   < Dialog 遮罩/对话框 < Portal / Toast
 *
 * 注意：抽屉与授权页是页面内 / 整页容器，不在上述兄弟序列中比较；
 * 它们只需高于所在页面的内容即可。
 */
export const Z_INDEX = {
    /** 页面内容 */
    page: 0,
    /** 列表吸顶栏、页内悬浮操作 */
    stickyHeader: 1000,
    /** 纸本迷你播放器（entry/index.tsx 的常驻宿主） */
    paperMiniPlayer: 30,
    /** 纸本播放器 WebView 宿主 */
    paperPlayerHost: 40,
    /** 纸本播放器抽屉、授权页 */
    paperDrawer: 60,
    licenseGate: 60,
    /** Panel 遮罩 */
    panelMask: 15000,
    /** Panel 面板本体与键盘容器 */
    panel: 15010,
    /** Dialog 遮罩 */
    dialogMask: 16299,
    /** Dialog 遮罩背景 */
    dialogBackdrop: 16300,
    /** Dialog 对话框本体 */
    dialog: 16310,
    /** Portal / Toast 顶层提示 */
    portal: 20000,
    toast: 20000,
} as const;

/**
 * Android elevation 层级。
 *
 * 纸本播放器宿主固定为 40，Panel 与 Dialog 必须严格高于它。
 * 这里只保证 entry 下同级视图的相对顺序：迷你播放器 < 宿主 < Panel
 * < Dialog < Portal/Toast。抽屉与授权页是页面内容器，使用独立的数值，
 * 不与这些同级视图比较。
 */
export const ELEVATION = {
    /** 纸本迷你播放器 */
    paperMiniPlayer: 30,
    /** 纸本播放器 WebView 宿主（基准） */
    paperPlayerHost: 40,
    /** 普通 / 全屏 Panel，必须高于 WebView 宿主 */
    panel: 41,
    /** Dialog，必须高于 WebView 宿主且不低于 Panel */
    dialog: 42,
    /** Dialog 对话框本体的投影层级（相对 Dialog 根视图） */
    dialogSurface: 12,
    /** 纸本播放器抽屉、授权页 */
    paperDrawer: 60,
    licenseGate: 60,
    /** Portal / Toast 顶层提示，必须高于 WebView 宿主 */
    portal: 43,
    toast: 43,
} as const;