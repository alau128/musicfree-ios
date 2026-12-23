import { Platform } from "react-native";

/**
 * AL·FOLIO · 动态乐志 调色板
 * 纸白 / 墨黑 / 信号朱红 / 钴蓝 / 酸性荧光黄 —— 瑞士海报 + 编辑部排版
 */
export const P = {
    paper: "#F2EFE7",
    paper2: "#EAE5DA",
    paper3: "#DFD9CB",
    card: "#FBF9F3",
    white: "#FFFFFF",
    ink: "#111111",
    inkSoft: "#3B3A36",
    ink2: "#64625B",
    ink3: "#8F8C83",
    line: "rgba(17,17,17,0.16)",
    lineStrong: "rgba(17,17,17,0.36)",

    red: "#FF3B1F",
    redDeep: "#D42A10",
    cobalt: "#2A3CFF",
    cobaltDeep: "#1B29CC",
    acid: "#E2FF3F",
    acidInk: "#111111",

    body0: "#F2EFE7",
    body1: "#EFEBE1",
    body2: "#EBE6DA",
    body3: "#E4DFD2",

    /* 兼容旧调色板字段（其余页面沿用） */
    blue: "#FF3B1F",
    blueDeep: "#D42A10",
    blueHi: "#FF6A4D",
    blueEdge: "#111111",
    blueSoft: "rgba(255,59,31,0.1)",

    darkHi: "#242422",
    darkMid: "#181816",
    darkLo: "#0E0E0D",
    darkText: "#F2EFE7",
    darkEdge: "#000000",

    pearlHi: "#FFFFFF",
    pearlMid: "#F4F1E8",
    pearlLo: "#E6E1D5",
    pearlEdge: "#111111",

    cardHi: "#FBF9F3",
    cardLo: "#E7E2D6",
    cardRing: "rgba(17,17,17,0.16)",
    inputBg: "#E7E2D6",
    trackBg: "#D8D2C3",
    redSoft: "rgba(255,59,31,0.1)",
    green: "#1E8F55",
    orange: "#C66A10",
    orangeSoft: "rgba(198,106,16,0.12)",
    ovBg0: "#F2EFE7",
    ovBg1: "#E9E4D8",
};

export const DISPLAY_FONT = Platform.select({
    ios: "Helvetica Neue",
    android: "sans-serif-condensed",
    default: "sans-serif-condensed",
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