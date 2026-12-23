import React, { useState } from "react";
import { StyleSheet, View } from "react-native";
import { useNavigation } from "@react-navigation/native";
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
import FolioDrawer from "./drawer";
import {
    EntryRow,
    LibRow,
    Screen,
    SectionHead,
    StatusStrip,
} from "./components";

export default function FolioLibrary() {
    const navigation = useNavigation<any>();
    const navigate = useNavigate();
    const sheets = useSheetsBase();
    const localMusic = LocalMusicSheet.useMusicList();
    const history = useMusicHistory();
    const queue = useDownloadQueue();
    const neteaseAccount = useAtomValue(neteaseAccountAtom);
    const [drawerOpen, setDrawerOpen] = useState(false);

    const displaySheets = sheets.filter(
        sheet => !sheet.title?.startsWith("AI日推 "),
    );

    return (
        <>
            <Screen contentStyle={styles.page} header={
                <StatusStrip
                    backLabel="← 首页"
                    onBack={() => navigation.goBack()}
                    title="资料库"
                    actionLabel="全部入口"
                    onAction={() => setDrawerOpen(true)}
                />
            }>
                <SectionHead
                    title="我的歌单"
                    en={`${displaySheets.length} PLAYLISTS`}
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
                                        ? `云端 · ${sheet.worksNum ?? 0} 首 · 每日更新`
                                        : isNc
                                            ? `云端 · ${sheet.worksNum ?? 0} 首 · 网易云歌单`
                                            : `我创建 · ${sheet.worksNum ?? 0} 首`
                            }
                            tag={isNc ? "网易云" : undefined}
                            tagTone={isDaily ? "ai" : "nc"}
                            onPress={() =>
                                navigate(ROUTE_PATH.LOCAL_SHEET_DETAIL, {
                                    id: sheet.id,
                                })
                            }
                        />
                    );
                })}
                {!displaySheets.length ? (
                    <View>
                        <EntryRow
                            icon="folder-plus"
                            title="还没有歌单"
                            sub="点右上角「全部入口」新建或导入歌单"
                            onPress={() => setDrawerOpen(true)}
                        />
                    </View>
                ) : null}

                <SectionHead title="音乐库" en="LIBRARY" />
                <EntryRow
                    icon="musical-note"
                    title="本地音乐"
                    sub={`${localMusic.length} 首 · 离线可播`}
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
                    sub={`${history.length} 首`}
                    onPress={() => navigate(ROUTE_PATH.HISTORY)}
                />
                <EntryRow
                    icon="user"
                    title="网易云账号"
                    tone="dark"
                    sub={
                        neteaseAccount
                            ? `${neteaseAccount.nickname || "已登录"} · 已登录 · 每日推荐已并入`
                            : "未登录 · 每日推荐与歌单"
                    }
                    onPress={() => navigate(ROUTE_PATH.NETEASE_ACCOUNT)}
                />
            </Screen>
            <FolioDrawer
                visible={drawerOpen}
                onClose={() => setDrawerOpen(false)}
            />
        </>
    );
}

const styles = StyleSheet.create({
    page: { paddingBottom: 26 },
});