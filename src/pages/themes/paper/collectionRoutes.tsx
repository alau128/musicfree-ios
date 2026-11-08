import React from "react";
import { useNavigation } from "@react-navigation/native";
import TrackPlayer from "@/core/trackPlayer";
import musicHistory, { useMusicHistory } from "@/core/musicHistory";
import { musicHistorySheetId } from "@/constants/commonConst";
import { ROUTE_PATH, useNavigate, useParams } from "@/core/router";
import { useI18N } from "@/core/i18n";
import PaperCollectionPage, { PaperAction } from "./collectionPage";
import useTopListDetail from "@/pages/topListDetail/hooks/useTopListDetail";
import useAlbumDetail from "@/pages/albumDetail/hooks/useAlbumMusicList";

/** 纸本主题的榜单 / 专辑 / 历史二级页, 供 secondaryRegistry 统一分发 */

export function PaperTopListDetail() {
    const { pluginHash, topList } = useParams<"top-list-detail">();
    const [topListDetail, state, loadMore] = useTopListDetail(
        topList,
        pluginHash,
    );
    const navigation = useNavigation<any>();
    const musicList = topListDetail?.musicList ?? [];
    const cover =
        (topListDetail as any)?.coverImg ||
        (topListDetail as any)?.artwork;

    return (
        <PaperCollectionPage
            kicker="AL RECORDS · IN-STORE CHARTS"
            title={topListDetail?.title || "榜单详情"}
            right={`${musicList.length} 首`}
            cover={cover}
            meta={`${topListDetail?.platform || "AL RECORDS"} · 店内榜单`}
            tags={["CHART", topListDetail?.platform || "LOCAL"]}
            data={musicList}
            state={state}
            onBack={() => navigation.goBack()}
            onRetry={loadMore}
            onLoadMore={loadMore}
            note="店里循环得最多的一批唱片，按名次摆上货架。"
            emptyText="这张榜单还没有曲目"
            actions={
                <PaperAction
                    primary
                    label="播放整个榜单"
                    onPress={() => {
                        if (musicList.length) {
                            TrackPlayer.playWithReplacePlayList(
                                musicList[0],
                                musicList,
                            );
                        }
                    }}
                />
            }
        />
    );
}

export function PaperAlbumDetail() {
    const { albumItem: originalAlbumItem } = useParams<"album-detail">();
    const [state, albumItem, musicList, loadMore] =
        useAlbumDetail(originalAlbumItem);
    const navigation = useNavigation<any>();

    return (
        <PaperCollectionPage
            kicker="AL RECORDS · ALBUM"
            title={albumItem?.title || "未知专辑"}
            right={`${musicList.length} 首`}
            cover={albumItem?.artwork}
            meta={`${albumItem?.artist || "未知歌手"} · ${
                albumItem?.platform || "AL RECORDS"
            }`}
            tags={["ALBUM", albumItem?.platform || "LOCAL"]}
            data={musicList}
            state={state}
            onBack={() => navigation.goBack()}
            onRetry={loadMore}
            onLoadMore={loadMore}
            note="一整张专辑按原顺序落针，从 A 面听到 B 面。"
            emptyText="这张专辑还没有曲目"
            actions={
                <PaperAction
                    primary
                    label="播放整张"
                    onPress={() => {
                        if (musicList.length) {
                            TrackPlayer.playWithReplacePlayList(
                                musicList[0],
                                musicList,
                            );
                        }
                    }}
                />
            }
        />
    );
}

export function PaperHistory() {
    const list = useMusicHistory();
    const navigation = useNavigation<any>();
    const navigate = useNavigate();
    const { t } = useI18N();

    return (
        <PaperCollectionPage
            kicker="AL RECORDS · LISTENED"
            title={t("history.title")}
            right={`${list.length} 首`}
            cover={list[0]?.artwork}
            meta={`最近播放 · ${list.length} 首`}
            tags={["RECENT", "LOCAL"]}
            data={list}
            onBack={() => navigation.goBack()}
            note="唱针走过的纹路都留在这里，按一下就能重新落针。"
            emptyText="唱针还没落下"
            actions={
                <>
                    <PaperAction
                        label="清空记录"
                        onPress={() => {
                            if (list.length) {
                                musicHistory.clearMusic();
                            }
                        }}
                    />
                    <PaperAction
                        label="批量编辑"
                        onPress={() =>
                            navigate(ROUTE_PATH.MUSIC_LIST_EDITOR, {
                                musicList: list,
                                musicSheet: {
                                    id: musicHistorySheetId,
                                    title: t("history.title"),
                                },
                            })
                        }
                    />
                </>
            }
        />
    );
}