import React, { useEffect, useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { FlashList } from "@shopify/flash-list";
import { useNavigation } from "@react-navigation/native";
import { useAtomValue, useSetAtom } from "jotai";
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
    CineCover,
    Cover,
    Marquee,
    P,
    PRESSED,
    Page,
    PaperCard,
    SectionHead,
    formatDuration,
} from "./components";

function Tabs({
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

function Notice({ title, sub }: { title: string; sub: string }) {
    return (
        <PaperCard style={styles.notice}>
            <Text style={styles.noticeTitle}>{title}</Text>
            <Text style={styles.noticeSub}>{sub}</Text>
        </PaperCard>
    );
}

export function PalaceTopList() {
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
        <Page
            marquee={
                <Marquee
                    kicker="AL · 店内榜单"
                    title="店内榜单"
                    right="全部榜单"
                    onBack={() => navigation.goBack()}
                />
            }>
            <Tabs
                items={plugins}
                selected={selected}
                onSelect={setSelected}
            />
            {!plugins.length ? (
                <Notice
                    title="今晚没有排片"
                    sub="启用一个支持榜单的插件。"
                />
            ) : loading && !groups.length ? (
                <Text style={styles.loading}>正在排片…</Text>
            ) : !groups.length ? (
                <Notice
                    title="榜单暂时空场"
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
                                        styles.poster,
                                        pressed && PRESSED,
                                    ]}>
                                    <View style={styles.posterFrame}>
                                        <CineCover
                                            uri={
                                                item.coverImg ||
                                                item.artwork
                                            }
                                            size={116}
                                            radius={0}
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
                                        style={styles.posterTitle}>
                                        {item.title}
                                    </Text>
                                    <Text
                                        numberOfLines={1}
                                        style={styles.posterSub}>
                                        {item.description || "AL"}
                                    </Text>
                                </Pressable>
                            ))}
                        </ScrollView>
                    </View>
                ))
            )}
        </Page>
    );
}

function PalaceSheetGrid({ hash }: { hash: string }) {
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
                        <View style={styles.gridFrame}>
                            <CineCover
                                uri={sheet.coverImg || sheet.artwork}
                                size={160}
                                radius={0}
                                style={styles.fill}
                            />
                        </View>
                        <View style={styles.gridLabel}>
                            <Text
                                numberOfLines={1}
                                style={styles.gridTitle}>
                                {sheet.title}
                            </Text>
                            <Text
                                numberOfLines={1}
                                style={styles.gridSub}>
                                {sheet.worksNum ?? 0} 首 · {sheet.platform}
                            </Text>
                        </View>
                    </Pressable>
                ))}
            </View>
            {!sheets.length && loading ? (
                <Text style={styles.loading}>正在排片…</Text>
            ) : null}
            {!sheets.length && !loading ? (
                <Notice
                    title="片架上没有歌单"
                    sub="换一个分类，或稍后再来。"
                />
            ) : null}
            {sheets.length ? (
                <View style={styles.moreWrap}>
                    {loading ? (
                        <Text style={styles.loading}>载入中…</Text>
                    ) : status === RequestStateCode.FINISHED ? (
                        <Text style={styles.footNote}>片架到底了</Text>
                    ) : (
                        <Pressable
                            accessibilityRole="button"
                            accessibilityLabel="加载更多"
                            onPress={() => query()}
                            style={({ pressed }) => [
                                styles.more,
                                pressed && PRESSED,
                            ]}>
                            <Text style={styles.moreText}>继续排片</Text>
                        </Pressable>
                    )}
                </View>
            ) : null}
        </>
    );
}

export function PalaceRecommendSheets() {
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
        <Page
            marquee={
                <Marquee
                    kicker="AL · 首映推荐"
                    title="推荐歌单"
                    right="日推"
                    onBack={() => navigation.goBack()}
                />
            }>
            <Tabs
                items={plugins}
                selected={selected}
                onSelect={setSelected}
            />
            {selected ? (
                <PalaceSheetGrid key={selected} hash={selected} />
            ) : (
                <Notice
                    title="今晚没有歌单"
                    sub="启用一个支持推荐歌单的插件。"
                />
            )}
        </Page>
    );
}

