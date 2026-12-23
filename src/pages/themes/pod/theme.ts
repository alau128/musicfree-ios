import { Platform } from "react-native";

/** AL·POD · 滚轮随身听 调色板（质感白陶瓷机身 + 珍珠白滚轮 + 蓝主操作 / 深钛硬件键 / 珍珠白浅键） */
export const P = {
    body0: "#FFFFFF",
    body1: "#F8F6F2",
    body2: "#EEEAE4",
    body3: "#E0DCD4",
    ink: "#191B20",
    ink2: "#5A616C",
    ink3: "#818892",
    line: "rgba(58,54,46,0.1)",
    lineStrong: "rgba(58,54,46,0.18)",
    blue: "#2E6BE6",
    blueDeep: "#245BD0",
    blueHi: "#5B97FF",
    blueEdge: "#173F96",
    blueSoft: "rgba(46,107,230,0.11)",
    darkHi: "#3C424D",
    darkMid: "#262B33",
    darkLo: "#1B1F26",
    darkText: "#F2F4F8",
    darkEdge: "#0B0D11",
    pearlHi: "#FFFFFF",
    pearlMid: "#F0EEEA",
    pearlLo: "#E1DED8",
    pearlEdge: "#B3AEA4",
    cardHi: "#FFFFFF",
    cardLo: "#F3F1EC",
    cardRing: "rgba(86,78,64,0.09)",
    inputBg: "#ECE9E3",
    trackBg: "#E6E2DA",
    red: "#E0485C",
    green: "#2F9A68",
    orange: "#C07018",
    orangeSoft: "rgba(226,140,40,0.13)",
    /* 2026-12-18 重设计 v6 语义色：正文/次级正文可用的深色状态色（对比度实测 4.68–5.10） */
    redInk: "#C23A4F",
    greenInk: "#237A52",
    orangeInk: "#9A5510",
    /* 玻璃薄片 / 发丝线 / 蒙层 */
    glassHi: "rgba(255,255,255,0.94)",
    glassLo: "rgba(248,246,242,0.74)",
    glassLine: "rgba(86,78,64,0.10)",
    glassCapsule: "rgba(255,255,255,0.78)",
    hairline: "rgba(58,54,46,0.09)",
    scrim: "rgba(20,22,26,0.30)",
    inkSoftBg: "rgba(25,27,32,0.06)",
    inkTrack: "rgba(25,27,32,0.12)",
    wheelText: "#3D434D",
    keyPearlText: "#1C1F25",
    ovBg0: "#FFFFFF",
    ovBg1: "#F3F1ED",
};

/** 封面染色兜底色（取不到封面主色时） */
export const POD_DYE_FALLBACK = "#466EDC";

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