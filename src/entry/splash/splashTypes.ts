export type SplashId =
    | "pressed-ink"
    | "theme-cupertino"
    | "theme-orbit"
    | "theme-palace"
    | "theme-disc"
    | "theme-pod"
    | "theme-folio";

export interface ISplashOption {
    id: SplashId | "auto";
    name: string;
    description: string;
    themeId?: string;
}

export const SPLASH_OPTIONS: ISplashOption[] = [
    {
        id: "auto",
        name: "跟随主题",
        description: "随当前主题自动选择开场",
    },
    {
        id: "pressed-ink",
        name: "真黑压印",
        description: "银色 AL · 极简 · 默认",
    },
    {
        id: "theme-cupertino",
        name: "Cupertino Records",
        description: "暖白 · Listen Now.",
        themeId: "cupertino-records",
    },
    {
        id: "theme-disc",
        name: "AL·DISC · CD 随身听",
        description: "钛银拉丝 · 光盘环 · 冷水蓝",
        themeId: "al-disc",
    },
    {
        id: "theme-pod",
        name: "AL·POD · 滚轮随身听",
        description: "质感白 · 珍珠白滚轮",
        themeId: "al-pod",
    },
];