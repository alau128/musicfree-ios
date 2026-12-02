/**
 * AI 日推 (Phase 8)
 * 口味锚定: 收藏/历史 Top 歌手 → 搜其未听曲目占主体;
 * AI 关键词只保留少量探索位, 修正纯关键词搜歌导致的品味漂移。
 * 真实歌曲由音源插件搜索 + getMediaSource 验源, 保证可播。
 * 链路只走本地模型 (llama.rn)，音源搜索是唯一网络流量。
 */
import {
    buildProfileSeeds,
    buildProfileSummary,
    getAiDailyStore,
    getFeedbackEntries,
} from "@/core/aiProfile";
import MusicSheet from "@/core/musicSheet";
import { isModelInstalled } from "@/core/model/modelManager";
import pluginManager from "@/core/pluginManager";
import type { Plugin } from "@/core/pluginManager";
import {
    getLastInitError,
    initLocalLlama,
    localCompletion,
    subscribeLlamaInitProgress,
} from "@/pages/aiChat/llamaService";
import { parseFirstJsonObject } from "@/utils/aiJsonParse";
import { safeParse, safeStringify } from "@/utils/jsonUtil";
import { getMediaUniqueKey } from "@/utils/mediaUtils";
import Network from "@/utils/network";
import { atom, getDefaultStore } from "jotai";
import {
    artistNamesOf,
    normalizeName,
    scoreCandidate,
    shouldSkipCandidate,
    signatureOf,
} from "./aiDailyFilters";

const store = getAiDailyStore();

const RECORDS_KEY = "records";
const LAST_GENERATED_KEY = "lastGeneratedDate";
const AUTO_ATTEMPT_KEY = "autoAttemptDate";
const RECORD_LIMIT = 14;

const MAX_KEYWORDS = 6;
const MIN_KEYWORDS = 4;
const SEARCH_PER_KEYWORD = 6;
const MAX_HITS_TOTAL = 30;
const MIN_HITS = 5;
const DEGRADED_HITS = 24;
const MAX_SEED_ARTISTS = 10;
const SEED_CANDIDATES = 16;
const SEED_HITS_PER_ARTIST = 2;
const EXPLORATION_KEYWORDS = 4;
const MAX_EXPLORATION_HITS_PER_KEYWORD = 2;
const COLD_START_KEYWORDS = 6;
const MAX_EXPLORATION_HITS_COLD_START = 5;
const SEED_CONCURRENCY = 3;
const SEED_PHASE_LIMIT =
    MAX_HITS_TOTAL - EXPLORATION_KEYWORDS * MAX_EXPLORATION_HITS_PER_KEYWORD;
const SHEET_HITS_BUDGET = 5;
const SHEET_SEED_COUNT = 3;
const SHEET_PLAYLISTS_PER_SEED = 2;
const SHEET_PLAYLIST_SCAN = 5;
const SHEET_TRACKS_LIMIT = 100;
const SHEET_MIN_MATCHED_ARTISTS = 2;
const SHEET_MIN_NEW_TRACKS = 5;
const SHEET_PHASE_BUDGET = 45_000;
const SHEET_DETAIL_TIMEOUT = 25_000;
const SEARCH_TIMEOUT = 12_000;
const SOURCE_TIMEOUT = 10_000;
const TOTAL_BUDGET = 180_000;
/** 本地模型初始化 / 生成上限: 防止 native 调用卡死时 running 永不放行 */
const MODEL_INIT_TIMEOUT = 90_000;
const MODEL_GENERATE_TIMEOUT = 120_000;
const DISLIKE_WINDOW_MS = 60 * 24 * 3600 * 1000;

export type IAiDailyErrorCode =
    | "NOT_READY"
    | "OFFLINE"
    | "NO_PLUGIN"
    | "MODEL_UNAVAILABLE"
    | "MODEL_NOT_INSTALLED"
    | "INVALID_OUTPUT"
    | "SEARCH_EMPTY"
    | "SAVE_FAILED"
    | "UNKNOWN";

export type IAiDailyStatus =
    | { state: "idle" }
    | {
          state: "generating";
          stage: "model-init" | "thinking" | "searching" | "saving";
          progress?: number;
          detail?: string;
      }
    | {
          state: "done";
          date: string;
          sheetId: string;
          songCount: number;
          playlistName: string;
          description: string;
          degraded?: boolean;
          source: "generated" | "stored";
      }
    | { state: "failed"; date: string; message: string; code: IAiDailyErrorCode };

export interface IAiDailySearchPlan {
    keyword: string;
    reason: string;
}

export interface IAiDailyRecord {
    date: string;
    sheetId: string;
    songCount: number;
    playlistName: string;
    description: string;
    searches: IAiDailySearchPlan[];
    degraded?: boolean;
    ts: number;
}

export const aiDailyStatusAtom = atom<IAiDailyStatus>({ state: "idle" });

function setStatus(status: IAiDailyStatus) {
    getDefaultStore().set(aiDailyStatusAtom, status);
}

