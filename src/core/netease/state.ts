/**
 * 网易云每日推荐状态与缓存。
 * Cookie 仅用于账号功能（每日推荐 / 我的歌单）；取链在插件内匿名完成，与此处无关。
 */
import MusicSheet from "@/core/musicSheet";
import { getMediaUniqueKey } from "@/utils/mediaUtils";
import getOrCreateMMKV from "@/utils/getOrCreateMMKV";
import { safeParse, safeStringify } from "@/utils/jsonUtil";
import { atom, getDefaultStore } from "jotai";
import {
    fetchNeteaseDailySongs,
    localDateKey,
    NeteaseAuthError,
} from "./api";
import * as session from "./session";

export type NeteaseDailyState =
    | "idle"
    | "loading"
    | "done"
    | "need-login"
    | "error";

export interface INeteaseDailyStatus {
    state: NeteaseDailyState;
    date: string;
    uid: string;
    songs: IMusic.IMusicItem[];
    fetchedAt: number;
    /** 本次展示的是过期缓存（网络失败时兜底） */
    stale?: boolean;
    error?: string;
}

interface ICacheEntry {
    date: string;
    uid: string;
    songs: IMusic.IMusicItem[];
    fetchedAt: number;
}

const store = getOrCreateMMKV("netease.daily");
const CACHE_KEY = "dailyCache";
const SAVED_KEY = "savedSheets";
/** 10 分钟内不重复请求 */
const CACHE_TTL = 10 * 60 * 1000;

export const neteaseDailyAtom = atom<INeteaseDailyStatus>({
    state: "idle",
    date: localDateKey(),
    uid: "",
    songs: [],
    fetchedAt: 0,
});

function setStatus(next: INeteaseDailyStatus) {
    getDefaultStore().set(neteaseDailyAtom, next);
}

function readCache(): ICacheEntry | null {
    try {
        const entry = safeParse(store.getString(CACHE_KEY)) as ICacheEntry;
        if (
            entry &&
            typeof entry.date === "string" &&
            typeof entry.uid === "string" &&
            Array.isArray(entry.songs) &&
            typeof entry.fetchedAt === "number"
        ) {
            return entry;
        }
    } catch {}
    return null;
}

function writeCache(entry: ICacheEntry) {
    try {
        store.set(CACHE_KEY, safeStringify(entry));
    } catch {}
}

function readSavedMap(): Record<string, string> {
    try {
        const map = safeParse(store.getString(SAVED_KEY));
        return map && typeof map === "object" ? (map as Record<string, string>) : {};
    } catch {
        return {};
    }
}

function writeSavedMap(map: Record<string, string>) {
    try {
        store.set(SAVED_KEY, safeStringify(map));
    } catch {}
}

let pendingLoad: Promise<void> | null = null;

/**
 * 加载今日网易云推荐。
 * force=true 时忽略 10 分钟缓存强制刷新；网络失败时若存在当日缓存则展示过期缓存。
 */