export function PalaceArtistDetail() {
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
            <View style={styles.hero}>
                <CineCover
                    uri={artistItem?.avatar}
                    size={96}
                    radius={0}
                />
                <View style={styles.heroCopy}>
                    <Text style={styles.heroKicker}>
                        {artistItem?.platform || "AL"} · 艺人
                    </Text>
                    <Text numberOfLines={2} style={styles.heroName}>
                        {artistItem?.name || "未知歌手"}
                    </Text>
                    <Text style={styles.heroSub}>
                        {artistItem?.worksNum
                            ? `${artistItem.worksNum} 首作品`
                            : "演员档案"}
                        {artistItem?.fans
                            ? ` · ${artistItem.fans} 位观众`
                            : ""}
                    </Text>
                </View>
            </View>
            {artistItem?.description ? (
                <PaperCard style={styles.bio}>
                    <Text style={styles.bioTitle}>放映员手记</Text>
                    <Text numberOfLines={4} style={styles.bioText}>
                        {artistItem.description}
                    </Text>
                </PaperCard>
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
                        <Icon name="play" size={11} color={P.onAmber} />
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
            <SectionHead
                title={tab === "music" ? "节目册" : "影片档案"}
                action={`${list.length}`}
            />
        </View>
    );

    return (
        <Page
            scroll={false}
            marquee={
                <Marquee
                    kicker="AL · 艺人档案"
                    title="演员档案"
                    right="资料库"
                    onBack={() => navigation.goBack()}
                />
            }>
            <FlashList
                data={list}
                keyExtractor={(item: any, index: number) =>
                    `${item.platform}-${item.id}-${index}`
                }
                estimatedItemSize={40}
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
                                <CineCover
                                    uri={album.artwork}
                                    size={40}
                                    radius={0}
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
                    const active =
                        current?.platform === musicItem.platform &&
                        current?.id === musicItem.id;
                    return (
                        <Pressable
                            accessibilityRole="button"
                            accessibilityLabel={musicItem.title}
                            onPress={() =>
                                TrackPlayer.playWithReplacePlayList(
                                    musicItem,
                                    music,
                                )
                            }
                            style={({ pressed }) => [
                                styles.trackRow,
                                pressed && PRESSED,
                            ]}>
                            <Text style={styles.trackNo}>
                                {`${index + 1}`.padStart(2, "0")}
                            </Text>
                            <Cover
                                uri={musicItem.artwork}
                                size={30}
                                radius={0}
                            />
                            <View style={styles.rowCopy}>
                                <Text
                                    numberOfLines={1}
                                    style={[
                                        styles.rowTitle,
                                        active && styles.rowTitleOn,
                                    ]}>
                                    {musicItem.title}
                                </Text>
                                <Text
                                    numberOfLines={1}
                                    style={styles.rowSub}>
                                    {musicItem.artist}
                                </Text>
                            </View>
                            <Text style={styles.duration}>
                                {formatDuration(musicItem.duration)}
                            </Text>
                        </Pressable>
                    );
                }}
                ListEmptyComponent={
                    !loading ? (
                        <Notice
                            title="档案柜是空的"
                            sub="这位艺人还没有可播放的曲目。"
                        />
                    ) : null
                }
                ListFooterComponent={
                    <View style={styles.footer}>
                        {loading && list.length ? (
                            <Text style={styles.loading}>正在取片…</Text>
                        ) : null}
                        <Text style={styles.footNote}>
                            {music.length} 首单曲 · {albums.length} 张专辑
                        </Text>
                    </View>
                }
            />
        </Page>
    );
}

