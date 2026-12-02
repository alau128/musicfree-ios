import React, { useState } from "react";
import {
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    View,
    useWindowDimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useNavigation } from "@react-navigation/native";
import Slider from "@react-native-community/slider";
import StatusBar from "@/components/base/statusBar";
import Icon from "@/components/base/icon";
import { showPanel } from "@/components/panels/usePanel";
import { ROUTE_PATH } from "@/core/router";
import TrackPlayer, {
    useCurrentMusic,
    useMusicQuality,
    useMusicState,
    usePlayList,
    useProgress,
    useRepeatMode,
} from "@/core/trackPlayer";
import { musicIsPaused } from "@/utils/trackUtils";
import MusicSheet, { useFavorite } from "@/core/musicSheet";
import LocalMusicSheet from "@/core/localMusicSheet";
import downloader from "@/core/downloader";
import PersistStatus from "@/utils/persistStatus";
import Toast from "@/utils/toast";
import repeatModeConst, { MusicRepeatMode } from "@/constants/repeatModeConst";
import ThemedLyricsPanel from "@/pages/themes/shared/player/ThemedLyricsPanel";
import { C, PRESSED, Cover, formatDuration } from "./components";

type Segment = "now" | "lyrics" | "queue";

const LYRICS_THEME = {
    background: C.bg,
    scrim: [
        "rgba(243,239,232,0.55)",
        "rgba(243,239,232,0.86)",
        "#F3EFE8",
    ] as [string, string, string],
    text: C.ink,
    textMuted: "rgba(28,28,30,0.55)",
    textFaint: "rgba(28,28,30,0.35)",
    accent: C.accent,
    accentInk: "#FFFFFF",
    border: "rgba(28,28,30,0.12)",
    dark: false,
    coverRadius: 12,
};

const QUALITY_LABEL: Record<string, string> = {
    low: "低",
    standard: "标准",
    high: "高",
    super: "超高",
    master: "母带",
};

