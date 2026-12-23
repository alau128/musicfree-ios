import Theme from "@/core/theme";
import useColors from "@/hooks/useColors";
import rpx from "@/utils/rpx";

export type ChromeVariant =
    | "mono"
    | "cupertino"
    | "orbit"
    | "cinema"
    | "paper"
    | "disc"
    | "pod";

export interface IPanelChrome {
    variant: ChromeVariant;
    /** 面板顶部圆角 */
    radius: number;
    /** 顶边颜色 */
    borderColor: string;
    /** 顶部拖拽条，null 表示不显示 */
    grabber: { width: number; height: number; color: string } | null;
    /** 标题字体；undefined 走系统字体 */
    titleFont?: string;
    titleSize: number;
    titleWeight: "400" | "500" | "600" | "700" | "800";
    titleTracking: number;
    /** 标题前的小色块，null 表示不显示 */
    titleMark: { width: number; height: number; color: string } | null;
    /** 分割线样式 */
    divider: "solid" | "dashed";
    dividerColor: string;
    /** 主强调色（确认按钮等） */
    accent: string;
    headerHeight: number;
}

export function variantOf(themeId?: string | null): ChromeVariant {
    switch (themeId) {
    case "cupertino-records":
        return "cupertino";
    case "after-hours-orbit":
        return "orbit";
    case "picture-palace":
        return "cinema";
    case "paper-record-store":
        return "paper";
    case "al-disc":
        return "disc";
    case "al-pod":
        return "pod";
    case "al-folio":
        return "paper";
    default:
        return "mono";
    }
}

export function usePanelChrome(): IPanelChrome {
    const theme = Theme.useTheme();
    const colors = useColors();
    const variant = variantOf(theme.id);

    switch (variant) {
    case "cupertino":
        return {
            variant,
            radius: rpx(44),
            borderColor: colors.divider ?? "rgba(28,28,30,0.08)",
            grabber: {
                width: rpx(72),
                height: rpx(6),
                color: "rgba(28,28,30,0.2)",
            },
            titleSize: rpx(34),
            titleWeight: "700",
            titleTracking: 0,
            titleMark: null,
            divider: "solid",
            dividerColor: colors.divider ?? "rgba(28,28,30,0.08)",
            accent: colors.primary,
            headerHeight: rpx(104),
        };
    case "orbit":
        return {
            variant,
            radius: rpx(24),
            borderColor: colors.divider ?? "rgba(255,255,255,0.09)",
            grabber: {
                width: rpx(64),
                height: rpx(4),
                color: colors.primary,
            },
            titleFont: "monospace",
            titleSize: rpx(30),
            titleWeight: "700",
            titleTracking: 2,
            titleMark: null,
            divider: "solid",
            dividerColor: colors.divider ?? "rgba(255,255,255,0.09)",
            accent: colors.primary,
            headerHeight: rpx(104),
        };
    case "cinema":
        return {
            variant,
            radius: rpx(16),
            borderColor: colors.divider ?? "rgba(255,255,255,0.08)",
            grabber: {
                width: rpx(56),
                height: rpx(4),
                color: colors.primary,
            },
            titleFont: "NotoSerifSC",
            titleSize: rpx(38),
            titleWeight: "600",
            titleTracking: 0.5,
            titleMark: {
                width: rpx(16),
                height: rpx(4),
                color: colors.primary,
            },
            divider: "solid",
            dividerColor: colors.divider ?? "rgba(255,255,255,0.08)",
            accent: colors.primary,
            headerHeight: rpx(112),
        };
    case "paper":
        return {
            variant,
            radius: rpx(8),
            borderColor: colors.divider ?? "rgba(25,19,9,0.14)",
            grabber: null,
            titleFont: "NotoSerifSC",
            titleSize: rpx(40),
            titleWeight: "600",
            titleTracking: 0,
            titleMark: {
                width: rpx(14),
                height: rpx(14),
                color: colors.primary,
            },
            divider: "dashed",
            dividerColor: colors.divider ?? "rgba(25,19,9,0.14)",
            accent: colors.primary,
            headerHeight: rpx(112),
        };
    case "disc":
        return {
            variant,
            radius: rpx(16),
            borderColor: colors.divider ?? "rgba(20,28,34,0.16)",
            grabber: {
                width: rpx(56),
                height: rpx(4),
                color: "#D9540F",
            },
            titleSize: rpx(36),
            titleWeight: "700",
            titleTracking: 2,
            titleMark: {
                width: rpx(12),
                height: rpx(12),
                color: colors.primary,
            },
            divider: "solid",
            dividerColor: colors.divider ?? "rgba(20,28,34,0.16)",
            accent: colors.primary,
            headerHeight: rpx(108),
        };
    case "pod":
        return {
            variant,
            radius: rpx(24),
            borderColor: colors.divider ?? "rgba(58,54,46,0.12)",
            grabber: {
                width: rpx(56),
                height: rpx(4),
                color: "rgba(60,56,48,0.28)",
            },
            titleSize: rpx(38),
            titleWeight: "700",
            titleTracking: 0,
            titleMark: null,
            divider: "solid",
            dividerColor: colors.divider ?? "rgba(58,54,46,0.12)",
            accent: colors.primary,
            headerHeight: rpx(108),
        };
    default:
        return {
            variant: "mono",
            radius: rpx(32),
            borderColor: colors.divider ?? "rgba(255,255,255,0.08)",
            grabber: null,
            titleSize: rpx(36),
            titleWeight: "700",
            titleTracking: 0,
            titleMark: null,
            divider: "solid",
            dividerColor: colors.divider ?? "rgba(255,255,255,0.08)",
            accent: colors.primary,
            headerHeight: rpx(100),
        };
    }
}