export function PalaceLocalMusic() {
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
            <PaperCard style={styles.summary}>
                <View style={styles.summaryCopy}>
                    <Text style={styles.heroKicker}>LOCAL 资料库</Text>
                    <Text style={styles.summaryTitle}>{list.length} 首</Text>
                    <Text style={styles.heroSub}>
                        只读取本机文件 · 不联网
                    </Text>
                </View>
                <Text style={styles.stamp}>AL</Text>
            </PaperCard>
            <View style={styles.actions}>
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="扫描本地"
                    onPress={scan}
                    style={({ pressed }) => [
                        styles.primaryBtn,
                        pressed && PRESSED,
                    ]}>
                    <Icon name="plus" size={11} color={P.onAmber} />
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
            <SectionHead title="片库" action={`${list.length} 首`} />
        </View>
    );

    return (
        <Page
            scroll={false}
            marquee={
                <Marquee
                    kicker="AL · 本地资料"
                    title="本地音乐"
                    right="资料库"
                    onBack={() => navigation.goBack()}
                />
            }>
            <FlashList
                data={list}
                keyExtractor={(item: IMusic.IMusicItem, index: number) =>
                    `${item.platform}-${item.id}-${index}`
                }
                estimatedItemSize={40}
                ListHeaderComponent={header}
                contentContainerStyle={styles.flashPad}
                renderItem={({ item, index }) => (
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={item.title}
                        onPress={() =>
                            TrackPlayer.playWithReplacePlayList(item, list)
                        }
                        style={({ pressed }) => [
                            styles.trackRow,
                            pressed && PRESSED,
                        ]}>
                        <Text style={styles.trackNo}>
                            {`${index + 1}`.padStart(2, "0")}
                        </Text>
                        <Cover uri={item.artwork} size={30} radius={0} />
                        <View style={styles.rowCopy}>
                            <Text
                                numberOfLines={1}
                                style={styles.rowTitle}>
                                {item.title}
                            </Text>
                            <Text
                                numberOfLines={1}
                                style={styles.rowSub}>
                                {item.artist}
                            </Text>
                        </View>
                        <Text style={styles.duration}>
                            {formatDuration(item.duration)}
                        </Text>
                    </Pressable>
                )}
                ListEmptyComponent={
                    <Notice
                        title="片库还没有胶片"
                        sub="点「扫描本地」选择一个文件夹。"
                    />
                }
            />
        </Page>
    );
}

function PalaceDownloadRow({ item }: { item: IMusic.IMusicItem }) {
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
    let text = "排队中";
    if (status === DownloadStatus.Preparing) {
        text = "准备胶片…";
    } else if (status === DownloadStatus.Downloading) {
        text = `${sizeFormatter(task?.downloadedSize ?? 0)} / ${sizeFormatter(
            task?.fileSize ?? 0,
        )}`;
    } else if (status === DownloadStatus.Completed) {
        text = "已入库";
    } else if (status === DownloadStatus.Error) {
        text =
            task?.errorReason === DownloadFailReason.FailToFetchSource
                ? "找不到胶片"
                : "下载失败";
    }

    return (
        <View style={styles.downloadRow}>
            <CineCover uri={item.artwork} size={42} radius={0} />
            <View style={styles.rowCopy}>
                <Text numberOfLines={1} style={styles.rowTitle}>
                    {item.title}
                </Text>
                <Text numberOfLines={1} style={styles.rowSub}>
                    {item.artist || "未知歌手"}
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
                            <Text style={styles.remove}>移除</Text>
                        </Pressable>
                    ) : null}
            </View>
        </View>
    );
}

export function PalaceDownloading() {
    const navigation = useNavigation<any>();
    const queue = useDownloadQueue();

    return (
        <Page
            scroll={false}
            marquee={
                <Marquee
                    kicker="AL · 下载台"
                    title="下载队列"
                    right="设置"
                    onBack={() => navigation.goBack()}
                />
            }>
            <FlashList
                data={queue}
                keyExtractor={(item: IMusic.IMusicItem) =>
                    `${item.platform}.${item.id}`
                }
                estimatedItemSize={66}
                contentContainerStyle={styles.flashPad}
                ListHeaderComponent={
                    <SectionHead
                        title="正在播放"
                        action={`${queue.length} 个`}
                    />
                }
                renderItem={({ item }) => <PalaceDownloadRow item={item} />}
                ListEmptyComponent={
                    <Notice
                        title="下载箱没有任务"
                        sub="在歌曲菜单里下载后会排到这里。"
                    />
                }
            />
        </Page>
    );
}

