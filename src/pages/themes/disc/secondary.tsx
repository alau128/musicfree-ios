import React, { useEffect, useMemo, useState } from "react";
import {
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    View,
} from "react-native";
import { useNavigation } from "@react-navigation/native";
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
import {
    ROUTE_PATH,
    useNavigate,
    useParams,
} from "@/core/router";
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
import { D, NARROW_FONT, fmtTime } from "./theme";
import {
    Case,
    Cover,
    Key,
    LibRow,
    PRESSED,
    Screen,
    SectionHead,
    SegTabs,
    SubTop,
    TrackRow,
} from "./components";

export { DiscPluginSheetDetail } from "./sheetDetail";

const isPending = (state?: RequestStateCode) =>
    state === RequestStateCode.PENDING_FIRST_PAGE ||
    state === RequestStateCode.PENDING_REST_PAGE;

function Hint({ text }: { text: string }) {
    return <Text style={styles.hint}>{text}</Text>;
}

function Retry({
    text,
    onPress,
}: {
    text: string;
    onPress: () => void;
}) {
    return (
        <Pressable
            accessibilityRole="button"
            accessibilityLabel={text}
            onPress={onPress}
            style={({ pressed }) => [
                styles.retry,
                pressed && PRESSED,
            ]}>
            <Text style={styles.retryText}>{text}</Text>
        </Pressable>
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
            return;
        }
    } catch {}
    Toast.warn("暂时没有可播曲目，请稍后重试");
}

/* ================= 榜单 ================= */

export function DiscTopList() {
    const navigation = useNavigation<any>();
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
        <Screen contentStyle={styles.page} header={
            <SubTop
                backLabel="◀ 碟架"
                onBack={() => navigation.goBack()}
                title="榜单"
                sub="CHARTS · 网易云精选榜单"
                rightTop="NETEASE"
                rightEm={`${chartCount} 榜`}
            />
        }>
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
            {loading && !groups.length ? (
                <Hint text="正在整理榜单…" />
            ) : null}
            {error && !groups.length ? (
                <Retry
                    text="榜单加载失败 · 点击重试"
                    onPress={() => getTopList(selected)}
                />
            ) : null}
            {!loading && !error && !groups.length ? (
                <Hint text="暂时没有可用榜单，请稍后再试" />
            ) : null}
            {groups.map((group, gi) => (
                <View key={`${group.title ?? "g"}-${gi}`}>
                    <SectionHead
                        title={group.title || "精选榜单"}
                        en={`${group.data?.length ?? 0} 张`}
                    />
                    {(group.data ?? []).map((item, index) => (
                        <View
                            key={`${item.platform}-${item.id}-${index}`}
                            style={styles.card}>
                            <View style={styles.cardTop}>
                                <Case
                                    uri={item.coverImg || item.artwork}
                                    width={96}
                                    height={88}
                                    spine={9}
                                />
                                <View style={styles.cardTxt}>
                                    <Text
                                        numberOfLines={1}
                                        style={styles.cardT}>
                                        {item.title ?? "榜单"}
                                    </Text>
                                    <Text
                                        numberOfLines={2}
                                        style={styles.cardS}>
                                        {item.description ||
                                            `${item.platform || "网易云"} · 今日更新`}
                                    </Text>
                                    <Text style={styles.cardMeta}>
                                        {item.worksNum
                                            ? `${item.worksNum} 首`
                                            : "在线榜单"}
                                    </Text>
                                </View>
                            </View>
                            <View style={styles.cardBtns}>
                                <Key
                                    tone="dark"
                                    label="打开"
                                    onPress={() =>
                                        navigate(
                                            ROUTE_PATH.TOP_LIST_DETAIL,
                                            {
                                                pluginHash: selected,
                                                topList: item,
                                            },
                                        )
                                    }
                                    style={styles.mini}
                                    textStyle={styles.miniText}
                                />
                                <Key
                                    tone="ghost"
                                    label="播放"
                                    onPress={() =>
                                        playTopListDirect(item, selected)
                                    }
                                    style={styles.mini}
                                    textStyle={styles.miniText}
                                />
                            </View>
                        </View>
                    ))}
                </View>
            ))}
        </Screen>
    );
}

