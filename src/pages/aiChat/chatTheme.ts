import Theme from "@/core/theme";
import {
    IScenePalette,
    SCENE_COLORS,
} from "@/pages/home/components/sceneHome/palette";
import {
    IThemeSpec,
    useThemeSpec,
} from "@/pages/themes/shared/themeSpec";

export type ChatVariant =
    | "cupertino"
    | "orbit"
    | "cinema"
    | "paper"
    | "disc"
    | "pod"
    | "mono";

interface IChatLabels {
    kicker: string;
    title: string;
    subtitle: string;
}

export interface IChatTheme {
    variant: ChatVariant;
    spec: IThemeSpec;
    scene: IScenePalette;
    labels: IChatLabels;
}

const LABELS: Record<ChatVariant, IChatLabels> = {
    cupertino: {
        kicker: "AI · 点歌",
        title: "想听什么？",
        subtitle: "本地模型 · 对话不上传",
    },
    orbit: {
        kicker: "ORBIT AI · SIGNAL",
        title: "AI LINK",
        subtitle: "本地推理 · 0 流量",
    },
    cinema: {
        kicker: "CONCIERGE · 03",
        title: "AI 点歌",
        subtitle: "本机放映 · 无需联网",
    },
    paper: {
        kicker: "AI COUNTER · 03",
        title: "店员 AI",
        subtitle: "本机推荐 · 不联网",
    },
    disc: {
        kicker: "AI · 点唱台",
        title: "点唱台",
        subtitle: "AI 聊天 · 本地模型优先 · 0 流量",
    },
    pod: {
        kicker: "AI CHAT · LOCAL",
        title: "AI 聊天",
        subtitle: "本地模型优先 · 0 流量",
    },
    mono: {
        kicker: "AI",
        title: "AI 聊天",
        subtitle: "本地 / 云端",
    },
};

function variantOf(themeId?: string): ChatVariant {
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

export function useChatTheme(): IChatTheme {
    const theme = Theme.useTheme();
    const spec = useThemeSpec();
    const variant = variantOf(theme.id);
    return {
        variant,
        spec,
        scene: SCENE_COLORS,
        labels: LABELS[variant],
    };
}