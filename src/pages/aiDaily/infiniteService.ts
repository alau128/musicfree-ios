import { atom, getDefaultStore, useAtomValue } from "jotai";
import { useEffect } from "react";
import MusicSheet from "@/core/musicSheet";
import TrackPlayer, {
    useCurrentMusic,
    usePlayList,
} from "@/core/trackPlayer";
import { getMediaUniqueKey, isSameMediaItem } from "@/utils/mediaUtils";
import Toast from "@/utils/toast";
import { generateDiscoverBatch } from "./aiDailyService";

export const infiniteActiveAtom = atom(false);
export const infiniteBusyAtom = atom(false);
export const infiniteStatusAtom = atom<string | null>(null);

export const INFINITE_MOODS = ["此刻", "更安静", "更上头", "只要中文"];

let anchorKey: string | null = null;
let generating = false;
let mood = "此刻";
/** 会话代号: stop / 重新 start 后让旧的异步结果失效 */
let sessionToken = 0;

function setStatus(text: string | null) {
    getDefaultStore().set(infiniteStatusAtom, text);
}

function setBusy(value: boolean) {
    generating = value;
    getDefaultStore().set(infiniteBusyAtom, value);
}

export function setInfiniteMood(nextMood: string) {
    mood = nextMood;
}

export function getInfiniteMood() {
    return mood;
}

export function isInfiniteActive() {
    return getDefaultStore().get(infiniteActiveAtom);
}

export function stopInfiniteSession() {
    sessionToken += 1;
    anchorKey = null;
    setBusy(false);
    getDefaultStore().set(infiniteActiveAtom, false);
    setStatus(null);
}

async function requestBatch() {
    return generateDiscoverBatch({
        excludeItems: TrackPlayer.playList,
        moodHint: mood === "此刻" ? undefined : mood,
        onStatus: text => setStatus(text),
    });
}

export async function startInfiniteSession() {
    if (generating) {
        return;
    }
    sessionToken += 1;
    const token = sessionToken;
    setBusy(true);
    setStatus("AI 正在准备第一组…");
    try {
        const items = await requestBatch();
        if (token !== sessionToken) {
            // 生成期间用户已结束会话 / 重新开始, 丢弃这一批
            return;
        }
        if (!items.length) {
            throw new Error("没搜到合适的歌，稍后再试");
        }
        anchorKey = getMediaUniqueKey(items[0]);
        await TrackPlayer.playWithReplacePlayList(items[0], items);
        if (token !== sessionToken) {
            return;
        }
        getDefaultStore().set(infiniteActiveAtom, true);
        setStatus(`已准备 ${items.length} 首 · 剩 5 首时自动续歌`);
    } catch (e: any) {
        if (token === sessionToken) {
            setStatus(null);
            Toast.warn(e?.message ?? "启动失败，请重试");
        }
    } finally {
        if (token === sessionToken) {
            setBusy(false);
        }
    }
}

export async function extendInfiniteSession() {
    if (!isInfiniteActive() || generating) {
        return;
    }
    if (
        anchorKey &&
        !TrackPlayer.playList.some(
            item => getMediaUniqueKey(item) === anchorKey,
        )
    ) {
        stopInfiniteSession();
        return;
    }
    const token = sessionToken;
    const currentAnchor = anchorKey;
    setBusy(true);
    setStatus("AI 正在续下一批…");
    try {
        const items = await requestBatch();
        if (
            token !== sessionToken ||
            !isInfiniteActive() ||
            currentAnchor !== anchorKey
        ) {
            // 会话已停止 / 重开 / 播放列表被替换, 不再追加
            return;
        }
        if (items.length) {
            TrackPlayer.add(items);
            setStatus(`AI 已续上 ${items.length} 首`);
        } else {
            setStatus("暂时没搜到新歌，稍后再试");
        }
    } catch (e: any) {
        if (token === sessionToken) {
            setStatus(null);
            Toast.warn(e?.message ?? "续歌失败，稍后重试");
        }
    } finally {
        if (token === sessionToken) {
            setBusy(false);
        }
    }
}

export async function saveInfiniteAsSheet() {
    const items = TrackPlayer.playList;
    if (!items.length) {
        return;
    }
    const now = new Date();
    const pad = (value: number) => `${value}`.padStart(2, "0");
    const title = `无限听 ${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(
        now.getDate(),
    )} ${pad(now.getHours())}:${pad(now.getMinutes())}`;
    try {
        const sheetId = await MusicSheet.addSheet(title);
        await MusicSheet.addMusic(sheetId, items);
        Toast.success("已保存为歌单");
    } catch (e: any) {
        Toast.warn(e?.message ?? "保存失败");
    }
}

/** 播放到剩 5 首时后台自动续歌（挂在 Home，切页也能续） */
export function useInfiniteAutoExtend() {
    const active = useAtomValue(infiniteActiveAtom);
    const playList = usePlayList();
    const currentMusic = useCurrentMusic();

    useEffect(() => {
        if (!active || !currentMusic) {
            return;
        }
        const index = playList.findIndex(item =>
            isSameMediaItem(item, currentMusic),
        );
        if (index < 0) {
            stopInfiniteSession();
            return;
        }
        const remaining = playList.length - index - 1;
        if (remaining > 5) {
            return;
        }
        const timer = setTimeout(() => {
            extendInfiniteSession().catch(() => {});
        }, 700);
        return () => clearTimeout(timer);
    }, [active, currentMusic, playList]);
}
