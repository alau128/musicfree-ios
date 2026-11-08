export type SplashId =
    | "pressed-ink"
    | "theme-cupertino"
    | "theme-orbit"
    | "theme-palace";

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
        id: "theme-orbit",
        name: "After Hours Orbit",
        description: "深夜轨道 · Orbit",
        themeId: "after-hours-orbit",
    },
    {
        id: "theme-palace",
        name: "AL Cinema",
        description: "现代影院 · 黑金 LED",
        themeId: "picture-palace",
    },
];