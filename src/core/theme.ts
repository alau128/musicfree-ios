import Config from "@/core/appConfig";

import { DarkTheme as _DarkTheme, DefaultTheme as _DefaultTheme } from "@react-navigation/native";
import { GlobalState } from "@/utils/stateMapper";
import { CustomizedColors } from "@/hooks/useColors";
import Color from "color";
import {
    getThemePreset,
    IThemePreset,
    isRetiredThemeId,
    RETIRED_FALLBACK_THEME_ID,
} from "@/core/themePresets";
import { applyScenePalette, resetScenePalette } from "@/pages/home/components/sceneHome/palette";

export const lightTheme = {
    id: "p-light",
    ..._DefaultTheme,
    colors: {
        ..._DefaultTheme.colors,
        background: "transparent",
        text: "#333333",
        textSecondary: Color("#333333").alpha(0.7).toString(),
        textHighlight: "#f17d34",
        primary: "#f17d34",
        onPrimary: "#ffffff",
        surface: "#f2f2f2",
        raised: "#eaeaea",
        pageBackground: "#fafafa",
        shadow: "#000",
        appBar: "#f17d34",
        appBarText: "#fefefe",
        musicBar: "#f2f2f2",
        musicBarText: "#333333",
        divider: "rgba(0,0,0,0.1)",
        listActive: "rgba(0,0,0,0.1)", // 在手机上表现是ripple
        mask: "rgba(51,51,51,0.2)",
        backdrop: "#f0f0f0",
        tabBar: "#f0f0f0",
        placeholder: "#eaeaea",
        success: "#08A34C",
        danger: "#FC5F5F",
        info: "#0A95C8",
        card: "#e2e2e288",
        notification: "#f0f0f0",
    },
};

export const darkTheme = {
    id: "p-dark",
    ..._DarkTheme,
    colors: {
        ..._DarkTheme.colors,
        background: "transparent",
        text: "#F5F5F7",
        textSecondary: "#A6A6B0",
        textHighlight: "#D7FF5F",
        primary: "#D7FF5F",
        onPrimary: "#0C0E05",
        surface: "#101013",
        raised: "#17171C",
        pageBackground: "#070708",
        shadow: "#000",
        appBar: "#070708",
        appBarText: "#F5F5F7",
        musicBar: "#101013",
        musicBarText: "#F5F5F7",
        divider: "rgba(255,255,255,0.08)",
        listActive: "rgba(255,255,255,0.06)", // 在手机上表现是ripple
        mask: "rgba(0,0,0,0.62)",
        backdrop: "#17171C",
        tabBar: "#101013",
        placeholder: "#1F1F26",
        success: "#8BE28B",
        danger: "#FF7A7A",
        info: "#B7A6FF",
        card: "#17171C",
        notification: "#1F1F26",
    },
};

interface IBackgroundInfo {
    url?: string;
    blur?: number;
    opacity?: number;
}

const themeStore = new GlobalState(darkTheme);
const backgroundStore = new GlobalState<IBackgroundInfo | null>(null);

function buildPresetTheme(preset: IThemePreset) {
    const base = preset.mode === "light" ? lightTheme : darkTheme;
    return {
        ...base,
        id: preset.id,
        dark: preset.mode === "dark",
        colors: {
            ...base.colors,
            ...preset.colors,
        },
    };
}

function setup() {
    const savedTheme = Config.getConfig("theme.selectedTheme") ?? "p-dark";
    // 已下架的典藏主题：自动回退到仍上线的主题，避免停留在无入口的旧主题
    const currentTheme = isRetiredThemeId(savedTheme)
        ? RETIRED_FALLBACK_THEME_ID
        : savedTheme;
    if (currentTheme !== savedTheme) {
        Config.setConfig("theme.selectedTheme", currentTheme);
    }
    const preset = getThemePreset(currentTheme);

    if (preset) {
        applyScenePalette(preset.scene);
        themeStore.setValue(buildPresetTheme(preset));
    } else if (currentTheme === "p-dark") {
        resetScenePalette();
        themeStore.setValue(darkTheme);
    } else if (currentTheme === "p-light") {
        resetScenePalette();
        themeStore.setValue(lightTheme);
    } else {
        resetScenePalette();
        themeStore.setValue({
            id: currentTheme,
            dark: true,
            // @ts-ignore
            colors:
                (Config.getConfig("theme.colors") as CustomizedColors) ??
                darkTheme.colors,
        });
    }

    const bgUrl = Config.getConfig("theme.background");
    const bgBlur = Config.getConfig("theme.backgroundBlur");
    const bgOpacity = Config.getConfig("theme.backgroundOpacity");

    backgroundStore.setValue({
        url: bgUrl,
        blur: bgBlur ?? 20,
        opacity: bgOpacity ?? 0.6,
    });
}

