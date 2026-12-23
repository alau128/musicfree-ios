import type { ComponentType } from "react";
import Config from "@/core/appConfig";
import PressedSplash from "./PressedSplash";
import {
    CupertinoSplash,
    OrbitSplash,
    PalaceSplash,
    DiscSplash,
    PodSplash,
    FolioSplash,
} from "./ThemeSplashes";
import type { SplashId } from "./splashTypes";
import { SPLASH_OPTIONS } from "./splashTypes";

export const SPLASH_COMPONENTS: Record<SplashId, ComponentType> = {
    "pressed-ink": PressedSplash,
    "theme-cupertino": CupertinoSplash,
    "theme-orbit": OrbitSplash,
    "theme-palace": PalaceSplash,
    "theme-disc": DiscSplash,
    "theme-pod": PodSplash,
    "theme-folio": FolioSplash,
};

export const THEME_DEFAULT_SPLASH: Record<string, SplashId> = {
    "cupertino-records": "theme-cupertino",
    "after-hours-orbit": "theme-orbit",
    "picture-palace": "theme-palace",
    "paper-record-store": "pressed-ink",
    "al-disc": "theme-disc",
    "al-pod": "theme-pod",
    "al-folio": "theme-folio",
};

export const SPLASH_BACKGROUNDS: Record<SplashId, string> = {
    "pressed-ink": "#08080A",
    "theme-cupertino": "#F3EFE8",
    "theme-orbit": "#08080C",
    "theme-palace": "#050608",
    "theme-disc": "#D6DAD9",
    "theme-pod": "#F4F2EE",
    "theme-folio": "#F2EFE7",
};

export function resolveSplashId(): SplashId {
    const selected = Config.getConfig("theme.splash");
    if (
        selected &&
        selected !== "auto" &&
        SPLASH_OPTIONS.some(option => option.id === selected)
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