import React, { useEffect, useMemo, useState } from "react";
import {
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    useWindowDimensions,
    View,
} from "react-native";
import { useAtomValue, useSetAtom } from "jotai";
import Icon from "@/components/base/icon";
import { showDialog } from "@/components/dialogs/useDialog";
import PluginManager from "@/core/pluginManager";
import TrackPlayer, { useCurrentMusic } from "@/core/trackPlayer";
import musicHistory, { useMusicHistory } from "@/core/musicHistory";
import LocalMusicSheet from "@/core/localMusicSheet";
import downloader, {
    DownloadFailReason,
    DownloadStatus,
    useDownloadQueue,
    useDownloadTask,
} from "@/core/downloader";
import { ROUTE_PATH, useNavigate, useParams } from "@/core/router";
import {
    RequestStateCode,
    localMusicSheetId,
    musicHistorySheetId,
} from "@/constants/commonConst";
import { sizeFormatter } from "@/utils/fileUtils";
import Toast from "@/utils/toast";
import useGetTopList from "@/pages/topList/hooks/useGetTopList";
import { pluginsTopListAtom } from "@/pages/topList/store/atoms";
import useTopListDetail from "@/pages/topListDetail/hooks/useTopListDetail";
import useAlbumDetail from "@/pages/albumDetail/hooks/useAlbumMusicList";
import useRecommendListTags from "@/pages/recommendSheets/hooks/useRecommendListTags";
import useRecommendSheets from "@/pages/recommendSheets/hooks/useRecommendSheets";
import useQueryArtist from "@/pages/artistDetail/hooks/useQuery";
import {
    initQueryResult,
    queryResultAtom,
} from "@/pages/artistDetail/store/atoms";
import { P, fmtTime } from "./theme";
import {
    Cover,
    GlassCard,
    IconButton,
    InlineError,
    Key,
    LibRow,
    PodPage,
    PRESSED,
    SectionHead,
    SegTabs,
    SkeletonRows,
    StateBlock,
    Tag,
    TrackRow,
} from "./components";
import {
    goPodPlayer,
    playAllInPodPlayer,
    playInPodPlayer,
} from "./deviceState";

export { PodPluginSheetDetail } from "./sheetDetail";

const isPending = (state?: RequestStateCode) =>
    state === RequestStateCode.PENDING_FIRST_PAGE ||
    state === RequestStateCode.PENDING_REST_PAGE;

function MoreButton({
    label = "加载更多",
    onPress,
}: {
    label?: string;
    onPress: () => void;
}) {
    return (
        <View style={styles.moreWrap}>
            <Key
                tone="pearl"
                label={label}
                onPress={onPress}
                style={styles.moreBtn}
                textStyle={styles.moreText}
            />
        </View>
    );
}

function CollectionHero({
    cover,
    coverRadius = 14,
    title,
    sub,
    tags,
    onPlayAll,
}: {
    cover?: string | null;
    coverRadius?: number;
    title: string;
    sub?: string;
    tags?: React.ReactNode;
    onPlayAll: () => void;
}) {
    return (
        <GlassCard style={styles.hero}>
            <View style={styles.heroTop}>
                <Cover uri={cover} size={112} radius={coverRadius} />
                <View style={styles.heroTxt}>
                    <Text numberOfLines={2} style={styles.heroTitle}>
                        {title}
                    </Text>
                    {sub ? (
                        <Text numberOfLines={2} style={styles.heroSub}>
                            {sub}
                        </Text>
                    ) : null}
                    {tags ? <View style={styles.tagWrap}>{tags}</View> : null}
                </View>
            </View>
            <View style={styles.btns}>
                <Key
                    tone="blue"
                    icon="play"
                    label="播放全部"
                    onPress={onPlayAll}
                    style={styles.pbtn}
                />
            </View>
        </GlassCard>
    );
}

async function playPluginSheet(
    item: IMusic.IMusicSheetItemBase,
    pluginHash: string,
) {
    try {
        const res = await PluginManager.getByHash(
            pluginHash,
        )?.methods?.getMusicSheetInfo?.(item as any, 1);
        const list = res?.musicList ?? [];
        if (list.length) {
            TrackPlayer.playWithReplacePlayList(list[0], list);
            Toast.success(`正在播放 · ${list[0].title}`);
            goPodPlayer();
            return;
        }
    } catch {}
    Toast.warn("暂时没有可播曲目，请稍后重试");
}

