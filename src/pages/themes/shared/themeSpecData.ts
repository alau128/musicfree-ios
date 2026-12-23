export type ThemeSpecId =
    | "cupertino-records"
    | "after-hours-orbit"
    | "picture-palace"
    | "paper-record-store"
    | "al-disc"
    | "al-pod"
    | "al-folio"
    | "mono";

export interface IThemeTypeToken {
    size: number;
    weight: "400" | "500" | "600" | "700" | "800";
    tracking?: number;
    lineHeight?: number;
}

export interface IThemeSpec {
    id: ThemeSpecId;
    font: {
        display: string;
        body: string;
    };
    type: {
        micro: IThemeTypeToken;
        caption: IThemeTypeToken;
        body: IThemeTypeToken;
        title: IThemeTypeToken;
        display: IThemeTypeToken;
        hero: IThemeTypeToken;
    };
    space: {
        xxs: number;
        xs: number;
        sm: number;
        md: number;
        lg: number;
        xl: number;
        xxl: number;
        pageX: number;
        sheetX: number;
    };
    radius: {
        sm: number;
        md: number;
        lg: number;
        pill: number;
        cover: number;
    };
    motion: {
        press: number;
        sheet: number;
        spin: number;
    };
    player: {
        downloadMode: "chooser" | "direct";
        progress: "bar" | "line" | "waveform";
        controls: "circle" | "glass" | "brass" | "hud" | "paper" | "disc" | "wheel" | "folio";
        seekable: boolean;
    };
}

const BASE_TYPE: IThemeSpec["type"] = {
    micro: { size: 6, weight: "700", tracking: 1.2 },
    caption: { size: 8, weight: "600", tracking: 0.4 },
    body: { size: 10.5, weight: "400", lineHeight: 16 },
    title: { size: 14, weight: "600", lineHeight: 19 },
    display: { size: 26, weight: "700", tracking: -0.6, lineHeight: 32 },
    hero: { size: 30, weight: "700", tracking: -0.8, lineHeight: 37 },
};

const BASE_SPACE: IThemeSpec["space"] = {
    xxs: 4,
    xs: 6,
    sm: 8,
    md: 12,
    lg: 16,
    xl: 24,
    xxl: 32,
    pageX: 16,
    sheetX: 16,
};

const BASE_RADIUS: IThemeSpec["radius"] = {
    sm: 2,
    md: 4,
    lg: 8,
    pill: 999,
    cover: 3,
};

const BASE_MOTION: IThemeSpec["motion"] = {
    press: 0.68,
    sheet: 260,
    spin: 14000,
};

const MONO_SPEC: IThemeSpec = {
    id: "mono",
    font: { display: "sans-serif", body: "sans-serif" },
    type: BASE_TYPE,
    space: BASE_SPACE,
    radius: BASE_RADIUS,
    motion: BASE_MOTION,
    player: {
        downloadMode: "chooser",
        progress: "bar",
        controls: "circle",
        seekable: true,
    },
};

export const THEME_SPECS: Record<ThemeSpecId, IThemeSpec> = {
    mono: MONO_SPEC,
    "cupertino-records": {
        ...MONO_SPEC,
        id: "cupertino-records",
        font: { display: "sans-serif", body: "sans-serif" },
        space: { ...BASE_SPACE, pageX: 20 },
        radius: { ...BASE_RADIUS, sm: 8, md: 12, lg: 20, cover: 12 },
        player: {
            downloadMode: "chooser",
            progress: "bar",
            controls: "circle",
            seekable: true,
        },
    },
    "after-hours-orbit": {
        ...MONO_SPEC,
        id: "after-hours-orbit",
        font: { display: "sans-serif", body: "sans-serif" },
        space: { ...BASE_SPACE, pageX: 16 },
        radius: { ...BASE_RADIUS, sm: 4, md: 8, lg: 16, cover: 12 },
        motion: { ...BASE_MOTION, spin: 18000 },
        player: {
            downloadMode: "direct",
            progress: "line",
            controls: "glass",
            seekable: true,
        },
    },
    "picture-palace": {
        ...MONO_SPEC,
        id: "picture-palace",
        font: { display: "NotoSerifSC", body: "sans-serif" },
        space: { ...BASE_SPACE, pageX: 16 },
        radius: { ...BASE_RADIUS, sm: 2, md: 4, lg: 8, cover: 0 },
        player: {
            downloadMode: "direct",
            progress: "line",
            controls: "brass",
            seekable: true,
        },
    },
    "paper-record-store": {
        ...MONO_SPEC,
        id: "paper-record-store",
        font: { display: "NotoSerifSC", body: "sans-serif" },
        space: { ...BASE_SPACE, pageX: 18, sheetX: 17 },
        radius: { ...BASE_RADIUS, sm: 2, md: 4, lg: 8, cover: 3 },
        motion: { ...BASE_MOTION, spin: 14000 },
        player: {
            downloadMode: "direct",
            progress: "bar",
            controls: "paper",
            seekable: true,
        },
    },
    "al-disc": {
        ...MONO_SPEC,
        id: "al-disc",
        font: { display: "sans-serif", body: "sans-serif" },
        space: { ...BASE_SPACE, pageX: 16, sheetX: 16 },
        radius: { ...BASE_RADIUS, sm: 5, md: 9, lg: 12, cover: 4 },
        motion: { ...BASE_MOTION, spin: 3600 },
        player: {
            downloadMode: "direct",
            progress: "bar",
            controls: "disc",
            seekable: true,
        },
    },
    "al-pod": {
        ...MONO_SPEC,
        id: "al-pod",
        font: { display: "sans-serif", body: "sans-serif" },
        space: { ...BASE_SPACE, pageX: 16, sheetX: 16 },
        radius: { ...BASE_RADIUS, sm: 8, md: 12, lg: 20, cover: 12 },
        motion: { ...BASE_MOTION, spin: 18000 },
        player: {
            downloadMode: "direct",
            progress: "bar",
            controls: "wheel",
            seekable: true,
        },
    },
    "al-folio": {
        ...MONO_SPEC,
        id: "al-folio",
        font: { display: "sans-serif-condensed", body: "sans-serif" },
        space: { ...BASE_SPACE, pageX: 16, sheetX: 16 },
        radius: { ...BASE_RADIUS, sm: 0, md: 0, lg: 0, cover: 0 },
        motion: { ...BASE_MOTION, spin: 12000 },
        player: {
            downloadMode: "direct",
            progress: "bar",
            controls: "folio",
            seekable: true,
        },
    },
};

export function getThemeSpec(id?: string | null): IThemeSpec {
    return (
        THEME_SPECS[id as ThemeSpecId] ??
        THEME_SPECS.mono
    );
}
