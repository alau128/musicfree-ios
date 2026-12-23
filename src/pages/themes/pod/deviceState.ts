import { atom, getDefaultStore } from "jotai";
import { StackActions } from "@react-navigation/native";
import { navigationRef } from "@/core/router/navigationRef";
import { ROUTE_PATH } from "@/core/router";
import TrackPlayer from "@/core/trackPlayer";

/**
 * AL·POD 主页面（PodDevice）与全屏二级页之间的轻量通信：
 * - 二级页点歌行 / 播放全部 / 迷你播放条 → goPodPlayer() 回到主页面播放器层
 * - 资料库「全部入口」等 → openPodSidebar() 回到主页面并打开侧边栏
 */
export const podPlayerRequestAtom = atom(0);
export const podSidebarRequestAtom = atom(0);

export type PodSearchTab = "music" | "album" | "artist";

/** 播放器「歌手 / 专辑」入口 → 搜索页：带关键词与初始 tab 进入（搜索页挂载时消费并清空） */
export const podSearchRequestAtom = atom<{
    query: string;
    tab?: PodSearchTab;
    nonce: number;
} | null>(null);

export function setPodSearchRequest(query: string, tab?: PodSearchTab) {
    const store = getDefaultStore();
    store.set(podSearchRequestAtom, {
        query,
        tab,
        nonce: Date.now(),
    });
}

function popToHome() {
    try {
        if (!navigationRef.isReady()) {
            return;
        }
        const route = navigationRef.getCurrentRoute();
        if (route?.name && route.name !== ROUTE_PATH.HOME) {
            navigationRef.dispatch(StackActions.popToTop());
        }
    } catch {}
}

/** 回到主页面并切到播放器层 */
export function goPodPlayer() {
    popToHome();
    const store = getDefaultStore();
    store.set(podPlayerRequestAtom, v => v + 1);
}

/** 回到主页面并打开侧边栏 */
export function openPodSidebar() {
    popToHome();
    const store = getDefaultStore();
    store.set(podSidebarRequestAtom, v => v + 1);
}

/** 播放（替换队列）并切回主页面播放器层 */
export function playInPodPlayer(
    item: IMusic.IMusicItem,
    list: IMusic.IMusicItem[],
) {
    TrackPlayer.playWithReplacePlayList(item, list);
    goPodPlayer();
}

/** 入队（替换队列并播放第一首）并切回主页面播放器层 */
export function playAllInPodPlayer(list: IMusic.IMusicItem[]) {
    if (!list.length) {
        return;
    }
    TrackPlayer.playWithReplacePlayList(list[0], list);
    goPodPlayer();
}