const styles = StyleSheet.create({
    pills: { gap: 6, paddingTop: 10, paddingBottom: 8 },
    pill: {
        height: 30,
        paddingHorizontal: 13,
        borderRadius: 2,
        borderWidth: 1,
        borderColor: P.lineStrong,
        backgroundColor: "rgba(255,255,255,0.03)",
        justifyContent: "center",
    },
    pillOn: {
        borderColor: P.brass,
        backgroundColor: P.brass,
    },
    pillText: {
        color: P.text2,
        fontFamily: "sans-serif",
        fontSize: 9,
        fontWeight: "600",
    },
    pillTextOn: { color: P.onAmber, fontWeight: "700" },
    rail: { paddingBottom: 6 },
    poster: { width: 116, marginRight: 12 },
    posterFrame: {
        width: 116,
        height: 116,
        position: "relative",
        borderWidth: 2,
        borderColor: P.brass,
        backgroundColor: P.panel2,
    },
    rank: {
        position: "absolute",
        left: 0,
        top: 0,
        minWidth: 22,
        height: 20,
        paddingHorizontal: 4,
        backgroundColor: P.brass,
        color: P.onAmber,
        fontSize: 9,
        fontFamily: "monospace",
        fontWeight: "700",
        textAlign: "center",
        lineHeight: 20,
        overflow: "hidden",
    },
    count: {
        position: "absolute",
        right: 0,
        bottom: 0,
        paddingHorizontal: 5,
        paddingVertical: 2,
        backgroundColor: "rgba(9,8,6,0.82)",
        color: P.brass,
        fontSize: 7,
        fontFamily: "monospace",
    },
    posterTitle: {
        marginTop: 7,
        color: P.text,
        fontFamily: "sans-serif",
        fontSize: 10.5,
        fontWeight: "700",
    },
    posterSub: { marginTop: 2, color: P.text3, fontSize: 7.5 },
    grid: {
        flexDirection: "row",
        flexWrap: "wrap",
        justifyContent: "space-between",
        rowGap: 14,
        paddingTop: 4,
    },
    gridCard: { width: "48%" },
    gridFrame: {
        width: "100%",
        aspectRatio: 1,
        borderWidth: 1,
        borderColor: P.brassDim,
        backgroundColor: P.panel2,
    },
    fill: { width: "100%", height: "100%" },
    gridLabel: {
        padding: 6,
        backgroundColor: "rgba(255,255,255,0.035)",
        borderWidth: 1,
        borderTopWidth: 0,
        borderColor: "rgba(255,255,255,0.08)",
    },
    gridTitle: {
        color: P.ink,
        fontFamily: "sans-serif",
        fontSize: 9,
        fontWeight: "700",
    },
    gridSub: { marginTop: 2, color: P.text3, fontSize: 7 },
    tag: {
        height: 27,
        paddingHorizontal: 10,
        borderRadius: 2,
        borderWidth: 1,
        borderColor: P.line,
        backgroundColor: "rgba(255,255,255,0.03)",
        justifyContent: "center",
    },
    tagOn: { borderColor: P.brass, backgroundColor: "rgba(232,180,100,0.14)" },
    tagText: { color: P.text3, fontSize: 8 },
    tagTextOn: { color: P.brass, fontWeight: "700" },
    hero: {
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        padding: 12,
        borderWidth: 1,
        borderColor: P.lineStrong,
        backgroundColor: "rgba(255,255,255,0.03)",
    },
    heroCopy: { flex: 1, minWidth: 0 },
    heroKicker: {
        color: P.brass,
        fontSize: 6.5,
        fontWeight: "800",
        letterSpacing: 1.2,
    },
    heroName: {
        marginTop: 4,
        color: P.text,
        fontFamily: "sans-serif",
        fontSize: 22,
        fontWeight: "700",
        letterSpacing: -0.4,
    },
    heroSub: { marginTop: 4, color: P.text2, fontSize: 8.5 },
    bio: { marginTop: 10 },
    bioTitle: {
        color: P.brassDim,
        fontSize: 6,
        fontWeight: "800",
        letterSpacing: 1.2,
    },
    bioText: {
        marginTop: 5,
        color: P.ink,
        fontFamily: "sans-serif",
        fontSize: 9,
        lineHeight: 14,
    },
    actions: { flexDirection: "row", gap: 8, marginTop: 10 },
    primaryBtn: {
        flex: 1,
        height: 36,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 6,
        backgroundColor: P.brass,
        borderWidth: 1,
        borderColor: P.brass,
    },
    primaryText: {
        color: P.onAmber,
        fontFamily: "sans-serif",
        fontSize: 9.5,
        fontWeight: "700",
    },
    ghostBtn: {
        flex: 1,
        height: 36,
        alignItems: "center",
        justifyContent: "center",
        borderWidth: 1,
        borderColor: P.lineStrong,
        backgroundColor: "rgba(255,255,255,0.03)",
    },
    ghostText: {
        color: P.text,
        fontFamily: "sans-serif",
        fontSize: 9.5,
        fontWeight: "600",
    },
    segment: { flexDirection: "row", gap: 6, marginTop: 10 },
    segmentItem: {
        flex: 1,
        height: 32,
        alignItems: "center",
        justifyContent: "center",
        borderWidth: 1,
        borderColor: P.line,
        backgroundColor: "rgba(255,255,255,0.03)",
    },
    segmentOn: { borderColor: P.brass, backgroundColor: "rgba(232,180,100,0.14)" },
    segmentText: { color: P.text3, fontSize: 9 },
    segmentTextOn: { color: P.brass, fontWeight: "700" },
    flashPad: { paddingHorizontal: 16, paddingBottom: 110 },
    trackRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
        minHeight: 40,
        borderBottomWidth: StyleSheet.hairlineWidth,
        borderBottomColor: P.line,
    },
    trackNo: {
        width: 20,
        color: P.brassDim,
        fontSize: 7,
        fontFamily: "monospace",
    },
    rowCopy: { flex: 1, minWidth: 0 },
    rowTitle: {
        color: P.text,
        fontFamily: "sans-serif",
        fontSize: 9.5,
        fontWeight: "600",
    },
    rowTitleOn: { color: P.brass },
    rowSub: { marginTop: 1, color: P.text3, fontSize: 7.5 },
    duration: { color: P.text3, fontSize: 7, fontFamily: "monospace" },
    chevron: { color: P.brassDim, fontSize: 17 },
    albumRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: 9,
        minHeight: 56,
        borderBottomWidth: StyleSheet.hairlineWidth,
        borderBottomColor: P.line,
    },
    loading: {
        paddingVertical: 16,
        textAlign: "center",
        color: P.text3,
        fontSize: 8.5,
        letterSpacing: 0.6,
    },
    notice: { marginTop: 14, alignItems: "center" },
    noticeTitle: {
        color: P.ink,
        fontFamily: "sans-serif",
        fontSize: 13,
        fontWeight: "700",
    },
    noticeSub: {
        marginTop: 4,
        color: P.text3,
        fontSize: 8,
        textAlign: "center",
    },
    moreWrap: { alignItems: "center", marginTop: 14 },
    more: {
        height: 36,
        paddingHorizontal: 20,
        borderWidth: 1,
        borderColor: P.brassDim,
        backgroundColor: "rgba(255,255,255,0.03)",
        justifyContent: "center",
    },
    moreText: {
        color: P.brass,
        fontFamily: "sans-serif",
        fontSize: 9,
        fontWeight: "700",
    },
    footNote: { color: P.text3, fontSize: 7.5, textAlign: "center" },
    footer: { paddingVertical: 16 },
    summary: { alignItems: "center" },
    summaryCopy: { alignItems: "center" },
    summaryTitle: {
        marginTop: 4,
        color: P.ink,
        fontFamily: "sans-serif",
        fontSize: 26,
        fontWeight: "700",
    },
    stamp: {
        position: "absolute",
        right: 12,
        top: 12,
        width: 34,
        height: 34,
        borderWidth: 2,
        borderColor: P.brassDim,
        color: P.brassDim,
        fontFamily: "sans-serif",
        fontSize: 13,
        fontWeight: "700",
        textAlign: "center",
        lineHeight: 30,
        overflow: "hidden",
        transform: [{ rotate: "-6deg" }],
    },
    downloadRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: 9,
        minHeight: 60,
        borderBottomWidth: StyleSheet.hairlineWidth,
        borderBottomColor: P.line,
    },
    downloadRight: { alignItems: "flex-end", maxWidth: "40%" },
    downloadStatus: {
        color: P.text2,
        fontSize: 7.5,
        fontFamily: "monospace",
    },
    errorText: { color: P.brass },
    remove: { marginTop: 4, color: P.brass, fontSize: 7.5 },
    progressTrack: {
        marginTop: 4,
        height: 2,
        backgroundColor: "rgba(232,180,100,0.14)",
    },
    progressFill: { height: "100%", backgroundColor: P.brass },
});