/** 本地日期 YYYY-MM-DD (拒绝 UTC，按手机时区) */
export function todayStr(date = new Date()): string {
    const y = date.getFullYear();
    const m = `${date.getMonth() + 1}`.padStart(2, "0");
    const d = `${date.getDate()}`.padStart(2, "0");
    return `${y}-${m}-${d}`;
}

const WEEK_NAMES = ["日", "一", "二", "三", "四", "五", "六"];

export function sheetTitleForDate(date: string) {
    return `AI日推 ${date}`;
}

export function getRecords(): IAiDailyRecord[] {
    const parsed = safeParse<IAiDailyRecord[]>(store.getString(RECORDS_KEY));
    return Array.isArray(parsed) ? parsed.filter(it => !!it?.date) : [];
}

export function getRecordByDate(date: string): IAiDailyRecord | null {
    return getRecords().find(it => it.date === date) ?? null;
}

export function getLatestRecord(): IAiDailyRecord | null {
    const records = getRecords();
    const sheets = MusicSheet.backupSheets();
    if (!sheets.length) {
        // 存储尚未加载完成时不要提前丢弃记录
        return records[0] ?? null;
    }
    // 歌单被用户删除 / 记录为空时, 旧记录不应继续作为「今日日推」展示
    return (
        records.find(
            record =>
                record.songCount > 0 &&
                sheets.some(sheet => sheet.id === record.sheetId),
        ) ?? null
    );
}

function saveRecord(record: IAiDailyRecord) {
    const newRecords = [
        record,
        ...getRecords().filter(it => it.date !== record.date),
    ].slice(0, RECORD_LIMIT);
    store.set(RECORDS_KEY, safeStringify(newRecords));
}

function findSheetByTitle(title: string) {
    return MusicSheet.backupSheets().find(it => it.title === title) ?? null;
}

// ---------------------------------------------------------------- output schema

export const AI_DAILY_SCHEMA = {
    type: "object",
    properties: {
        playlistName: { type: "string" },
        description: { type: "string" },
        searches: {
            type: "array",
            items: {
                type: "object",
                properties: {
                    keyword: { type: "string" },
                    reason: { type: "string" },
                },
                required: ["keyword", "reason"],
            },
        },
    },
    required: ["playlistName", "description", "searches"],
};

interface IRawDailyJson {
    playlistName?: string;
    description?: string;
    searches?: Array<{ keyword?: string; reason?: string }>;
}

function buildDailyPrompt(
    date: string,
    moodHint?: string,
): {
    system: string;
    user: string;
} {
    const weekday = WEEK_NAMES[new Date().getDay()];
    const system = `你是一位资深音乐编辑，为音乐 App 设计每日歌单。
今天是 ${date} 周${weekday}。
只输出"搜索关键词"，不要输出歌名或歌手名。
要求：
1. searches 输出 5-6 个关键词，每个关键词 2-12 个字，风格要差异化（例如：华语流行、深夜民谣、City Pop、轻电子）
2. reason 是不超过 20 字的推荐理由
3. playlistName 不超过 8 个字，description 不超过 60 个字
4. 不推荐用户回避的歌手或关键词${moodHint ? `\n5. 用户此刻想听：${moodHint}，关键词要贴合这个氛围` : ""}`;
    const profile = buildProfileSummary();
    const user = profile
        ? `${profile}。\n请根据以上偏好生成今天的歌单。`
        : "用户暂无偏好数据，请按当日氛围推荐大众向风格。\n请生成今天的歌单。";
    return { system, user };
}

function normalizeSearches(raw: IRawDailyJson): IAiDailySearchPlan[] {
    const seen = new Set<string>();
    const plans: IAiDailySearchPlan[] = [];
    (raw.searches ?? []).forEach(it => {
        const keyword = (it?.keyword ?? "").trim();
        if (!keyword || seen.has(keyword)) {
            return;
        }
        seen.add(keyword);
        plans.push({ keyword, reason: (it?.reason ?? "").trim() });
    });
    plans.splice(MAX_KEYWORDS);

    // 点踩关键词过滤；过滤后不足 4 个则不过滤
    const now = Date.now();
    const dislikedKeywords = getFeedbackEntries()
        .filter(
            it =>
                it.action === "dislike" &&
                !!it.keyword &&
                now - it.ts <= DISLIKE_WINDOW_MS,
        )
        .map(it => it.keyword!.trim())
        .filter(Boolean);
    if (dislikedKeywords.length) {
        const filtered = plans.filter(
            plan =>
                !dislikedKeywords.some(
                    disliked =>
                        plan.keyword.includes(disliked) ||
                        disliked.includes(plan.keyword),
                ),
        );
        if (filtered.length >= MIN_KEYWORDS) {
            return filtered;
        }
    }
    return plans;
}

// ---------------------------------------------------------------- search chain

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
    return new Promise((resolve, reject) => {
        const timer = setTimeout(
            () => reject(new Error("timeout")),
            Math.max(ms, 1),
        );
        promise.then(
            value => {
                clearTimeout(timer);
                resolve(value);
            },
            error => {
                clearTimeout(timer);
                reject(error);
            },
        );
    });
}

