import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { FlashList } from "@shopify/flash-list";
import { useNavigation } from "@react-navigation/native";
import { useParams, useNavigate, ROUTE_PATH } from "@/core/router";
import { RequestStateCode, musicHistorySheetId } from "@/constants/commonConst";
import musicHistory, { useMusicHistory } from "@/core/musicHistory";
import TrackPlayer, { useCurrentMusic } from "@/core/trackPlayer";
import useTopListDetail from "@/pages/topListDetail/hooks/useTopListDetail";
import useAlbumDetail from "@/pages/albumDetail/hooks/useAlbumMusicList";
import usePluginSheetMusicList from "@/pages/pluginSheetDetail/hooks/usePluginSheetMusicList";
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

interface ICollectionProps {
    kicker: string;
    title: string;
    cover?: string;
    meta?: string;
    data: IMusic.IMusicItem[];
    state?: RequestStateCode;
    onBack: () => void;
    onLoadMore?: () => void;
    onRetry?: () => void;
    actions?: React.ReactNode;
    note?: string;
    emptyText?: string;
}

export function PalaceCollectionPage({
    kicker,
    title,
    cover,
    meta,
    data,
    state,
    onBack,
    onLoadMore,
    onRetry,
    actions,
    note,
    emptyText = "档案柜是空的",
}: ICollectionProps) {
    const current = useCurrentMusic();
    const loading =
        state === RequestStateCode.PENDING_FIRST_PAGE ||
        state === RequestStateCode.PENDING_REST_PAGE;

    const header = (
        <View>
            <View style={styles.hero}>
                <CineCover uri={cover} size={96} radius={0} />
                <View style={styles.heroCopy}>
                    <Text style={styles.heroMeta}>
                        {meta || `${data.length} 首 · AL CINEMA`}
                    </Text>
                    <Text numberOfLines={2} style={styles.heroTitle}>
                        {title}
                    </Text>
                    <Text style={styles.heroSub}>
                        {data.length} 首 · 1 号厅
                    </Text>
                </View>
            </View>
            {actions ? <View style={styles.actions}>{actions}</View> : null}
            <SectionHead title="曲目单" action={`${data.length} 首`} />
        </View>
    );

    return (
        <Page
            scroll={false}
            marquee={
                <Marquee
                    kicker={kicker}
                    title={title}
                    right="片单"
                    onBack={onBack}
                />
            }>
            <FlashList
                data={data}
                keyExtractor={(item: IMusic.IMusicItem, index: number) =>
                    `${item.platform}-${item.id}-${index}`
                }
                estimatedItemSize={40}
                ListHeaderComponent={header}
                contentContainerStyle={styles.flashPad}
                onEndReached={() => onLoadMore?.()}
                onEndReachedThreshold={0.4}
                renderItem={({ item, index }) => (
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={item.title}
                        onPress={() =>
                            TrackPlayer.playWithReplacePlayList(item, data)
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
                                style={[
                                    styles.rowTitle,
                                    current?.platform === item.platform &&
                                        current?.id === item.id &&
                                        styles.rowTitleOn,
                                ]}>
                                {item.title}
                            </Text>
                            <Text numberOfLines={1} style={styles.rowSub}>
                                {item.artist}
                            </Text>
                        </View>
                        <Text style={styles.duration}>
                            {formatDuration(item.duration)}
                        </Text>
                    </Pressable>
                )}
                ListEmptyComponent={
                    !loading ? (
                        <PaperCard style={styles.emptyCard}>
                            <Text style={styles.emptyTitle}>{emptyText}</Text>
                            {state === RequestStateCode.ERROR ? (
                                <Pressable
                                    accessibilityRole="button"
                                    accessibilityLabel="重新取片"
                                    onPress={() => onRetry?.()}
                                    style={({ pressed }) => [
                                        styles.retry,
                                        pressed && PRESSED,
                                    ]}>
                                    <Text style={styles.retryText}>
                                        重新取片
                                    </Text>
                                </Pressable>
                            ) : null}
                        </PaperCard>
                    ) : null
                }
                ListFooterComponent={
                    <View style={styles.footer}>
                        {loading && data.length ? (
                            <Text style={styles.loading}>正在取片…</Text>
                        ) : null}
                        {note ? (
                            <PaperCard style={styles.note}>
                                <Text style={styles.noteTitle}>
                                    放映员手记
                                </Text>
                                <Text style={styles.noteText}>{note}</Text>
                            </PaperCard>
                        ) : null}
                    </View>
                }
            />
        </Page>
    );
}

export function PalaceTopListDetail() {
    const { pluginHash, topList } = useParams<"top-list-detail">();
    const navigation = useNavigation<any>();
    const [detail, state, loadMore] = useTopListDetail(
        topList,
        pluginHash,
    );
    const list = detail?.musicList ?? [];
    return (
        <PalaceCollectionPage
            kicker="AL · 榜单"
            title={detail?.title || topList?.title || "榜单"}
            cover={detail?.coverImg || detail?.artwork}
            meta={detail?.description || topList?.description}
            data={list}
            state={state}
            onBack={() => navigation.goBack()}
            onLoadMore={loadMore}
            onRetry={loadMore}
            note="按榜单顺序播放，从第一首开始。"
            actions={
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="播放全部"
                    onPress={() => {
                        if (list.length) {
                            TrackPlayer.playWithReplacePlayList(
                                list[0],
                                list,
                            );
                        }
                    }}
                    style={({ pressed }) => [
                        styles.primaryBtn,
                        pressed && PRESSED,
                    ]}>
                    <Text style={styles.primaryText}>播放全部</Text>
                </Pressable>
            }
        />
    );
}

export function PalaceAlbumDetail() {
    const { albumItem: original } = useParams<"album-detail">();
    const navigation = useNavigation<any>();
    const [state, album, musicList, loadMore] = useAlbumDetail(
        original as IAlbum.IAlbumItem,
    );
    return (
        <PalaceCollectionPage
            kicker="AL · 专辑"
            title={album?.title || "未知专辑"}
            cover={album?.artwork}
            meta={[album?.artist, album?.date].filter(Boolean).join(" · ")}
            data={musicList}
            state={state}
            onBack={() => navigation.goBack()}
            onLoadMore={loadMore}
            onRetry={loadMore}
            note={album?.description || "整张专辑按原顺序播放。"}
            emptyText="这张专辑没有胶片"
            actions={
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="播放整张"
                    onPress={() => {
                        if (musicList.length) {
                            TrackPlayer.playWithReplacePlayList(
                                musicList[0],
                                musicList,
                            );
                        }
                    }}
                    style={({ pressed }) => [
                        styles.primaryBtn,
                        pressed && PRESSED,
                    ]}>
                    <Text style={styles.primaryText}>播放整张</Text>
                </Pressable>
            }
        />
    );
}

export function PalaceHistory() {
    const list = useMusicHistory();
    const navigation = useNavigation<any>();
    const navigate = useNavigate();
    return (
        <PalaceCollectionPage
            kicker="AL · 历史"
            title="最近播放"
            cover={list[0]?.artwork}
            meta={`本机记录 · ${list.length} 首`}
            data={list}
            state={RequestStateCode.IDLE}
            onBack={() => navigation.goBack()}
            note="播放记录只保存在本机。"
            emptyText="还没有播放记录"
            actions={
                <>
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="清空记录"
                        onPress={() => {
                            if (list.length) {
                                musicHistory.clearMusic();
                            }
                        }}
                        style={({ pressed }) => [
                            styles.ghostBtn,
                            pressed && PRESSED,
                        ]}>
                        <Text style={styles.ghostText}>清空</Text>
                    </Pressable>
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="批量编辑"
                        onPress={() =>
                            navigate(ROUTE_PATH.MUSIC_LIST_EDITOR, {
                                musicList: list,
                                musicSheet: {
                                    id: musicHistorySheetId,
                                    title: "最近播放",
                                },
                            })
                        }
                        style={({ pressed }) => [
                            styles.ghostBtn,
                            pressed && PRESSED,
                        ]}>
                        <Text style={styles.ghostText}>编辑</Text>
                    </Pressable>
                </>
            }
        />
    );
}

export function PalacePluginSheetDetail() {
    const { sheetInfo } = useParams<"plugin-sheet-detail">();
    const navigation = useNavigation<any>();
    const [state, sheet, musicList, loadSheet] =
        usePluginSheetMusicList(
            (sheetInfo as IMusic.IMusicSheetItem) ?? null,
        );
    return (
        <PalaceCollectionPage
            kicker="AL · 片单"
            title={sheet?.title || "歌单"}
            cover={sheet?.coverImg || sheet?.artwork}
            meta={`${sheet?.worksNum ?? musicList.length} 首 · ${
                sheet?.platform || "在线"
            }`}
            data={musicList}
            state={state}
            onBack={() => navigation.goBack()}
            onLoadMore={loadSheet}
            onRetry={loadSheet}
            note={`${sheet?.platform || "在线"}歌单`}
            emptyText="这张歌单没有胶片"
            actions={
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="播放全部"
                    onPress={() => {
                        if (musicList.length) {
                            TrackPlayer.playWithReplacePlayList(
                                musicList[0],
                                musicList,
                            );
                        }
                    }}
                    style={({ pressed }) => [
                        styles.primaryBtn,
                        pressed && PRESSED,
                    ]}>
                    <Text style={styles.primaryText}>播放全部</Text>
                </Pressable>
            }
        />
    );
}

const styles = StyleSheet.create({
    flashPad: { paddingHorizontal: 16, paddingBottom: 110 },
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
    heroMeta: {
        color: P.brass,
        fontSize: 6.5,
        fontWeight: "800",
        letterSpacing: 1.2,
    },
    heroTitle: {
        marginTop: 4,
        color: P.text,
        fontFamily: "sans-serif",
        fontSize: 21,
        fontWeight: "700",
        letterSpacing: -0.4,
    },
    heroSub: { marginTop: 4, color: P.text2, fontSize: 8.5 },
    actions: { flexDirection: "row", gap: 8, marginTop: 10 },
    primaryBtn: {
        flex: 1,
        height: 36,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: P.brass,
        borderWidth: 1,
        borderColor: P.brass,
    },
    primaryText: {
        color: P.ink,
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
    emptyCard: { marginTop: 14, alignItems: "center" },
    emptyTitle: {
        color: P.ink,
        fontFamily: "sans-serif",
        fontSize: 12,
        fontWeight: "700",
    },
    retry: {
        marginTop: 8,
        paddingHorizontal: 14,
        paddingVertical: 7,
        borderWidth: 1,
        borderColor: P.brassDim,
    },
    retryText: { color: P.brassDim, fontSize: 8.5, fontWeight: "700" },
    footer: { paddingVertical: 14 },
    loading: {
        paddingVertical: 12,
        textAlign: "center",
        color: P.text3,
        fontSize: 8.5,
        letterSpacing: 0.6,
    },
    note: { marginTop: 8 },
    noteTitle: {
        color: P.brassDim,
        fontSize: 6,
        fontWeight: "800",
        letterSpacing: 1.2,
    },
    noteText: {
        marginTop: 5,
        color: P.ink,
        fontFamily: "sans-serif",
        fontSize: 9,
        lineHeight: 14,
    },
});