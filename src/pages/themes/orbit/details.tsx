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
    Cover,
    O,
    OrbitHeader,
    PRESSED,
    Screen,
    SectionLabel,
    SequenceRow,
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

export function OrbitCollectionPage({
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
    emptyText = "没有可用的信号",
}: ICollectionProps) {
    const current = useCurrentMusic();
    const loading =
        state === RequestStateCode.PENDING_FIRST_PAGE ||
        state === RequestStateCode.PENDING_REST_PAGE;

    const header = (
        <View>
            <OrbitHeader
                kicker={kicker}
                title={title}
                onBack={onBack}
            />
            <View style={styles.hero}>
                <Cover uri={cover} size={92} radius={46} />
                <View style={styles.heroCopy}>
                    <Text style={styles.heroMeta}>
                        {meta || `${data.length} TRACKS`}
                    </Text>
                    <Text numberOfLines={2} style={styles.heroTitle}>
                        {title}
                    </Text>
                    <Text style={styles.heroSub}>{data.length} 首 · ALmusic</Text>
                </View>
            </View>
            {actions ? <View style={styles.actions}>{actions}</View> : null}
            <View style={styles.labelRow}>
                <SectionLabel>SEQUENCE</SectionLabel>
                <Text style={styles.count}>{data.length}</Text>
            </View>
        </View>
    );

    return (
        <Screen scroll={false} contentStyle={styles.listContent}>
            <FlashList
                data={data}
                keyExtractor={(item: IMusic.IMusicItem, index: number) =>
                    `${item.platform}-${item.id}-${index}`
                }
                estimatedItemSize={44}
                ListHeaderComponent={header}
                contentContainerStyle={styles.flashPad}
                onEndReached={() => onLoadMore?.()}
                onEndReachedThreshold={0.4}
                renderItem={({ item, index }) => (
                    <SequenceRow
                        index={`${index + 1}`.padStart(2, "0")}
                        title={item.title}
                        subtitle={item.artist}
                        artwork={item.artwork}
                        duration={item.duration}
                        active={
                            current?.platform === item.platform &&
                            current?.id === item.id
                        }
                        onPress={() =>
                            TrackPlayer.playWithReplacePlayList(item, data)
                        }
                    />
                )}
                ListEmptyComponent={
                    !loading ? (
                        <View style={styles.emptyCard}>
                            <Text style={styles.emptyTitle}>{emptyText}</Text>
                            {state === RequestStateCode.ERROR ? (
                                <Pressable
                                    accessibilityRole="button"
                                    accessibilityLabel="重新接收"
                                    onPress={() => onRetry?.()}
                                    style={({ pressed }) => [
                                        styles.retry,
                                        pressed && PRESSED,
                                    ]}>
                                    <Text style={styles.retryText}>
                                        重新接收
                                    </Text>
                                </Pressable>
                            ) : null}
                        </View>
                    ) : null
                }
                ListFooterComponent={
                    <View style={styles.footer}>
                        {loading && data.length ? (
                            <Text style={styles.loading}>正在接收…</Text>
                        ) : null}
                        {note ? (
                            <Text style={styles.note}>{note}</Text>
                        ) : null}
                    </View>
                }
            />
        </Screen>
    );
}