async function runWithConcurrency<T>(
    items: T[],
    concurrency: number,
    worker: (item: T) => Promise<void>,
) {
    let cursor = 0;
    const runners = Array.from(
        { length: Math.min(concurrency, items.length) },
        async () => {
            while (true) {
                const index = cursor++;
                if (index >= items.length) {
                    return;
                }
                await worker(items[index]);
            }
        },
    );
    await Promise.all(runners);
}

interface ISearchHit {
    item: IMusic.IMusicItem;
    plan: IAiDailySearchPlan;
    /** 推荐 v2 统一打分 */
    score: number;
}

interface ISearchContext {
    date: string;
    deadline: number;
    usedKeys: Set<string>;
    usedSigs: Set<string>;
    artistCounts: Map<string, number>;
    dislikedArtists: Set<string>;
    knownSignatures: Set<string>;
    artistScores: Map<string, number>;
    skippedArtists: Set<string>;
    skippedSignatures: Set<string>;
    hits: ISearchHit[];
}

/** 先占位再验源 (并发防重), 验源通过后登记歌手计数 */
async function tryCollectCandidate(
    candidate: IMusic.IMusicItem,
    plugin: Plugin,
    ctx: ISearchContext,
): Promise<boolean> {
    const uniqueKey = getMediaUniqueKey(candidate);
    if (ctx.usedKeys.has(uniqueKey)) {
        return false;
    }
    ctx.usedKeys.add(uniqueKey);
    const rest = ctx.deadline - Date.now();
    if (rest <= 0) {
        ctx.usedKeys.delete(uniqueKey);
        return false;
    }
    const source = await withTimeout(
        plugin.methods.getMediaSource(candidate, "standard"),
        Math.min(SOURCE_TIMEOUT, rest),
    ).catch(() => null);
    if (!source?.url || !/^https?:\/\/|^file:\/\//i.test(source.url)) {
        ctx.usedKeys.delete(uniqueKey);
        return false;
    }
    const signature = signatureOf(candidate);
    if (signature) {
        ctx.usedSigs.add(signature);
    }
    artistNamesOf(candidate).forEach(name => {
        const key = normalizeName(name);
        ctx.artistCounts.set(key, (ctx.artistCounts.get(key) ?? 0) + 1);
    });
    return true;
}

/** 口味锚定: 搜常听歌手的未听曲目 */
async function searchSeedArtist(
    artist: string,
    plugins: Plugin[],
    ctx: ISearchContext,
    hitLimit: number,
): Promise<void> {
    const seedKey = normalizeName(artist);
    for (const plugin of plugins) {
        if (
            ctx.hits.length >= hitLimit ||
            (ctx.artistCounts.get(seedKey) ?? 0) >= SEED_HITS_PER_ARTIST
        ) {
            return;
        }
        const remaining = ctx.deadline - Date.now();
        if (remaining <= 0) {
            return;
        }
        const result = await withTimeout(
            plugin.methods.search(artist, 1, "music"),
            Math.min(SEARCH_TIMEOUT, remaining),
        ).catch(() => null);
        // 搜索结果声明为基类类型，实际为完整音乐对象
        const candidates = (
            (result?.data ?? []) as unknown as IMusic.IMusicItem[]
        ).slice(0, SEED_CANDIDATES);
        for (const candidate of candidates) {
            if (
                ctx.hits.length >= hitLimit ||
                (ctx.artistCounts.get(seedKey) ?? 0) >= SEED_HITS_PER_ARTIST
            ) {
                return;
            }
            const names = artistNamesOf(candidate).map(normalizeName);
            if (!names.includes(seedKey)) {
                continue;
            }
            if (shouldSkipCandidate(candidate, ctx)) {
                continue;
            }
            if (!(await tryCollectCandidate(candidate, plugin, ctx))) {
                continue;
            }
            const reason = `常听 · ${artist}`;
            const tagged: IMusic.IMusicItem = {
                ...candidate,
                aiDailyDate: ctx.date,
                aiDailyReason: reason,
            };
            ctx.hits.push({
                item: tagged,
                plan: { keyword: artist, reason },
                score: scoreCandidate(candidate, 2, ctx),
            });
        }
    }
}

interface ISheetTrackCandidate {
    item: IMusic.IMusicItem;
    plugin: Plugin;
    score: number;
    seeds: Set<string>;
}

/**
 * 歌单共现: 以常听歌手搜 UGC 歌单, 把每张歌单当作一个"相似小号",
 * 歌单里出现的其他艺人按共现次数打分 (小号协同过滤的降级实现)。
 */