async function playTopListDirect(
    item: IMusic.IMusicSheetItemBase,
    pluginHash: string,
) {
    try {
        const res = await PluginManager.getByHash(
            pluginHash,
        )?.methods?.getTopListDetail?.(item, 1);
        const list = res?.musicList ?? [];
        if (list.length) {
            TrackPlayer.playWithReplacePlayList(list[0], list);
            Toast.success(`正在播放 · ${list[0].title}`);
            goPodPlayer();
            return;
        }
    } catch {}
    Toast.warn("暂时没有可播曲目，请稍后重试");
}

/* ================= 榜单 ================= */

export function PodTopList() {
    const navigate = useNavigate();
    const routes = useMemo(
        () =>
            PluginManager.getSortedPluginsWithAbility("getTopLists").map(
                plugin => ({ key: plugin.hash, title: plugin.name }),
            ),
        [],
    );
    const [selected, setSelected] = useState(routes[0]?.key ?? "");
    const getTopList = useGetTopList();
    const topLists = useAtomValue(pluginsTopListAtom);
    useEffect(() => {
        if (selected) {
            getTopList(selected);
        }
    }, [getTopList, selected]);
    const result = topLists[selected];
    const groups = result?.data ?? [];
    const loading = !result || isPending(result.state);
    const error = result?.state === RequestStateCode.ERROR;
    const chartCount = groups.reduce(
        (acc, g) => acc + (g.data?.length ?? 0),
        0,
    );

    return (
        <PodPage title="榜单" right={`${chartCount} 榜`}>
            {routes.length > 1 ? (
                <SegTabs
                    style={styles.tabs}
                    value={selected}
                    onChange={setSelected}
                    tabs={routes.map(r => ({
                        key: r.key,
                        label: r.title,
                    }))}
                />
            ) : null}
            {loading && !groups.length ? <SkeletonRows count={3} /> : null}
            {error && !groups.length ? (
                <InlineError
                    text="没能加载榜单。检查网络后重试。"
                    actionLabel="重试"
                    onAction={() => getTopList(selected)}
                />
            ) : null}
            {!loading && !error && !groups.length ? (
                <StateBlock
                    icon="fire-outline"
                    title="暂时没有可用榜单"
                    desc="检查网络或插件设置后重试"
                    actionLabel="重试"
                    onAction={() => getTopList(selected)}
                />
            ) : null}
            {groups.map((group, gi) => (
                <View key={`${group.title ?? "g"}-${gi}`}>
                    <SectionHead
                        title={group.title || "精选榜单"}
                        en={`${group.data?.length ?? 0} 张`}
                    />
                    {(group.data ?? []).map((item, index) => (
                        <Pressable
                            key={`${item.platform}-${item.id}-${index}`}
                            accessibilityRole="button"
                            accessibilityLabel={item.title ?? "榜单"}
                            onPress={() =>
                                navigate(ROUTE_PATH.TOP_LIST_DETAIL, {
                                    pluginHash: selected,
                                    topList: item,
                                })
                            }
                            style={({ pressed }) => [
                                styles.chartRow,
                                pressed && PRESSED,
                            ]}>
                            <Cover
                                uri={item.coverImg || item.artwork}
                                size={44}
                                radius={10}
                                style={styles.chartCover}
                            />
                            <View style={styles.chartMain}>
                                <Text
                                    numberOfLines={1}
                                    style={styles.chartT}>
                                    {item.title ?? "榜单"}
                                </Text>
                                <Text
                                    numberOfLines={1}
                                    style={styles.chartS}>
                                    {item.description ||
                                        `${item.platform || "网易云"} · 今日更新`}
                                </Text>
                            </View>
                            <IconButton
                                icon="play"
                                color={P.blue}
                                accessibilityLabel={`播放 ${item.title ?? "榜单"}`}
                                onPress={() => {
                                    playTopListDirect(item, selected).catch(
                                        () => {},
                                    );
                                }}
                            />
                            <Icon
                                name="chevron-right"
                                size={15}
                                color="#9AA1AB"
                                style={styles.chev}
                            />
                            <View
                                pointerEvents="none"
                                style={[styles.rowLine, { left: 76 }]}
                            />
                        </Pressable>
                    ))}
                </View>
            ))}
        </PodPage>
    );
}

