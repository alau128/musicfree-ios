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
    C,
    Cover,
    Header,
    PRESSED,
    Screen,
    SectionHead,
    SongRow,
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

export function CupertinoCollectionPage({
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
    emptyText = "这里还没有曲目",
}: ICollectionProps) {
    const current = useCurrentMusic();
    const loading =
        state === RequestStateCode.PENDING_FIRST_PAGE ||
        state === RequestStateCode.PENDING_REST_PAGE;

    const header = (
        <View>
            <Header
                kicker={kicker}
                title={title}
                leading="arrow-left"
                onLeading={onBack}
            />
            <View style={styles.hero}>
                <Cover uri={cover} size={96} radius={20} />
                <View style={styles.heroCopy}>
                    <Text style={styles.heroMeta}>
                        {meta || `${data.length} 首`}
                    </Text>
                    <Text numberOfLines={2} style={styles.heroTitle}>
                        {title}
                    </Text>
                    <Text style={styles.heroSub}>
                        {data.length} 首 · ALmusic
                    </Text>
                </View>
            </View>
            {actions ? <View style={styles.actions}>{actions}</View> : null}
            <SectionHead title="曲目" action={`${data.length} 首`} />
        </View>
    );

    return (
        <Screen scroll={false} contentStyle={styles.listContent}>
            <FlashList
                data={data}
                keyExtractor={(item: IMusic.IMusicItem, index: number) =>
                    `${item.platform}-${item.id}-${index}`
                }
                estimatedItemSize={56}
                ListHeaderComponent={header}
                contentContainerStyle={styles.flashPad}
                onEndReached={() => onLoadMore?.()}
                onEndReachedThreshold={0.4}
                renderItem={({ item }) => (
                    <SongRow
                        item={item}
                        current={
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
                                    accessibilityLabel="重新载入"
                                    onPress={() => onRetry?.()}
                                    style={({ pressed }) => [
                                        styles.retry,
                                        pressed && PRESSED,
                                    ]}>
                                    <Text style={styles.retryText}>
                                        重新载入
                                    </Text>
                                </Pressable>
                            ) : null}
                        </View>
                    ) : null
                }
                ListFooterComponent={
                    <View style={styles.footer}>
                        {loading && data.length ? (
                            <Text style={styles.loading}>载入中…</Text>
                        ) : null}
                        {note ? (
                            <View style={styles.note}>
                                <Text style={styles.noteText}>{note}</Text>
                            </View>
                        ) : null}
                    </View>
                }
            />
        </Screen>
    );
}

export function CupertinoTopListDetail() {
    const { pluginHash, topList } = useParams<"top-list-detail">();
    const navigation = useNavigation<any>();
    const [detail, state, loadMore] = useTopListDetail(
        topList,
        pluginHash,
    );
    const list = detail?.musicList ?? [];
    return (
        <CupertinoCollectionPage
            kicker="CHARTS · DETAIL"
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

export function CupertinoAlbumDetail() {
    const { albumItem: original } = useParams<"album-detail">();
    const navigation = useNavigation<any>();
    const [state, album, musicList, loadMore] = useAlbumDetail(
        original as IAlbum.IAlbumItem,
    );
    return (
        <CupertinoCollectionPage
            kicker="ALBUM · DETAIL"
            title={album?.title || "未知专辑"}
            cover={album?.artwork}
            meta={[album?.artist, album?.date].filter(Boolean).join(" · ")}
            data={musicList}
            state={state}
            onBack={() => navigation.goBack()}
            onLoadMore={loadMore}
            onRetry={loadMore}
            note={album?.description || "整张专辑按原顺序播放。"}
            emptyText="这张专辑还没有曲目"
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

export function CupertinoHistory() {
    const list = useMusicHistory();
    const navigation = useNavigation<any>();
    const navigate = useNavigate();
    return (
        <CupertinoCollectionPage
            kicker="LIBRARY · HISTORY"
            title="最近播放"
            cover={list[0]?.artwork}
            meta={`本机记录 · ${list.length} 首`}
            data={list}
            state={RequestStateCode.IDLE}
            onBack={() => navigation.goBack()}
            note="记录只保存在本机，不会上传。"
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
                        <Text style={styles.ghostText}>清空记录</Text>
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
                        <Text style={styles.ghostText}>批量编辑</Text>
                    </Pressable>
                </>
            }
        />
    );
}

export function CupertinoPluginSheetDetail() {
    const { sheetInfo } = useParams<"plugin-sheet-detail">();
    const navigation = useNavigation<any>();
    const [state, sheet, musicList, loadSheet] =
        usePluginSheetMusicList(
            (sheetInfo as IMusic.IMusicSheetItem) ?? null,
        );
    return (
        <CupertinoCollectionPage
            kicker="SHEET · DETAIL"
            title={sheet?.title || "歌单"}
            cover={sheet?.coverImg || sheet?.artwork}
            meta={`${sheet?.worksNum ?? musicList.length} 首 · ${
                sheet?.platform || "ONLINE"
            }`}
            data={musicList}
            state={state}
            onBack={() => navigation.goBack()}
            onLoadMore={loadSheet}
            onRetry={loadSheet}
            note={`${sheet?.platform || "在线"}歌单`}
            emptyText="这张歌单还没有曲目"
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
    flashPad: { paddingHorizontal: 20, paddingBottom: 40 },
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
    heroMeta: {
        color: C.accent,
        fontSize: 8.5,
        fontWeight: "700",
        letterSpacing: 1.1,
    },
    heroTitle: {
        marginTop: 4,
        color: C.ink,
        fontSize: 22,
        lineHeight: 27,
        fontWeight: "700",
        letterSpacing: -0.8,
    },
    heroSub: { marginTop: 4, color: C.faint, fontSize: 10 },
    actions: { flexDirection: "row", gap: 8, marginTop: 10 },
    primaryBtn: {
        flex: 1,
        height: 40,
        borderRadius: 20,
        alignItems: "center",
        justifyContent: "center",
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
    emptyCard: {
        marginTop: 14,
        padding: 20,
        borderRadius: 18,
        alignItems: "center",
        backgroundColor: C.card,
        borderWidth: 1,
        borderColor: C.line,
    },
    emptyTitle: { color: C.ink, fontSize: 14, fontWeight: "700" },
    retry: {
        marginTop: 10,
        paddingHorizontal: 16,
        paddingVertical: 8,
        borderRadius: 16,
        backgroundColor: C.accentSoft,
    },
    retryText: { color: C.accent, fontSize: 11, fontWeight: "600" },
    footer: { paddingVertical: 14 },
    loading: {
        paddingVertical: 12,
        textAlign: "center",
        color: C.faint,
        fontSize: 10.5,
    },
    note: {
        marginTop: 10,
        padding: 12,
        borderRadius: 14,
        backgroundColor: C.card2,
    },
    noteText: { color: C.muted, fontSize: 10, lineHeight: 15 },
});