async function collectSheetCandidatesForSeed(
    seed: string,
    sheetPlugins: Plugin[],
    ctx: ISearchContext,
    phaseDeadline: number,
    candidates: Map<string, ISheetTrackCandidate>,
    usedPlaylistKeys: Set<string>,
    seedKeys: Set<string>,
): Promise<void> {
    const playlists: Array<{
        plugin: Plugin;
        sheet: IMusic.IMusicSheetItemBase;
    }> = [];
    for (const plugin of sheetPlugins) {
        const remaining = Math.min(phaseDeadline, ctx.deadline) - Date.now();
        if (remaining <= 0) {
            break;
        }
        const result = await withTimeout(
            plugin.methods.search(seed, 1, "sheet"),
            Math.min(SEARCH_TIMEOUT, remaining),
        ).catch(() => null);
        const list = (
            (result?.data ?? []) as unknown as IMusic.IMusicSheetItemBase[]
        ).slice(0, SHEET_PLAYLIST_SCAN);
        list.forEach(sheet => {
            if (!sheet?.id || playlists.length >= SHEET_PLAYLIST_SCAN) {
                return;
            }
            const key = `${sheet.platform}@${sheet.id}`;
            if (usedPlaylistKeys.has(key)) {
                return;
            }
            usedPlaylistKeys.add(key);
            playlists.push({ plugin, sheet });
        });
        if (playlists.length >= SHEET_PLAYLIST_SCAN) {
            break;
        }
    }

    let accepted = 0;
    for (const { plugin, sheet } of playlists) {
        if (accepted >= SHEET_PLAYLISTS_PER_SEED) {
            break;
        }
        const remaining = Math.min(phaseDeadline, ctx.deadline) - Date.now();
        if (remaining <= 0) {
            return;
        }
        const detail = await withTimeout(
            plugin.methods.getMusicSheetInfo(
                sheet as IMusic.IMusicSheetItem,
                1,
            ),
            Math.min(SHEET_DETAIL_TIMEOUT, remaining),
        ).catch(() => null);
        const tracks = (
            (detail?.musicList ?? []) as unknown as IMusic.IMusicItem[]
        ).slice(0, SHEET_TRACKS_LIMIT);
        if (!tracks.length) {
            continue;
        }
        const seedKey = normalizeName(seed);
        const matchedArtists = new Set<string>();
        const fresh = new Map<string, IMusic.IMusicItem>();
        let seedTracks = 0;
        tracks.forEach(track => {
            const names = artistNamesOf(track);
            const keys = names.map(normalizeName);
            keys.forEach(key => {
                if (seedKeys.has(key)) {
                    matchedArtists.add(key);
                }
            });
            if (keys.includes(seedKey)) {
                seedTracks += 1;
            }
            if (
                !keys.length ||
                keys.some(key => seedKeys.has(key)) ||
                keys.some(key => ctx.dislikedArtists.has(key))
            ) {
                return;
            }
            const signature = signatureOf(track);
            if (
                !signature ||
                ctx.knownSignatures.has(signature) ||
                ctx.usedSigs.has(signature) ||
                fresh.has(signature)
            ) {
                return;
            }
            fresh.set(signature, track);
        });
        // 质量门槛: 必含种子歌手, 且命中多位常听歌手的混合歌单才可信
        const titleHit = normalizeName(sheet.title).includes(seedKey);
        if (
            !matchedArtists.has(seedKey) ||
            (seedTracks < 2 && !titleHit) ||
            matchedArtists.size < SHEET_MIN_MATCHED_ARTISTS ||
            fresh.size < SHEET_MIN_NEW_TRACKS
        ) {
            continue;
        }
        accepted += 1;
        // 命中的常听歌手越多、种子歌手越集中, 这张"小号"越相似
        const weight =
            matchedArtists.size +
            (titleHit ? 1 : 0) +
            Math.min(seedTracks, 5) * 0.5;
        for (const [signature, track] of fresh) {
            const existing = candidates.get(signature);
            if (existing) {
                existing.score += weight;
                matchedArtists.forEach(name => existing.seeds.add(name));
                continue;
            }
            candidates.set(signature, {
                item: track,
                plugin,
                score: weight,
                seeds: new Set(matchedArtists),
            });
        }
    }
}

async function searchSheetCooccurrence(
    seedArtists: string[],
    sheetPlugins: Plugin[],
    ctx: ISearchContext,
    maxHits: number,
): Promise<void> {
    if (!seedArtists.length || !sheetPlugins.length || maxHits <= 0) {
        return;
    }
    const phaseDeadline = Math.min(
        ctx.deadline,
        Date.now() + SHEET_PHASE_BUDGET,
    );
    const seeds = seedArtists.slice(0, SHEET_SEED_COUNT);
    const seedKeys = new Set(seedArtists.map(normalizeName));
    const seedLabelByKey = new Map(
        seedArtists.map(artist => [normalizeName(artist), artist]),
    );
    const candidates = new Map<string, ISheetTrackCandidate>();
    const usedPlaylistKeys = new Set<string>();

    await runWithConcurrency(seeds, SEED_CONCURRENCY, async seed => {
        await collectSheetCandidatesForSeed(
            seed,
            sheetPlugins,
            ctx,
            phaseDeadline,
            candidates,
            usedPlaylistKeys,
            seedKeys,
        ).catch(() => {});
    });
    if (!candidates.size) {
        return;
    }

    const ranked = [...candidates.values()].sort((a, b) => b.score - a.score);
    const pickedArtists = new Set<string>();
    let picked = 0;
    for (const candidate of ranked) {
        if (picked >= maxHits || ctx.hits.length >= MAX_HITS_TOTAL) {
            break;
        }
        if (Date.now() >= ctx.deadline) {
            break;
        }
        const names = artistNamesOf(candidate.item).map(normalizeName);
        if (!names.length || names.some(name => pickedArtists.has(name))) {
            continue;
        }
        if (shouldSkipCandidate(candidate.item, ctx)) {
            continue;
        }
        if (!(await tryCollectCandidate(candidate.item, candidate.plugin, ctx))) {
            continue;
        }
        names.forEach(name => pickedArtists.add(name));
        picked += 1;
        const normalizedSeed = [...candidate.seeds][0] ?? "";
        const seed =
            seedLabelByKey.get(normalizedSeed) ?? normalizedSeed;
        const reason = seed ? `歌单共现 · ${seed}` : "歌单共现";
        const tagged: IMusic.IMusicItem = {
            ...candidate.item,
            aiDailyDate: ctx.date,
            aiDailyReason: reason,
        };
        ctx.hits.push({
            item: tagged,
            plan: { keyword: seed, reason },
            score: scoreCandidate(
                candidate.item,
                2 + candidate.score * 0.5,
                ctx,
            ),
        });
    }
}

