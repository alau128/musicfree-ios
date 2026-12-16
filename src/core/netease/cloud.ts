/**
 * 网易云云端歌单：登录后把「每日推荐」和账号歌单作为 App 原生歌单接入。
 * 不整份复制到本地歌单存储，打开歌单时按需拉取并做短期缓存。
 */
import { atom, getDefaultStore, useAtomValue } from "jotai";
import { useEffect, useMemo } from "react";
import { localPluginPlatform } from "@/constants/commonConst";
import getOrCreateMMKV from "@/utils/getOrCreateMMKV";
import { safeParse, safeStringify } from "@/utils/jsonUtil";
import {
    fetchNeteaseAccount,
    fetchNeteaseDailySongs,
    fetchNeteasePlaylistTracks,
    fetchNeteaseUserPlaylists,
    INeteaseUserPlaylist,
    localDateKey,
    NeteaseAuthError,
} from "./api";
import * as session from "./session";
import { neteaseAccountAtom } from "./session";

export const NETEASE_DAILY_SHEET_ID = "netease:daily";
export const NETEASE_PLAYLIST_SHEET_PREFIX = "netease:playlist:";

export function neteasePlaylistSheetId(id: string) {
    return NETEASE_PLAYLIST_SHEET_PREFIX + id;
}

export function isNeteaseSheetId(id?: string) {
    return !!id && id.startsWith("netease:");
}

export function isNeteaseDailySheetId(id?: string) {
    return id === NETEASE_DAILY_SHEET_ID;
}

export function isNeteasePlaylistSheetId(id?: string) {
    return !!id && id.startsWith(NETEASE_PLAYLIST_SHEET_PREFIX);
}

export function parseNeteasePlaylistSheetId(id?: string) {
    return isNeteasePlaylistSheetId(id)
        ? id!.slice(NETEASE_PLAYLIST_SHEET_PREFIX.length)
        : "";
}

export interface INeteaseCloudSheet extends IMusic.IMusicSheetItemBase {
    neteaseKind: "daily" | "playlist";
    neteaseId: string;
    subscribed?: boolean;
}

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

export type NeteaseCloudListState =
    | "idle"
    | "loading"
    | "done"
    | "need-login"
    | "error";

export interface INeteaseCloudListStatus {
    state: NeteaseCloudListState;
    uid: string;
    playlists: INeteaseUserPlaylist[];
    fetchedAt: number;
    stale?: boolean;
    error?: string;
}

export interface ICloudTracksEntry {
    songs: IMusic.IMusicItem[];
    loading: boolean;
    fetchedAt: number;
    stale?: boolean;
    error?: string;
}

interface IPlaylistsCache {
    uid: string;
    fetchedAt: number;
    playlists: INeteaseUserPlaylist[];
}

interface IDailyCache {
    date: string;
    uid: string;
    songs: IMusic.IMusicItem[];
    fetchedAt: number;
}

interface ITracksCache {
    fetchedAt: number;
    songs: IMusic.IMusicItem[];
}

const store = getOrCreateMMKV("netease.cloud");
const PLAYLISTS_KEY = "playlists";
const DAILY_KEY = "daily";
const TRACKS_KEY_PREFIX = "tracks:";
const LIST_TTL = 5 * 60 * 1000;
const DAILY_TTL = 10 * 60 * 1000;
const TRACKS_TTL = 10 * 60 * 1000;

function readJson<T>(key: string): T | null {
    try {
        const parsed = safeParse(store.getString(key));
        return parsed && typeof parsed === "object" ? (parsed as T) : null;
    } catch {
        return null;
    }
}

function writeJson(key: string, value: any) {
    try {
        store.set(key, safeStringify(value));
    } catch {}
}

/* ---------------- 每日推荐 ---------------- */

export const neteaseDailyAtom = atom<INeteaseDailyStatus>({
    state: "idle",
    date: localDateKey(),
    uid: "",
    songs: [],
    fetchedAt: 0,
});