export function loadNeteaseDaily(force = false): Promise<void> {
    if (pendingLoad) {
        return pendingLoad;
    }
    pendingLoad = (async () => {
        const date = localDateKey();
        const uid = session.getNeteaseAccount()?.uid || "";
        if (!session.hasNeteaseCookie()) {
            setStatus({
                state: "need-login",
                date,
                uid,
                songs: [],
                fetchedAt: 0,
            });
            return;
        }
        const current = getDefaultStore().get(neteaseDailyAtom);
        const cached = readCache();
        const cacheValid =
            !!cached && cached.date === date && cached.uid === uid;
        const now = Date.now();

        if (
            !force &&
            current.state === "done" &&
            current.date === date &&
            current.uid === uid &&
            current.songs.length > 0 &&
            now - current.fetchedAt < CACHE_TTL
        ) {
            return;
        }
        if (
            !force &&
            cacheValid &&
            now - cached!.fetchedAt < CACHE_TTL
        ) {
            setStatus({
                state: "done",
                date,
                uid,
                songs: cached!.songs,
                fetchedAt: cached!.fetchedAt,
            });
            return;
        }

        setStatus({
            state: "loading",
            date,
            uid,
            songs: cacheValid ? cached!.songs : [],
            fetchedAt: cacheValid ? cached!.fetchedAt : 0,
        });

        try {
            const songs = await fetchNeteaseDailySongs();
            if (!songs.length) {
                throw new Error("今日推荐为空");
            }
            const entry: ICacheEntry = {
                date,
                uid,
                songs,
                fetchedAt: Date.now(),
            };
            writeCache(entry);
            setStatus({ state: "done", ...entry });
        } catch (e: any) {
            if (e instanceof NeteaseAuthError) {
                setStatus({
                    state: "need-login",
                    date,
                    uid,
                    songs: [],
                    fetchedAt: 0,
                    error: e.message,
                });
                return;
            }
            const message = e?.message || "每日推荐加载失败";
            if (cacheValid) {
                setStatus({
                    state: "done",
                    date,
                    uid,
                    songs: cached!.songs,
                    fetchedAt: cached!.fetchedAt,
                    stale: true,
                    error: message,
                });
                return;
            }
            setStatus({
                state: "error",
                date,
                uid,
                songs: [],
                fetchedAt: 0,
                error: message,
            });
        }
    })().finally(() => {
        pendingLoad = null;
    });
    return pendingLoad;
}

/** 退出网易云账号：清 Cookie / 账号信息 / 日推缓存与状态 */
export function logoutNetease() {
    session.clearNeteaseSession();
    store.delete(CACHE_KEY);
    store.delete(SAVED_KEY);
    setStatus({
        state: "idle",
        date: localDateKey(),
        uid: "",
        songs: [],
        fetchedAt: 0,
    });
}

/** 账号登录后重置日推状态，等页面重新加载 */
export function resetNeteaseDailyState() {
    setStatus({
        state: "idle",
        date: localDateKey(),
        uid: session.getNeteaseAccount()?.uid || "",
        songs: [],
        fetchedAt: 0,
    });
}

/** 网易云日推存为本地歌单「网易云日推 YYYY-MM-DD」，同日重复保存时复用歌单只补新歌 */
export async function saveNeteaseDailyAsSheet(
    songs: IMusic.IMusicItem[],
    date = localDateKey(),
): Promise<{ sheetId: string; addedCount: number }> {
    if (!songs.length) {
        throw new Error("没有可保存的歌曲");
    }
    const title = `网易云日推 ${date}`;
    const savedMap = readSavedMap();
    let sheetId = savedMap[date] || "";
    let created = false;
    // 校验记录的本地歌单是否仍存在
    if (sheetId) {
        try {
            const existing =
                MusicSheet.getSortedMusicListBySheetId(sheetId).musicList;
            // 已删除的歌单这里会拿到空列表且不在歌单基底里；空列表也可能是被清空，直接重建
            if (!existing.length) {
                sheetId = "";
            }
        } catch {
            sheetId = "";
        }
    }
    if (!sheetId) {
        sheetId = await MusicSheet.addSheet(title);
        created = true;
    }
    try {
        const before =
            MusicSheet.getSortedMusicListBySheetId(sheetId).musicList;
        const beforeKeys = new Set(before.map(it => getMediaUniqueKey(it)));
        const fresh = songs.filter(
            it => !beforeKeys.has(getMediaUniqueKey(it)),
        );
        if (fresh.length) {
            await MusicSheet.addMusic(sheetId, fresh);
        }
        const after =
            MusicSheet.getSortedMusicListBySheetId(sheetId).musicList.length;
        if (!after) {
            if (created) {
                await MusicSheet.removeSheet(sheetId).catch(() => {});
            }
            throw new Error("保存歌单失败");
        }
        savedMap[date] = sheetId;
        writeSavedMap(savedMap);
        return { sheetId, addedCount: fresh.length };
    } catch (e) {
        if (created) {
            await MusicSheet.removeSheet(sheetId).catch(() => {});
        }
        throw e;
    }
}