export function PodTopListDetail() {
    const { pluginHash, topList } = useParams<"top-list-detail">();
    const current = useCurrentMusic();
    const [detail, state, loadMore] = useTopListDetail(
        topList,
        pluginHash,
    );
    const musicList = detail?.musicList ?? [];
    const loading = isPending(state);
    const cover =
        (detail as any)?.coverImg ||
        (detail as any)?.artwork ||
        topList?.coverImg ||
        (topList as any)?.artwork;

    return (
        <PodPage title={detail?.title || topList?.title || "榜单详情"} right="网易云">
            <CollectionHero
                cover={cover}
                title={detail?.title || topList?.title || "榜单详情"}
                sub={
                    detail?.description ||
                    `共 ${musicList.length} 首 · 按名次排列`
                }
                tags={<Tag text="网易云" tone="nc" />}
                onPlayAll={() => {
                    if (musicList.length) {
                        playAllInPodPlayer(musicList);
                    } else {
                        Toast.warn("还没有可播放的歌曲");
                    }
                }}
            />
            <SectionHead title="曲目" en={`${musicList.length} 首`} />
            {loading && !musicList.length ? <SkeletonRows count={3} /> : null}
            {state === RequestStateCode.ERROR && !musicList.length ? (
                <InlineError
                    text="没能读取榜单。检查网络后重试。"
                    actionLabel="重试"
                    onAction={() => loadMore()}
                />
            ) : null}
            {musicList.map((item, index) => (
                <TrackRow
                    key={`${item.platform}-${item.id}-${index}`}
                    index={index}
                    cover={item.artwork}
                    title={item.title ?? ""}
                    sub={[item.artist, item.album]
                        .filter(Boolean)
                        .join(" · ")}
                    dur={fmtTime(item.duration)}
                    active={
                        !!current &&
                        current.platform === item.platform &&
                        current.id === item.id
                    }
                    onPress={() => playInPodPlayer(item, musicList)}
                />
            ))}
            {!loading &&
            musicList.length > 0 &&
            (state === RequestStateCode.IDLE ||
                state === RequestStateCode.PARTLY_DONE) ? (
                    <MoreButton onPress={() => loadMore()} />
                ) : null}
        </PodPage>
    );
}

/* ================= 推荐歌单 ================= */

export function PodRecommendSheets() {
    const navigate = useNavigate();
    const { width } = useWindowDimensions();
    const cardW = Math.max(120, (width - 40 - 12) / 2);
    const routes = useMemo(
        () =>
            PluginManager.getSortedPluginsWithAbility(
                "getRecommendSheetsByTag",
            ).map(plugin => plugin.hash),
        [],
    );
    const hash = routes[0] ?? "";
    const tags = useRecommendListTags(hash);
    const defaultTag: ICommon.IUnique = useMemo(
        () => ({ id: "", title: "全部" }),
        [],
    );
    const [selectedTag, setSelectedTag] =
        useState<ICommon.IUnique>(defaultTag);
    const [sheets, , status] = useRecommendSheets(hash, selectedTag);
    const pinned = tags?.pinned ?? [];
    const loading = isPending(status);

    return (
        <PodPage title="推荐歌单" right={`${sheets.length} 张`}>
            {pinned.length ? (
                <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.tagRow}>
                    {[defaultTag, ...pinned].map(tag => {
                        const active = selectedTag.id === tag.id;
                        return (
                            <Pressable
                                key={`tag-${tag.id}`}
                                accessibilityRole="button"
                                accessibilityState={{ selected: active }}
                                onPress={() =>
                                    setSelectedTag({
                                        id: tag.id,
                                        title: tag.title,
                                    })
                                }
                                style={[
                                    styles.chip,
                                    active && styles.chipOn,
                                ]}>
                                <Text
                                    style={[
                                        styles.chipText,
                                        active && styles.chipTextOn,
                                    ]}>
                                    {tag.title}
                                </Text>
                            </Pressable>
                        );
                    })}
                </ScrollView>
            ) : null}
            {loading && !sheets.length ? <SkeletonRows count={3} /> : null}
            {!loading && !sheets.length ? (
                <StateBlock
                    icon="playlist"
                    title="暂时没有推荐歌单"
                    desc="检查网络后重试，或稍后再来看看"
                    style={styles.emptyGap}
                />
            ) : null}
            <View style={styles.cards}>
                {sheets.map((sheet, index) => (
                    <View
                        key={`${sheet.platform}-${sheet.id}-${index}`}
                        style={[styles.recCard, { width: cardW }]}>
                        <Cover
                            uri={sheet.coverImg || sheet.artwork}
                            size={cardW}
                            radius={14}
                        />
                        <Text numberOfLines={1} style={styles.recT}>
                            {sheet.title ?? "推荐歌单"}
                        </Text>
                        <Text numberOfLines={1} style={styles.recS}>
                            {sheet.worksNum ?? 0} 首 ·{" "}
                            {sheet.platform || "线上"}
                        </Text>
                        <View style={styles.recBtns}>
                            <Key
                                tone="blue"
                                size="sm"
                                label="播放"
                                onPress={() =>
                                    playPluginSheet(sheet, hash).catch(
                                        () => {},
                                    )
                                }
                                style={styles.recBtn}
                            />
                            <Key
                                tone="pearl"
                                size="sm"
                                label="打开"
                                onPress={() =>
                                    navigate(
                                        ROUTE_PATH.PLUGIN_SHEET_DETAIL,
                                        {
                                            pluginHash: hash,
                                            sheetInfo: sheet,
                                        },
                                    )
                                }
                                style={styles.recBtn}
                            />
                        </View>
                    </View>
                ))}
            </View>
        </PodPage>
    );
}