export default function CupertinoPlayer() {
    const navigation = useNavigation<any>();
    const insets = useSafeAreaInsets();
    const { width } = useWindowDimensions();
    const music = useCurrentMusic();
    const state = useMusicState();
    const progress = useProgress(500);
    const playList = usePlayList();
    const repeatMode = useRepeatMode();
    const isFavorite = useFavorite(music);
    const currentQuality = useMusicQuality();
    const isDownloaded = LocalMusicSheet.useIsLocal(music);
    const rate = PersistStatus.useValue("music.rate", 100);
    const [segment, setSegment] = useState<Segment>("now");

    const paused = musicIsPaused(state);
    const duration =
        progress?.duration && progress.duration > 0 ? progress.duration : 0;
    const position =
        progress?.position && progress.position > 0 ? progress.position : 0;
    const coverSize =
        segment === "lyrics"
            ? Math.min(width - 190, 168)
            : Math.min(width - 84, 320);
    const rateLabel = `${(Number(rate) / 100).toFixed(1)}x`;
    const repeat = repeatModeConst[repeatMode] ?? repeatModeConst[MusicRepeatMode.QUEUE];

    const fromAiDaily = !!(music?.aiDailyReason || music?.aiDailyDate);
    const subtitle = fromAiDaily
        ? "来自 AI 日推 · 今晚的序列"
        : music?.platform || "本地播放";

    if (!music) {
        return (
            <View style={[styles.emptyRoot, { paddingTop: insets.top + 20 }]}>
                <StatusBar barStyle="dark-content" backgroundColor={C.bg} />
                <Text style={styles.emptyText}>还没有正在播放的歌曲</Text>
                <Pressable
                    accessibilityRole="button"
                    onPress={() => navigation.goBack()}
                    style={({ pressed }) => [
                        styles.emptyButton,
                        pressed && PRESSED,
                    ]}>
                    <Text style={styles.emptyButtonText}>返回</Text>
                </Pressable>
            </View>
        );
    }

    return (
        <View style={[styles.root, { paddingTop: insets.top + 4 }]}>
            <StatusBar barStyle="dark-content" backgroundColor={C.bg} />
            <ScrollView
                showsVerticalScrollIndicator={false}
                contentContainerStyle={[styles.content, { flexGrow: 1 }]}>
                <View style={styles.topBar}>
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="收起播放器"
                        onPress={() => navigation.goBack()}
                        style={({ pressed }) => [
                            styles.round,
                            pressed && PRESSED,
                        ]}>
                        <Icon name="arrow-left" size={18} color={C.ink} />
                    </Pressable>
                    <View style={styles.topCopy}>
                        <Text style={styles.topKicker}>LIVE ACTIVITY</Text>
                        <Text numberOfLines={1} style={styles.topSub}>
                            {subtitle}
                        </Text>
                    </View>
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="更多"
                        onPress={() =>
                            showPanel("MusicItemOptions", {
                                musicItem: music,
                                from: ROUTE_PATH.MUSIC_DETAIL,
                            })
                        }
                        style={({ pressed }) => [
                            styles.round,
                            pressed && PRESSED,
                        ]}>
                        <Icon
                            name="ellipsis-vertical"
                            size={18}
                            color={C.ink}
                        />
                    </Pressable>
                </View>

                <View style={styles.coverStage}>
                    <Cover
                        uri={music.artwork}
                        size={coverSize}
                        radius={26}
                        style={styles.cover}
                    />
                    <View style={styles.liveChip}>
                        <View style={styles.liveDot} />
                        <Text style={styles.liveText}>LIVE</Text>
                    </View>
                </View>

                <View style={styles.meta}>
                    <View style={styles.metaCopy}>
                        <Text numberOfLines={1} style={styles.title}>
                            {music.title}
                        </Text>
                        <Text numberOfLines={1} style={styles.artist}>
                            {[music.artist, music.album]
                                .filter(Boolean)
                                .join(" · ")}
                        </Text>
                    </View>
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={isFavorite ? "取消收藏" : "收藏"}
                        onPress={() => {
                            if (isFavorite) {
                                MusicSheet.removeMusic(
                                    MusicSheet.defaultSheet.id,
                                    music,
                                );
                            } else {
                                MusicSheet.addMusic(
                                    MusicSheet.defaultSheet.id,
                                    music,
                                );
                            }
                        }}
                        style={({ pressed }) => [
                            styles.heart,
                            pressed && PRESSED,
                        ]}>
                        <Icon
                            name={isFavorite ? "heart" : "heart-outline"}
                            size={22}
                            color={isFavorite ? C.danger : C.faint}
                        />
                    </Pressable>
                </View>

                <View style={styles.segment}>
                    {[
                        ["now", "正在播放"],
                        ["lyrics", "歌词"],
                    ].map(([key, label]) => {
                        const active = segment === key;
                        return (
                            <Pressable
                                key={key}
                                accessibilityRole="button"
                                accessibilityState={{ selected: active }}
                                onPress={() => setSegment(key as Segment)}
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

                {segment === "now" ? (
                    <>
                        <View style={styles.progressWrap}>
                            <Slider
                                minimumValue={0}
                                maximumValue={duration || 1}
                                value={Math.min(position, duration || 1)}
                                onSlidingComplete={value =>
                                    TrackPlayer.seekTo(value)
                                }
                                minimumTrackTintColor={C.accent}
                                maximumTrackTintColor={C.card2}
                                thumbTintColor={C.accent}
                                style={styles.slider}
                            />
                            <View style={styles.times}>
                                <Text style={styles.time}>
                                    {formatDuration(position)}
                                </Text>
                                <Text style={styles.time}>
                                    {formatDuration(duration)}
                                </Text>
                            </View>
                        </View>

                        <View style={styles.controls}>
                            <Pressable
                                accessibilityRole="button"
                                accessibilityLabel={repeat.text}
                                onPress={() => TrackPlayer.toggleRepeatMode()}
                                style={({ pressed }) => [
                                    styles.controlSmall,
                                    pressed && PRESSED,
                                ]}>
                                <Icon
                                    name={repeat.icon}
                                    size={18}
                                    color={C.faint}
                                />
                                <Text style={styles.controlHint}>
                                    {repeat.text}
                                </Text>
                            </Pressable>
                            <Pressable
                                accessibilityRole="button"
                                accessibilityLabel="上一首"
                                onPress={() => TrackPlayer.skipToPrevious()}
                                style={({ pressed }) => [
                                    styles.skip,
                                    pressed && PRESSED,
                                ]}>
                                <Icon
                                    name="skip-left"
                                    size={26}
                                    color={C.ink}
                                />
                            </Pressable>
                            <Pressable
                                accessibilityRole="button"
                                accessibilityLabel={paused ? "播放" : "暂停"}
                                onPress={async () => {
                                    if (paused) {
                                        await TrackPlayer.play();
                                    } else {
                                        await TrackPlayer.pause();
                                    }
                                }}
                                style={({ pressed }) => [
                                    styles.playButton,
                                    pressed && PRESSED,
                                ]}>
                                <Icon
                                    name={paused ? "play" : "pause"}
                                    size={26}
                                    color="#FFFFFF"
                                />
                            </Pressable>
                            <Pressable
                                accessibilityRole="button"
                                accessibilityLabel="下一首"
                                onPress={() => TrackPlayer.skipToNext()}
                                style={({ pressed }) => [
                                    styles.skip,
                                    pressed && PRESSED,
                                ]}>
                                <Icon
                                    name="skip-right"
                                    size={26}
                                    color={C.ink}
                                />
                            </Pressable>
                            <Pressable
                                accessibilityRole="button"
                                accessibilityLabel="播放队列"
                                onPress={() => setSegment("queue")}
                                style={({ pressed }) => [
                                    styles.controlSmall,
                                    pressed && PRESSED,
                                ]}>
                                <Icon
                                    name="playlist"
                                    size={18}
                                    color={C.faint}
                                />
                                <Text style={styles.controlHint}>
                                    {playList.length}
                                </Text>
                            </Pressable>
                        </View>

                        <View style={styles.quick}>
                            <Quick
                                icon="identification"
                                label={QUALITY_LABEL[currentQuality] ??
                                    currentQuality}
                                onPress={() =>
                                    showPanel("MusicQuality", {
                                        musicItem: music,
                                        async onQualityPress(quality) {
                                            const changed =
                                                await TrackPlayer.changeQuality(
                                                    quality,
                                                );
                                            if (!changed) {
                                                Toast.warn(
                                                    "当前音乐不支持该音质",
                                                );
                                            }
                                        },
                                    })
                                }
                            />
                            <Quick
                                icon={
                                    isDownloaded
                                        ? "check-circle-outline"
                                        : "arrow-down-tray"
                                }
                                label={isDownloaded ? "已下载" : "下载"}
                                active={isDownloaded}
                                onPress={() => {
                                    if (!isDownloaded) {
                                        showPanel("MusicQuality", {
                                            type: "download",
                                            musicItem: music,
                                            async onQualityPress(quality) {
                                                downloader.download(
                                                    music,
                                                    quality,
                                                );
                                            },
                                        });
                                    }
                                }}
                            />
                            <Quick
                                icon="clock-outline"
                                label={rateLabel}
                                onPress={() =>
                                    showPanel("PlayRate", {
                                        async onRatePress(newRate) {
                                            if (rate !== newRate) {
                                                try {
                                                    await TrackPlayer.setRate(
                                                        newRate / 100,
                                                    );
                                                    PersistStatus.set(
                                                        "music.rate",
                                                        newRate,
                                                    );
                                                } catch {}
                                            }
                                        },
                                    })
                                }
                            />
                        </View>
                    </>
                ) : null}

                {segment === "queue" ? (
                    <View style={styles.queueCard}>
                        <Text style={styles.queueHead}>
                            播放队列 · {playList.length} 首
                        </Text>
                        <ScrollView
                            nestedScrollEnabled
                            showsVerticalScrollIndicator={false}
                            style={styles.queueScroll}>
                            {playList.slice(0, 100).map((item, index) => {
                                const active =
                                    item.platform === music.platform &&
                                    item.id === music.id;
                                return (
                                    <Pressable
                                        key={`${item.platform}-${item.id}-${index}`}
                                        accessibilityRole="button"
                                        onPress={() =>
                                            TrackPlayer.play(item)
                                        }
                                        style={({ pressed }) => [
                                            styles.queueRow,
                                            pressed && PRESSED,
                                        ]}>
                                        <Text style={styles.queueIndex}>
                                            {active ? "▶" : index + 1}
                                        </Text>
                                        <Cover
                                            uri={item.artwork}
                                            size={34}
                                            radius={8}
                                        />
                                        <View style={styles.queueCopy}>
                                            <Text
                                                numberOfLines={1}
                                                style={[
                                                    styles.queueTitle,
                                                    active &&
                                                        styles.queueTitleActive,
                                                ]}>
                                                {item.title}
                                            </Text>
                                            <Text
                                                numberOfLines={1}
                                                style={styles.queueSub}>
                                                {item.artist}
                                            </Text>
                                        </View>
                                        <Text style={styles.queueDuration}>
                                            {formatDuration(item.duration)}
                                        </Text>
                                    </Pressable>
                                );
                            })}
                        </ScrollView>
                    </View>
                ) : null}

                <Text style={styles.footer}>
                    AL RECORDS · LIVE ACTIVITY · 本地播放
                </Text>
            </ScrollView>
            {segment === "lyrics" ? (
                <ThemedLyricsPanel
                    visible
                    onClose={() => setSegment("now")}
                    theme={LYRICS_THEME}
                    kicker="歌词 · Cupertino Records"
                    sideLabel="AL MUSIC"
                />
            ) : null}
        </View>
    );
}

function Quick({
    icon,
    label,
    active,
    onPress,
}: {
    icon: any;
    label: string;
    active?: boolean;
    onPress?: () => void;
}) {
    return (
        <Pressable
            accessibilityRole="button"
            accessibilityLabel={label}
            onPress={onPress}
            style={({ pressed }) => [
                styles.quickItem,
                pressed && PRESSED,
            ]}>
            <Icon
                name={icon}
                size={19}
                color={active ? C.accent : C.muted}
            />
            <Text
                numberOfLines={1}
                style={[
                    styles.quickLabel,
                    active && { color: C.accent },
                ]}>
                {label}
            </Text>
        </Pressable>
    );
}

const styles = StyleSheet.create({
    root: {
        flex: 1,
        backgroundColor: C.bg,
    },
    content: {
        paddingHorizontal: 20,
        paddingBottom: 24,
        flexGrow: 1,
    },
    topBar: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 12,
    },
    topCopy: {
        flex: 1,
        alignItems: "center",
    },
    topKicker: {
        color: C.faint,
        fontSize: 7,
        fontWeight: "700",
        letterSpacing: 1.5,
    },
    topSub: {
        marginTop: 2,
        color: C.muted,
        fontSize: 9,
    },
    round: {
        width: 38,
        height: 38,
        borderRadius: 19,
        backgroundColor: C.card,
        borderWidth: 1,
        borderColor: C.line,
        alignItems: "center",
        justifyContent: "center",
    },
    coverStage: {
        flex: 1,
        minHeight: 240,
        justifyContent: "center",
        marginTop: 10,
        alignItems: "center",
    },
    cover: {
        shadowColor: "#3A2A1A",
        shadowOpacity: 0.22,
        shadowRadius: 26,
        shadowOffset: { width: 0, height: 16 },
        elevation: 10,
    },
    liveChip: {
        position: "absolute",
        right: 24,
        bottom: 12,
        height: 24,
        paddingHorizontal: 10,
        borderRadius: 12,
        backgroundColor: "rgba(255,255,255,0.9)",
        flexDirection: "row",
        alignItems: "center",
        gap: 5,
    },
    liveDot: {
        width: 5,
        height: 5,
        borderRadius: 3,
        backgroundColor: C.danger,
    },
    liveText: {
        color: C.ink,
        fontSize: 7.5,
        fontWeight: "800",
        letterSpacing: 1.2,
    },
    meta: {
        marginTop: 26,
        flexDirection: "row",
        alignItems: "center",
    },
    metaCopy: {
        flex: 1,
        minWidth: 0,
    },
    title: {
        color: C.ink,
        fontSize: 23,
        fontWeight: "700",
        letterSpacing: -0.9,
    },
    artist: {
        marginTop: 5,
        color: C.faint,
        fontSize: 11,
    },
    heart: {
        width: 42,
        height: 42,
        alignItems: "center",
        justifyContent: "center",
    },
    segment: {
        marginTop: 20,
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
        shadowColor: "#5A4A3A",
        shadowOpacity: 0.1,
        shadowRadius: 4,
        shadowOffset: { width: 0, height: 2 },
        elevation: 2,
    },
    segmentText: {
        color: C.faint,
        fontSize: 10.5,
        fontWeight: "600",
    },
    segmentTextActive: {
        color: C.ink,
    },
    progressWrap: {
        marginTop: 20,
    },
    slider: {
        width: "100%",
        height: 28,
    },
    times: {
        marginTop: -4,
        flexDirection: "row",
        justifyContent: "space-between",
        paddingHorizontal: 3,
    },
    time: {
        color: C.faint,
        fontSize: 9,
        fontVariant: ["tabular-nums"],
    },
    controls: {
        marginTop: 12,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        paddingHorizontal: 4,
    },
    controlSmall: {
        width: 52,
        alignItems: "center",
        gap: 4,
    },
    controlHint: {
        color: C.faint,
        fontSize: 7.5,
    },
    skip: {
        width: 48,
        height: 48,
        alignItems: "center",
        justifyContent: "center",
    },
    playButton: {
        width: 62,
        height: 62,
        borderRadius: 31,
        backgroundColor: C.accent,
        alignItems: "center",
        justifyContent: "center",
        shadowColor: C.accent,
        shadowOpacity: 0.28,
        shadowRadius: 14,
        shadowOffset: { width: 0, height: 7 },
        elevation: 6,
    },
    quick: {
        marginTop: 30,
        flexDirection: "row",
        justifyContent: "space-around",
        paddingHorizontal: 2,
    },
    quickItem: {
        width: 48,
        alignItems: "center",
        gap: 5,
    },
    quickLabel: {
        color: C.muted,
        fontSize: 8.5,
        fontWeight: "600",
        maxWidth: 50,
    },
    lyricCard: {
        flexGrow: 1,
        marginTop: 18,
        minHeight: 420,
        maxHeight: 760,
        borderRadius: 20,
        backgroundColor: C.card,
        borderWidth: 1,
        borderColor: C.line,
        paddingHorizontal: 18,
        paddingTop: 16,
        paddingBottom: 12,
    },
    lyricHead: {
        marginBottom: 8,
        paddingBottom: 10,
        borderBottomWidth: 1,
        borderBottomColor: C.line,
    },
    lyricHeadKicker: {
        color: C.accent,
        fontSize: 7.5,
        fontWeight: "800",
        letterSpacing: 1.4,
    },
    lyricHeadTitle: {
        marginTop: 4,
        color: C.ink,
        fontSize: 12.5,
        fontWeight: "700",
    },
    lyricScroll: {
        flex: 1,
    },
    lyricLineWrap: {
        paddingVertical: 10,
    },
    lyricLine: {
        color: C.muted,
        fontSize: 15.5,
        lineHeight: 24,
    },
    lyricLineActive: {
        color: C.accent,
        fontWeight: "700",
    },
    lyricTrans: {
        marginTop: 4,
        color: C.faint,
        fontSize: 11,
        lineHeight: 17,
    },
    lyricTransActive: {
        color: "rgba(242,109,53,0.72)",
    },
    lyricMuted: {
        color: C.faint,
        fontSize: 11,
        textAlign: "center",
        marginVertical: 40,
    },
    queueCard: {
        flexGrow: 1,
        marginTop: 16,
        borderRadius: 18,
        backgroundColor: C.card,
        borderWidth: 1,
        borderColor: C.line,
        padding: 12,
        maxHeight: 700,
    },
    queueHead: {
        color: C.faint,
        fontSize: 8.5,
        fontWeight: "700",
        letterSpacing: 1,
        marginBottom: 6,
    },
    queueScroll: {
        flex: 1,
    },
    queueRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
        paddingVertical: 7,
    },
    queueIndex: {
        width: 18,
        color: C.faint,
        fontSize: 9,
        textAlign: "center",
    },
    queueCopy: {
        flex: 1,
        minWidth: 0,
    },
    queueTitle: {
        color: C.ink,
        fontSize: 11,
        fontWeight: "600",
    },
    queueTitleActive: {
        color: C.accent,
    },
    queueSub: {
        marginTop: 2,
        color: C.faint,
        fontSize: 9,
    },
    queueDuration: {
        color: C.faint,
        fontSize: 9,
    },
    footer: {
        marginTop: 34,
        textAlign: "center",
        color: C.faint,
        fontSize: 7.5,
        letterSpacing: 1.3,
    },
    emptyRoot: {
        flex: 1,
        backgroundColor: C.bg,
        alignItems: "center",
        justifyContent: "center",
        gap: 16,
    },
    emptyText: {
        color: C.faint,
        fontSize: 12,
    },
    emptyButton: {
        height: 36,
        paddingHorizontal: 18,
        borderRadius: 18,
        backgroundColor: C.card,
        borderWidth: 1,
        borderColor: C.line,
        alignItems: "center",
        justifyContent: "center",
    },
    emptyButtonText: {
        color: C.ink,
        fontSize: 11,
        fontWeight: "600",
    },
});