function setDailyStatus(next: INeteaseDailyStatus) {
    getDefaultStore().set(neteaseDailyAtom, next);
}

let pendingDaily: Promise<void> | null = null;

/**
 * 加载今日网易云推荐。
 * force=true 时忽略 10 分钟缓存强制刷新；网络失败时若存在当日缓存则展示过期缓存。
 */
export function loadNeteaseDaily(force = false): Promise<void> {
    if (pendingDaily) {
        return pendingDaily;
    }
    pendingDaily = (async () => {
        const date = localDateKey();
        const uid = session.getNeteaseAccount()?.uid || "";
        if (!session.hasNeteaseCookie()) {
            setDailyStatus({
                state: "need-login",
                date,
                uid,
                songs: [],
                fetchedAt: 0,
            });
            return;
        }
        const current = getDefaultStore().get(neteaseDailyAtom);
        const cached = readJson<IDailyCache>(DAILY_KEY);
        const cacheValid =
            !!cached &&
            cached.date === date &&
            (cached.uid === uid || !uid) &&
            Array.isArray(cached.songs);
        const now = Date.now();

        if (
            !force &&
            current.state === "done" &&
            current.date === date &&
            current.uid === uid &&
            current.songs.length > 0 &&
            now - current.fetchedAt < DAILY_TTL
        ) {
            return;
        }
        if (!force && cacheValid && now - cached!.fetchedAt < DAILY_TTL) {
            setDailyStatus({
                state: "done",
                date,
                uid,
                songs: cached!.songs,
                fetchedAt: cached!.fetchedAt,
            });
            return;
        }

        setDailyStatus({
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
            const entry: IDailyCache = {
                date,
                uid,
                songs,
                fetchedAt: Date.now(),
            };
            writeJson(DAILY_KEY, entry);
            setDailyStatus({ state: "done", ...entry });
        } catch (e: any) {
            if (e instanceof NeteaseAuthError) {
                setDailyStatus({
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
                setDailyStatus({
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
            setDailyStatus({
                state: "error",
                date,
                uid,
                songs: [],
                fetchedAt: 0,
                error: message,
            });
        }
    })().finally(() => {
        pendingDaily = null;
    });
    return pendingDaily;
}

export function resetNeteaseDailyState() {
    setDailyStatus({
        state: "idle",
        date: localDateKey(),
        uid: session.getNeteaseAccount()?.uid || "",
        songs: [],
        fetchedAt: 0,
    });
}

/* ---------------- 我的歌单列表 ---------------- */

export const neteaseCloudListAtom = atom<INeteaseCloudListStatus>({
    state: "idle",
    uid: "",
    playlists: [],
    fetchedAt: 0,
});

function setListStatus(next: INeteaseCloudListStatus) {
    getDefaultStore().set(neteaseCloudListAtom, next);
}

let pendingList: Promise<void> | null = null;

export function loadNeteasePlaylists(force = false): Promise<void> {
    if (pendingList) {
        return pendingList;
    }
    pendingList = (async () => {
        if (!session.hasNeteaseCookie()) {
            setListStatus({
                state: "need-login",
                uid: "",
                playlists: [],
                fetchedAt: 0,
            });
            return;
        }
        let acc = session.getNeteaseAccount();
        if (!acc) {
            try {
                acc = await fetchNeteaseAccount();
            } catch (e: any) {
                if (e instanceof NeteaseAuthError) {
                    setListStatus({
                        state: "need-login",
                        uid: "",
                        playlists: [],
                        fetchedAt: 0,
                        error: e.message,
                    });
                    return;
                }
            }
        }
        const uid = acc?.uid || "";
        const current = getDefaultStore().get(neteaseCloudListAtom);
        const cached = readJson<IPlaylistsCache>(PLAYLISTS_KEY);
        const cacheValid =
            !!cached &&
            Array.isArray(cached.playlists) &&
            (cached.uid === uid || !uid);
        const now = Date.now();

        if (
            !force &&
            current.state === "done" &&
            current.uid === uid &&
            current.playlists.length > 0 &&
            now - current.fetchedAt < LIST_TTL
        ) {
            return;
        }
        if (!force && cacheValid && now - cached!.fetchedAt < LIST_TTL) {
            setListStatus({
                state: "done",
                uid,
                playlists: cached!.playlists,
                fetchedAt: cached!.fetchedAt,
            });
            return;
        }

        setListStatus({
            state: "loading",
            uid,
            playlists: cacheValid ? cached!.playlists : [],
            fetchedAt: cacheValid ? cached!.fetchedAt : 0,
        });

        try {
            const playlists = await fetchNeteaseUserPlaylists();
            const entry: IPlaylistsCache = {
                uid,
                fetchedAt: Date.now(),
                playlists,
            };
            writeJson(PLAYLISTS_KEY, entry);
            setListStatus({
                state: "done",
                uid,
                playlists,
                fetchedAt: entry.fetchedAt,
            });
        } catch (e: any) {
            if (e instanceof NeteaseAuthError) {
                setListStatus({
                    state: "need-login",
                    uid: "",
                    playlists: [],
                    fetchedAt: 0,
                    error: e.message,
                });
                return;
            }
            const message = e?.message || "歌单列表加载失败";
            if (cacheValid) {
                setListStatus({
                    state: "done",
                    uid,
                    playlists: cached!.playlists,
                    fetchedAt: cached!.fetchedAt,
                    stale: true,
                    error: message,
                });
                return;
            }
            setListStatus({
                state: "error",
                uid,
                playlists: [],
                fetchedAt: 0,
                error: message,
            });
        }
    })().finally(() => {
        pendingList = null;
    });
    return pendingList;
}

/* ---------------- 歌单曲目（按需 + 缓存） ---------------- */

export const neteaseTracksAtom = atom<Record<string, ICloudTracksEntry>>({});

function setTracksEntry(playlistId: string, entry: ICloudTracksEntry) {
    const storeAtom = getDefaultStore();
    const prev = storeAtom.get(neteaseTracksAtom);
    storeAtom.set(neteaseTracksAtom, {
        ...prev,
        [playlistId]: entry,
    });
}

const pendingTracks = new Map<string, Promise<void>>();

export function loadNeteasePlaylistTracks(
    playlistId: string,
    force = false,
): Promise<void> {
    if (!playlistId) {
        return Promise.resolve();
    }
    const pending = pendingTracks.get(playlistId);
    if (pending) {
        return pending;
    }
    const task = (async () => {
        if (!session.hasNeteaseCookie()) {
            setTracksEntry(playlistId, {
                songs: [],
                loading: false,
                fetchedAt: 0,
                error: "请先登录网易云账号",
            });
            return;
        }
        const current =
            getDefaultStore().get(neteaseTracksAtom)[playlistId];
        const cached = readJson<ITracksCache>(
            TRACKS_KEY_PREFIX + playlistId,
        );
        const cachedSongs =
            cached && Array.isArray(cached.songs) ? cached.songs : null;
        const now = Date.now();
        if (
            !force &&
            current &&
            current.songs.length > 0 &&
            now - current.fetchedAt < TRACKS_TTL
        ) {
            return;
        }
        if (
            !force &&
            cachedSongs &&
            cachedSongs.length > 0 &&
            now - cached!.fetchedAt < TRACKS_TTL
        ) {
            setTracksEntry(playlistId, {
                songs: cachedSongs,
                loading: false,
                fetchedAt: cached!.fetchedAt,
            });
            return;
        }

        const fallbackSongs =
            cachedSongs && cachedSongs.length
                ? cachedSongs
                : current?.songs ?? [];
        setTracksEntry(playlistId, {
            songs: fallbackSongs,
            loading: true,
            fetchedAt: cached?.fetchedAt ?? current?.fetchedAt ?? 0,
        });

        try {
            const songs = await fetchNeteasePlaylistTracks(playlistId);
            if (!songs.length) {
                throw new Error("歌单为空或不可见");
            }
            const fetchedAt = Date.now();
            writeJson(TRACKS_KEY_PREFIX + playlistId, {
                fetchedAt,
                songs,
            } as ITracksCache);
            setTracksEntry(playlistId, {
                songs,
                loading: false,
                fetchedAt,
            });
        } catch (e: any) {
            const message =
                e instanceof NeteaseAuthError
                    ? e.message
                    : e?.message || "歌单加载失败";
            if (fallbackSongs.length) {
                setTracksEntry(playlistId, {
                    songs: fallbackSongs,
                    loading: false,
                    fetchedAt: cached?.fetchedAt ?? current?.fetchedAt ?? 0,
                    stale: true,
                    error: message,
                });
            } else {
                setTracksEntry(playlistId, {
                    songs: [],
                    loading: false,
                    fetchedAt: 0,
                    error: message,
                });
            }
        }
    })().finally(() => {
        pendingTracks.delete(playlistId);
    });
    pendingTracks.set(playlistId, task);
    return task;
}

/* ---------------- 云歌单列表 ---------------- */

const EMPTY_CLOUD_SHEETS: INeteaseCloudSheet[] = [];

export const neteaseCloudSheetsAtom = atom<INeteaseCloudSheet[]>(get => {
    const account = get(neteaseAccountAtom);
    if (!account && !session.hasNeteaseCookie()) {
        return EMPTY_CLOUD_SHEETS;
    }
    const listStatus = get(neteaseCloudListAtom);
    const dailyStatus = get(neteaseDailyAtom);
    const sheets: INeteaseCloudSheet[] = [];
    const dailyCover = dailyStatus.songs[0]?.artwork || "";
    sheets.push({
        id: NETEASE_DAILY_SHEET_ID,
        platform: localPluginPlatform,
        title: "每日推荐",
        artist: "网易云音乐",
        coverImg: dailyCover,
        artwork: dailyCover,
        worksNum: dailyStatus.songs.length || 30,
        description: `网易云音乐每日推荐 · ${dailyStatus.date}`,
        neteaseKind: "daily",
        neteaseId: "daily",
    });
    listStatus.playlists.forEach(playlist => {
        sheets.push({
            id: neteasePlaylistSheetId(playlist.id),
            platform: localPluginPlatform,
            title: playlist.title,
            artist: playlist.creator,
            coverImg: playlist.coverImg,
            artwork: playlist.coverImg,
            worksNum: playlist.worksNum,
            description: playlist.description,
            neteaseKind: "playlist",
            neteaseId: playlist.id,
            subscribed: playlist.subscribed,
        });
    });
    return sheets;
});

export function loadNeteaseCloud(force = false): Promise<void> {
    return Promise.all([
        loadNeteasePlaylists(force),
        loadNeteaseDaily(force),
    ]).then(() => undefined);
}

export function useNeteaseCloudSheets(): INeteaseCloudSheet[] {
    return useAtomValue(neteaseCloudSheetsAtom);
}

export function logoutNeteaseCloud() {
    store.delete(PLAYLISTS_KEY);
    store.delete(DAILY_KEY);
    try {
        store
            .getAllKeys()
            .filter(key => key.startsWith(TRACKS_KEY_PREFIX))
            .forEach(key => store.delete(key));
    } catch {}
    setListStatus({
        state: "idle",
        uid: "",
        playlists: [],
        fetchedAt: 0,
    });
    setDailyStatus({
        state: "idle",
        date: localDateKey(),
        uid: "",
        songs: [],
        fetchedAt: 0,
    });
    getDefaultStore().set(neteaseTracksAtom, {});
}

/** 清空已打开歌单的曲目缓存，供账号页「刷新」使用 */
export function clearNeteaseTracksCache() {
    try {
        store
            .getAllKeys()
            .filter(key => key.startsWith(TRACKS_KEY_PREFIX))
            .forEach(key => store.delete(key));
    } catch {}
    getDefaultStore().set(neteaseTracksAtom, {});
}

/* ---------------- 供 App 原生歌单详情使用 ---------------- */

export interface ICloudSheetData {
    sheet: IMusic.IMusicSheetItem;
    loading: boolean;
    error: string;
    stale: boolean;
    reload: () => void;
}

export function useNeteaseSheetData(
    sheetId: string,
): ICloudSheetData | null {
    const isCloud = isNeteaseSheetId(sheetId);
    const isDaily = isNeteaseDailySheetId(sheetId);
    const playlistId = parseNeteasePlaylistSheetId(sheetId);
    const sheets = useAtomValue(neteaseCloudSheetsAtom);
    const dailyStatus = useAtomValue(neteaseDailyAtom);
    const tracksMap = useAtomValue(neteaseTracksAtom);

    useEffect(() => {
        if (!isCloud) {
            return;
        }
        if (isDaily) {
            loadNeteaseDaily().catch(() => {});
        } else if (playlistId) {
            loadNeteasePlaylistTracks(playlistId).catch(() => {});
        }
    }, [isCloud, isDaily, playlistId]);

    return useMemo(() => {
        if (!isCloud) {
            return null;
        }
        const base = sheets.find(it => it.id === sheetId);
        if (isDaily) {
            const songs = dailyStatus.songs;
            const loading =
                dailyStatus.state === "loading" ||
                (dailyStatus.state === "idle" && !songs.length);
            const error = dailyStatus.error || "";
            const sheet = {
                ...(base ?? {
                    id: sheetId,
                    platform: localPluginPlatform,
                    title: "每日推荐",
                    neteaseKind: "daily",
                    neteaseId: "daily",
                }),
                coverImg: base?.coverImg || songs[0]?.artwork || "",
                worksNum: songs.length || base?.worksNum || 30,
                musicList: songs,
                $cloudLoading: loading,
                $cloudError: error,
                $cloudStale: !!dailyStatus.stale,
                $cloudReload: () => {
                    loadNeteaseDaily(true).catch(() => {});
                },
            } as IMusic.IMusicSheetItem;
            return {
                sheet,
                loading,
                error,
                stale: !!dailyStatus.stale,
                reload: () => {
                    loadNeteaseDaily(true).catch(() => {});
                },
            };
        }
        const record = playlistId ? tracksMap[playlistId] : undefined;
        const songs = record?.songs ?? [];
        const loading =
            !!record?.loading ||
            (!record && session.hasNeteaseCookie());
        const error = record?.error || "";
        const sheet = {
            ...(base ?? {
                id: sheetId,
                platform: localPluginPlatform,
                title: "网易云歌单",
                neteaseKind: "playlist",
                neteaseId: playlistId,
            }),
            coverImg: base?.coverImg || songs[0]?.artwork || "",
            worksNum: songs.length || base?.worksNum || 0,
            musicList: songs,
            $cloudLoading: loading,
            $cloudError: error,
            $cloudStale: !!record?.stale,
            $cloudReload: () => {
                loadNeteasePlaylistTracks(playlistId, true).catch(() => {});
            },
        } as IMusic.IMusicSheetItem;
        return {
            sheet,
            loading,
            error,
            stale: !!record?.stale,
            reload: () => {
                loadNeteasePlaylistTracks(playlistId, true).catch(() => {});
            },
        };
    }, [
        isCloud,
        isDaily,
        playlistId,
        sheetId,
        sheets,
        dailyStatus,
        tracksMap,
    ]);
}