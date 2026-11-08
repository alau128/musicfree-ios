import React, { useEffect, useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { FlashList } from "@shopify/flash-list";
import { useNavigation } from "@react-navigation/native";
import { useAtomValue, useSetAtom } from "jotai";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Icon from "@/components/base/icon";
import { showDialog } from "@/components/dialogs/useDialog";
import PluginManager from "@/core/pluginManager";
import LocalMusicSheet from "@/core/localMusicSheet";
import { ROUTE_PATH, useNavigate, useParams } from "@/core/router";
import { RequestStateCode, localMusicSheetId } from "@/constants/commonConst";
import TrackPlayer, { useCurrentMusic } from "@/core/trackPlayer";
import downloader, {
    DownloadFailReason,
    DownloadStatus,
    useDownloadQueue,
    useDownloadTask,
} from "@/core/downloader";
import Toast from "@/utils/toast";
import { sizeFormatter } from "@/utils/fileUtils";
import useGetTopList from "@/pages/topList/hooks/useGetTopList";
import { pluginsTopListAtom } from "@/pages/topList/store/atoms";
import useRecommendListTags from "@/pages/recommendSheets/hooks/useRecommendListTags";
import useRecommendSheets from "@/pages/recommendSheets/hooks/useRecommendSheets";
import useQueryArtist from "@/pages/artistDetail/hooks/useQuery";
import {
    initQueryResult,
    queryResultAtom,
} from "@/pages/artistDetail/store/atoms";
import {
    C,
    Cover,
    Header,
    PRESSED,
    Screen,
    SectionHead,
    SongRow,
} from "./components";

function PluginPills({
    items,
    selected,
    onSelect,
}: {
    items: Array<{ key: string; title: string }>;
    selected: string;
    onSelect: (key: string) => void;
}) {
    return (
        <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.pills}>
            {items.map(item => {
                const active = selected === item.key;
                return (
                    <Pressable
                        key={item.key}
                        accessibilityRole="button"
                        accessibilityState={{ selected: active }}
                        onPress={() => onSelect(item.key)}
                        style={({ pressed }) => [
                            styles.pill,
                            active && styles.pillOn,
                            pressed && PRESSED,
                        ]}>
                        <Text
                            style={[
                                styles.pillText,
                                active && styles.pillTextOn,
                            ]}>
                            {item.title}
                        </Text>
                    </Pressable>
                );
            })}
        </ScrollView>
    );
}

function EmptyCard({ title, sub }: { title: string; sub: string }) {
    return (
        <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>{title}</Text>
            <Text style={styles.emptySub}>{sub}</Text>
        </View>
    );
}