export function DiscTopListDetail() {
    const { pluginHash, topList } = useParams<"top-list-detail">();
    const navigation = useNavigation<any>();
    const current = useCurrentMusic();
    const [detail, state, loadMore] = useTopListDetail(
        topList,
        pluginHash,
    );
    const musicList = detail?.musicList ?? [];
    const loading = isPending(state);

    return (
        <Screen contentStyle={styles.page} header={
            <SubTop
                backLabel="◀ 榜单"
                onBack={() => navigation.goBack()}
                title={detail?.title || topList?.title || "榜单详情"}
                sub={`${detail?.platform || "网易云"} · 演示 ${musicList.length} 首`}
                tag="网易云"
            />
        }>
            <View style={styles.hero}>
                <Case
                    uri={
                        (detail as any)?.coverImg ||
                        (detail as any)?.artwork ||
                        topList?.coverImg ||
                        (topList as any)?.artwork
                    }
                    width={118}
                    height={104}
                    spine={10}
                />
                <View style={styles.heroTxt}>
                    <Text style={styles.heroK}>AL·MUSIC · CHART</Text>
                    <Text numberOfLines={2} style={styles.heroTitle}>
                        {detail?.title || topList?.title || "榜单详情"}
                    </Text>
                    <Text numberOfLines={2} style={styles.heroSub}>
                        {detail?.description ||
                            `共 ${musicList.length} 首 · 按名次排列`}
                    </Text>
                </View>
            </View>
            <View style={styles.btns}>
                <Key
                    tone="dark"
                    icon="play"
                    label="播放全部"
                    onPress={() => {
                        if (musicList.length) {
                            TrackPlayer.playWithReplacePlayList(
                                musicList[0],
                                musicList,
                            );
                        }
                    }}
                    style={styles.pbtn}
                    textStyle={styles.pbtnText}
                />
            </View>
            {loading && !musicList.length ? (
                <Hint text="正在读取榜单…" />
            ) : null}
            {state === RequestStateCode.ERROR && !musicList.length ? (
                <Retry
                    text="读取失败 · 点击重试"
                    onPress={() => loadMore()}
                />
            ) : null}
            {musicList.map((item, index) => (
                <TrackRow
                    key={`${item.platform}-${item.id}-${index}`}
                    index={index}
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
                    onPress={() =>
                        TrackPlayer.playWithReplacePlayList(
                            item,
                            musicList,
                        )
                    }
                />
            ))}
            {!loading &&
            musicList.length > 0 &&
            (state === RequestStateCode.IDLE ||
                state === RequestStateCode.PARTLY_DONE) ? (
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="加载更多"
                        onPress={() => loadMore()}
                        style={({ pressed }) => [
                            styles.moreBtn,
                            pressed && PRESSED,
                        ]}>
                        <Text style={styles.moreText}>加载更多</Text>
                    </Pressable>
                ) : null}
        </Screen>
    );
}

/* ================= 推荐歌单 ================= */

export function DiscRecommendSheets() {
    const navigation = useNavigation<any>();
    const navigate = useNavigate();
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
        <Screen contentStyle={styles.page} header={
            <SubTop
                backLabel="◀ 碟架"
                onBack={() => navigation.goBack()}
                title="推荐歌单"
                sub="RECOMMENDED · 网易云推荐"
                rightTop="NETEASE"
                rightEm={`${sheets.length} 张`}
            />
        }>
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
                                    styles.tagChip,
                                    active && styles.tagChipOn,
                                ]}>
                                <Text
                                    style={[
                                        styles.tagText,
                                        active && styles.tagTextOn,
                                    ]}>
                                    {tag.title}
                                </Text>
                            </Pressable>
                        );
                    })}
                </ScrollView>
            ) : null}
            {loading && !sheets.length ? (
                <Hint text="正在整理推荐歌单…" />
            ) : null}
            {!loading && !sheets.length ? (
                <Hint text="暂时没有推荐歌单，请稍后再试" />
            ) : null}
            <View style={styles.cards}>
                {sheets.map((sheet, index) => (
                    <View
                        key={`${sheet.platform}-${sheet.id}-${index}`}
                        style={styles.recCard}>
                        <Case
                            uri={sheet.coverImg || sheet.artwork}
                            width={156}
                            height={146}
                            spine={10}
                        />
                        <Text
                            numberOfLines={1}
                            style={styles.recT}>
                            {sheet.title ?? "推荐歌单"}
                        </Text>
                        <Text numberOfLines={1} style={styles.recS}>
                            {sheet.worksNum ?? 0} 首 ·{" "}
                            {sheet.platform || "线上"}
                        </Text>
                        <View style={styles.recBtns}>
                            <Key
                                tone="dark"
                                label="播放"
                                onPress={() =>
                                    playPluginSheet(sheet, hash)
                                }
                                style={styles.recBtn}
                                textStyle={styles.miniText}
                            />
                            <Key
                                tone="ghost"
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
                                textStyle={styles.miniText}
                            />
                        </View>
                    </View>
                ))}
            </View>
        </Screen>
    );
}

