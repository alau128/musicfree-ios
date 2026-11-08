/**
 * 纸本播放器 WebView ↔ RN 消息协议。
 * 所有事件名与载荷校验集中在这里, 不要在页面里散落字符串判断。
 */

export const PAPER_PLAYER_EVENT = {
    close: "close",
    toggle: "toggle",
    prev: "prev",
    next: "next",
    repeat: "repeat",
    queue: "queue",
    fav: "fav",
    quality: "quality",
    download: "download",
    rate: "rate",
    lyrics: "lyrics",
    more: "more",
    seek: "seek",
    heroTarget: "heroTarget",
} as const;

export type PaperPlayerEventType = keyof typeof PAPER_PLAYER_EVENT;

export type PaperPlayerMessage =
    | { type: "close" }
    | { type: "toggle" }
    | { type: "prev" }
    | { type: "next" }
    | { type: "repeat" }
    | { type: "queue" }
    | { type: "fav" }
    | { type: "quality" }
    | { type: "download" }
    | { type: "rate" }
    | { type: "lyrics" }
    | { type: "more" }
    | { type: "seek"; ratio: number }
    | {
          type: "heroTarget";
          x: number;
          y: number;
          width: number;
          height: number;
      };

/** RN → WebView 的状态同步载荷 */
export interface PaperPlayerStatePayload {
    title: string;
    artist: string;
    artwork: string;
    position: string;
    duration: string;
    percent: number;
    paused: boolean;
    favorite: boolean;
    downloaded: boolean;
    qualityLabel: string;
    rateLabel: string;
    repeatLabel: string;
    hidden: boolean;
}

const SIMPLE_EVENTS = new Set<string>([
    "close",
    "toggle",
    "prev",
    "next",
    "repeat",
    "queue",
    "fav",
    "quality",
    "download",
    "rate",
    "lyrics",
    "more",
]);

function isFiniteNumber(value: unknown): value is number {
    return typeof value === "number" && Number.isFinite(value);
}

/** 解析 WebView 发来的消息; 非法或未知事件返回 null */
export function parsePaperPlayerMessage(
    raw: unknown,
): PaperPlayerMessage | null {
    if (typeof raw !== "string") {
        return null;
    }
    let parsed: any;
    try {
        parsed = JSON.parse(raw);
    } catch {
        return null;
    }
    if (!parsed || typeof parsed.type !== "string") {
        return null;
    }
    const type = parsed.type;
    if (SIMPLE_EVENTS.has(type)) {
        return { type } as PaperPlayerMessage;
    }
    if (type === "seek") {
        if (!isFiniteNumber(parsed.ratio)) {
            return null;
        }
        return {
            type: "seek",
            ratio: Math.max(0, Math.min(1, parsed.ratio)),
        };
    }
    if (type === "heroTarget") {
        if (
            !isFiniteNumber(parsed.x) ||
            !isFiniteNumber(parsed.y) ||
            !isFiniteNumber(parsed.width) ||
            !isFiniteNumber(parsed.height)
        ) {
            return null;
        }
        return {
            type: "heroTarget",
            x: parsed.x,
            y: parsed.y,
            width: parsed.width,
            height: parsed.height,
        };
    }
    return null;
}