export function CupertinoTopList() {
    const navigation = useNavigation<any>();
    const plugins = useMemo(
        () =>
            PluginManager.getSortedPluginsWithAbility("getTopLists").map(
                plugin => ({ key: plugin.hash, title: plugin.name }),
            ),
        [],
    );
    const [selected, setSelected] = useState(plugins[0]?.key ?? "");
    const getTopList = useGetTopList();
    const all = useAtomValue(pluginsTopListAtom);
    const navigate = useNavigate();
    const result = all[selected];
    const groups = result?.data ?? [];
    const loading =
        !result ||
        result.state === RequestStateCode.PENDING_FIRST_PAGE ||
        result.state === RequestStateCode.PENDING_REST_PAGE;

    useEffect(() => {
        if (selected) {
            getTopList(selected);
        }
    }, [selected]);

    return (
        <Screen contentStyle={styles.page}>
            <Header
                kicker="RECORDS · CHARTS"
                title="榜单"
                leading="arrow-left"
                onLeading={() => navigation.goBack()}
            />
            <PluginPills
                items={plugins}
                selected={selected}
                onSelect={setSelected}
            />
            {!plugins.length ? (
                <EmptyCard
                    title="还没有榜单插件"
                    sub="到设置里启用支持榜单的插件。"
                />
            ) : loading && !groups.length ? (
                <Text style={styles.loading}>正在载入榜单…</Text>
            ) : !groups.length ? (
                <EmptyCard
                    title="榜单暂时为空"
                    sub="稍后再回来看看。"
                />
            ) : (
                groups.map((group, index) => (
                    <View key={`${group.title ?? "g"}-${index}`}>
                        <SectionHead
                            title={group.title || "店内榜单"}
                            action={`${group.data.length} 张`}
                        />
                        <ScrollView
                            horizontal
                            showsHorizontalScrollIndicator={false}
                            contentContainerStyle={styles.rail}>
                            {group.data.map((item, rank) => (
                                <Pressable
                                    key={`${item.platform}-${item.id}`}
                                    accessibilityRole="button"
                                    accessibilityLabel={item.title}
                                    onPress={() =>
                                        navigate(
                                            ROUTE_PATH.TOP_LIST_DETAIL,
                                            {
                                                pluginHash: selected,
                                                topList: item,
                                            },
                                        )
                                    }
                                    style={({ pressed }) => [
                                        styles.chartCard,
                                        pressed && PRESSED,
                                    ]}>
                                    <View style={styles.chartWrap}>
                                        <Cover
                                            uri={
                                                item.coverImg ||
                                                item.artwork
                                            }
                                            size={118}
                                            radius={16}
                                        />
                                        <Text style={styles.rank}>
                                            {`${rank + 1}`.padStart(2, "0")}
                                        </Text>
                                        {item.worksNum ? (
                                            <Text style={styles.count}>
                                                {item.worksNum} 首
                                            </Text>
                                        ) : null}
                                    </View>
                                    <Text
                                        numberOfLines={1}
                                        style={styles.cardTitle}>
                                        {item.title}
                                    </Text>
                                    <Text
                                        numberOfLines={1}
                                        style={styles.cardSub}>
                                        {item.description || "图表"}
                                    </Text>
                                </Pressable>
                            ))}
                        </ScrollView>
                    </View>
                ))
            )}
        </Screen>
    );
}

function CupertinoSheetGrid({ hash }: { hash: string }) {
    const tags = useRecommendListTags(hash);
    const defaultTag: ICommon.IUnique = useMemo(
        () => ({ id: "", title: "全部" }),
        [],
    );
    const [tag, setTag] = useState<ICommon.IUnique>(defaultTag);
    const [query, sheets, status] = useRecommendSheets(hash, tag);
    const navigate = useNavigate();
    const loading =
        status === RequestStateCode.PENDING_FIRST_PAGE ||
        status === RequestStateCode.PENDING_REST_PAGE;
    const chips = [defaultTag, ...(tags?.pinned ?? [])];

    return (
        <>
            <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.pills}>
                {chips.map(item => {
                    const active = item.id === tag.id;
                    return (
                        <Pressable
                            key={`tag-${item.id}`}
                            accessibilityRole="button"
                            accessibilityState={{ selected: active }}
                            onPress={() =>
                                setTag({ id: item.id, title: item.title })
                            }
                            style={({ pressed }) => [
                                styles.tag,
                                active && styles.tagOn,
                                pressed && PRESSED,
                            ]}>
                            <Text
                                style={[
                                    styles.tagText,
                                    active && styles.tagTextOn,
                                ]}>
                                {item.title}
                            </Text>
                        </Pressable>
                    );
                })}
            </ScrollView>
            <View style={styles.grid}>
                {sheets.map((sheet, index) => (
                    <Pressable
                        key={`${sheet.platform}-${sheet.id}-${index}`}
                        accessibilityRole="button"
                        accessibilityLabel={sheet.title}
                        onPress={() =>
                            navigate(ROUTE_PATH.PLUGIN_SHEET_DETAIL, {
                                pluginHash: hash,
                                sheetInfo: sheet,
                            })
                        }
                        style={({ pressed }) => [
                            styles.gridCard,
                            pressed && PRESSED,
                        ]}>
                        <View style={styles.gridCoverWrap}>
                            <Cover
                                uri={sheet.coverImg || sheet.artwork}
                                size={160}
                                radius={16}
                                style={styles.gridCover}
                            />
                        </View>
                        <Text numberOfLines={1} style={styles.gridTitle}>
                            {sheet.title}
                        </Text>
                        <Text numberOfLines={1} style={styles.gridSub}>
                            {sheet.worksNum ?? 0} 首 · {sheet.platform}
                        </Text>
                    </Pressable>
                ))}
            </View>
            {!sheets.length && loading ? (
                <Text style={styles.loading}>正在载入歌单…</Text>
            ) : null}
            {!sheets.length && !loading ? (
                <EmptyCard title="这里还没有歌单" sub="换一个分类试试。" />
            ) : null}
            {sheets.length ? (
                <View style={styles.moreWrap}>
                    {loading ? (
                        <Text style={styles.loading}>载入中…</Text>
                    ) : status === RequestStateCode.FINISHED ? (
                        <Text style={styles.footNote}>已经到底了</Text>
                    ) : (
                        <Pressable
                            accessibilityRole="button"
                            accessibilityLabel="加载更多"
                            onPress={() => query()}
                            style={({ pressed }) => [
                                styles.more,
                                pressed && PRESSED,
                            ]}>
                            <Text style={styles.moreText}>加载更多</Text>
                        </Pressable>
                    )}
                </View>
            ) : null}
        </>
    );
}

