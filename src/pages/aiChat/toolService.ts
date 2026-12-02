/**
 * 本地工具调用执行器（工具调用 MVP）
 *
 * 只执行白名单里的安全操作；播放/搜索走音源插件并验证可播。
 * 危险操作（删歌单/清缓存等）不在这里暴露。
 */
import downloader from "@/core/downloader";
import LocalMusicSheet from "@/core/localMusicSheet";
import MusicSheet from "@/core/musicSheet";
import PluginManager from "@/core/pluginManager";
import TrackPlayer from "@/core/trackPlayer";
import { isSameMediaItem } from "@/utils/mediaUtils";
import { setScheduleClose } from "@/utils/scheduleClose";
import { detectToolCalls, IAiToolCall } from "./toolRouter";

export interface IAiToolResult {
    text: string;
    songs?: IMusic.IMusicItem[];
}

const SEARCH_LIMIT = 8;
const PLAY_BUDGET = 15_000;
const SEARCH_RESULT_LIMIT = 3;

interface IPlayableSearch {
    items: IMusic.IMusicItem[];
    /** 首个命中插件返回的候选列表，用作播放队列 */
    queue: IMusic.IMusicItem[];
}

async function searchPlayable(
    query: string,
    limit: number,
): Promise<IPlayableSearch | null> {
    const plugins = PluginManager.getSortedSearchablePlugins("music");
    const deadline = Date.now() + PLAY_BUDGET;
    const items: IMusic.IMusicItem[] = [];
    const seen = new Set<string>();
    let queue: IMusic.IMusicItem[] = [];

    for (const plugin of plugins) {
        if (Date.now() > deadline || items.length >= limit) {
            break;
        }
        const res = await plugin.methods
            .search(query, 1, "music")
            .catch(() => null);
        const candidates = (
            (res?.data ?? []) as unknown as IMusic.IMusicItem[]
        ).slice(0, SEARCH_LIMIT);
        for (const candidate of candidates) {
            if (Date.now() > deadline || items.length >= limit) {
                break;
            }
            if (!candidate.title || !candidate.artist) {
                continue;
            }
            const key = `${candidate.platform}@${candidate.id}`;
            if (seen.has(key)) {
                continue;
            }
            seen.add(key);
            const source = await plugin.methods
                .getMediaSource(candidate, "standard")
                .catch(() => null);
            if (source?.url) {
                items.push(candidate);
                if (!queue.length) {
                    queue = candidates;
                }
            }
        }
    }

    if (!items.length) {
        return null;
    }
    return { items, queue };
}

function formatSong(item: IMusic.IMusicItem) {
    return `《${item.title}》${item.artist ? ` - ${item.artist}` : ""}`;
}

async function runTool(call: IAiToolCall): Promise<IAiToolResult | null> {
    switch (call.tool) {
    case "play": {
        if (!call.arg) {
            return null;
        }
        const found = await searchPlayable(call.arg, 1);
        if (!found) {
            // 没找到可播音源，交给模型用推荐/聊天兜底
            return null;
        }
        const [item] = found.items;
        await TrackPlayer.playWithReplacePlayList(item, found.queue);
        return {
            text: `正在播放${formatSong(item)}`,
            songs: [item],
        };
    }
    case "search": {
        if (!call.arg) {
            return null;
        }
        const found = await searchPlayable(call.arg, SEARCH_RESULT_LIMIT);
        if (!found) {
            return null;
        }
        return {
            text: `找到 ${found.items.length} 首可播放的歌曲，点下面的卡片就能听。`,
            songs: found.items,
        };
    }
    case "pause": {
        if (!TrackPlayer.currentMusic) {
            return { text: "当前还没有在播放歌曲。" };
        }
        await TrackPlayer.pause();
        return { text: "已暂停。" };
    }
    case "resume": {
        if (!TrackPlayer.currentMusic) {
            return { text: "当前还没有播放歌曲，先点一首吧。" };
        }
        await TrackPlayer.play();
        return { text: "继续播放。" };
    }
    case "next": {
        if (!TrackPlayer.playList.length) {
            return { text: "播放队列是空的。" };
        }
        await TrackPlayer.skipToNext();
        return { text: "已切到下一首。" };
    }
    case "previous": {
        if (!TrackPlayer.playList.length) {
            return { text: "播放队列是空的。" };
        }
        await TrackPlayer.skipToPrevious();
        return { text: "已回到上一首。" };
    }
    case "set_timer": {
        const minutes = Number(call.minutes);
        if (
            !Number.isFinite(minutes) ||
                minutes < 1 ||
                minutes > 600
        ) {
            return { text: "定时时间需要在 1–600 分钟之间。" };
        }
        setScheduleClose(Date.now() + minutes * 60_000);
        return { text: `已设置 ${minutes} 分钟后关闭。` };
    }
    case "cancel_timer": {
        setScheduleClose(null);
        return { text: "已取消定时关闭。" };
    }
    case "favorite": {
        const track = TrackPlayer.currentMusic;
        if (!track) {
            return { text: "当前没有播放歌曲。" };
        }
        const favoriteList =
                MusicSheet.getSortedMusicListBySheetId(
                    MusicSheet.defaultSheet.id,
                ).musicList;
        if (favoriteList.some(it => isSameMediaItem(it, track))) {
            return { text: `${formatSong(track)}已经在我喜欢的音乐里了。` };
        }
        await MusicSheet.addMusic(MusicSheet.defaultSheet.id, track);
        return { text: `已把${formatSong(track)}加入我喜欢的音乐。` };
    }
    case "download": {
        const track = TrackPlayer.currentMusic;
        if (!track) {
            return { text: "当前没有播放歌曲。" };
        }
        if (LocalMusicSheet.isLocalMusic(track)) {
            return { text: "这首歌已经在本地了。" };
        }
        downloader.download(track);
        return { text: `已把${formatSong(track)}加入下载队列。` };
    }
    default:
        return null;
    }
}

/**
 * 执行一条中文短指令；不是指令/执行失败时返回 null，调用方继续走模型。
 */
export async function executeLocalCommand(
    input: string,
): Promise<IAiToolResult | null> {
    const calls = detectToolCalls(input);
    if (!calls?.length) {
        return null;
    }
    const results: IAiToolResult[] = [];
    for (const call of calls) {
        const result = await runTool(call).catch(() => null);
        if (result) {
            results.push(result);
        }
    }
    if (!results.length) {
        return null;
    }
    return {
        text: results.map(it => it.text).join("\n"),
        songs: results.flatMap(it => it.songs ?? []),
    };
}