/** AI 探索位: 关键词搜真实歌曲, 数量受限 */
async function searchExplorationKeyword(
    plan: IAiDailySearchPlan,
    plugins: Plugin[],
    ctx: ISearchContext,
    maxHitsPerKeyword: number,
): Promise<void> {
    let keywordHits = 0;
    const seenArtists = new Set<string>();

    for (const plugin of plugins) {
        if (
            keywordHits >= maxHitsPerKeyword ||
            ctx.hits.length >= MAX_HITS_TOTAL
        ) {
            return;
        }
        const remaining = ctx.deadline - Date.now();
        if (remaining <= 0) {
            return;
        }
        const result = await withTimeout(
            plugin.methods.search(plan.keyword, 1, "music"),
            Math.min(SEARCH_TIMEOUT, remaining),
        ).catch(() => null);
        const candidates = (
            (result?.data ?? []) as unknown as IMusic.IMusicItem[]
        ).slice(0, SEARCH_PER_KEYWORD);
        for (const candidate of candidates) {
            if (
                keywordHits >= maxHitsPerKeyword ||
                ctx.hits.length >= MAX_HITS_TOTAL
            ) {
                return;
            }
            const artist = (candidate.artist ?? "").trim();
            if (artist && seenArtists.has(artist)) {
                continue;
            }
            if (shouldSkipCandidate(candidate, ctx, plan.keyword)) {
                continue;
            }
            if (!(await tryCollectCandidate(candidate, plugin, ctx))) {
                continue;
            }
            if (artist) {
                seenArtists.add(artist);
            }
            keywordHits += 1;
            const tagged: IMusic.IMusicItem = {
                ...candidate,
                aiDailyDate: ctx.date,
                aiDailyKeyword: plan.keyword,
                aiDailyReason: plan.reason,
            };
            ctx.hits.push({
                item: tagged,
                plan,
                score: scoreCandidate(candidate, 1.2, ctx),
            });
        }
    }
}

// ---------------------------------------------------------------- pipeline

let running = false;

export function isAiDailyRunning() {
    return running;
}

async function fail(
    date: string,
    code: IAiDailyErrorCode,
    message: string,
) {
    setStatus({ state: "failed", date, message, code });
}

const ERROR_MESSAGES: Record<IAiDailyErrorCode, string> = {
    NOT_READY: "数据还没准备好，请稍后再试",
    OFFLINE: "当前无网络，恢复后再试",
    NO_PLUGIN: "没有可用的音源插件，请先安装并启用插件",
    MODEL_UNAVAILABLE: "本地 AI 模型不可用",
    MODEL_NOT_INSTALLED: "需先安装离线模型",
    INVALID_OUTPUT: "AI 输出格式异常，请重试",
    SEARCH_EMPTY: "没有搜到足够的可用歌曲，请重试",
    SAVE_FAILED: "保存歌单失败，请重试",
    UNKNOWN: "生成失败，请重试",
};

async function runPipeline(date: string, force = false): Promise<void> {
    if (running) {
        return;
    }
    running = true;
    await runPipelineUnderLock(date, force);
}

/** 调用方已持有 running 锁时直接执行 (regenerate 的删除阶段需要与生成同锁) */
async function runPipelineUnderLock(
    date: string,
    force = false,
): Promise<void> {
    try {
        await runPipelineInner(date, force);
    } catch (e: any) {
        await fail(
            date,
            "UNKNOWN",
            `${ERROR_MESSAGES.UNKNOWN}${e?.message ? `（${e.message}）` : ""}`,
        );
    } finally {
        running = false;
    }
}

interface IGenerateOptions {
    date: string;
    extraKnownSignatures?: Set<string>;
    emit?: (status: IAiDailyStatus) => void;
    moodHint?: string;
}

interface IGeneratedCandidates {
    hits: ISearchHit[];
    searches: IAiDailySearchPlan[];
    playlistName: string;
    description: string;
}

type IGenerateResult =
    | { ok: true; data: IGeneratedCandidates }
    | { ok: false; code: IAiDailyErrorCode; message: string };

