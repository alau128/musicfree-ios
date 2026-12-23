import { Platform } from "react-native";

/** AL·DISC · CD 随身听 调色板（钛银拉丝 + 橙色环标 + 冷水蓝背光 LCD） */
export const D = {
    body0: "#E9ECEA",
    body1: "#D2D7D6",
    body2: "#B3B9B8",
    ink: "#182126",
    ink2: "rgba(24,33,38,0.62)",
    ink3: "rgba(24,33,38,0.46)",
    line: "rgba(20,28,34,0.13)",
    lineStrong: "rgba(20,28,34,0.26)",
    orange: "#D9540F",
    orangeDeep: "#B8430A",
    orangeBright: "#F26722",
    aqua: "#7FE6FF",
    aquaDeep: "#2F9BBF",
    lcdBg0: "#06141B",
    lcdBg1: "#0A1D26",
    lcdText: "#8FE8FF",
    lcdBright: "#C8F4FF",
    lcdDim: "rgba(143,232,255,0.6)",
    keyHi: "#3D474E",
    keyMid: "#232B31",
    keyLo: "#151B20",
    silverHi: "#DFE4E6",
    silverLo: "#A9B1B5",
    ov0: "#141C21",
    ov1: "#0A1014",
    ovText: "#DFE7EA",
    ov2: "rgba(223,231,234,0.55)",
    ov3: "rgba(223,231,234,0.4)",
};

export const NARROW_FONT = Platform.select({
    ios: "Arial Narrow",
    android: "sans-serif-condensed",
    default: "sans-serif",
});

export const MONO_FONT = Platform.select({
    ios: "Menlo",
    android: "monospace",
    default: "monospace",
});

export const SERIF_FONT = Platform.select({
    ios: "Georgia",
    android: "serif",
    default: "serif",
});

export function pad2(n: number) {
    return n < 10 ? `0${n}` : `${n}`;
}

export function fmtTime(seconds?: number) {
    const s = Math.max(0, Math.round(seconds ?? 0));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${m}:${r < 10 ? "0" : ""}${r}`;
}

export function fmtDuration(seconds?: number) {
    if (!seconds || seconds <= 0) {
        return "";
    }
    return fmtTime(seconds);
}