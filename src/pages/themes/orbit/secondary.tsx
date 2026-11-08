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
    Cover,
    O,
    OrbitHeader,
    PRESSED,
    Screen,
    SectionLabel,
    SequenceRow,
} from "./components";

function Pills({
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

function GlassEmpty({ title, sub }: { title: string; sub: string }) {
    return (
        <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>{title}</Text>
            <Text style={styles.emptySub}>{sub}</Text>
        </View>
    );
}

export function OrbitTopList() {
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
            <OrbitHeader
                kicker="ORBIT · IN-STORE CHARTS"
                title="榜单信号"
                right={<Text style={styles.headerRight}>ALL</Text>}
                onBack={() => navigation.goBack()}
            />
            <Pills
                items={plugins}
                selected={selected}
                onSelect={setSelected}
            />
            {!plugins.length ? (
                <GlassEmpty
                    title="没有可用的榜单信号"
                    sub="启用一个支持榜单的插件。"
                />
            ) : loading && !groups.length ? (
                <Text style={styles.loading}>正在接收信号…</Text>
            ) : !groups.length ? (
                <GlassEmpty
                    title="榜单暂时静默"
                    sub="稍后再扫描一次。"
                />
            ) : (
                groups.map((group, index) => (
                    <View key={`${group.title ?? "g"}-${index}`}>
                        <View style={styles.sectionRow}>
                            <SectionLabel>
                                {group.title || "ORBIT CHARTS"}
                            </SectionLabel>
                            <Text style={styles.sectionCount}>
                                {group.data.length} 张
                            </Text>
                        </View>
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
                                            size={112}
                                            radius={12}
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
                                        {item.description || "SIGNAL"}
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

function OrbitSheetGrid({ hash }: { hash: string }) {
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
                                radius={12}
                                style={styles.fill}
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
                <Text style={styles.loading}>正在接收歌单…</Text>
            ) : null}
            {!sheets.length && !loading ? (
                <GlassEmpty title="这片轨道上没有歌单" sub="换一个分类。" />
            ) : null}
            {sheets.length ? (
                <View style={styles.moreWrap}>
                    {loading ? (
                        <Text style={styles.loading}>载入中…</Text>
                    ) : status === RequestStateCode.FINISHED ? (
                        <Text style={styles.footNote}>轨道尽头</Text>
                    ) : (
                        <Pressable
                            accessibilityRole="button"
                            accessibilityLabel="加载更多"
                            onPress={() => query()}
                            style={({ pressed }) => [
                                styles.more,
                                pressed && PRESSED,
                            ]}>
                            <Text style={styles.moreText}>继续扫描</Text>
                        </Pressable>
                    )}
                </View>
            ) : null}
        </>
    );
}

export function OrbitRecommendSheets() {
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
            <OrbitHeader
                kicker="ORBIT · DISCOVERY"
                title="推荐歌单"
                onBack={() => navigation.goBack()}
            />
            <Pills
                items={plugins}
                selected={selected}
                onSelect={setSelected}
            />
            {selected ? (
                <OrbitSheetGrid key={selected} hash={selected} />
            ) : (
                <GlassEmpty
                    title="没有可用的歌单信号"
                    sub="启用一个支持推荐歌单的插件。"
                />
            )}
        </Screen>
    );
}

export function OrbitArtistDetail() {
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
            <OrbitHeader
                kicker={`ORBIT · ARTIST · ${artistItem?.platform || "LOCAL"}`}
                title="歌手档案"
                onBack={() => navigation.goBack()}
            />
            <View style={styles.hero}>
                <View style={styles.heroArt}>
                    <View style={styles.heroGlow} />
                    <Cover uri={artistItem?.avatar} size={92} radius={46} />
                </View>
                <View style={styles.heroCopy}>
                    <Text numberOfLines={2} style={styles.heroName}>
                        {artistItem?.name || "未知歌手"}
                    </Text>
                    <Text style={styles.heroSub}>
                        {artistItem?.worksNum
                            ? `${artistItem.worksNum} 首作品`
                            : "歌手"}
                        {artistItem?.fans
                            ? ` · ${artistItem.fans} 粉丝`
                            : ""}
                    </Text>
                    <Text style={styles.heroTag}>
                        {artistItem?.platform || "ORBIT"}
                    </Text>
                </View>
            </View>
            {artistItem?.description ? (
                <View style={styles.bio}>
                    <SectionLabel>SIGNAL ARCHIVE</SectionLabel>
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
                        <Icon name="play" size={12} color={O.white} />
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
                    <Text style={styles.ghostText}>编辑</Text>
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
            <View style={styles.listLabel}>
                <SectionLabel>
                    {tab === "music" ? "ORBIT SEQUENCE" : "ALBUM ARCHIVE"}
                </SectionLabel>
                <Text style={styles.sectionCount}>{list.length}</Text>
            </View>
        </View>
    );

    return (
        <Screen scroll={false} contentStyle={styles.listContent}>
            <FlashList
                data={list}
                keyExtractor={(item: any, index: number) =>
                    `${item.platform}-${item.id}-${index}`
                }
                estimatedItemSize={44}
                ListHeaderComponent={header}
                contentContainerStyle={styles.flashPad}
                onEndReached={() => {
                    if (
                        state === RequestStateCode.IDLE ||
                        state === RequestStateCode.PARTLY_DONE
                    ) {
                        queryArtist(artistItem, undefined, tab);
                    }
                }}
                onEndReachedThreshold={0.4}
                renderItem={({ item, index }) => {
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
                                    size={42}
                                    radius={8}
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
                        <SequenceRow
                            index={`${index + 1}`.padStart(2, "0")}
                            title={musicItem.title}
                            subtitle={musicItem.artist}
                            artwork={musicItem.artwork}
                            duration={musicItem.duration}
                            active={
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
                        <GlassEmpty
                            title="没有信号"
                            sub={
                                tab === "music"
                                    ? "这位歌手还没有单曲。"
                                    : "这位歌手还没有专辑。"
                            }
                        />
                    ) : null
                }
                ListFooterComponent={
                    <View style={styles.footer}>
                        {loading && list.length ? (
                            <Text style={styles.loading}>正在接收…</Text>
                        ) : null}
                        <Text style={styles.footNote}>
                            {music.length} TRACKS · {albums.length} ALBUMS
                        </Text>
                    </View>
                }
            />
        </Screen>
    );
}

export function OrbitLocalMusic() {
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
            <OrbitHeader
                kicker="ORBIT · LOCAL ARCHIVE"
                title="本地音乐"
                onBack={() => navigation.goBack()}
            />
            <View style={styles.summary}>
                <View style={styles.summaryItem}>
                    <Text style={styles.summaryLabel}>TRACKS</Text>
                    <Text style={styles.summaryValue}>{list.length}</Text>
                </View>
                <View style={styles.summaryItem}>
                    <Text style={styles.summaryLabel}>NETWORK</Text>
                    <Text style={styles.summaryValue}>0</Text>
                </View>
                <View style={styles.summaryItem}>
                    <Text style={styles.summaryLabel}>SOURCE</Text>
                    <Text style={styles.summaryValue}>LOCAL</Text>
                </View>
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
                    <Icon name="plus" size={12} color={O.white} />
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
                    <Text style={styles.ghostText}>编辑</Text>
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
            <View style={styles.listLabel}>
                <SectionLabel>LOCAL SEQUENCE</SectionLabel>
                <Text style={styles.sectionCount}>{list.length}</Text>
            </View>
        </View>
    );

    return (
        <Screen scroll={false} contentStyle={styles.listContent}>
            <FlashList
                data={list}
                keyExtractor={(item: IMusic.IMusicItem, index: number) =>
                    `${item.platform}-${item.id}-${index}`
                }
                estimatedItemSize={44}
                ListHeaderComponent={header}
                contentContainerStyle={styles.flashPad}
                renderItem={({ item, index }) => (
                    <SequenceRow
                        index={`${index + 1}`.padStart(2, "0")}
                        title={item.title}
                        subtitle={item.artist}
                        artwork={item.artwork}
                        duration={item.duration}
                        onPress={() =>
                            TrackPlayer.playWithReplacePlayList(item, list)
                        }
                    />
                )}
                ListEmptyComponent={
                    <GlassEmpty
                        title="本地轨道是空的"
                        sub="点「扫描本地」接入本机音乐。"
                    />
                }
            />
        </Screen>
    );
}

function OrbitDownloadRow({ item }: { item: IMusic.IMusicItem }) {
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
    let text = "QUEUED";
    if (status === DownloadStatus.Preparing) {
        text = "RESOLVING…";
    } else if (status === DownloadStatus.Downloading) {
        text = `${sizeFormatter(task?.downloadedSize ?? 0)} / ${sizeFormatter(
            task?.fileSize ?? 0,
        )}`;
    } else if (status === DownloadStatus.Completed) {
        text = "COMPLETED";
    } else if (status === DownloadStatus.Error) {
        text =
            task?.errorReason === DownloadFailReason.FailToFetchSource
                ? "NO SOURCE"
                : "FAILED";
    }

    return (
        <View style={styles.downloadRow}>
            <Cover uri={item.artwork} size={40} radius={8} />
            <View style={styles.rowCopy}>
                <Text numberOfLines={1} style={styles.rowTitle}>
                    {item.title}
                </Text>
                <Text numberOfLines={1} style={styles.rowSub}>
                    {item.artist || "UNKNOWN"}
                </Text>
                {downloading ? (
                    <View style={styles.progressTrack}>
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
                            styles.errorText,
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
                            <Text style={styles.remove}>REMOVE</Text>
                        </Pressable>
                    ) : null}
            </View>
        </View>
    );
}

export function OrbitDownloading() {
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
                estimatedItemSize={58}
                contentContainerStyle={{
                    ...styles.flashPad,
                    paddingBottom: 60 + insets.bottom,
                }}
                ListHeaderComponent={
                    <View>
                        <OrbitHeader
                            kicker="ORBIT · DOWNLOAD QUEUE"
                            title="传输队列"
                            onBack={() => navigation.goBack()}
                        />
                        <View style={styles.listLabel}>
                            <SectionLabel>INCOMING</SectionLabel>
                            <Text style={styles.sectionCount}>
                                {queue.length}
                            </Text>
                        </View>
                    </View>
                }
                renderItem={({ item }) => <OrbitDownloadRow item={item} />}
                ListEmptyComponent={
                    <GlassEmpty
                        title="队列为空"
                        sub="在歌曲菜单中下载后会出现在这里。"
                    />
                }
            />
        </Screen>
    );
}

const styles = StyleSheet.create({
    page: { paddingBottom: 48 },
    listContent: { paddingHorizontal: 0, paddingTop: 0 },
    flashPad: { paddingHorizontal: 16, paddingBottom: 32 },
    headerRight: {
        color: O.text3,
        fontSize: 6.5,
        fontFamily: "monospace",
        letterSpacing: 0.8,
    },
    pills: { gap: 6, paddingBottom: 12, paddingTop: 4 },
    pill: {
        height: 30,
        paddingHorizontal: 12,
        borderRadius: 15,
        borderWidth: 1,
        borderColor: O.line,
        backgroundColor: O.glass,
        justifyContent: "center",
    },
    pillOn: {
        borderColor: O.accent,
        backgroundColor: "rgba(255,69,58,0.16)",
    },
    pillText: { color: O.text2, fontSize: 9.5, fontWeight: "600" },
    pillTextOn: { color: O.accent2 },
    sectionRow: {
        marginTop: 14,
        marginBottom: 8,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
    },
    sectionCount: {
        color: O.text3,
        fontSize: 6.5,
        fontFamily: "monospace",
    },
    rail: { paddingBottom: 4 },
    chartCard: { width: 112, marginRight: 12 },
    chartWrap: { width: 112, height: 112, position: "relative" },
    rank: {
        position: "absolute",
        left: 5,
        top: 5,
        minWidth: 22,
        height: 19,
        borderRadius: 9,
        paddingHorizontal: 5,
        backgroundColor: "rgba(8,8,12,0.82)",
        borderWidth: 1,
        borderColor: O.lineStrong,
        color: O.accent2,
        fontSize: 8,
        fontWeight: "700",
        fontFamily: "monospace",
        textAlign: "center",
        lineHeight: 18,
        overflow: "hidden",
    },
    count: {
        position: "absolute",
        right: 5,
        bottom: 5,
        paddingHorizontal: 6,
        paddingVertical: 2,
        borderRadius: 7,
        backgroundColor: "rgba(8,8,12,0.82)",
        color: O.text2,
        fontSize: 7,
        fontFamily: "monospace",
    },
    cardTitle: {
        marginTop: 7,
        color: O.text,
        fontSize: 9.5,
        fontWeight: "600",
    },
    cardSub: { marginTop: 2, color: O.text3, fontSize: 7.5 },
    grid: {
        flexDirection: "row",
        flexWrap: "wrap",
        justifyContent: "space-between",
        rowGap: 14,
        paddingTop: 4,
    },
    gridCard: { width: "48%" },
    gridCoverWrap: { width: "100%", aspectRatio: 1 },
    fill: { width: "100%", height: "100%" },
    gridTitle: {
        marginTop: 7,
        color: O.text,
        fontSize: 9.5,
        fontWeight: "600",
    },
    gridSub: { marginTop: 2, color: O.text3, fontSize: 7.5 },
    tag: {
        height: 27,
        paddingHorizontal: 10,
        borderRadius: 14,
        borderWidth: 1,
        borderColor: O.line,
        backgroundColor: O.glass,
        justifyContent: "center",
    },
    tagOn: {
        borderColor: O.violet,
        backgroundColor: "rgba(191,90,242,0.16)",
    },
    tagText: { color: O.text2, fontSize: 8.5 },
    tagTextOn: { color: O.ai, fontWeight: "700" },
    hero: {
        flexDirection: "row",
        alignItems: "center",
        gap: 14,
        padding: 14,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: O.lineStrong,
        backgroundColor: O.panelStrong,
    },
    heroArt: { position: "relative" },
    heroGlow: {
        position: "absolute",
        left: -8,
        right: -8,
        top: -8,
        bottom: -8,
        borderRadius: 54,
        backgroundColor: "rgba(191,90,242,0.22)",
    },
    heroCopy: { flex: 1, minWidth: 0 },
    heroName: {
        color: O.text,
        fontSize: 22,
        lineHeight: 26,
        fontWeight: "700",
        letterSpacing: -0.8,
    },
    heroSub: { marginTop: 4, color: O.text2, fontSize: 9 },
    heroTag: {
        alignSelf: "flex-start",
        marginTop: 6,
        paddingHorizontal: 7,
        paddingVertical: 3,
        borderRadius: 7,
        borderWidth: 1,
        borderColor: O.lineStrong,
        color: O.ai,
        fontSize: 7,
        fontFamily: "monospace",
    },
    bio: {
        marginTop: 10,
        padding: 12,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: O.line,
        backgroundColor: O.panel,
    },
    bioText: {
        marginTop: 6,
        color: O.text2,
        fontSize: 9.5,
        lineHeight: 15,
    },
    actions: { flexDirection: "row", gap: 8, marginTop: 10 },
    primaryBtn: {
        flex: 1,
        height: 38,
        borderRadius: 19,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 6,
        backgroundColor: O.accent,
    },
    primaryText: { color: O.white, fontSize: 10, fontWeight: "700" },
    ghostBtn: {
        flex: 1,
        height: 38,
        borderRadius: 19,
        alignItems: "center",
        justifyContent: "center",
        borderWidth: 1,
        borderColor: O.lineStrong,
        backgroundColor: O.glass,
    },
    ghostText: { color: O.text, fontSize: 10, fontWeight: "600" },
    segment: {
        marginTop: 12,
        flexDirection: "row",
        gap: 5,
    },
    segmentItem: {
        flex: 1,
        height: 32,
        borderRadius: 9,
        alignItems: "center",
        justifyContent: "center",
        borderWidth: 1,
        borderColor: O.line,
        backgroundColor: O.glass,
    },
    segmentOn: {
        borderColor: O.accent,
        backgroundColor: "rgba(255,69,58,0.14)",
    },
    segmentText: { color: O.text2, fontSize: 9.5, fontWeight: "600" },
    segmentTextOn: { color: O.accent2 },
    listLabel: {
        marginTop: 14,
        marginBottom: 6,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
    },
    albumRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
        minHeight: 54,
        paddingVertical: 5,
        borderBottomWidth: StyleSheet.hairlineWidth,
        borderBottomColor: O.line,
    },
    rowCopy: { flex: 1, minWidth: 0 },
    rowTitle: { color: O.text, fontSize: 9.5, fontWeight: "600" },
    rowSub: { marginTop: 2, color: O.text3, fontSize: 8 },
    chevron: { color: O.text3, fontSize: 17 },
    loading: {
        paddingVertical: 16,
        textAlign: "center",
        color: O.text3,
        fontSize: 8.5,
        letterSpacing: 0.6,
    },
    emptyCard: {
        marginTop: 12,
        padding: 20,
        borderRadius: 14,
        alignItems: "center",
        borderWidth: 1,
        borderColor: O.line,
        backgroundColor: O.panel,
    },
    emptyTitle: { color: O.text, fontSize: 13, fontWeight: "700" },
    emptySub: {
        marginTop: 5,
        color: O.text3,
        fontSize: 9,
        textAlign: "center",
    },
    moreWrap: { alignItems: "center", marginTop: 14 },
    more: {
        height: 36,
        paddingHorizontal: 20,
        borderRadius: 18,
        borderWidth: 1,
        borderColor: O.lineStrong,
        backgroundColor: O.glass,
        justifyContent: "center",
    },
    moreText: { color: O.text, fontSize: 9.5, fontWeight: "600" },
    footNote: {
        color: O.text3,
        fontSize: 7.5,
        textAlign: "center",
        fontFamily: "monospace",
        letterSpacing: 0.6,
    },
    footer: { paddingVertical: 16 },
    summary: {
        flexDirection: "row",
        borderRadius: 12,
        borderWidth: 1,
        borderColor: O.line,
        backgroundColor: O.panel,
    },
    summaryItem: {
        flex: 1,
        alignItems: "center",
        paddingVertical: 12,
        borderRightWidth: StyleSheet.hairlineWidth,
        borderRightColor: O.line,
    },
    summaryLabel: {
        color: O.text3,
        fontSize: 6,
        fontFamily: "monospace",
        letterSpacing: 1,
    },
    summaryValue: {
        marginTop: 4,
        color: O.ai,
        fontSize: 13,
        fontFamily: "monospace",
        fontWeight: "700",
    },
    downloadRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
        minHeight: 58,
        paddingVertical: 6,
        borderBottomWidth: StyleSheet.hairlineWidth,
        borderBottomColor: O.line,
    },
    downloadRight: { alignItems: "flex-end", maxWidth: "42%" },
    downloadStatus: {
        color: O.text2,
        fontSize: 7.5,
        fontFamily: "monospace",
    },
    errorText: { color: O.accent2 },
    remove: {
        marginTop: 4,
        color: O.accent2,
        fontSize: 7,
        fontFamily: "monospace",
        letterSpacing: 0.5,
    },
    progressTrack: {
        marginTop: 4,
        height: 2,
        backgroundColor: "rgba(255,69,58,0.16)",
    },
    progressFill: { height: "100%", backgroundColor: O.accent },
});