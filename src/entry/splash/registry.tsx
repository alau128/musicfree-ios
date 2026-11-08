import type { ComponentType } from "react";
import Config from "@/core/appConfig";
import PressedSplash from "./PressedSplash";
import {
    CupertinoSplash,
    OrbitSplash,
    PalaceSplash,
} from "./ThemeSplashes";
import type { SplashId } from "./splashTypes";

export const SPLASH_COMPONENTS: Record<SplashId, ComponentType> = {
    "pressed-ink": PressedSplash,
    "theme-cupertino": CupertinoSplash,
    "theme-orbit": OrbitSplash,
    "theme-palace": PalaceSplash,
};

export const THEME_DEFAULT_SPLASH: Record<string, SplashId> = {
    "cupertino-records": "theme-cupertino",
    "after-hours-orbit": "theme-orbit",
    "picture-palace": "theme-palace",
    "paper-record-store": "pressed-ink",
};

export const SPLASH_BACKGROUNDS: Record<SplashId, string> = {
    "pressed-ink": "#08080A",
    "theme-cupertino": "#F3EFE8",
    "theme-orbit": "#08080C",
    "theme-palace": "#050608",
};

export function resolveSplashId(): SplashId {
    const selected = Config.getConfig("theme.splash");
    if (
        selected &&
        selected !== "auto" &&
        Object.prototype.hasOwnProperty.call(SPLASH_COMPONENTS, selected)
    ) {
        return selected as SplashId;
    }
    const themeId = Config.getConfig("theme.selectedTheme") ?? "p-dark";
    const themeDefault = THEME_DEFAULT_SPLASH[themeId];
    if (themeDefault) {
        return themeDefault;
    }
    return "pressed-ink";
}