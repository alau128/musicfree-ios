/**
 * 网易云每日推荐 / 账号状态门面。
 * 每日推荐与云端歌单的缓存、请求逻辑在 ./cloud 中实现；
 * 这里保留原有导出名，并处理退出登录与「日推存为本地歌单」。
 */
import MusicSheet from "@/core/musicSheet";
import { getMediaUniqueKey } from "@/utils/mediaUtils";
import getOrCreateMMKV from "@/utils/getOrCreateMMKV";
import { safeParse, safeStringify } from "@/utils/jsonUtil";
import { localDateKey } from "./api";
import * as session from "./session";
import { logoutNeteaseCloud } from "./cloud";

export {
    loadNeteaseDaily,
    neteaseDailyAtom,
    resetNeteaseDailyState,
} from "./cloud";
export type {
    INeteaseDailyStatus,
    NeteaseDailyState,
} from "./cloud";

const store = getOrCreateMMKV("netease.daily");
const SAVED_KEY = "savedSheets";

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

/** 退出网易云账号：清 Cookie / 账号信息 / 云歌单缓存与状态 */
export function logoutNetease() {
    session.clearNeteaseSession();
    logoutNeteaseCloud();
    store.delete(SAVED_KEY);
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