/* ================= 歌手 ================= */

export function PodArtistDetail() {
    const { artistItem, pluginHash } = useParams<"artist-detail">();
    const navigate = useNavigate();
    const current = useCurrentMusic();
    const queryResult = useAtomValue(queryResultAtom);
    const setQueryResult = useSetAtom(queryResultAtom);
    const queryArtist = useQueryArtist(pluginHash);
    const [tab, setTab] = useState<"music" | "album">("music");

    const musicList = queryResult.music.data ?? [];
    const albumList = queryResult.album.data ?? [];
    const state = queryResult[tab].state;
    const loading = isPending(state);

    useEffect(() => {
        if (!queryResult[tab].state) {
            queryArtist(artistItem, 1, tab);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [tab]);

    useEffect(() => {
        return () => setQueryResult(initQueryResult);
    }, [setQueryResult]);

    const loadMore = () => {
        if (
            state === RequestStateCode.IDLE ||
            state === RequestStateCode.PARTLY_DONE
        ) {
            queryArtist(artistItem, undefined, tab);
        }
    };

    return (
        <PodPage title={artistItem?.name || "歌手"} right="歌手">
            <CollectionHero
                cover={artistItem?.avatar}
                coverRadius={56}
                title={artistItem?.name || "未知歌手"}
                sub={
                    artistItem?.worksNum
                        ? `${artistItem.worksNum} 首作品${
                            artistItem?.description
                                ? ` · ${artistItem.description}`
                                : ""
                        }`
                        : "歌手档案"
                }
                onPlayAll={() => {
                    if (musicList.length) {
                        playAllInPodPlayer(musicList);
                    } else {
                        Toast.warn("还没有可播放的歌曲");
                    }
                }}
            />
            <SegTabs
                style={styles.tabs}
                value={tab}
                onChange={k => setTab(k as "music" | "album")}
                tabs={[
                    {
                        key: "music",
                        label: `热门歌曲 ${musicList.length}`,
                    },
                    { key: "album", label: `专辑 ${albumList.length}` },
                ]}
            />
            <View style={styles.tabGap} />
            {loading && !(tab === "music" ? musicList : albumList).length ? (
                <SkeletonRows count={3} />
            ) : null}
            {state === RequestStateCode.ERROR ? (
                <InlineError
                    text="没能读取歌手作品。检查网络后重试。"
                    actionLabel="重试"
                    onAction={loadMore}
                />
            ) : null}
            {tab === "music"
                ? musicList.map((item, index) => (
                    <TrackRow
                        key={`${item.platform}-${item.id}-${index}`}
                        index={index}
                        cover={item.artwork}
                        title={item.title ?? ""}
                        sub={[item.album, item.artist]
                            .filter(Boolean)
                            .join(" · ")}
                        dur={fmtTime(item.duration)}
                        active={
                            !!current &&
                              current.platform === item.platform &&
                              current.id === item.id
                        }
                        onPress={() => playInPodPlayer(item, musicList)}
                    />
                ))
                : albumList.map((item: any, index) => (
                    <LibRow
                        key={`${item.platform}-${item.id}-${index}`}
                        cover={item.artwork}
                        title={item.title ?? "专辑"}
                        sub={`${item.artist || artistItem?.name || ""} · ${
                            item.worksNum ?? 0
                        } 首`}
                        onPress={() =>
                            navigate(ROUTE_PATH.ALBUM_DETAIL, {
                                albumItem: item,
                            } as any)
                        }
                    />
                ))}
            {!loading &&
            (state === RequestStateCode.IDLE ||
                state === RequestStateCode.PARTLY_DONE) &&
            (tab === "music" ? musicList : albumList).length > 0 ? (
                    <MoreButton onPress={loadMore} />
                ) : null}
        </PodPage>
    );
}

/* ================= 专辑 ================= */

export function PodAlbumDetail() {
    const { albumItem: originalAlbumItem } = useParams<"album-detail">();
    const current = useCurrentMusic();
    const [state, albumItem, musicList, loadMore] =
        useAlbumDetail(originalAlbumItem);
    const loading = isPending(state);

    return (
        <PodPage title={albumItem?.title || "专辑"} right="专辑">
            <CollectionHero
                cover={albumItem?.artwork}
                title={albumItem?.title || "未知专辑"}
                sub={`${albumItem?.artist || "未知歌手"} · ${
                    albumItem?.platform || "ALMUSIC"
                } · ${musicList.length} 首`}
                onPlayAll={() => {
                    if (musicList.length) {
                        playAllInPodPlayer(musicList);
                    } else {
                        Toast.warn("还没有可播放的歌曲");
                    }
                }}
            />
            <SectionHead title="曲目" en={`${musicList.length} 首`} />
            {loading && !musicList.length ? <SkeletonRows count={3} /> : null}
            {state === RequestStateCode.ERROR && !musicList.length ? (
                <InlineError
                    text="没能读取专辑曲目。检查网络后重试。"
                    actionLabel="重试"
                    onAction={loadMore}
                />
            ) : null}
            {!loading &&
            !musicList.length &&
            state !== RequestStateCode.ERROR ? (
                    <StateBlock
                        icon="album-outline"
                        title="这张专辑还没有曲目"
                        style={styles.emptyGap}
                    />
                ) : null}
            {musicList.map((item, index) => (
                <TrackRow
                    key={`${item.platform}-${item.id}-${index}`}
                    index={index}
                    cover={item.artwork}
                    title={item.title ?? ""}
                    sub={[item.artist, item.album]
                        .filter(Boolean)
                        .join(" · ")}
                    dur={fmtTime(item.duration)}
                    active={
                        !!current &&
                        current.platform === item.platform &&
                        current.id === item.id
                    }
                    onPress={() => playInPodPlayer(item, musicList)}
                />
            ))}
            {!loading &&
            musicList.length > 0 &&
            (state === RequestStateCode.IDLE ||
                state === RequestStateCode.PARTLY_DONE) ? (
                    <MoreButton onPress={() => loadMore()} />
                ) : null}
        </PodPage>
    );
}

/* ================= 最近播放 ================= */

export function PodHistory() {
    const navigate = useNavigate();
    const list = useMusicHistory();
    const current = useCurrentMusic();

    return (
        <PodPage
            title="最近播放"
            actionLabel="播放全部"
            onAction={() => {
                if (list.length) {
                    playAllInPodPlayer(list);
                } else {
                    Toast.warn("还没有播放记录");
                }
            }}>
            {!list.length ? (
                <StateBlock
                    icon="clock-outline"
                    title="最近还没有播放记录"
                    desc="播放过的歌曲会出现在这里"
                    style={styles.emptyGap}
                />
            ) : null}
            {list.map((item, index) => (
                <TrackRow
                    key={`${item.platform}-${item.id}-${index}`}
                    cover={item.artwork}
                    title={item.title ?? ""}
                    sub={[item.artist, item.album]
                        .filter(Boolean)
                        .join(" · ")}
                    dur={fmtTime(item.duration)}
                    active={
                        !!current &&
                        current.platform === item.platform &&
                        current.id === item.id
                    }
                    onPress={() => playInPodPlayer(item, list)}
                />
            ))}
            {list.length ? (
                <View style={styles.bottomBtns}>
                    <Key
                        tone="pearl"
                        label="清空记录"
                        onPress={() =>
                            showDialog("SimpleDialog", {
                                title: "清空最近播放",
                                content: "确定清空最近播放记录吗？",
                                okText: "清空",
                                onOk: () => musicHistory.clearMusic(),
                            })
                        }
                        style={styles.bottomBtn}
                    />
                    <Key
                        tone="pearl"
                        label="批量编辑"
                        onPress={() =>
                            navigate(ROUTE_PATH.MUSIC_LIST_EDITOR, {
                                musicList: list,
                                musicSheet: {
                                    id: musicHistorySheetId,
                                    title: "最近播放",
                                },
                            })
                        }
                        style={styles.bottomBtn}
                    />
                </View>
            ) : null}
        </PodPage>
    );
}

/* ================= 本地音乐 ================= */

export function PodLocalMusic() {
    const navigate = useNavigate();
    const list = LocalMusicSheet.useMusicList();
    const current = useCurrentMusic();

    const scanLocal = () => {
        navigate(ROUTE_PATH.FILE_SELECTOR, {
            fileType: "folder",
            multi: true,
            actionText: "开始扫描",
            async onAction(selectedFiles) {
                return new Promise(resolve => {
                    showDialog("LoadingDialog", {
                        title: "扫描本地音乐",
                        promise: LocalMusicSheet.importLocal(
                            selectedFiles.map(_ => _.path),
                        ),
                        onResolve(_data, hideDialog) {
                            Toast.success("导入成功");
                            hideDialog();
                            resolve(true);
                        },
                        onCancel(hideDialog) {
                            LocalMusicSheet.cancelImportLocal();
                            hideDialog();
                            resolve(false);
                        },
                    });
                });
            },
        });
    };

    return (
        <PodPage
            title="本地音乐"
            right={list.length ? `${list.length} 首` : undefined}
            actionLabel="扫描"
            onAction={scanLocal}>
            {!list.length ? (
                <StateBlock
                    icon="musical-note"
                    title="本地还没有歌曲"
                    desc="点上方「扫描」选择文件夹导入本机音乐，只在本机读取"
                    actionLabel="扫描"
                    onAction={scanLocal}
                    style={styles.emptyGap}
                />
            ) : null}
            {list.map((item, index) => (
                <TrackRow
                    key={`${item.platform}-${item.id}-${index}`}
                    cover={item.artwork}
                    title={item.title ?? ""}
                    sub={[item.artist, item.album]
                        .filter(Boolean)
                        .join(" · ")}
                    dur={fmtTime(item.duration)}
                    active={
                        !!current &&
                        current.platform === item.platform &&
                        current.id === item.id
                    }
                    onPress={() => playInPodPlayer(item, list)}
                />
            ))}
            {list.length ? (
                <View style={styles.bottomBtns}>
                    <Key
                        tone="pearl"
                        label="批量编辑"
                        onPress={() =>
                            navigate(ROUTE_PATH.MUSIC_LIST_EDITOR, {
                                musicList: list,
                                musicSheet: {
                                    id: localMusicSheetId,
                                },
                            })
                        }
                        style={styles.bottomBtn}
                    />
                    <Key
                        tone="pearl"
                        label="搜索"
                        onPress={() =>
                            navigate(ROUTE_PATH.SEARCH_MUSIC_LIST, {
                                musicList: list,
                            })
                        }
                        style={styles.bottomBtn}
                    />
                </View>
            ) : null}
        </PodPage>
    );
}

/* ================= 下载管理 ================= */

const QUALITY_LABEL: Record<string, string> = {
    low: "低",
    standard: "标准",
    high: "高",
    super: "超高",
    master: "母带",
};

function DownloadRow({ item }: { item: IMusic.IMusicItem }) {
    const task = useDownloadTask(item);
    const status = task?.status;
    const downloading = status === DownloadStatus.Downloading;
    const paused = status === DownloadStatus.Paused;
    const percent =
        downloading && task?.fileSize
            ? Math.min(
                100,
                (100 * (task.downloadedSize ?? 0)) / task.fileSize,
            )
            : 0;

    let statusText = "排队中";
    let danger = false;
    if (status === DownloadStatus.Preparing) {
        statusText = "正在找音源…";
    } else if (status === DownloadStatus.Downloading) {
        statusText = `${sizeFormatter(
            task?.downloadedSize ?? 0,
        )} / ${sizeFormatter(task?.fileSize ?? 0)}`;
    } else if (status === DownloadStatus.Paused) {
        statusText = "已暂停";
    } else if (status === DownloadStatus.Completed) {
        statusText = "已下载 · 本地可离线";
    } else if (status === DownloadStatus.Error) {
        danger = true;
        if (task?.errorReason === DownloadFailReason.NoWritePermission) {
            statusText = "没有写入权限";
        } else if (
            task?.errorReason === DownloadFailReason.FailToFetchSource
        ) {
            statusText = "找不到音源";
        } else if (
            task?.errorReason ===
            DownloadFailReason.NotAllowToDownloadInCellular
        ) {
            statusText = "移动网络已禁止下载";
        } else if (task?.errorReason === DownloadFailReason.NetworkOffline) {
            statusText = "网络离线";
        } else {
            statusText = "下载失败";
        }
    }

    const quality = task?.quality
        ? QUALITY_LABEL[task.quality]
        : undefined;

    return (
        <View style={styles.task}>
            <Cover
                uri={item.artwork}
                size={44}
                radius={10}
                style={styles.taskCover}
            />
            <View style={styles.taskMain}>
                <View style={styles.taskTitleRow}>
                    <Text numberOfLines={1} style={styles.taskTitle}>
                        {item.title ?? ""}
                    </Text>
                    {quality ? <Tag text={quality} /> : null}
                </View>
                <Text
                    numberOfLines={1}
                    style={[
                        styles.taskSub,
                        danger && { color: P.redInk },
                    ]}>
                    {[item.artist, statusText].filter(Boolean).join(" · ")}
                </Text>
                {downloading || paused ? (
                    <View
                        style={[
                            styles.pbar,
                            paused && styles.pbarPaused,
                        ]}>
                        <View
                            style={[
                                styles.pbarFill,
                                { width: `${percent}%` },
                            ]}
                        />
                    </View>
                ) : null}
            </View>
            {downloading ? (
                <Key
                    tone="pearl"
                    size="sm"
                    label="暂停"
                    onPress={() => {
                        downloader.pause(item);
                    }}
                    style={styles.taskBtn}
                />
            ) : paused ? (
                <Key
                    tone="pearl"
                    size="sm"
                    label="继续"
                    onPress={() => {
                        downloader.resume(item);
                    }}
                    style={styles.taskBtn}
                />
            ) : status === DownloadStatus.Error ? (
                <Key
                    tone="pearl"
                    size="sm"
                    label="重试"
                    onPress={() => {
                        const q = task?.quality;
                        downloader.remove(item);
                        downloader.download(item, q);
                    }}
                    style={styles.taskBtn}
                />
            ) : status === DownloadStatus.Pending ||
              status === DownloadStatus.Preparing ? (
                    <IconButton
                        icon="x-mark"
                        size={15}
                        color={P.ink2}
                        accessibilityLabel="移除下载"
                        onPress={() => downloader.remove(item)}
                    />
                ) : null}
        </View>
    );
}

export function PodDownloading() {
    const navigate = useNavigate();
    const queue = useDownloadQueue();
    const localList = LocalMusicSheet.useMusicList();
    const downloadingCount = queue.length;

    return (
        <PodPage
            title="下载管理"
            right={
                downloadingCount ? `${downloadingCount} 个任务` : undefined
            }>
            {!queue.length && !localList.length ? (
                <StateBlock
                    icon="arrow-down-tray"
                    title="暂无下载任务"
                    desc="在歌曲菜单点下载后会出现在这里，离线也能听"
                    actionLabel="去搜索"
                    onAction={() => navigate(ROUTE_PATH.SEARCH_PAGE)}
                    style={styles.emptyGap}
                />
            ) : null}
            {queue.length ? (
                <>
                    <SectionHead
                        title="下载中"
                        en={`${queue.length} 首`}
                    />
                    {queue.map(item => (
                        <DownloadRow
                            key={`${item.platform}.${item.id}`}
                            item={item}
                        />
                    ))}
                </>
            ) : null}
            {localList.length ? (
                <>
                    <SectionHead
                        title="已完成"
                        en={`${localList.length} 首`}
                    />
                    {localList.slice(0, 20).map((item, index) => (
                        <TrackRow
                            key={`${item.platform}-${item.id}-${index}`}
                            cover={item.artwork}
                            title={item.title ?? ""}
                            sub={[item.artist, item.album]
                                .filter(Boolean)
                                .join(" · ")}
                            onPress={() => playInPodPlayer(item, localList)}
                            right={
                                <IconButton
                                    icon="play"
                                    color={P.blue}
                                    accessibilityLabel={`播放 ${item.title ?? ""}`}
                                    onPress={() =>
                                        playInPodPlayer(item, localList)
                                    }
                                />
                            }
                        />
                    ))}
                </>
            ) : null}
        </PodPage>
    );
}


const styles = StyleSheet.create({
    tabs: { marginTop: 12 },
    tabGap: { height: 10 },
    hero: {
        marginHorizontal: 20,
        marginTop: 14,
        padding: 14,
    },
    heroTop: { flexDirection: "row", alignItems: "center", gap: 14 },
    heroTxt: { flex: 1, minWidth: 0 },
    heroTitle: {
        fontSize: 20,
        fontWeight: "700",
        lineHeight: 25,
        color: P.ink,
    },
    heroSub: {
        marginTop: 5,
        fontSize: 11.5,
        fontWeight: "500",
        lineHeight: 17,
        color: P.ink2,
    },
    tagWrap: {
        flexDirection: "row",
        flexWrap: "wrap",
        marginTop: 8,
        marginLeft: -6,
    },
    btns: { flexDirection: "row", marginTop: 14, gap: 10 },
    pbtn: { flex: 1, height: 44 },
    moreWrap: { paddingHorizontal: 20, paddingTop: 14 },
    moreBtn: { height: 40 },
    moreText: { fontSize: 11.5 },
    emptyGap: { marginTop: 10 },
    chartRow: {
        flexDirection: "row",
        alignItems: "center",
        paddingLeft: 20,
        paddingRight: 10,
        paddingVertical: 10,
        minHeight: 64,
        position: "relative",
    },
    chartCover: { marginRight: 10 },
    chartMain: { flex: 1, minWidth: 0 },
    chartT: { fontSize: 15, fontWeight: "600", color: P.ink },
    chartS: {
        marginTop: 3,
        fontSize: 11.5,
        fontWeight: "500",
        color: P.ink2,
    },
    chev: { marginLeft: 4 },
    rowLine: { position: "absolute", right: 14, bottom: 0, height: 1, backgroundColor: P.hairline },
    tagRow: { gap: 8, paddingHorizontal: 20, paddingTop: 14, paddingBottom: 2 },
    chip: {
        height: 32,
        paddingHorizontal: 12,
        borderRadius: 999,
        backgroundColor: "rgba(255,255,255,0.72)",
        borderWidth: 1,
        borderColor: "rgba(86,78,64,0.12)",
        alignItems: "center",
        justifyContent: "center",
    },
    chipOn: { backgroundColor: P.blue, borderColor: P.blue },
    chipText: { fontSize: 12, fontWeight: "600", color: P.ink2 },
    chipTextOn: { color: "#FFFFFF" },
    cards: {
        flexDirection: "row",
        flexWrap: "wrap",
        gap: 12,
        paddingHorizontal: 20,
        paddingTop: 14,
    },
    recCard: { marginBottom: 4 },
    recT: {
        marginTop: 8,
        fontSize: 13.5,
        fontWeight: "600",
        color: P.ink,
    },
    recS: {
        marginTop: 2,
        fontSize: 11,
        fontWeight: "500",
        color: P.ink2,
        marginBottom: 8,
    },
    recBtns: { flexDirection: "row", gap: 8 },
    recBtn: { flex: 1 },
    bottomBtns: {
        flexDirection: "row",
        gap: 10,
        paddingHorizontal: 20,
        paddingTop: 16,
    },
    bottomBtn: { flex: 1, height: 40 },
    task: {
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        paddingHorizontal: 20,
        paddingVertical: 12,
    },
    taskCover: { marginRight: 0 },
    taskMain: { flex: 1, minWidth: 0 },
    taskTitleRow: {
        flexDirection: "row",
        alignItems: "center",
    },
    taskTitle: {
        flexShrink: 1,
        fontSize: 15,
        fontWeight: "600",
        color: P.ink,
    },
    taskSub: {
        marginTop: 3,
        fontSize: 11.5,
        fontWeight: "500",
        color: P.ink2,
    },
    pbar: {
        marginTop: 8,
        height: 4,
        borderRadius: 2,
        backgroundColor: "rgba(25,27,32,0.1)",
        overflow: "hidden",
    },
    pbarPaused: {
        opacity: 0.8,
    },
    pbarFill: {
        height: "100%",
        borderRadius: 2,
        backgroundColor: P.blue,
    },
    taskBtn: {
        minWidth: 56,
    },
});