export function CupertinoRecommendSheets() {
    const navigation = useNavigation<any>();
    const plugins = useMemo(
        () =>
            PluginManager.getSortedPluginsWithAbility(
                "getRecommendSheetsByTag",
            ).map(plugin => ({ key: plugin.hash, title: plugin.name })),
        [],
    );
    const [selected, setSelected] = useState(plugins[0]?.key ?? "");

    return (
        <Screen contentStyle={styles.page}>
            <Header
                kicker="RECORDS · STAFF PICKS"
                title="推荐歌单"
                leading="arrow-left"
                onLeading={() => navigation.goBack()}
            />
            <PluginPills
                items={plugins}
                selected={selected}
                onSelect={setSelected}
            />
            {selected ? (
                <CupertinoSheetGrid key={selected} hash={selected} />
            ) : (
                <EmptyCard
                    title="还没有歌单插件"
                    sub="到设置里启用支持推荐歌单的插件。"
                />
            )}
        </Screen>
    );
}

export function CupertinoArtistDetail() {
    const { artistItem, pluginHash } = useParams<"artist-detail">();
    const navigation = useNavigation<any>();
    const current = useCurrentMusic();
    const result = useAtomValue(queryResultAtom);
    const setResult = useSetAtom(queryResultAtom);
    const queryArtist = useQueryArtist(pluginHash);
    const [tab, setTab] = useState<"music" | "album">("music");
    const music = result.music.data ?? [];
    const albums = result.album.data ?? [];
    const list: any[] = tab === "music" ? music : albums;
    const state = result[tab].state;
    const loading =
        state === RequestStateCode.PENDING_FIRST_PAGE ||
        state === RequestStateCode.PENDING_REST_PAGE;

    useEffect(() => {
        if (!result[tab].state) {
            queryArtist(artistItem, 1, tab);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [tab]);

    useEffect(() => () => setResult(initQueryResult), [setResult]);

    const header = (
        <View>
            <Header
                kicker={`ARTIST · ${artistItem?.platform || "RECORDS"}`}
                title="歌手"
                leading="arrow-left"
                onLeading={() => navigation.goBack()}
            />
            <View style={styles.hero}>
                <Cover
                    uri={artistItem?.avatar}
                    size={104}
                    radius={22}
                />
                <View style={styles.heroCopy}>
                    <Text numberOfLines={2} style={styles.heroName}>
                        {artistItem?.name || "未知歌手"}
                    </Text>
                    <Text style={styles.heroSub}>
                        {artistItem?.worksNum
                            ? `${artistItem.worksNum} 首作品`
                            : "歌手档案"}
                        {artistItem?.fans
                            ? ` · ${artistItem.fans} 粉丝`
                            : ""}
                    </Text>
                    <Text style={styles.heroTag}>
                        {artistItem?.platform || "LOCAL"}
                    </Text>
                </View>
            </View>
            {artistItem?.description ? (
                <View style={styles.bio}>
                    <Text style={styles.bioTitle}>简介</Text>
                    <Text numberOfLines={4} style={styles.bioText}>
                        {artistItem.description}
                    </Text>
                </View>
            ) : null}
            <View style={styles.actions}>
                {tab === "music" ? (
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="播放全部"
                        onPress={() => {
                            if (music.length) {
                                TrackPlayer.playWithReplacePlayList(
                                    music[0],
                                    music,
                                );
                            }
                        }}
                        style={({ pressed }) => [
                            styles.primaryBtn,
                            pressed && PRESSED,
                        ]}>
                        <Icon name="play" size={12} color="#FFFFFF" />
                        <Text style={styles.primaryText}>播放全部</Text>
                    </Pressable>
                ) : null}
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="批量编辑"
                    onPress={() =>
                        navigation.navigate(ROUTE_PATH.MUSIC_LIST_EDITOR, {
                            musicList: music,
                            musicSheet: {
                                title: artistItem?.name || "歌手作品",
                            },
                        })
                    }
                    style={({ pressed }) => [
                        styles.ghostBtn,
                        pressed && PRESSED,
                    ]}>
                    <Text style={styles.ghostText}>批量编辑</Text>
                </Pressable>
            </View>
            <View style={styles.segment}>
                {(
                    [
                        { key: "music", label: `单曲 ${music.length}` },
                        { key: "album", label: `专辑 ${albums.length}` },
                    ] as const
                ).map(item => {
                    const active = tab === item.key;
                    return (
                        <Pressable
                            key={item.key}
                            accessibilityRole="button"
                            accessibilityState={{ selected: active }}
                            onPress={() => setTab(item.key)}
                            style={[
                                styles.segmentItem,
                                active && styles.segmentOn,
                            ]}>
                            <Text
                                style={[
                                    styles.segmentText,
                                    active && styles.segmentTextOn,
                                ]}>
                                {item.label}
                            </Text>
                        </Pressable>
                    );
                })}
            </View>
            {loading && !list.length ? (
                <Text style={styles.loading}>正在载入…</Text>
            ) : null}
        </View>
    );

    return (
        <Screen scroll={false} contentStyle={styles.listContent}>
            <FlashList
                data={list}
                keyExtractor={(item: any, index: number) =>
                    `${item.platform}-${item.id}-${index}`
                }
                estimatedItemSize={56}
                ListHeaderComponent={header}
                onEndReached={() => {
                    if (
                        state === RequestStateCode.IDLE ||
                        state === RequestStateCode.PARTLY_DONE
                    ) {
                        queryArtist(artistItem, undefined, tab);
                    }
                }}
                onEndReachedThreshold={0.4}
                contentContainerStyle={styles.flashPad}
                renderItem={({ item }) => {
                    if (tab === "album") {
                        const album = item as IAlbum.IAlbumItemBase;
                        return (
                            <Pressable
                                accessibilityRole="button"
                                accessibilityLabel={album.title}
                                onPress={() =>
                                    navigation.navigate(
                                        ROUTE_PATH.ALBUM_DETAIL,
                                        { albumItem: album } as any,
                                    )
                                }
                                style={({ pressed }) => [
                                    styles.albumRow,
                                    pressed && PRESSED,
                                ]}>
                                <Cover
                                    uri={album.artwork}
                                    size={52}
                                    radius={14}
                                />
                                <View style={styles.rowCopy}>
                                    <Text
                                        numberOfLines={1}
                                        style={styles.rowTitle}>
                                        {album.title}
                                    </Text>
                                    <Text
                                        numberOfLines={1}
                                        style={styles.rowSub}>
                                        {album.artist || "未知歌手"}
                                        {album.date
                                            ? ` · ${album.date}`
                                            : ""}
                                    </Text>
                                </View>
                                <Text style={styles.chevron}>›</Text>
                            </Pressable>
                        );
                    }
                    const musicItem = item as IMusic.IMusicItem;
                    return (
                        <SongRow
                            item={musicItem}
                            current={
                                current?.platform ===
                                    musicItem.platform &&
                                current?.id === musicItem.id
                            }
                            onPress={() =>
                                TrackPlayer.playWithReplacePlayList(
                                    musicItem,
                                    music,
                                )
                            }
                        />
                    );
                }}
                ListEmptyComponent={
                    !loading ? (
                        <EmptyCard
                            title={
                                tab === "music"
                                    ? "还没有单曲"
                                    : "还没有专辑"
                            }
                            sub="换一个歌手看看。"
                        />
                    ) : null
                }
                ListFooterComponent={
                    <View style={styles.footer}>
                        {loading && list.length ? (
                            <Text style={styles.loading}>正在载入…</Text>
                        ) : null}
                        <Text style={styles.footNote}>
                            共 {music.length} 首单曲 · {albums.length} 张专辑
                        </Text>
                    </View>
                }
            />
        </Screen>
    );
}

export function CupertinoLocalMusic() {
    const list = LocalMusicSheet.useMusicList();
    const navigation = useNavigation<any>();
    const navigate = useNavigate();

    const scan = () => {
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
                        onResolve(data, hideDialog) {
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

    const header = (
        <View>
            <Header
                kicker="LIBRARY · LOCAL"
                title="本地音乐"
                leading="arrow-left"
                onLeading={() => navigation.goBack()}
            />
            <View style={styles.summary}>
                <View style={styles.summaryCopy}>
                    <Text style={styles.summaryKicker}>
                        ON THIS DEVICE
                    </Text>
                    <Text style={styles.summaryTitle}>
                        {list.length} 首
                    </Text>
                    <Text style={styles.summarySub}>
                        只读取本机文件 · 不联网
                    </Text>
                </View>
                <Text style={styles.summaryStamp}>AL</Text>
            </View>
            <View style={styles.actions}>
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="扫描本地"
                    onPress={scan}
                    style={({ pressed }) => [
                        styles.primaryBtn,
                        pressed && PRESSED,
                    ]}>
                    <Icon name="plus" size={12} color="#FFFFFF" />
                    <Text style={styles.primaryText}>扫描本地</Text>
                </Pressable>
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="批量编辑"
                    onPress={() =>
                        navigate(ROUTE_PATH.MUSIC_LIST_EDITOR, {
                            musicList: list,
                            musicSheet: { id: localMusicSheetId },
                        })
                    }
                    style={({ pressed }) => [
                        styles.ghostBtn,
                        pressed && PRESSED,
                    ]}>
                    <Text style={styles.ghostText}>批量编辑</Text>
                </Pressable>
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="搜索"
                    onPress={() =>
                        navigate(ROUTE_PATH.SEARCH_MUSIC_LIST, {
                            musicList: list,
                        })
                    }
                    style={({ pressed }) => [
                        styles.ghostBtn,
                        pressed && PRESSED,
                    ]}>
                    <Text style={styles.ghostText}>搜索</Text>
                </Pressable>
            </View>
            <SectionHead title="全部曲目" action={`${list.length} 首`} />
        </View>
    );

    return (
        <Screen scroll={false} contentStyle={styles.listContent}>
            <FlashList
                data={list}
                keyExtractor={(item: IMusic.IMusicItem, index: number) =>
                    `${item.platform}-${item.id}-${index}`
                }
                estimatedItemSize={56}
                ListHeaderComponent={header}
                contentContainerStyle={styles.flashPad}
                renderItem={({ item }) => (
                    <SongRow
                        item={item}
                        onPress={() =>
                            TrackPlayer.playWithReplacePlayList(item, list)
                        }
                    />
                )}
                ListEmptyComponent={
                    <EmptyCard
                        title="还没有本地音乐"
                        sub="点「扫描本地」选择一个文件夹。"
                    />
                }
            />
        </Screen>
    );
}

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
    let text = "等待中";
    if (status === DownloadStatus.Preparing) {
        text = "准备音源…";
    } else if (status === DownloadStatus.Downloading) {
        text = `${sizeFormatter(task?.downloadedSize ?? 0)} / ${sizeFormatter(
            task?.fileSize ?? 0,
        )}`;
    } else if (status === DownloadStatus.Completed) {
        text = "已下载";
    } else if (status === DownloadStatus.Error) {
        text =
            task?.errorReason === DownloadFailReason.FailToFetchSource
                ? "找不到音源"
                : task?.errorReason === DownloadFailReason.NoWritePermission
                    ? "没有写入权限"
                    : "下载失败";
    }

    return (
        <View style={styles.downloadRow}>
            <Cover uri={item.artwork} size={46} radius={12} />
            <View style={styles.rowCopy}>
                <Text numberOfLines={1} style={styles.rowTitle}>
                    {item.title}
                </Text>
                <Text numberOfLines={1} style={styles.rowSub}>
                    {item.artist || "未知歌手"}
                </Text>
                {downloading ? (
                    <View style={styles.progress}>
                        <View
                            style={[
                                styles.progressFill,
                                { width: `${percent}%` },
                            ]}
                        />
                    </View>
                ) : null}
            </View>
            <View style={styles.downloadRight}>
                <Text
                    style={[
                        styles.downloadStatus,
                        status === DownloadStatus.Error &&
                            styles.downloadError,
                    ]}>
                    {text}
                </Text>
                {status === DownloadStatus.Pending ||
                status === DownloadStatus.Error ||
                !status ? (
                        <Pressable
                            accessibilityRole="button"
                            accessibilityLabel="移除"
                            onPress={() => downloader.remove(item)}
                            style={({ pressed }) => pressed && PRESSED}>
                            <Text style={styles.remove}>移除</Text>
                        </Pressable>
                    ) : null}
            </View>
        </View>
    );
}

export function CupertinoDownloading() {
    const navigation = useNavigation<any>();
    const queue = useDownloadQueue();
    const insets = useSafeAreaInsets();

    return (
        <Screen scroll={false} contentStyle={styles.listContent}>
            <FlashList
                data={queue}
                keyExtractor={(item: IMusic.IMusicItem) =>
                    `${item.platform}.${item.id}`
                }
                estimatedItemSize={70}
                contentContainerStyle={{
                    ...styles.flashPad,
                    paddingBottom: 60 + insets.bottom,
                }}
                ListHeaderComponent={
                    <View>
                        <Header
                            kicker="LIBRARY · DOWNLOADS"
                            title="正在下载"
                            leading="arrow-left"
                            onLeading={() => navigation.goBack()}
                        />
                        <SectionHead
                            title="下载队列"
                            action={`${queue.length} 个`}
                        />
                    </View>
                }
                renderItem={({ item }) => <DownloadRow item={item} />}
                ListEmptyComponent={
                    <EmptyCard
                        title="没有正在下载的歌曲"
                        sub="在歌曲菜单里选择下载即可加入队列。"
                    />
                }
            />
        </Screen>
    );
}

const styles = StyleSheet.create({
    page: { paddingBottom: 48 },
    listContent: { paddingHorizontal: 0, paddingTop: 0 },
    flashPad: { paddingHorizontal: 20, paddingBottom: 40 },
    pills: { gap: 8, paddingBottom: 12 },
    pill: {
        height: 32,
        paddingHorizontal: 13,
        borderRadius: 999,
        backgroundColor: C.card,
        borderWidth: 1,
        borderColor: C.line,
        justifyContent: "center",
    },
    pillOn: { backgroundColor: C.ink, borderColor: C.ink },
    pillText: { color: C.muted, fontSize: 11, fontWeight: "600" },
    pillTextOn: { color: "#FFFFFF" },
    rail: { paddingBottom: 6 },
    chartCard: { width: 118, marginRight: 14 },
    chartWrap: { width: 118, height: 118, position: "relative" },
    rank: {
        position: "absolute",
        left: 6,
        top: 6,
        minWidth: 26,
        height: 22,
        borderRadius: 11,
        paddingHorizontal: 6,
        backgroundColor: "rgba(255,255,255,0.92)",
        color: C.accent,
        fontSize: 10,
        fontWeight: "800",
        textAlign: "center",
        lineHeight: 22,
        overflow: "hidden",
    },
    count: {
        position: "absolute",
        right: 6,
        bottom: 6,
        paddingHorizontal: 7,
        paddingVertical: 3,
        borderRadius: 9,
        backgroundColor: "rgba(17,17,19,0.62)",
        color: "#FFFFFF",
        fontSize: 8.5,
        fontWeight: "600",
    },
    cardTitle: {
        marginTop: 8,
        color: C.ink,
        fontSize: 11.5,
        fontWeight: "600",
    },
    cardSub: { marginTop: 2, color: C.faint, fontSize: 9.5 },
    grid: {
        flexDirection: "row",
        flexWrap: "wrap",
        justifyContent: "space-between",
        rowGap: 16,
        paddingTop: 4,
    },
    gridCard: { width: "48%" },
    gridCoverWrap: { width: "100%", aspectRatio: 1 },
    gridCover: { width: "100%", height: "100%" },
    gridTitle: {
        marginTop: 7,
        color: C.ink,
        fontSize: 11.5,
        fontWeight: "600",
    },
    gridSub: { marginTop: 2, color: C.faint, fontSize: 9 },
    tag: {
        height: 29,
        paddingHorizontal: 11,
        borderRadius: 15,
        backgroundColor: C.card,
        borderWidth: 1,
        borderColor: C.line,
        justifyContent: "center",
    },
    tagOn: { backgroundColor: C.accentSoft, borderColor: C.accentSoft },
    tagText: { color: C.muted, fontSize: 10 },
    tagTextOn: { color: C.accent, fontWeight: "700" },
    hero: {
        flexDirection: "row",
        alignItems: "center",
        gap: 14,
        padding: 14,
        borderRadius: 20,
        backgroundColor: C.card,
        borderWidth: 1,
        borderColor: C.line,
    },
    heroCopy: { flex: 1, minWidth: 0 },
    heroName: {
        color: C.ink,
        fontSize: 24,
        lineHeight: 28,
        fontWeight: "700",
        letterSpacing: -1,
    },
    heroSub: { marginTop: 4, color: C.muted, fontSize: 10.5 },
    heroTag: {
        alignSelf: "flex-start",
        marginTop: 6,
        paddingHorizontal: 7,
        paddingVertical: 3,
        borderRadius: 7,
        backgroundColor: C.accentSoft,
        color: C.accent,
        fontSize: 8,
        fontWeight: "700",
    },
    bio: {
        marginTop: 10,
        padding: 12,
        borderRadius: 16,
        backgroundColor: C.card2,
    },
    bioTitle: {
        color: C.accent,
        fontSize: 8,
        fontWeight: "700",
        letterSpacing: 1,
    },
    bioText: {
        marginTop: 4,
        color: C.muted,
        fontSize: 10.5,
        lineHeight: 16,
    },
    actions: { flexDirection: "row", gap: 8, marginTop: 10 },
    primaryBtn: {
        flex: 1,
        height: 40,
        borderRadius: 20,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 6,
        backgroundColor: C.accent,
    },
    primaryText: { color: "#FFFFFF", fontSize: 11.5, fontWeight: "700" },
    ghostBtn: {
        flex: 1,
        height: 40,
        borderRadius: 20,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: C.card,
        borderWidth: 1,
        borderColor: C.line,
    },
    ghostText: { color: C.ink, fontSize: 11.5, fontWeight: "600" },
    segment: {
        marginTop: 12,
        flexDirection: "row",
        padding: 3,
        borderRadius: 12,
        backgroundColor: "rgba(28,28,30,0.06)",
    },
    segmentItem: {
        flex: 1,
        height: 32,
        borderRadius: 9,
        alignItems: "center",
        justifyContent: "center",
    },
    segmentOn: {
        backgroundColor: C.card,
        shadowColor: "#6E5B45",
        shadowOpacity: 0.12,
        shadowRadius: 6,
        shadowOffset: { width: 0, height: 2 },
        elevation: 2,
    },
    segmentText: { color: C.muted, fontSize: 10.5, fontWeight: "600" },
    segmentTextOn: { color: C.ink },
    albumRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: 11,
        minHeight: 62,
        paddingVertical: 5,
    },
    rowCopy: { flex: 1, minWidth: 0 },
    rowTitle: { color: C.ink, fontSize: 12.5, fontWeight: "600" },
    rowSub: { marginTop: 3, color: C.faint, fontSize: 10 },
    chevron: { color: C.faint, fontSize: 20, marginRight: 2 },
    loading: {
        paddingVertical: 16,
        textAlign: "center",
        color: C.faint,
        fontSize: 10.5,
    },
    emptyCard: {
        marginTop: 14,
        padding: 20,
        borderRadius: 18,
        alignItems: "center",
        backgroundColor: C.card,
        borderWidth: 1,
        borderColor: C.line,
    },
    emptyTitle: {
        color: C.ink,
        fontSize: 14,
        fontWeight: "700",
    },
    emptySub: {
        marginTop: 5,
        color: C.faint,
        fontSize: 10.5,
        textAlign: "center",
    },
    moreWrap: { alignItems: "center", marginTop: 14 },
    more: {
        height: 38,
        paddingHorizontal: 22,
        borderRadius: 19,
        backgroundColor: C.card,
        borderWidth: 1,
        borderColor: C.line,
        justifyContent: "center",
    },
    moreText: { color: C.ink, fontSize: 11, fontWeight: "600" },
    footNote: { color: C.faint, fontSize: 9.5, textAlign: "center" },
    footer: { paddingVertical: 16 },
    summary: {
        flexDirection: "row",
        alignItems: "center",
        padding: 16,
        borderRadius: 20,
        backgroundColor: C.card,
        borderWidth: 1,
        borderColor: C.line,
    },
    summaryCopy: { flex: 1 },
    summaryKicker: {
        color: C.accent,
        fontSize: 8.5,
        fontWeight: "700",
        letterSpacing: 1.2,
    },
    summaryTitle: {
        marginTop: 4,
        color: C.ink,
        fontSize: 30,
        fontWeight: "700",
        letterSpacing: -1.2,
    },
    summarySub: { marginTop: 2, color: C.faint, fontSize: 10 },
    summaryStamp: {
        width: 48,
        height: 48,
        borderRadius: 24,
        backgroundColor: C.accentSoft,
        color: C.accent,
        fontSize: 15,
        fontWeight: "800",
        textAlign: "center",
        lineHeight: 48,
        overflow: "hidden",
    },
    downloadRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: 11,
        minHeight: 64,
        paddingVertical: 7,
    },
    downloadRight: { alignItems: "flex-end", maxWidth: "40%" },
    downloadStatus: {
        color: C.muted,
        fontSize: 9.5,
        fontVariant: ["tabular-nums"],
    },
    downloadError: { color: C.danger },
    remove: { marginTop: 5, color: C.accent, fontSize: 9.5 },
    progress: {
        marginTop: 5,
        height: 3,
        borderRadius: 2,
        backgroundColor: "rgba(242,109,53,0.16)",
        overflow: "hidden",
    },
    progressFill: {
        height: "100%",
        borderRadius: 2,
        backgroundColor: C.accent,
    },
});