/* ================= 歌手 ================= */

export function DiscArtistDetail() {
    const { artistItem, pluginHash } = useParams<"artist-detail">();
    const navigation = useNavigation<any>();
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
        <Screen contentStyle={styles.page} header={
            <SubTop
                backLabel="◀ 搜索"
                onBack={() => navigation.goBack()}
                title={artistItem?.name || "歌手"}
                sub={`ARTIST · 单曲 ${musicList.length} 首 · 专辑 ${albumList.length} 张`}
                rightTop="ARTIST"
                rightEm="歌手"
            />
        }>
            <View style={styles.hero}>
                <Cover
                    uri={artistItem?.avatar}
                    size={110}
                    style={styles.artistCover}
                />
                <View style={styles.heroTxt}>
                    <Text style={styles.heroK}>
                        ARTIST · {artistItem?.platform || "AL·MUSIC"}
                    </Text>
                    <Text numberOfLines={2} style={styles.heroTitle}>
                        {artistItem?.name || "未知歌手"}
                    </Text>
                    <Text numberOfLines={2} style={styles.heroSub}>
                        {artistItem?.worksNum
                            ? `${artistItem.worksNum} 首作品`
                            : "歌手档案"}
                        {artistItem?.description
                            ? ` · ${artistItem.description}`
                            : ""}
                    </Text>
                </View>
            </View>
            <View style={styles.btns}>
                <Key
                    tone="dark"
                    icon="play"
                    label="播放全部"
                    onPress={() => {
                        if (musicList.length) {
                            TrackPlayer.playWithReplacePlayList(
                                musicList[0],
                                musicList,
                            );
                        } else {
                            Toast.warn("还没有可播放的歌曲");
                        }
                    }}
                    style={styles.pbtn}
                    textStyle={styles.pbtnText}
                />
            </View>
            <SegTabs
                style={styles.tabs}
                value={tab}
                onChange={k => setTab(k as "music" | "album")}
                tabs={[
                    { key: "music", label: `热门歌曲 ${musicList.length}` },
                    { key: "album", label: `专辑 ${albumList.length}` },
                ]}
            />
            {loading && !(tab === "music" ? musicList : albumList).length ? (
                <Hint text="正在读取歌手作品…" />
            ) : null}
            {state === RequestStateCode.ERROR ? (
                <Retry text="读取失败 · 点击重试" onPress={loadMore} />
            ) : null}
            {tab === "music"
                ? musicList.map((item, index) => (
                    <TrackRow
                        key={`${item.platform}-${item.id}-${index}`}
                        index={index}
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
                        onPress={() =>
                            TrackPlayer.playWithReplacePlayList(
                                item,
                                musicList,
                            )
                        }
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
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="加载更多"
                        onPress={loadMore}
                        style={({ pressed }) => [
                            styles.moreBtn,
                            pressed && PRESSED,
                        ]}>
                        <Text style={styles.moreText}>加载更多</Text>
                    </Pressable>
                ) : null}
        </Screen>
    );
}

/* ================= 专辑 ================= */

