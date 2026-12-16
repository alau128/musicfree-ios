import Config from "@/core/appConfig";
import { getThemePreset } from "@/core/themePresets";

export interface IScenePalette {
    bg: string;
    surface: string;
    raised: string;
    raised2: string;
    line: string;
    lineStrong: string;
    text: string;
    text2: string;
    text3: string;
    lime: string;
    limeInk: string;
    limeLine: string;
    limeSubtle: string;
    scrim: string;
    scrimStrong: string;
    ai: string;
    aiSubtle: string;
    aiLine: string;
    limeTag: string;
    pink: string;
    teal: string;
    danger: string;
    success: string;
    rail: {
        starred: string;
        created: string;
        history: string;
        daily: string;
        netease: string;
    };
    onRail: string;
}

const monoDarkScene: IScenePalette = {
    bg: "#070708",
    surface: "#101013",
    raised: "#17171C",
    raised2: "#1F1F26",
    line: "rgba(255,255,255,0.08)",
    lineStrong: "rgba(255,255,255,0.14)",
    text: "#F5F5F7",
    text2: "#A6A6B0",
    text3: "#94949E",
    lime: "#D7FF5F",
    limeInk: "#0C0E05",
    limeLine: "rgba(215,255,95,0.25)",
    limeSubtle: "rgba(215,255,95,0.07)",
    scrim: "rgba(7,7,8,0.55)",
    scrimStrong: "rgba(7,7,8,0.78)",
    ai: "#B7A6FF",
    aiSubtle: "rgba(183,166,255,0.12)",
    aiLine: "rgba(183,166,255,0.28)",
    limeTag: "rgba(215,255,95,0.1)",
    pink: "#FF8FA3",
    teal: "#71E3CF",
    danger: "#FF7A7A",
    success: "#8BE28B",
    rail: {
        starred: "#872235",
        created: "#4A5A1A",
        history: "#2F628D",
        daily: "#4C3A8A",
        netease: "#B3261E",
    },
    onRail: "#FFFFFF",
};

export const SCENE_COLORS: IScenePalette = (() => {
    try {
        const preset = getThemePreset(Config.getConfig("theme.selectedTheme"));
        if (preset) {
            return { ...preset.scene, rail: { ...preset.scene.rail } };
        }
    } catch {}
    return { ...monoDarkScene, rail: { ...monoDarkScene.rail } };
})();

export function applyScenePalette(palette: IScenePalette) {
    Object.assign(SCENE_COLORS, {
        ...palette,
        rail: { ...palette.rail },
    });
}

export function resetScenePalette() {
    applyScenePalette(monoDarkScene);
}

export const SCENE_TYPE = {
    caption: 11,
    small: 12,
    body: 13,
    title: 18,
    display: 23,
} as const;

export const SCENE_RADIUS = {
    sm: 12,
    md: 20,
    full: 999,
} as const;

export const SCENE_PRESS_OPACITY = 0.7;