/** 模型选词 + 搜真实歌曲，日推与发现页共用 */
async function generateCandidates(
    options: IGenerateOptions,
): Promise<IGenerateResult> {
    const { date, extraKnownSignatures, emit = setStatus, moodHint } =
        options;
    if (!isModelInstalled()) {
        return {
            ok: false,
            code: "MODEL_NOT_INSTALLED",
            message: ERROR_MESSAGES.MODEL_NOT_INSTALLED,
        };
    }
    if (MusicSheet.backupSheets().length === 0) {
        return {
            ok: false,
            code: "NOT_READY",
            message: ERROR_MESSAGES.NOT_READY,
        };
    }
    if (Network.isOffline) {
        return { ok: false, code: "OFFLINE", message: ERROR_MESSAGES.OFFLINE };
    }
    const plugins = pluginManager.getSortedSearchablePlugins("music");
    if (!plugins.length) {
        return {
            ok: false,
            code: "NO_PLUGIN",
            message: ERROR_MESSAGES.NO_PLUGIN,
        };
    }
    const seeds = buildProfileSeeds();

    emit({ state: "generating", stage: "model-init" });
    const unsubscribe = subscribeLlamaInitProgress(progress => {
        emit({
            state: "generating",
            stage: "model-init",
            progress: Math.max(0, Math.min(1, progress)),
        });
    });
    let ready = false;
    let initError: string | null = null;
    try {
        ready = await withTimeout(
            initLocalLlama(),
            MODEL_INIT_TIMEOUT,
        );
    } catch (e: any) {
        // 初始化超时或异常: 继续走失败分支, 保证 running 最终释放
        initError =
            e?.message === "timeout"
                ? "本地模型初始化超时，请重试"
                : `${ERROR_MESSAGES.MODEL_UNAVAILABLE}${e?.message ? `（${e.message}）` : ""}`;
        ready = false;
    } finally {
        unsubscribe();
    }
    if (!ready) {
        const reason = getLastInitError();
        return {
            ok: false,
            code: "MODEL_UNAVAILABLE",
            message:
                initError ??
                `${ERROR_MESSAGES.MODEL_UNAVAILABLE}${reason ? `（${reason}）` : ""}`,
        };
    }

    emit({ state: "generating", stage: "thinking" });
    const { system, user } = buildDailyPrompt(date, moodHint);
    const controller = new AbortController();
    const generateTimer = setTimeout(
        () => controller.abort(),
        MODEL_GENERATE_TIMEOUT,
    );
    let fullText = "";
    try {
        const result = await localCompletion(
            [
                { role: "system", content: system },
                { role: "user", content: user },
            ],
            {
                schema: AI_DAILY_SCHEMA,
                maxTokens: 700,
                temperature: 0.8,
                signal: controller.signal,
            },
        );
        fullText = result.fullText;
    } catch (e: any) {
        return {
            ok: false,
            code: "MODEL_UNAVAILABLE",
            message: controller.signal.aborted
                ? "本地模型生成超时，请重试"
                : `${ERROR_MESSAGES.MODEL_UNAVAILABLE}${e?.message ? `（${e.message}）` : ""}`,
        };
    } finally {
        clearTimeout(generateTimer);
    }
    const parsed = parseFirstJsonObject<IRawDailyJson>(fullText);
    if (
        !parsed ||
        typeof parsed.playlistName !== "string" ||
        typeof parsed.description !== "string" ||
        !Array.isArray(parsed.searches)
    ) {
        return {
            ok: false,
            code: "INVALID_OUTPUT",
            message: ERROR_MESSAGES.INVALID_OUTPUT,
        };
    }
    const searches = normalizeSearches(parsed);
    if (!searches.length && !seeds.likedArtists.length) {
        return {
            ok: false,
            code: "INVALID_OUTPUT",
            message: ERROR_MESSAGES.INVALID_OUTPUT,
        };
    }

    const seedArtists = seeds.likedArtists.slice(0, MAX_SEED_ARTISTS);
    const isColdStart = seedArtists.length === 0;
    const explorationPlans = searches.slice(
        0,
        isColdStart ? COLD_START_KEYWORDS : EXPLORATION_KEYWORDS,
    );
    const sheetPlugins = isColdStart
        ? []
        : pluginManager.getSortedSearchablePlugins("sheet");
    const sheetPhaseEnabled = sheetPlugins.length > 0;
    const totalSteps =
        seedArtists.length + (sheetPhaseEnabled ? 1 : 0) + explorationPlans.length;
    const knownSignatures = extraKnownSignatures?.size
        ? new Set([...seeds.knownSignatures, ...extraKnownSignatures])
        : seeds.knownSignatures;
    const ctx: ISearchContext = {
        date,
        deadline: Date.now() + TOTAL_BUDGET,
        usedKeys: new Set<string>(),
        usedSigs: new Set<string>(),
        artistCounts: new Map<string, number>(),
        dislikedArtists: new Set(seeds.dislikedArtists.map(normalizeName)),
        knownSignatures,
        artistScores: seeds.artistScores,
        skippedArtists: seeds.skippedArtists,
        skippedSignatures: seeds.skippedSignatures,
        hits: [],
    };
    let completed = 0;
    const reportStep = () => {
        completed += 1;
        emit({
            state: "generating",
            stage: "searching",
            progress: totalSteps ? completed / totalSteps : 0,
            detail: `${completed}/${totalSteps}`,
        });
    };
    emit({
        state: "generating",
        stage: "searching",
        progress: 0,
        detail: `0/${totalSteps}`,
    });
    if (seedArtists.length) {
        await runWithConcurrency(seedArtists, SEED_CONCURRENCY, async artist => {
            await searchSeedArtist(
                artist,
                plugins,
                ctx,
                SEED_PHASE_LIMIT,
            ).catch(() => {});
            reportStep();
        });
    }
    if (sheetPhaseEnabled) {
        await searchSheetCooccurrence(
            seedArtists,
            sheetPlugins,
            ctx,
            SHEET_HITS_BUDGET,
        ).catch(() => {});
        reportStep();
    }
    if (explorationPlans.length) {
        await runWithConcurrency(explorationPlans, 1, async plan => {
            await searchExplorationKeyword(
                plan,
                plugins,
                ctx,
                isColdStart
                    ? MAX_EXPLORATION_HITS_COLD_START
                    : MAX_EXPLORATION_HITS_PER_KEYWORD,
            ).catch(() => {});
            reportStep();
        });
    }

    if (ctx.hits.length < MIN_HITS) {
        return {
            ok: false,
            code: "SEARCH_EMPTY",
            message: ERROR_MESSAGES.SEARCH_EMPTY,
        };
    }

    // 推荐 v2: 按统一分数排序（常听亲和 + 共现 - skip/疲劳），同分保持原搜索顺序
    ctx.hits.sort((a, b) => b.score - a.score);

    return {
        ok: true,
        data: {
            hits: ctx.hits,
            searches,
            playlistName: parsed.playlistName.trim(),
            description: parsed.description.trim(),
        },
    };
}