export function DiscAlbumDetail() {
    const { albumItem: originalAlbumItem } = useParams<"album-detail">();
    const navigation = useNavigation<any>();
    const current = useCurrentMusic();
    const [state, albumItem, musicList, loadMore] =
        useAlbumDetail(originalAlbumItem);
    const loading = isPending(state);

    return (
        <Screen contentStyle={styles.page} header={
            <SubTop
                backLabel="◀ 歌手"
                onBack={() => navigation.goBack()}
                title={albumItem?.title || "专辑"}
                sub={`${albumItem?.artist || "未知歌手"} · ${
                    albumItem?.platform || "AL·MUSIC"
                } · ${musicList.length} 首`}
                rightTop="ALBUM"
                rightEm="专辑"
            />
        }>
            <View style={styles.hero}>
                <Case
                    uri={albumItem?.artwork}
                    width={118}
                    height={104}
                    spine={10}
                />
                <View style={styles.heroTxt}>
                    <Text style={styles.heroK}>AL·MUSIC · ALBUM</Text>
                    <Text numberOfLines={2} style={styles.heroTitle}>
                        {albumItem?.title || "未知专辑"}
                    </Text>
                    <Text numberOfLines={2} style={styles.heroSub}>
                        {albumItem?.artist || "未知歌手"} ·{" "}
                        {albumItem?.platform || "AL·MUSIC"}
                    </Text>
                </View>
            </View>
            <View style={styles.btns}>
                <Key
                    tone="dark"
                    icon="play"
                    label="播放全部"
                    onPress={() => {
                        if (musicList.length) {
                            TrackPlayer.playWithReplacePlayList(
                                musicList[0],
                                musicList,
                            );
                        }
                    }}
                    style={styles.pbtn}
                    textStyle={styles.pbtnText}
                />
            </View>
            {loading && !musicList.length ? (
                <Hint text="正在读取专辑曲目…" />
            ) : null}
            {state === RequestStateCode.ERROR && !musicList.length ? (
                <Retry text="读取失败 · 点击重试" onPress={loadMore} />
            ) : null}
            {!loading && !musicList.length && state !== RequestStateCode.ERROR ? (
                <Hint text="这张专辑还没有曲目" />
            ) : null}
            {musicList.map((item, index) => (
                <TrackRow
                    key={`${item.platform}-${item.id}-${index}`}
                    index={index}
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
                    onPress={() =>
                        TrackPlayer.playWithReplacePlayList(
                            item,
                            musicList,
                        )
                    }
                />
            ))}
            {!loading &&
            musicList.length > 0 &&
            (state === RequestStateCode.IDLE ||
                state === RequestStateCode.PARTLY_DONE) ? (
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="加载更多"
                        onPress={() => loadMore()}
                        style={({ pressed }) => [
                            styles.moreBtn,
                            pressed && PRESSED,
                        ]}>
                        <Text style={styles.moreText}>加载更多</Text>
                    </Pressable>
                ) : null}
        </Screen>
    );
}

/* ================= 最近播放 ================= */

export function DiscHistory() {
    const navigation = useNavigation<any>();
    const navigate = useNavigate();
    const list = useMusicHistory();
    const current = useCurrentMusic();

    return (
        <Screen contentStyle={styles.page} header={
            <SubTop
                backLabel="◀ 资料库"
                onBack={() => navigation.goBack()}
                title="最近播放"
                sub={`HISTORY · 最近 ${list.length} 首`}
                actionLabel="播放全部"
                onAction={() => {
                    if (list.length) {
                        TrackPlayer.playWithReplacePlayList(
                            list[0],
                            list,
                        );
                    } else {
                        Toast.warn("还没有播放记录");
                    }
                }}
            />
        }>
            {!list.length ? <Hint text="最近还没有播放记录" /> : null}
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
                    onPress={() =>
                        TrackPlayer.playWithReplacePlayList(item, list)
                    }
                />
            ))}
            {list.length ? (
                <View style={styles.btns}>
                    <Key
                        tone="ghost"
                        label="清空记录"
                        onPress={() =>
                            showDialog("SimpleDialog", {
                                title: "清空最近播放",
                                content: "确定清空最近播放记录吗？",
                                okText: "清空",
                                onOk: () => musicHistory.clearMusic(),
                            })
                        }
                        style={styles.pbtn}
                        textStyle={styles.pbtnText}
                    />
                    <Key
                        tone="ghost"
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
                        style={styles.pbtn}
                        textStyle={styles.pbtnText}
                    />
                </View>
            ) : null}
        </Screen>
    );
}

/* ================= 本地音乐 ================= */

export function DiscLocalMusic() {
    const navigation = useNavigation<any>();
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
        <Screen contentStyle={styles.page} header={
            <SubTop
                backLabel="◀ 资料库"
                onBack={() => navigation.goBack()}
                title="本地音乐"
                sub={`LOCAL FILES · ${list.length} 首 · 离线可播`}
                actionLabel="扫描"
                onAction={scanLocal}
            />
        }>
            {!list.length ? (
                <Hint text="本地还没有歌曲，点右上角「扫描」导入本机音乐" />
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
                    onPress={() =>
                        TrackPlayer.playWithReplacePlayList(item, list)
                    }
                />
            ))}
            {list.length ? (
                <View style={styles.btns}>
                    <Key
                        tone="ghost"
                        label="批量编辑"
                        onPress={() =>
                            navigate(ROUTE_PATH.MUSIC_LIST_EDITOR, {
                                musicList: list,
                                musicSheet: {
                                    id: localMusicSheetId,
                                },
                            })
                        }
                        style={styles.pbtn}
                        textStyle={styles.pbtnText}
                    />
                    <Key
                        tone="ghost"
                        label="搜索"
                        onPress={() =>
                            navigate(ROUTE_PATH.SEARCH_MUSIC_LIST, {
                                musicList: list,
                            })
                        }
                        style={styles.pbtn}
                        textStyle={styles.pbtnText}
                    />
                </View>
            ) : null}
        </Screen>
    );
}