export function OrbitTopListDetail() {
    const { pluginHash, topList } = useParams<"top-list-detail">();
    const navigation = useNavigation<any>();
    const [detail, state, loadMore] = useTopListDetail(
        topList,
        pluginHash,
    );
    const list = detail?.musicList ?? [];
    return (
        <OrbitCollectionPage
            kicker="ORBIT · CHART"
            title={detail?.title || topList?.title || "榜单"}
            cover={detail?.coverImg || detail?.artwork}
            meta={detail?.description || topList?.description}
            data={list}
            state={state}
            onBack={() => navigation.goBack()}
            onLoadMore={loadMore}
            onRetry={loadMore}
            note="按榜单顺序接收，从第一首开始。"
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

export function OrbitAlbumDetail() {
    const { albumItem: original } = useParams<"album-detail">();
    const navigation = useNavigation<any>();
    const [state, album, musicList, loadMore] = useAlbumDetail(
        original as IAlbum.IAlbumItem,
    );
    return (
        <OrbitCollectionPage
            kicker="ORBIT · ALBUM"
            title={album?.title || "未知专辑"}
            cover={album?.artwork}
            meta={[album?.artist, album?.date].filter(Boolean).join(" · ")}
            data={musicList}
            state={state}
            onBack={() => navigation.goBack()}
            onLoadMore={loadMore}
            onRetry={loadMore}
            note={album?.description || "整张专辑按原顺序接收。"}
            emptyText="这张专辑没有信号"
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

export function OrbitHistory() {
    const list = useMusicHistory();
    const navigation = useNavigation<any>();
    const navigate = useNavigate();
    return (
        <OrbitCollectionPage
            kicker="ORBIT · HISTORY"
            title="最近播放"
            cover={list[0]?.artwork}
            meta={`本机记录 · ${list.length} TRACKS`}
            data={list}
            state={RequestStateCode.IDLE}
            onBack={() => navigation.goBack()}
            note="记录只保存在本机。"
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

export function OrbitPluginSheetDetail() {
    const { sheetInfo } = useParams<"plugin-sheet-detail">();
    const navigation = useNavigation<any>();
    const [state, sheet, musicList, loadSheet] =
        usePluginSheetMusicList(
            (sheetInfo as IMusic.IMusicSheetItem) ?? null,
        );
    return (
        <OrbitCollectionPage
            kicker="ORBIT · SHEET"
            title={sheet?.title || "歌单"}
            cover={sheet?.coverImg || sheet?.artwork}
            meta={`${sheet?.worksNum ?? musicList.length} TRACKS · ${
                sheet?.platform || "ONLINE"
            }`}
            data={musicList}
            state={state}
            onBack={() => navigation.goBack()}
            onLoadMore={loadSheet}
            onRetry={loadSheet}
            note={`${sheet?.platform || "在线"}歌单`}
            emptyText="这张歌单没有信号"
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
    listContent: { paddingHorizontal: 0, paddingTop: 0 },
    flashPad: { paddingHorizontal: 16, paddingBottom: 32 },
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
    heroCopy: { flex: 1, minWidth: 0 },
    heroMeta: {
        color: O.accent2,
        fontSize: 6.5,
        fontWeight: "800",
        letterSpacing: 1.2,
    },
    heroTitle: {
        marginTop: 4,
        color: O.text,
        fontSize: 21,
        lineHeight: 25,
        fontWeight: "700",
        letterSpacing: -0.7,
    },
    heroSub: { marginTop: 4, color: O.text2, fontSize: 9 },
    actions: { flexDirection: "row", gap: 8, marginTop: 10 },
    primaryBtn: {
        flex: 1,
        height: 38,
        borderRadius: 19,
        alignItems: "center",
        justifyContent: "center",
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
    labelRow: {
        marginTop: 14,
        marginBottom: 6,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
    },
    count: {
        color: O.text3,
        fontSize: 6.5,
        fontFamily: "monospace",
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
    retry: {
        marginTop: 10,
        paddingHorizontal: 16,
        paddingVertical: 8,
        borderRadius: 16,
        backgroundColor: "rgba(255,69,58,0.14)",
    },
    retryText: { color: O.accent2, fontSize: 9.5, fontWeight: "600" },
    footer: { paddingVertical: 14 },
    loading: {
        paddingVertical: 12,
        textAlign: "center",
        color: O.text3,
        fontSize: 8.5,
        letterSpacing: 0.6,
    },
    note: {
        marginTop: 8,
        color: O.text3,
        fontSize: 8.5,
        lineHeight: 14,
        textAlign: "center",
    },
});