async function runPipelineInner(date: string, force = false): Promise<void> {
    // 1. 当日残骸恢复（force 时跳过：重新生成必须重跑模型）
    const title = sheetTitleForDate(date);
    const existingSheet = force ? undefined : findSheetByTitle(title);
    let reuseSheetId: string | null = null;
    if (existingSheet) {
        const existingList = MusicSheet.getSortedMusicListBySheetId(
            existingSheet.id,
        ).musicList;
        if (existingList.length > 0) {
            const record: IAiDailyRecord = {
                date,
                sheetId: existingSheet.id,
                songCount: existingList.length,
                playlistName: title,
                description: "",
                searches: [],
                ts: Date.now(),
            };
            saveRecord(record);
            store.set(LAST_GENERATED_KEY, date);
            setStatus({
                state: "done",
                date,
                sheetId: existingSheet.id,
                songCount: existingList.length,
                playlistName: title,
                description: "",
                source: "stored",
            });
            return;
        }
        reuseSheetId = existingSheet.id;
    }

    // 2. 生成候选: 模型选词 + 常听歌手主体 + 歌单共现 + 关键词探索
    const generated = await generateCandidates({ date });
    if (!generated.ok) {
        await fail(date, generated.code, generated.message);
        return;
    }
    const { hits, searches, playlistName, description } = generated.data;

    // 3. 保存歌单
    setStatus({ state: "generating", stage: "saving" });
    let sheetId = reuseSheetId;
    let created = false;
    if (!sheetId) {
        sheetId = await MusicSheet.addSheet(title);
        created = true;
    }
    try {
        await MusicSheet.addMusic(
            sheetId,
            hits.map(hit => hit.item),
        );
    } catch (e: any) {
        if (created) {
            await MusicSheet.removeSheet(sheetId).catch(() => {});
        }
        await fail(
            date,
            "SAVE_FAILED",
            `${ERROR_MESSAGES.SAVE_FAILED}${e?.message ? `（${e.message}）` : ""}`,
        );
        return;
    }
    const songCount =
        MusicSheet.getSortedMusicListBySheetId(sheetId).musicList.length;
    if (songCount === 0) {
        if (created) {
            await MusicSheet.removeSheet(sheetId).catch(() => {});
        }
        await fail(date, "SAVE_FAILED", ERROR_MESSAGES.SAVE_FAILED);
        return;
    }

    // 4. 落库
    const finalName = playlistName || title;
    const degraded = hits.length < DEGRADED_HITS;
    saveRecord({
        date,
        sheetId,
        songCount,
        playlistName: finalName,
        description,
        searches,
        degraded,
        ts: Date.now(),
    });
    store.set(LAST_GENERATED_KEY, date);
    setStatus({
        state: "done",
        date,
        sheetId,
        songCount,
        playlistName: finalName,
        description,
        degraded,
        source: "generated",
    });
}

// ---------------------------------------------------------------- entry points