/* ================= 下载管理 ================= */

function DownloadRow({ item }: { item: IMusic.IMusicItem }) {
    const task = useDownloadTask(item);
    const status = task?.status;
    const downloading = status === DownloadStatus.Downloading;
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

    const removable = !(
        status === DownloadStatus.Preparing ||
        status === DownloadStatus.Downloading ||
        status === DownloadStatus.Completed
    );

    return (
        <View style={styles.dlRow}>
            <View style={styles.dlTop}>
                <Cover uri={item.artwork} size={46} style={styles.dlCover} />
                <View style={styles.dlMain}>
                    <Text numberOfLines={1} style={styles.dlTitle}>
                        {item.title ?? ""}
                    </Text>
                    <Text
                        numberOfLines={1}
                        style={[
                            styles.dlSub,
                            danger && { color: D.orangeDeep },
                        ]}>
                        {task?.status === DownloadStatus.Downloading
                            ? `${item.artist || "未知歌手"} · 下载中`
                            : statusText}
                    </Text>
                </View>
                {removable ? (
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="移除下载"
                        onPress={() => downloader.remove(item)}
                        style={({ pressed }) => [
                            styles.dlRemove,
                            pressed && PRESSED,
                        ]}>
                        <Icon name="x-mark" size={13} color={D.ink2} />
                    </Pressable>
                ) : null}
            </View>
            {downloading ? (
                <View style={styles.dlBar}>
                    <View
                        style={[
                            styles.dlBarFill,
                            { width: `${percent}%` },
                        ]}
                    />
                </View>
            ) : null}
        </View>
    );
}

export function DiscDownloading() {
    const navigation = useNavigation<any>();
    const queue = useDownloadQueue();

    return (
        <Screen contentStyle={styles.page} header={
            <SubTop
                backLabel="◀ 资料库"
                onBack={() => navigation.goBack()}
                title="下载管理"
                sub="DOWNLOADING · 缓存与离线"
                rightTop="320K · FLAC"
                rightEm="OFFLINE"
            />
        }>
            {!queue.length ? (
                <Hint text="下载队列是空的 · 在歌曲菜单点下载后会出现在这里" />
            ) : null}
            {queue.map(item => (
                <DownloadRow
                    key={`${item.platform}.${item.id}`}
                    item={item}
                />
            ))}
        </Screen>
    );
}

