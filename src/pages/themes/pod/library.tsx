import React from "react";
import { StyleSheet } from "react-native";
import { useAtomValue } from "jotai";
import LocalMusicSheet from "@/core/localMusicSheet";
import { useSheetsBase } from "@/core/musicSheet";
import { ROUTE_PATH, useNavigate } from "@/core/router";
import {
    isNeteaseDailySheetId,
    isNeteaseSheetId,
} from "@/core/netease/cloud";
import { neteaseAccountAtom } from "@/core/netease/session";
import { useDownloadQueue } from "@/core/downloader";
import { useMusicHistory } from "@/core/musicHistory";
import {
    EntryRow,
    LibRow,
    PodPage,
    SectionHead,
    StateBlock,
} from "./components";
import { openPodSidebar } from "./deviceState";

export default function PodLibrary() {
    const navigate = useNavigate();
    const sheets = useSheetsBase();
    const localMusic = LocalMusicSheet.useMusicList();
    const history = useMusicHistory();
    const queue = useDownloadQueue();
    const neteaseAccount = useAtomValue(neteaseAccountAtom);

    const displaySheets = sheets.filter(
        sheet => !sheet.title?.startsWith("AI日推 "),
    );

    return (
        <PodPage
            title="资料库"
            actionLabel="全部入口"
            actionTone="blue"
            onAction={openPodSidebar}>
            <SectionHead
                title="我的歌单"
                en={`${displaySheets.length} 张`}
            />
            {displaySheets.map(sheet => {
                const isNc = isNeteaseSheetId(sheet.id);
                const isDaily = isNeteaseDailySheetId(sheet.id);
                return (
                    <LibRow
                        key={sheet.id}
                        cover={sheet.coverImg || sheet.artwork}
                        title={sheet.title ?? "未命名歌单"}
                        sub={
                            sheet.id === "favorite"
                                ? `收藏 · ${sheet.worksNum ?? 0} 首`
                                : isDaily
                                    ? `网易云 · ${sheet.worksNum ?? 0} 首 · 每日更新`
                                    : isNc
                                        ? `网易云 · ${sheet.worksNum ?? 0} 首`
                                        : `我创建 · ${sheet.worksNum ?? 0} 首`
                        }
                        tag={isNc ? "网易云" : undefined}
                        tagTone={isDaily ? "nc" : "nc"}
                        onPress={() =>
                            navigate(ROUTE_PATH.LOCAL_SHEET_DETAIL, {
                                id: sheet.id,
                            })
                        }
                    />
                );
            })}
            {!displaySheets.length ? (
                <StateBlock
                    icon="folder-music-outline"
                    title="还没有歌单"
                    desc="收藏喜欢的歌或从 AI 日推保存歌单后会出现在这里"
                    actionLabel="去搜歌"
                    onAction={() => navigate(ROUTE_PATH.SEARCH_PAGE)}
                    style={styles.emptyBlock}
                />
            ) : null}

            <SectionHead title="音乐库" en="本机" />
            <EntryRow
                icon="musical-note"
                title="本地音乐"
                sub={
                    localMusic.length
                        ? `离线可播 · ${localMusic.length} 首`
                        : "离线可播"
                }
                onPress={() => navigate(ROUTE_PATH.LOCAL)}
            />
            <EntryRow
                icon="arrow-down-tray"
                title="下载管理"
                sub={
                    queue.length
                        ? `${queue.length} 个下载任务`
                        : "下载队列与离线曲目"
                }
                onPress={() => navigate(ROUTE_PATH.DOWNLOADING)}
            />
            <EntryRow
                icon="clock-outline"
                title="最近播放"
                sub={
                    history.length
                        ? `历史曲目 · ${history.length} 首`
                        : "历史曲目"
                }
                onPress={() => navigate(ROUTE_PATH.HISTORY)}
            />
            <EntryRow
                icon="shield-keyhole-outline"
                title="网易云账号"
                sub={
                    neteaseAccount
                        ? `${neteaseAccount.nickname || "已登录"} · 已登录 · 云歌单已并入我的歌单`
                        : "未登录 · 每日推荐与歌单"
                }
                onPress={() => navigate(ROUTE_PATH.NETEASE_ACCOUNT)}
            />
        </PodPage>
    );
}

const styles = StyleSheet.create({
    emptyBlock: { marginTop: 4, marginBottom: 6 },
});
