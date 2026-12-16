import React, { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useNavigation } from "@react-navigation/native";
import { FlashList } from "@shopify/flash-list";
import StatusBar from "@/components/base/statusBar";
import Icon from "@/components/base/icon";
import { showPanel } from "@/components/panels/usePanel";
import { ROUTE_PATH, useParams } from "@/core/router";
import { useSheetItem } from "@/core/musicSheet";
import {
    isNeteaseDailySheetId,
    isNeteaseSheetId,
} from "@/core/netease/cloud";
import { useSheetNote } from "./useSheetNote";
import TrackPlayer, {
    useCurrentMusic,
    useMusicState,
    useProgress,
} from "@/core/trackPlayer";
import { musicIsPaused } from "@/utils/trackUtils";
import { MusicRepeatMode } from "@/constants/repeatModeConst";
import {
    C,
    Cover,
    Header,
    PRESSED,
    formatDuration,
} from "./components";

type Segment = "tracks" | "about";

function TrackRow({
    item,
    index,
    active,
    onPress,
}: {
    item: IMusic.IMusicItem;
    index: number;
    active: boolean;
    onPress: () => void;
}) {
    return (
        <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${item.title}，${item.artist}`}
            onPress={onPress}
            style={({ pressed }) => [styles.trackRow, pressed && PRESSED]}>
            <Text style={styles.trackIndex}>
                {active ? "▶" : `${index + 1}`.padStart(2, "0")}
            </Text>
            <View style={styles.trackCoverWrap}>
                <Cover uri={item.artwork} size={38} radius={9} />
                {active ? (
                    <View style={styles.trackPlaying}>
                        <View style={styles.trackBar} />
                        <View style={[styles.trackBar, { height: 12 }]} />
                        <View style={[styles.trackBar, { height: 7 }]} />
                    </View>
                ) : null}
            </View>
            <View style={styles.trackCopy}>
                <Text
                    numberOfLines={1}
                    style={[
                        styles.trackTitle,
                        active && { color: C.accent },
                    ]}>
                    {item.title}
                </Text>
                <Text numberOfLines={1} style={styles.trackSub}>
                    {[item.artist, item.album].filter(Boolean).join(" · ")}
                </Text>
            </View>
            <Text style={styles.trackTime}>{formatDuration(item.duration)}</Text>
        </Pressable>
    );
}

function MiniPlayer() {
    const navigation = useNavigation<any>();
    const current = useCurrentMusic();
    const state = useMusicState();
    const progress = useProgress(1000);
    const paused = musicIsPaused(state);

    if (!current) {
        return null;
    }

    const percent =
        progress?.duration && progress.duration > 0
            ? Math.min(100, (100 * progress.position) / progress.duration)
            : 0;

    return (
        <Pressable
            accessibilityRole="button"
            accessibilityLabel="打开播放器"
            onPress={() => navigation.navigate(ROUTE_PATH.MUSIC_DETAIL)}
            style={({ pressed }) => [styles.mini, pressed && PRESSED]}>
            <Cover uri={current.artwork} size={44} radius={11} />
            <View style={styles.miniCopy}>
                <Text numberOfLines={1} style={styles.miniTitle}>
                    {current.title}
                </Text>
                <Text numberOfLines={1} style={styles.miniSub}>
                    {current.artist}
                </Text>
                <View style={styles.miniProgress}>
                    <View
                        style={[styles.miniFill, { width: `${percent}%` }]}
                    />
                </View>
            </View>
            <Pressable
                accessibilityRole="button"
                accessibilityLabel={paused ? "播放" : "暂停"}
                hitSlop={8}
                onPress={async e => {
                    e.stopPropagation?.();
                    if (paused) {
                        await TrackPlayer.play();
                    } else {
                        await TrackPlayer.pause();
                    }
                }}
                style={styles.miniPlay}>
                <Icon
                    name={paused ? "play" : "pause"}
                    size={17}
                    color={C.ink}
                />
            </Pressable>
        </Pressable>
    );
}

export default function CupertinoSheetDetail() {
    const insets = useSafeAreaInsets();
    const navigation = useNavigation<any>();
    const { id = "favorite" } = useParams<"local-sheet-detail">();
    const sheet = useSheetItem(id);
    const { note, pending: notePending } = useSheetNote(sheet);
    const current = useCurrentMusic();
    const [segment, setSegment] = useState<Segment>("tracks");

    const musicList = sheet.musicList ?? [];
    const cover = sheet.coverImg || sheet.artwork || musicList[0]?.artwork;
    const isNetease = isNeteaseSheetId(id);
    const isNeteaseDaily = isNeteaseDailySheetId(id);

    const playAll = () => {
        if (!musicList.length) {
            return;
        }
        let first = musicList[0];
        if (TrackPlayer.repeatMode === MusicRepeatMode.SHUFFLE) {
            first = musicList[Math.floor(Math.random() * musicList.length)];
        }
        TrackPlayer.playWithReplacePlayList(first, musicList);
    };

    const playRandom = () => {
        if (!musicList.length) {
            return;
        }
        const first = musicList[Math.floor(Math.random() * musicList.length)];
        TrackPlayer.playWithReplacePlayList(first, musicList);
    };

    const listHeader = (
        <View>
            <Header
                kicker={`PLAYLIST · ${
                    isNetease ? "网易云" : sheet.platform || "本机"
                }`}
                title={sheet.title || "歌单"}
                leading="arrow-left"
                onLeading={() => navigation.goBack()}
                actionIcon="ellipsis-vertical"
                onAction={() => {
                    if (musicList[0]) {
                        showPanel("MusicItemOptions", {
                            musicItem: musicList[0],
                            from: ROUTE_PATH.LOCAL_SHEET_DETAIL,
                        });
                    }
                }}
            />

            <View style={styles.hero}>
                <Cover uri={cover} size={118} radius={20} />
                <View style={styles.heroCopy}>
                    <Text style={styles.heroKicker}>
                        {isNetease
                            ? isNeteaseDaily
                                ? "NETEASE · DAILY"
                                : "NETEASE · PLAYLIST"
                            : "FOR YOU · COLLECTION"}
                    </Text>
                    <Text numberOfLines={2} style={styles.heroTitle}>
                        {sheet.title || "未命名歌单"}
                    </Text>
                    <Text style={styles.heroSub}>
                        {musicList.length} 首 ·{" "}
                        {sheet.description ||
                            (isNetease
                                ? isNeteaseDaily
                                    ? "网易云每日推荐"
                                    : "网易云歌单"
                                : "本机歌单")}
                    </Text>
                    <View style={styles.tags}>
                        <View style={styles.tag}>
                            <Text style={styles.tagText}>
                                {isNetease ? "网易云" : "本地"}
                            </Text>
                        </View>
                        <View style={styles.tag}>
                            <Text style={styles.tagText}>
                                {isNetease
                                    ? isNeteaseDaily
                                        ? "每日推荐"
                                        : "云端同步"
                                    : "0 流量"}
                            </Text>
                        </View>
                    </View>
                </View>
            </View>

            <View style={styles.actions}>
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="播放全部"
                    onPress={playAll}
                    style={({ pressed }) => [
                        styles.playAll,
                        pressed && PRESSED,
                    ]}>
                    <Icon name="play" size={14} color="#FFFFFF" />
                    <Text style={styles.playAllText}>播放全部</Text>
                </Pressable>
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="随机播放"
                    onPress={playRandom}
                    style={({ pressed }) => [
                        styles.actionRound,
                        pressed && PRESSED,
                    ]}>
                    <Icon name="shuffle" size={17} color={C.ink} />
                </Pressable>
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="下载"
                    onPress={() => navigation.navigate(ROUTE_PATH.DOWNLOADING)}
                    style={({ pressed }) => [
                        styles.actionRound,
                        pressed && PRESSED,
                    ]}>
                    <Icon name="arrow-down-tray" size={17} color={C.ink} />
                </Pressable>
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="添加到歌单"
                    onPress={() =>
                        showPanel("AddToMusicSheet", {
                            musicItem: musicList,
                            newSheetDefaultName: sheet.title,
                        })
                    }
                    style={({ pressed }) => [
                        styles.actionRound,
                        pressed && PRESSED,
                    ]}>
                    <Icon name="plus" size={17} color={C.ink} />
                </Pressable>
            </View>

            <View style={styles.note}>
                <View style={styles.noteHead}>
                    <Text style={styles.noteKicker}>店员 AL 的推荐</Text>
                    {notePending ? (
                        <Text style={styles.notePending}>
                            本机 AI 正在写…
                        </Text>
                    ) : null}
                </View>
                <Text style={styles.noteText}>{note}</Text>
            </View>

            <View style={styles.segment}>
                {[
                    ["tracks", `歌曲 ${musicList.length}`],
                    ["about", "介绍"],
                    ["similar", "相似"],
                ].map(([key, label]) => {
                    const active = segment === key;
                    return (
                        <Pressable
                            key={key}
                            accessibilityRole="button"
                            accessibilityState={{ selected: active }}
                            onPress={() => {
                                if (key === "similar") {
                                    navigation.navigate(
                                        ROUTE_PATH.RECOMMEND_SHEETS,
                                    );
                                    return;
                                }
                                setSegment(key as Segment);
                            }}
                            style={({ pressed }) => [
                                styles.segmentItem,
                                active && styles.segmentActive,
                                pressed && PRESSED,
                            ]}>
                            <Text
                                style={[
                                    styles.segmentText,
                                    active && styles.segmentTextActive,
                                ]}>
                                {label}
                            </Text>
                        </Pressable>
                    );
                })}
            </View>

            {segment === "about" ? (
                <View style={styles.about}>
                    <Text style={styles.aboutText}>
                        {sheet.description ||
                            "这张歌单还没有介绍。你可以在歌单详情里补充描述，让它在资料库里更好认。"}
                    </Text>
                </View>
            ) : null}

            {segment === "tracks" ? (
                <View style={styles.trackHead}>
                    <Text style={styles.trackHeadText}>曲目</Text>
                    <Text style={styles.trackHeadText}>
                        {musicList.length} 首
                    </Text>
                </View>
            ) : null}
        </View>
    );

    return (
        <View style={[styles.root, { paddingTop: insets.top + 12 }]}>
            <StatusBar barStyle="dark-content" backgroundColor={C.bg} />
            <FlashList
                data={segment === "tracks" ? musicList : []}
                keyExtractor={(item, index) =>
                    `${item.platform}-${item.id}-${index}`
                }
                estimatedItemSize={58}
                ListHeaderComponent={listHeader}
                renderItem={({ item, index }) => (
                    <TrackRow
                        item={item}
                        index={index}
                        active={
                            current?.platform === item.platform &&
                            current?.id === item.id
                        }
                        onPress={() =>
                            TrackPlayer.playWithReplacePlayList(
                                item,
                                musicList,
                            )
                        }
                    />
                )}
                ListFooterComponent={
                    <View style={styles.footerWrap}>
                        <MiniPlayer />
                    </View>
                }
                ListEmptyComponent={
                    segment === "tracks" ? (
                        sheet.$cloudLoading ? (
                            <Text style={styles.emptyText}>
                                正在从网易云同步歌单…
                            </Text>
                        ) : sheet.$cloudError ? (
                            <Pressable
                                accessibilityRole="button"
                                accessibilityLabel="重新从网易云同步歌单"
                                onPress={() => sheet.$cloudReload?.()}
                                style={({ pressed }) => [
                                    styles.retryBtn,
                                    pressed && PRESSED,
                                ]}>
                                <Text style={styles.retryBtnText}>
                                    {`同步失败：${sheet.$cloudError} · 点击重试`}
                                </Text>
                            </Pressable>
                        ) : (
                            <Text style={styles.emptyText}>
                                这个歌单还没有歌曲
                            </Text>
                        )
                    ) : null
                }
                showsVerticalScrollIndicator={false}
                contentContainerStyle={styles.listContent}
            />
        </View>
    );
}

const styles = StyleSheet.create({
    root: {
        flex: 1,
        backgroundColor: C.bg,
    },
    listContent: {
        paddingHorizontal: 20,
        paddingBottom: 40,
    },
    hero: {
        flexDirection: "row",
        gap: 14,
        marginTop: 12,
    },
    heroCopy: {
        flex: 1,
        minWidth: 0,
        justifyContent: "center",
    },
    heroKicker: {
        color: C.accent,
        fontSize: 7.5,
        fontWeight: "800",
        letterSpacing: 1.2,
    },
    heroTitle: {
        marginTop: 6,
        color: C.ink,
        fontSize: 22,
        fontWeight: "700",
        letterSpacing: -0.9,
    },
    heroSub: {
        marginTop: 6,
        color: C.faint,
        fontSize: 9.5,
    },
    tags: {
        marginTop: 10,
        flexDirection: "row",
        gap: 6,
    },
    tag: {
        height: 22,
        paddingHorizontal: 8,
        borderRadius: 11,
        backgroundColor: C.accentSoft,
        alignItems: "center",
        justifyContent: "center",
    },
    tagText: {
        color: C.accent,
        fontSize: 8,
        fontWeight: "600",
    },
    actions: {
        marginTop: 16,
        flexDirection: "row",
        alignItems: "center",
        gap: 9,
    },
    playAll: {
        flex: 1,
        height: 44,
        borderRadius: 22,
        backgroundColor: C.accent,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 7,
    },
    playAllText: {
        color: "#FFFFFF",
        fontSize: 12.5,
        fontWeight: "700",
    },
    actionRound: {
        width: 44,
        height: 44,
        borderRadius: 22,
        backgroundColor: C.card,
        borderWidth: 1,
        borderColor: C.line,
        alignItems: "center",
        justifyContent: "center",
    },
    note: {
        marginTop: 16,
        borderRadius: 18,
        backgroundColor: C.card,
        borderWidth: 1,
        borderColor: C.line,
        padding: 13,
    },
    noteKicker: {
        color: C.accent,
        fontSize: 8,
        fontWeight: "700",
        letterSpacing: 1,
    },
    noteHead: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
    },
    notePending: {
        color: C.faint,
        fontSize: 8,
    },
    noteText: {
        marginTop: 5,
        color: C.muted,
        fontSize: 10.5,
        lineHeight: 16,
    },
    segment: {
        marginTop: 16,
        height: 38,
        borderRadius: 12,
        backgroundColor: C.card2,
        padding: 3,
        flexDirection: "row",
    },
    segmentItem: {
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
        borderRadius: 10,
    },
    segmentActive: {
        backgroundColor: C.card,
    },
    segmentText: {
        color: C.faint,
        fontSize: 10.5,
        fontWeight: "600",
    },
    segmentTextActive: {
        color: C.ink,
    },
    trackHead: {
        marginTop: 16,
        marginBottom: 2,
        flexDirection: "row",
        justifyContent: "space-between",
        paddingHorizontal: 10,
    },
    trackHeadText: {
        color: C.faint,
        fontSize: 8.5,
        fontWeight: "700",
        letterSpacing: 1,
    },
    trackRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
        minHeight: 56,
        paddingVertical: 6,
        paddingHorizontal: 10,
        backgroundColor: "rgba(255,255,255,0.72)",
    },
    trackIndex: {
        width: 22,
        color: C.faint,
        fontSize: 9,
        textAlign: "center",
        fontVariant: ["tabular-nums"],
    },
    trackCoverWrap: {
        position: "relative",
    },
    trackPlaying: {
        ...StyleSheet.absoluteFillObject,
        borderRadius: 9,
        backgroundColor: "rgba(242,109,53,0.82)",
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 2,
    },
    trackBar: {
        width: 2,
        height: 15,
        borderRadius: 1,
        backgroundColor: "#FFFFFF",
    },
    trackCopy: {
        flex: 1,
        minWidth: 0,
    },
    trackTitle: {
        color: C.ink,
        fontSize: 11.5,
        fontWeight: "600",
    },
    trackSub: {
        marginTop: 3,
        color: C.faint,
        fontSize: 9.5,
    },
    trackTime: {
        color: C.faint,
        fontSize: 9,
        fontVariant: ["tabular-nums"],
    },
    about: {
        marginTop: 12,
        borderRadius: 18,
        backgroundColor: C.card,
        borderWidth: 1,
        borderColor: C.line,
        padding: 15,
    },
    aboutText: {
        color: C.muted,
        fontSize: 11,
        lineHeight: 18,
    },
    emptyText: {
        color: C.faint,
        fontSize: 10.5,
        textAlign: "center",
        paddingVertical: 30,
    },
    retryBtn: {
        alignSelf: "center",
        marginVertical: 24,
        paddingHorizontal: 16,
        paddingVertical: 10,
        borderRadius: 18,
        backgroundColor: C.card,
        borderWidth: 1,
        borderColor: C.line,
    },
    retryBtnText: {
        color: C.accent,
        fontSize: 10.5,
        fontWeight: "600",
        textAlign: "center",
    },
    footerWrap: {
        marginTop: 16,
    },
    mini: {
        borderRadius: 18,
        backgroundColor: C.card,
        borderWidth: 1,
        borderColor: C.line,
        padding: 9,
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
    },
    miniCopy: {
        flex: 1,
        minWidth: 0,
    },
    miniTitle: {
        color: C.ink,
        fontSize: 11,
        fontWeight: "700",
    },
    miniSub: {
        marginTop: 2,
        color: C.faint,
        fontSize: 8.5,
    },
    miniProgress: {
        marginTop: 5,
        height: 2,
        borderRadius: 1,
        backgroundColor: C.card2,
        overflow: "hidden",
    },
    miniFill: {
        height: "100%",
        backgroundColor: C.accent,
    },
    miniPlay: {
        width: 34,
        height: 34,
        borderRadius: 17,
        backgroundColor: C.card2,
        alignItems: "center",
        justifyContent: "center",
    },
});