const styles = StyleSheet.create({
    page: { paddingBottom: 28 },
    tabs: { marginTop: 12 },
    hint: {
        textAlign: "center",
        paddingHorizontal: 24,
        paddingVertical: 34,
        fontSize: 12,
        color: D.ink2,
        lineHeight: 20,
    },
    retry: {
        marginHorizontal: 16,
        marginTop: 12,
        paddingVertical: 10,
        borderRadius: 10,
        borderWidth: 1,
        borderColor: D.lineStrong,
        backgroundColor: "rgba(255,255,255,0.42)",
    },
    retryText: {
        textAlign: "center",
        fontSize: 12,
        fontWeight: "700",
        color: D.orangeDeep,
    },
    hero: {
        flexDirection: "row",
        alignItems: "center",
        marginHorizontal: 16,
        marginTop: 14,
        padding: 12,
        borderRadius: 11,
        backgroundColor: "rgba(255,255,255,0.36)",
        borderWidth: 1,
        borderColor: "rgba(255,255,255,0.7)",
    },
    heroTxt: { flex: 1, minWidth: 0, marginLeft: 16 },
    heroK: {
        fontFamily: NARROW_FONT,
        fontSize: 8.5,
        fontWeight: "700",
        letterSpacing: 1.1,
        color: D.orangeDeep,
        marginBottom: 5,
    },
    heroTitle: {
        fontSize: 21,
        fontWeight: "700",
        color: D.ink,
        lineHeight: 27,
    },
    heroSub: {
        fontSize: 11,
        color: D.ink2,
        marginTop: 5,
        lineHeight: 16,
    },
    btns: {
        flexDirection: "row",
        flexWrap: "wrap",
        marginHorizontal: 16,
        marginTop: 12,
        gap: 8,
    },
    pbtn: { height: 44, paddingHorizontal: 4 },
    pbtnText: {
        fontSize: 12,
        fontWeight: "700",
        letterSpacing: 0.5,
        paddingHorizontal: 8,
    },
    moreBtn: {
        marginHorizontal: 16,
        marginTop: 12,
        height: 40,
        borderRadius: 10,
        borderWidth: 1,
        borderColor: "rgba(20,28,34,0.22)",
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: "rgba(255,255,255,0.3)",
    },
    moreText: {
        fontSize: 11.5,
        fontWeight: "700",
        color: D.ink,
        letterSpacing: 0.6,
    },

    /* charts */
    card: {
        marginHorizontal: 16,
        marginBottom: 10,
        padding: 10,
        borderRadius: 11,
        backgroundColor: "rgba(255,255,255,0.4)",
        borderWidth: 1,
        borderColor: "rgba(255,255,255,0.7)",
    },
    cardTop: {
        flexDirection: "row",
        alignItems: "center",
    },
    cardTxt: { flex: 1, minWidth: 0, marginLeft: 14 },
    cardT: {
        fontSize: 16,
        fontWeight: "700",
        color: D.ink,
    },
    cardS: {
        fontSize: 10.5,
        color: D.ink2,
        marginTop: 3,
        lineHeight: 15,
    },
    cardMeta: {
        fontFamily: NARROW_FONT,
        fontSize: 9,
        letterSpacing: 0.8,
        color: D.orangeDeep,
        marginTop: 5,
        fontWeight: "700",
    },
    cardBtns: {
        flexDirection: "row",
        gap: 8,
        marginTop: 9,
    },
    mini: { flex: 1, height: 32 },
    miniText: {
        fontSize: 10.5,
        fontWeight: "700",
        letterSpacing: 0.5,
    },

    /* recommend */
    tagRow: {
        paddingHorizontal: 16,
        paddingTop: 12,
        gap: 7,
    },
    tagChip: {
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 999,
        backgroundColor: "rgba(255,255,255,0.45)",
        borderWidth: 1,
        borderColor: "rgba(255,255,255,0.75)",
    },
    tagChipOn: {
        backgroundColor: D.keyLo,
        borderColor: D.keyLo,
    },
    tagText: {
        fontSize: 11.5,
        fontWeight: "600",
        color: D.ink,
    },
    tagTextOn: { color: D.lcdText },
    cards: {
        flexDirection: "row",
        flexWrap: "wrap",
        justifyContent: "space-between",
        paddingHorizontal: 16,
        paddingTop: 12,
    },
    recCard: {
        width: 170,
        marginBottom: 14,
        padding: 7,
        borderRadius: 11,
        backgroundColor: "rgba(255,255,255,0.4)",
        borderWidth: 1,
        borderColor: "rgba(255,255,255,0.7)",
    },
    recT: {
        fontSize: 13.5,
        fontWeight: "700",
        color: D.ink,
        marginTop: 7,
    },
    recS: {
        fontSize: 10,
        color: D.ink2,
        marginTop: 2,
    },
    recBtns: {
        flexDirection: "row",
        gap: 6,
        marginTop: 8,
    },
    recBtn: { flex: 1, height: 32 },

    artistCover: {
        borderRadius: 55,
        borderWidth: 1,
        borderColor: "rgba(255,255,255,0.7)",
    },

    /* download */
    dlRow: {
        marginHorizontal: 16,
        marginTop: 10,
        padding: 12,
        borderRadius: 10,
        backgroundColor: "rgba(255,255,255,0.4)",
        borderWidth: 1,
        borderColor: "rgba(255,255,255,0.7)",
    },
    dlTop: {
        flexDirection: "row",
        alignItems: "center",
    },
    dlCover: { marginRight: 12 },
    dlMain: { flex: 1, minWidth: 0 },
    dlTitle: {
        fontSize: 14,
        fontWeight: "600",
        color: D.ink,
    },
    dlSub: {
        fontSize: 10.5,
        color: D.ink2,
        marginTop: 2,
    },
    dlRemove: {
        width: 30,
        height: 30,
        borderRadius: 15,
        alignItems: "center",
        justifyContent: "center",
    },
    dlBar: {
        height: 6,
        borderRadius: 3,
        backgroundColor: "rgba(18,26,31,0.22)",
        marginTop: 10,
        overflow: "hidden",
    },
    dlBarFill: {
        height: "100%",
        borderRadius: 3,
        backgroundColor: "#3FB7DA",
    },
});