function setTheme(
    themeName: string,
    extra?: {
        colors?: Partial<CustomizedColors>;
        background?: IBackgroundInfo;
    },
) {
    const preset = getThemePreset(themeName);
    if (preset) {
        applyScenePalette(preset.scene);
        themeStore.setValue(buildPresetTheme(preset));
    } else if (themeName === "p-light") {
        resetScenePalette();
        themeStore.setValue(lightTheme);
    } else if (themeName === "p-dark") {
        resetScenePalette();
        themeStore.setValue(darkTheme);
    } else {
        resetScenePalette();
        themeStore.setValue({
            id: themeName,
            dark: true,
            colors: {
                ...darkTheme.colors,
                ...(extra?.colors ?? {}),
            },
        });
    }

    Config.setConfig("theme.selectedTheme", themeName);
    Config.setConfig("theme.colors", themeStore.getValue().colors);

    if (extra?.background) {
        const currentBg = backgroundStore.getValue();
        let newBg: IBackgroundInfo = {
            blur: 20,
            opacity: 0.6,
            ...(currentBg ?? {}),
            url: undefined,
        };
        if (typeof extra.background.blur === "number") {
            newBg.blur = extra.background.blur;
        }
        if (typeof extra.background.opacity === "number") {
            newBg.opacity = extra.background.opacity;
        }
        if (extra.background.url) {
            newBg.url = extra.background.url;
        }

        Config.setConfig("theme.background", newBg.url);
        Config.setConfig("theme.backgroundBlur", newBg.blur);
        Config.setConfig("theme.backgroundOpacity", newBg.opacity);

        backgroundStore.setValue(newBg);
    }
}

function setColors(colors: Partial<CustomizedColors>) {
    const currentTheme = themeStore.getValue();
    if (currentTheme.id !== "p-light" && currentTheme.id !== "p-dark") {
        const newTheme = {
            ...currentTheme,
            colors: {
                ...currentTheme.colors,
                ...colors,
            },
        };
        Config.setConfig("theme.customColors", newTheme.colors);
        Config.setConfig("theme.colors", newTheme.colors);
        themeStore.setValue(newTheme);
    }
}

function setBackground(backgroundInfo: Partial<IBackgroundInfo>) {
    const currentBackgroundInfo = backgroundStore.getValue();
    let newBgInfo = {
        ...(currentBackgroundInfo ?? {
            opacity: 0.6,
            blur: 20,
        }),
    };
    if (typeof backgroundInfo.blur === "number") {
        Config.setConfig("theme.backgroundBlur", backgroundInfo.blur);
        newBgInfo.blur = backgroundInfo.blur;
    }
    if (typeof backgroundInfo.opacity === "number") {
        Config.setConfig("theme.backgroundOpacity", backgroundInfo.opacity);
        newBgInfo.opacity = backgroundInfo.opacity;
    }
    if (backgroundInfo.url !== undefined) {
        Config.setConfig("theme.background", backgroundInfo.url);
        newBgInfo.url = backgroundInfo.url;
    }
    backgroundStore.setValue(newBgInfo);
}

const configableColorKey: Array<keyof CustomizedColors> = [
    "primary",
    "text",
    "appBar",
    "appBarText",
    "musicBar",
    "musicBarText",
    "pageBackground",
    "backdrop",
    "card",
    "placeholder",
    "tabBar",
    "notification",
];


const Theme = {
    setup,
    setTheme,
    setBackground,
    setColors,
    useTheme: themeStore.useValue,
    useThemeRevision: themeStore.useValue,
    getTheme: themeStore.getValue,
    useBackground: backgroundStore.useValue,
    configableColorKey,
};

export default Theme;