/** 从 MMKV 恢复状态 (app 启动 / 回到前台时调用) */
export function hydrate() {
    const status = getDefaultStore().get(aiDailyStatusAtom);
    if (status.state === "generating" || running) {
        return;
    }
    const date = todayStr();
    const record = getRecordByDate(date);
    if (record) {
        const sheetExists = MusicSheet.backupSheets().some(
            it => it.id === record.sheetId,
        );
        if (sheetExists) {
            setStatus({
                state: "done",
                date,
                sheetId: record.sheetId,
                songCount: record.songCount,
                playlistName: record.playlistName,
                description: record.description,
                degraded: record.degraded,
                source: "stored",
            });
            return;
        }
        // 用户删了今天的歌单 → 允许重新生成
        if (store.getString(LAST_GENERATED_KEY) === date) {
            store.delete(LAST_GENERATED_KEY);
        }
    }
    // 保留今天的失败态 (避免回到前台被刷成 idle 丢失提示)
    if (status.state === "failed" && status.date === date) {
        return;
    }
    setStatus({ state: "idle" });
}

/** 每天首次打开自动生成 (完成后才标记 autoAttemptDate, 进程中途被杀可在下次启动重试) */
export async function autoGenerateIfNeeded(): Promise<void> {
    const date = todayStr();
    const status = getDefaultStore().get(aiDailyStatusAtom);
    if (running || status.state === "generating") {
        return;
    }
    if (status.state === "done" && status.date === date) {
        return;
    }
    if (store.getString(AUTO_ATTEMPT_KEY) === date) {
        return;
    }
    await runPipeline(date);
    // 只有真正跑完(成功或失败)才记一次; 生成中途进程退出时下次仍会自动补跑
    store.set(AUTO_ATTEMPT_KEY, date);
}

/** 手动重试 (失败重试 / 卡片点击生成) */
export async function retry(): Promise<void> {
    if (running) {
        return;
    }
    const date = todayStr();
    hydrate();
    const status = getDefaultStore().get(aiDailyStatusAtom);
    if (status.state === "done" && status.date === date) {
        return;
    }
    store.set(AUTO_ATTEMPT_KEY, date);
    await runPipeline(date);
}

/** 重新生成今日日推：删除旧记录与全部同名歌单后强制重跑 */
export async function regenerateToday(): Promise<void> {
    if (running) {
        return;
    }
    // 先占锁再删除: 否则删除期间另一个生成任务可以启动, 旧数据被删后新任务却直接退出
    running = true;
    const date = todayStr();
    try {
        const title = sheetTitleForDate(date);
        const record = getRecordByDate(date);
        if (record) {
            await MusicSheet.removeSheet(record.sheetId).catch(() => {});
            store.set(
                RECORDS_KEY,
                safeStringify(getRecords().filter(it => it.date !== date)),
            );
        }
        // 删除所有同名歌单，避免旧的「AI日推 日期」残骸被恢复逻辑直接复用
        for (let guard = 0; guard < 8; guard += 1) {
            const existingSheet = findSheetByTitle(title);
            if (!existingSheet) {
                break;
            }
            await MusicSheet.removeSheet(existingSheet.id).catch(() => {});
            if (findSheetByTitle(title)?.id === existingSheet.id) {
                break;
            }
        }
        store.delete(LAST_GENERATED_KEY);
        store.set(AUTO_ATTEMPT_KEY, date);
        setStatus({ state: "idle" });
        await runPipelineUnderLock(date, true);
    } catch (e: any) {
        running = false;
        await fail(
            date,
            "UNKNOWN",
            `${ERROR_MESSAGES.UNKNOWN}${e?.message ? `（${e.message}）` : ""}`,
        );
    }
}

export class DiscoverBatchError extends Error {
    code: IAiDailyErrorCode;
    constructor(code: IAiDailyErrorCode, message: string) {
        super(message);
        this.name = "DiscoverBatchError";
        this.code = code;
    }
}

const DISCOVER_STAGE_TEXT: Record<string, string> = {
    "model-init": "正在准备本地 AI 模型",
    thinking: "AI 正在挑选新的口味关键词",
    searching: "正在搜索新歌",
};

/** 发现页「再来一组」：复用选歌管线，但不保存为日推歌单 */
export async function generateDiscoverBatch(options: {
    excludeItems: IMusic.IMusicItem[];
    onStatus?: (text: string) => void;
    moodHint?: string;
}): Promise<IMusic.IMusicItem[]> {
    if (running) {
        throw new DiscoverBatchError("UNKNOWN", "正在生成中，请稍候");
    }
    running = true;
    try {
        const excluded = new Set<string>();
        options.excludeItems.forEach(item => {
            const signature = signatureOf(item);
            if (signature) {
                excluded.add(signature);
            }
        });
        const result = await generateCandidates({
            date: todayStr(),
            extraKnownSignatures: excluded,
            moodHint: options.moodHint,
            emit: status => {
                if (status.state !== "generating" || !options.onStatus) {
                    return;
                }
                let text = DISCOVER_STAGE_TEXT[status.stage] ?? "AI 正在挑歌";
                if (status.stage === "model-init" && status.progress != null) {
                    text += ` ${Math.round(status.progress * 100)}%`;
                }
                if (status.stage === "searching" && status.detail) {
                    text += ` ${status.detail}`;
                }
                options.onStatus(text);
            },
        });
        if (!result.ok) {
            throw new DiscoverBatchError(result.code, result.message);
        }
        return result.data.hits.map(hit => hit.item);
    } finally {
        running = false;
    }
}
