/**
 * AI 推荐的负反馈：播放 <30 秒就切歌记为一次 skip。
 * 独立于 aiProfile，避免 trackPlayer 反向依赖歌单/历史模块。
 */
import getOrCreateMMKV from "@/utils/getOrCreateMMKV";
import { safeParse, safeStringify } from "@/utils/jsonUtil";

const store = getOrCreateMMKV("ai.Daily");
const SKIP_KEY = "skips";
const SKIP_LIMIT = 300;
const SKIP_WINDOW_MS = 30 * 24 * 3600 * 1000;
const ARTIST_SPLIT_RE = /[/、,;&]/;

export interface IAiSkipEntry {
    /** platform@id */
    key: string;
    title: string;
    artist: string;
    ts: number;
}

export interface IAiSkipStats {
    /** 规范化歌手名 → 30 天内 skip 次数 */
    byArtist: Map<string, number>;
    /** 规范化歌手原始写法，用于展示 */
    artistLabels: Map<string, string>;
    /** 规范化 title|artist */
    bySignature: Set<string>;
    total: number;
}

export function normalizeSkipName(value?: string | null) {
    return (value ?? "").toLowerCase().replace(/\s+/g, "");
}

function mediaKey(item: ICommon.IMediaBase) {
    return `${item.platform}@${item.id}`;
}

export function getSkipEntries(): IAiSkipEntry[] {
    const parsed = safeParse<IAiSkipEntry[]>(store.getString(SKIP_KEY));
    return Array.isArray(parsed)
        ? parsed.filter(it => !!it?.key && Number.isFinite(it?.ts))
        : [];
}

/** 记录一次提前切歌；5 秒内同一首只记一次，防止连点 */
export function recordSkip(item: IMusic.IMusicItem) {
    const key = mediaKey(item);
    const now = Date.now();
    const entries = getSkipEntries();
    const last = entries.find(it => it.key === key);
    if (last && now - last.ts < 5_000) {
        return;
    }
    const next: IAiSkipEntry[] = [
        {
            key,
            title: item.title ?? "",
            artist: item.artist ?? "",
            ts: now,
        },
        ...entries,
    ].slice(0, SKIP_LIMIT);
    store.set(SKIP_KEY, safeStringify(next));
}

export function getSkipStats(now = Date.now()): IAiSkipStats {
    const byArtist = new Map<string, number>();
    const artistLabels = new Map<string, string>();
    const bySignature = new Set<string>();
    let total = 0;

    getSkipEntries().forEach(entry => {
        if (now - entry.ts > SKIP_WINDOW_MS) {
            return;
        }
        total += 1;
        const title = normalizeSkipName(entry.title);
        const artist = normalizeSkipName(entry.artist);
        if (title && artist) {
            bySignature.add(`${title}|${artist}`);
        }
        (entry.artist ?? "")
            .split(ARTIST_SPLIT_RE)
            .map(it => it.trim())
            .filter(Boolean)
            .forEach(name => {
                const key = normalizeSkipName(name);
                byArtist.set(key, (byArtist.get(key) ?? 0) + 1);
                if (!artistLabels.has(key)) {
                    artistLabels.set(key, name);
                }
            });
    });

    return { byArtist, artistLabels, bySignature, total };
}

/** 提示词里的“近期跳过”摘要 */
export function getSkipSummary(limit = 4) {
    const stats = getSkipStats();
    return [...stats.byArtist.entries()]
        .sort((a, b) => b[1] - a[1])
        .slice(0, limit)
        .map(([name, count]) => {
            const label = stats.artistLabels.get(name) ?? name;
            return `${label}(${count})`;
        });
}

export function clearSkips() {
    store.delete(SKIP_KEY);
}