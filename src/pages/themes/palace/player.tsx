import React, { useEffect, useState } from "react";
import {
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useNavigation } from "@react-navigation/native";
import LinearGradient from "react-native-linear-gradient";
import Slider from "@react-native-community/slider";
import StatusBar from "@/components/base/statusBar";
import Icon from "@/components/base/icon";
import { showPanel } from "@/components/panels/usePanel";
import { useParams } from "@/core/router";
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
import { openPlayRatePanel } from "@/pages/themes/shared/player/playerActions";
import { CineCover, Cover, P, PRESSED, formatDuration } from "./components";

type Tab = "subtitle" | "queue" | "info";

const QUALITY_LABEL: Record<string, string> = {
    low: "低",
    standard: "标准",
    high: "高",
    super: "超高",
    master: "母带",
};

const LYRICS_THEME = {
    background: P.bg,
    scrim: [
        "rgba(5,6,8,0.55)",
        "rgba(5,6,8,0.86)",
        "#050608",
    ] as [string, string, string],
    text: P.text,
    textMuted: "rgba(242,238,229,0.55)",
    textFaint: "rgba(242,238,229,0.36)",
    accent: P.brass,
    accentInk: P.onAmber,
    border: "rgba(232,180,100,0.22)",
    dark: true,
    coverRadius: 4,
};

function Quick({
    icon,
    label,
    onPress,
    active,
}: {
    icon: any;
    label: string;
    onPress: () => void;
    active?: boolean;
}) {
    return (
        <Pressable
            accessibilityRole="button"
            accessibilityLabel={label}
            onPress={onPress}
            style={({ pressed }) => [
                styles.quick,
                pressed && PRESSED,
            ]}>
            <Icon
                name={icon}
                size={14}
                color={active ? P.accent : P.brass}
            />
            <Text
                numberOfLines={1}
                style={[styles.quickText, active && styles.quickTextOn]}>
                {label}
            </Text>
        </Pressable>
    );
}

export default function PalacePlayer() {
    const navigation = useNavigation<any>();
    const insets = useSafeAreaInsets();
    const { open: openTarget } = useParams<"music-detail">() ?? {};
    const music = useCurrentMusic();
    const state = useMusicState();
    const progress = useProgress(500);
    const playList = usePlayList();
    const repeatMode = useRepeatMode();
    const isFavorite = useFavorite(music);
    const currentQuality = useMusicQuality();
    const isDownloaded = LocalMusicSheet.useIsLocal(music);
    const rate = PersistStatus.useValue("music.rate", 100);
    const [tab, setTab] = useState<Tab | null>(
        openTarget === "queue" ? "queue" : null,
    );
    const [dragPosition, setDragPosition] = useState<number | null>(null);

    useEffect(() => {
        if (openTarget === "queue") {
            setTab("queue");
        }
    }, [openTarget]);

    const paused = musicIsPaused(state);
    const duration =
        progress?.duration && progress.duration > 0 ? progress.duration : 0;
    const position =
        progress?.position && progress.position > 0 ? progress.position : 0;
    const percent =
        duration > 0 ? Math.min(100, (100 * position) / duration) : 0;
    const shownPercent =
        duration > 0 && dragPosition != null
            ? Math.min(100, (100 * dragPosition) / duration)
            : percent;
    const rateLabel = `${(Number(rate) / 100).toFixed(1)}x`;
    const repeat =
        repeatModeConst[repeatMode] ?? repeatModeConst[MusicRepeatMode.QUEUE];

    if (!music) {
        return (
            <View style={[styles.empty, { paddingTop: insets.top + 20 }]}>
                <StatusBar barStyle="light-content" backgroundColor={P.deep} />
                <Text style={styles.emptyText}>影厅里还没有正在播放的歌曲</Text>
                <Pressable
                    accessibilityRole="button"
                    onPress={() => navigation.goBack()}
                    style={({ pressed }) => [
                        styles.ghost,
                        pressed && PRESSED,
                    ]}>
                    <Text style={styles.ghostText}>返回</Text>
                </Pressable>
            </View>
        );
    }

    return (
        <View style={[styles.root, { paddingTop: insets.top + 2 }]}>
            <StatusBar barStyle="light-content" backgroundColor={P.deep} />
            <ScrollView
                showsVerticalScrollIndicator={false}
                contentContainerStyle={[
                    styles.content,
                    { paddingBottom: insets.bottom + 12 },
                ]}>
                <View style={styles.top}>
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="收起播放器"
                        onPress={() => navigation.goBack()}
                        style={({ pressed }) => [
                            styles.topBtn,
                            pressed && PRESSED,
                        ]}>
                        <Icon name="arrow-left" size={15} color={P.text2} />
                    </Pressable>
                    <View style={styles.topCopy}>
                        <Text style={styles.topKicker}>正在播放</Text>
                        <Text numberOfLines={1} style={styles.topTitle}>
                            AL 影院 · 1 号厅
                        </Text>
                    </View>
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="更多"
                        onPress={() =>
                            showPanel("MusicItemOptions", {
                                musicItem: music,
                            })
                        }
                        style={({ pressed }) => [
                            styles.topBtn,
                            pressed && PRESSED,
                        ]}>
                        <Icon
                            name="ellipsis-vertical"
                            size={15}
                            color={P.text2}
                        />
                    </Pressable>
                </View>

                <View style={styles.screenArea}>
                    <View style={styles.stageGlow} pointerEvents="none" />
                    <View style={styles.stageLedL} pointerEvents="none" />
                    <View style={styles.stageLedR} pointerEvents="none" />
                    <View style={styles.frame}>
                        <CineCover
                            uri={music.artwork}
                            size={303}
                            radius={0}
                            style={styles.frameImg}
                        />
                        <LinearGradient
                            colors={[
                                "rgba(5,6,8,0.04)",
                                "rgba(5,6,8,0.12)",
                                "rgba(5,6,8,0.68)",
                            ]}
                            locations={[0, 0.62, 1]}
                            style={StyleSheet.absoluteFill}
                        />
                        <View style={styles.frameInner} pointerEvents="none" />
                        <Text style={styles.subtitle}>全景声</Text>
                    </View>
                    <Text style={styles.reelBadge}>4K 激光 · 全景声</Text>
                </View>

                <View style={styles.meta}>
                    <View style={styles.metaCopy}>
                        <Text numberOfLines={1} style={styles.metaTitle}>
                            {music.title}
                        </Text>
                        <Text numberOfLines={1} style={styles.metaSub}>
                            {[music.artist, music.album]
                                .filter(Boolean)
                                .join(" · ")}
                        </Text>
                    </View>
                    <View style={styles.metaRight}>
                        <Text style={styles.runtime}>
                            {formatDuration(duration)}
                        </Text>
                        <Text style={styles.metaBadge}>全景声</Text>
                    </View>
                </View>

                <View style={styles.filmWrap}>
                    <View style={styles.progressTrack}>
                        <View
                            style={[
                                styles.progressFill,
                                { width: `${shownPercent}%` },
                            ]}
                        />
                        <View
                            style={[
                                styles.progressThumb,
                                { left: `${shownPercent}%` },
                            ]}
                        />
                    </View>
                    <Slider
                        style={styles.filmSlider}
                        minimumValue={0}
                        maximumValue={Math.max(duration, 1)}
                        value={dragPosition ?? position}
                        minimumTrackTintColor="transparent"
                        maximumTrackTintColor="transparent"
                        thumbTintColor="transparent"
                        disabled={!duration}
                        onSlidingStart={() => setDragPosition(position)}
                        onValueChange={setDragPosition}
                        onSlidingComplete={value => {
                            setDragPosition(null);
                            TrackPlayer.seekTo(
                                Math.min(value, Math.max(duration - 1, 0)),
                            );
                        }}
                    />
                </View>

                <View style={styles.controlPanel}>
                    <View style={styles.controls}>
                        <Pressable
                            accessibilityRole="button"
                            accessibilityLabel={repeat.text}
                            onPress={() => TrackPlayer.toggleRepeatMode()}
                            style={({ pressed }) => [
                                styles.ctrlSmall,
                                pressed && PRESSED,
                            ]}>
                            <Icon
                                name={repeat.icon}
                                size={15}
                                color={P.brassDim}
                            />
                            <Text style={styles.ctrlHint}>列表</Text>
                        </Pressable>
                        <Pressable
                            accessibilityRole="button"
                            accessibilityLabel="上一首"
                            onPress={() => TrackPlayer.skipToPrevious()}
                            style={({ pressed }) => [
                                styles.ctrl,
                                pressed && PRESSED,
                            ]}>
                            <Icon
                                name="skip-left"
                                size={22}
                                color={P.text}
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
                                styles.playBtn,
                                pressed && PRESSED,
                            ]}>
                            <Icon
                                name={paused ? "play" : "pause"}
                                size={22}
                                color={P.onAmber}
                            />
                        </Pressable>
                        <Pressable
                            accessibilityRole="button"
                            accessibilityLabel="下一首"
                            onPress={() => TrackPlayer.skipToNext()}
                            style={({ pressed }) => [
                                styles.ctrl,
                                pressed && PRESSED,
                            ]}>
                            <Icon
                                name="skip-right"
                                size={22}
                                color={P.text}
                            />
                        </Pressable>
                    </View>

                    <View style={styles.quickRow}>
                        <Quick
                            icon={isFavorite ? "heart" : "heart-outline"}
                            label={isFavorite ? "已收藏" : "收藏"}
                            active={isFavorite}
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
                        />
                        <Quick
                            icon="identification"
                            label={
                                QUALITY_LABEL[currentQuality] ??
                                currentQuality ??
                                "音质"
                            }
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
                            icon="arrow-down-tray"
                            label={isDownloaded ? "已下载" : "下载"}
                            active={isDownloaded}
                            onPress={() => {
                                if (!isDownloaded) {
                                    downloader.download(music);
                                }
                            }}
                        />
                        <Quick
                            icon="clock-outline"
                            label={rateLabel}
                            onPress={() => openPlayRatePanel()}
                        />
                    </View>
                </View>

                <View style={styles.tabs}>
                    {[
                        ["subtitle", "歌词"],
                        ["queue", "队列"],
                        ["info", "影厅信息"],
                    ].map(([key, label]) => {
                        const active = tab === key;
                        return (
                            <Pressable
                                key={key}
                                accessibilityRole="button"
                                accessibilityState={{ selected: active }}
                                onPress={() => setTab(tab === key ? null : (key as Tab))}
                                style={({ pressed }) => [
                                    styles.tab,
                                    active && styles.tabOn,
                                    pressed && PRESSED,
                                ]}>
                                <Text
                                    style={[
                                        styles.tabText,
                                        active && styles.tabTextOn,
                                    ]}>
                                    {label}
                                </Text>
                            </Pressable>
                        );
                    })}
                </View>

                {tab === "queue" ? (
                    <View style={styles.panel}>
                        <ScrollView
                            nestedScrollEnabled
                            showsVerticalScrollIndicator={false}
                            style={styles.lyricScroll}>
                            {playList.slice(0, 100).map((item, index) => {
                                const active =
                                    item.platform === music.platform &&
                                    item.id === music.id;
                                return (
                                    <Pressable
                                        key={`${item.platform}-${item.id}-${index}`}
                                        accessibilityRole="button"
                                        onPress={() => TrackPlayer.play(item)}
                                        style={({ pressed }) => [
                                            styles.queueRow,
                                            pressed && PRESSED,
                                        ]}>
                                        <Text style={styles.queueIndex}>
                                            {active ? "▶" : `${index + 1}`}
                                        </Text>
                                        <Cover
                                            uri={item.artwork}
                                            size={30}
                                            radius={0}
                                        />
                                        <View style={styles.queueCopy}>
                                            <Text
                                                numberOfLines={1}
                                                style={[
                                                    styles.queueTitle,
                                                    active &&
                                                        styles.queueTitleOn,
                                                ]}>
                                                {item.title}
                                            </Text>
                                            <Text
                                                numberOfLines={1}
                                                style={styles.queueSub}>
                                                {item.artist}
                                            </Text>
                                        </View>
                                        <Text style={styles.queueTime}>
                                            {formatDuration(item.duration)}
                                        </Text>
                                    </Pressable>
                                );
                            })}
                        </ScrollView>
                    </View>
                ) : null}

                {tab === "info" ? (
                    <View style={styles.panel}>
                        <View style={styles.infoRow}>
                            <Text style={styles.infoKey}>片源</Text>
                            <Text style={styles.infoValue}>
                                {music.platform || "本地"}
                            </Text>
                        </View>
                        <View style={styles.infoRow}>
                            <Text style={styles.infoKey}>音轨</Text>
                            <Text style={styles.infoValue}>
                                {QUALITY_LABEL[currentQuality] ??
                                    currentQuality ??
                                    "标准"}
                            </Text>
                        </View>
                        <View style={styles.infoRow}>
                            <Text style={styles.infoKey}>制式</Text>
                            <Text style={styles.infoValue}>
                                全景声 · 7.1.4
                            </Text>
                        </View>
                        <Text style={styles.infoFoot}>
                            AL 影院 · 1 号厅 · LOCAL
                        </Text>
                    </View>
                ) : null}
            </ScrollView>
            {tab === "subtitle" ? (
                <ThemedLyricsPanel
                    visible
                    onClose={() => setTab(null)}
                    theme={LYRICS_THEME}
                    kicker="歌词 · 全景声"
                    sideLabel="AL"
                />
            ) : null}
        </View>
    );
}

const styles = StyleSheet.create({
    root: {
        flex: 1,
        backgroundColor: P.bg,
    },
    content: {
        paddingHorizontal: 30,
        flexGrow: 1,
    },
    empty: {
        flex: 1,
        backgroundColor: P.bg,
        alignItems: "center",
        justifyContent: "center",
        gap: 14,
    },
    emptyText: {
        color: P.text2,
        fontSize: 12,
    },
    ghost: {
        height: 34,
        paddingHorizontal: 16,
        borderWidth: 1,
        borderColor: P.lineStrong,
        alignItems: "center",
        justifyContent: "center",
    },
    ghostText: {
        color: P.brass,
        fontSize: 9,
    },
    top: {
        height: 40,
        flexDirection: "row",
        alignItems: "center",
    },
    topBtn: {
        width: 34,
        height: 34,
        borderRadius: 17,
        borderWidth: 1,
        borderColor: "rgba(255,255,255,0.10)",
        backgroundColor: "rgba(255,255,255,0.04)",
        alignItems: "center",
        justifyContent: "center",
    },
    topCopy: {
        flex: 1,
        alignItems: "center",
        paddingHorizontal: 10,
    },
    topKicker: {
        color: P.brass,
        fontSize: 6,
        fontFamily: "monospace",
        letterSpacing: 1.2,
    },
    topTitle: {
        marginTop: 3,
        color: P.text2,
        fontFamily: "sans-serif",
        fontSize: 8.5,
    },
    screenArea: {
        flex: 1,
        minHeight: 300,
        marginTop: 10,
        alignItems: "center",
        justifyContent: "center",
        position: "relative",
    },
    stageGlow: {
        position: "absolute",
        width: 300,
        height: 300,
        borderRadius: 150,
        backgroundColor: "rgba(232,180,100,0.10)",
        shadowColor: P.brass,
        shadowOffset: { width: 0, height: 0 },
        shadowOpacity: 0.24,
        shadowRadius: 42,
        elevation: 2,
    },
    stageLedL: {
        position: "absolute",
        left: 8,
        top: 62,
        bottom: 62,
        width: 2,
        borderRadius: 2,
        backgroundColor: "rgba(232,180,100,0.45)",
        shadowColor: P.brass,
        shadowOffset: { width: 0, height: 0 },
        shadowOpacity: 0.55,
        shadowRadius: 8,
    },
    stageLedR: {
        position: "absolute",
        right: 8,
        top: 62,
        bottom: 62,
        width: 2,
        borderRadius: 2,
        backgroundColor: "rgba(232,180,100,0.45)",
        shadowColor: P.brass,
        shadowOffset: { width: 0, height: 0 },
        shadowOpacity: 0.55,
        shadowRadius: 8,
    },
    frame: {
        width: 280,
        height: 280,
        overflow: "hidden",
        borderWidth: 1,
        borderColor: "rgba(232,180,100,0.34)",
        borderRadius: 6,
        backgroundColor: P.deep,
        shadowColor: P.brass,
        shadowOffset: { width: 0, height: 14 },
        shadowOpacity: 0.16,
        shadowRadius: 30,
        elevation: 8,
    },
    frameInner: {
        position: "absolute",
        left: 4,
        right: 4,
        top: 4,
        bottom: 4,
        borderWidth: 1,
        borderColor: "rgba(232,180,100,0.24)",
        zIndex: 3,
    },
    curtainL: {
        position: "absolute",
        left: 0,
        top: 0,
        bottom: 0,
        width: 20,
        zIndex: 4,
        opacity: 1,
    },
    curtainR: {
        position: "absolute",
        right: 0,
        top: 0,
        bottom: 0,
        width: 20,
        zIndex: 4,
        opacity: 1,
    },
    frameImg: {
        position: "absolute",
        left: 0,
        top: 0,
        width: "100%",
        height: "100%",
    },
    subtitle: {
        position: "absolute",
        left: 0,
        right: 0,
        bottom: 12,
        textAlign: "center",
        color: P.brass,
        fontFamily: "monospace",
        fontSize: 6,
        letterSpacing: 2.4,
        textShadowColor: "rgba(0,0,0,0.6)",
        textShadowOffset: { width: 0, height: 1 },
        textShadowRadius: 3,
    },
    reelBadge: {
        position: "absolute",
        bottom: 2,
        paddingHorizontal: 8,
        paddingVertical: 3,
        backgroundColor: "rgba(5,6,8,0.55)",
        borderWidth: 1,
        borderColor: "rgba(232,180,100,0.3)",
        color: P.brass,
        fontSize: 5.5,
        fontWeight: "800",
        letterSpacing: 1,
        zIndex: 6,
    },
    meta: {
        marginTop: 12,
        flexDirection: "row",
        alignItems: "flex-end",
        gap: 10,
    },
    metaCopy: {
        flex: 1,
        minWidth: 0,
    },
    metaTitle: {
        color: P.text,
        fontFamily: "sans-serif",
        fontSize: 25,
        fontWeight: "700",
        letterSpacing: -0.7,
    },
    metaSub: {
        marginTop: 3,
        color: P.text2,
        fontSize: 8.5,
    },
    runtime: {
        color: P.text3,
        fontFamily: "monospace",
        fontSize: 8,
    },
    metaRight: {
        alignItems: "flex-end",
        gap: 4,
    },
    metaBadge: {
        paddingHorizontal: 5,
        paddingVertical: 2,
        borderWidth: 1,
        borderColor: "rgba(232,180,100,0.26)",
        color: P.brass,
        fontSize: 4.5,
        fontWeight: "800",
        letterSpacing: 0.8,
    },
    filmWrap: {
        marginTop: 14,
        height: 12,
        justifyContent: "center",
    },
    filmSlider: {
        position: "absolute",
        left: -10,
        right: -10,
        top: -14,
        height: 40,
    },
    progressTrack: {
        height: 3,
        borderRadius: 2,
        backgroundColor: "rgba(255,255,255,0.10)",
    },
    progressFill: {
        height: "100%",
        borderRadius: 2,
        backgroundColor: P.brass,
    },
    progressThumb: {
        position: "absolute",
        top: -3,
        width: 9,
        height: 9,
        marginLeft: -4.5,
        borderRadius: 5,
        backgroundColor: P.brassBright,
        shadowColor: P.brass,
        shadowOffset: { width: 0, height: 0 },
        shadowOpacity: 0.7,
        shadowRadius: 6,
        elevation: 3,
    },
    film: {
        height: 20,
        backgroundColor: "rgba(0,0,0,0.55)",
        borderWidth: 1,
        borderColor: P.brassDim,
        overflow: "hidden",
        justifyContent: "center",
    },
    filmFill: {
        position: "absolute",
        left: 0,
        top: 0,
        bottom: 0,
        backgroundColor: "rgba(199,164,90,0.32)",
        borderRightWidth: 2,
        borderRightColor: P.brass,
    },
    filmHolesTop: {
        position: "absolute",
        left: 0,
        right: 0,
        top: 2,
        flexDirection: "row",
        justifyContent: "space-around",
    },
    filmHolesBottom: {
        position: "absolute",
        left: 0,
        right: 0,
        bottom: 2,
        flexDirection: "row",
        justifyContent: "space-around",
    },
    filmHole: {
        width: 5,
        height: 2,
        borderRadius: 1,
        backgroundColor: "rgba(0,0,0,0.75)",
    },
    filmHandle: {
        position: "absolute",
        top: -2,
        width: 7,
        height: 24,
        marginLeft: -3,
        borderRadius: 1,
        backgroundColor: P.brass,
        shadowColor: "#000",
        shadowOffset: { width: 1, height: 1 },
        shadowOpacity: 0.5,
        shadowRadius: 2,
        elevation: 3,
    },
    times: {
        marginTop: 4,
        flexDirection: "row",
        justifyContent: "space-between",
    },
    time: {
        color: P.text3,
        fontSize: 7,
        fontVariant: ["tabular-nums"],
    },
    rig: {
        marginTop: 8,
        height: 72,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 10,
    },
    reelL: {
        width: 52,
        height: 52,
        borderRadius: 26,
        borderWidth: 2,
        borderColor: P.brassDim,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: "rgba(0,0,0,0.25)",
    },
    reelR: {
        width: 45,
        height: 45,
        borderRadius: 23,
        borderWidth: 2,
        borderColor: P.brassDim,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: "rgba(0,0,0,0.25)",
    },
    reelHub: {
        width: 10,
        height: 10,
        borderRadius: 5,
        backgroundColor: P.brassDim,
    },
    reelSpokeH: {
        position: "absolute",
        width: "70%",
        height: 1.5,
        backgroundColor: "rgba(232,180,100,0.5)",
    },
    reelSpokeV: {
        position: "absolute",
        height: "70%",
        width: 1.5,
        backgroundColor: "rgba(232,180,100,0.5)",
    },
    filmStrip: {
        width: 68,
        height: 9,
        borderWidth: 1,
        borderColor: "rgba(232,180,100,0.24)",
        backgroundColor: "rgba(0,0,0,0.3)",
        justifyContent: "center",
    },
    filmSprockets: {
        flexDirection: "row",
        justifyContent: "space-around",
    },
    filmSprocket: {
        width: 3,
        height: 2,
        backgroundColor: "rgba(199,164,90,0.6)",
    },
    lens: {
        width: 44,
        height: 48,
        borderRadius: 8,
        borderWidth: 2,
        borderColor: P.brass,
        alignItems: "center",
        justifyContent: "center",
    },
    lensInner: {
        width: 22,
        height: 22,
        borderRadius: 11,
        backgroundColor: "rgba(255,190,90,0.25)",
        shadowColor: "#FFBE5A",
        shadowOffset: { width: 0, height: 0 },
        shadowOpacity: 0.7,
        shadowRadius: 8,
    },
    console: {
        marginTop: 6,
        borderWidth: 1,
        borderColor: P.brassDim,
        borderRadius: 2,
        padding: 10,
        overflow: "hidden",
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.35,
        shadowRadius: 14,
        elevation: 6,
    },
    consoleFrame: {
        position: "absolute",
        left: 5,
        right: 5,
        top: 5,
        bottom: 5,
        borderWidth: 1,
        borderColor: "rgba(239,230,212,0.12)",
    },
    consoleRivet: {
        position: "absolute",
        width: 5,
        height: 5,
        borderRadius: 3,
        backgroundColor: P.text3,
        zIndex: 2,
    },
    rivetTL: { left: 8, top: 8 },
    rivetTR: { right: 8, top: 8 },
    rivetBL: { left: 8, bottom: 8 },
    rivetBR: { right: 8, bottom: 8 },
    consoleLights: {
        flexDirection: "row",
        alignItems: "center",
        gap: 5,
    },
    pilot: {
        width: 5,
        height: 5,
        borderRadius: 3,
        backgroundColor: P.brass,
        shadowColor: P.brass,
        shadowOffset: { width: 0, height: 0 },
        shadowOpacity: 0.9,
        shadowRadius: 5,
    },
    consoleHead: {
        flexDirection: "row",
        justifyContent: "space-between",
        paddingBottom: 5,
        borderBottomWidth: StyleSheet.hairlineWidth,
        borderBottomColor: P.line,
    },
    consoleKicker: {
        color: P.text3,
        fontSize: 5.5,
        fontFamily: "monospace",
        letterSpacing: 1,
    },
    consoleMeta: {
        color: "rgba(239,230,212,0.6)",
        fontSize: 5.5,
        fontFamily: "monospace",
    },
    controlPanel: {
        marginTop: 10,
        padding: 10,
        borderWidth: 1,
        borderColor: "rgba(255,255,255,0.08)",
        backgroundColor: "rgba(255,255,255,0.03)",
        borderRadius: 14,
    },
    controls: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        paddingVertical: 6,
    },
    ctrlSmall: {
        width: 44,
        height: 44,
        alignItems: "center",
        justifyContent: "center",
        gap: 2,
    },
    ctrlHint: {
        color: P.text3,
        fontSize: 6,
    },
    ctrl: {
        width: 44,
        height: 44,
        alignItems: "center",
        justifyContent: "center",
    },
    playBtn: {
        width: 58,
        height: 58,
        borderRadius: 29,
        backgroundColor: P.brass,
        alignItems: "center",
        justifyContent: "center",
        shadowColor: P.brass,
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.32,
        shadowRadius: 16,
        elevation: 5,
    },
    quickRow: {
        flexDirection: "row",
        justifyContent: "space-between",
        paddingTop: 7,
        borderTopWidth: StyleSheet.hairlineWidth,
        borderTopColor: P.line,
    },
    quick: {
        width: 46,
        alignItems: "center",
        gap: 3,
    },
    quickText: {
        color: P.text2,
        fontSize: 6.5,
    },
    quickTextOn: {
        color: P.accent,
    },
    tabs: {
        marginTop: 12,
        height: 28,
        flexDirection: "row",
        gap: 5,
    },
    tab: {
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
        borderWidth: 1,
        borderColor: P.line,
        borderRadius: 14,
        backgroundColor: "rgba(255,255,255,0.025)",
    },
    tabOn: {
        backgroundColor: P.brass,
        borderColor: P.brass,
    },
    tabText: {
        color: P.text2,
        fontSize: 7.5,
        letterSpacing: 0.5,
    },
    tabTextOn: {
        color: P.onAmber,
        fontWeight: "800",
    },
    panel: {
        marginTop: 8,
        minHeight: 150,
        maxHeight: 220,
        borderWidth: 1,
        borderColor: P.line,
        backgroundColor: "rgba(255,255,255,0.025)",
        borderRadius: 10,
        padding: 9,
    },
    panelMuted: {
        color: P.text3,
        fontSize: 9,
        paddingVertical: 16,
        textAlign: "center",
    },
    lyricScroll: {
        flex: 1,
    },
    lyricLineWrap: {
        paddingVertical: 3,
    },
    lyricLine: {
        color: P.text3,
        fontFamily: "sans-serif",
        fontSize: 11,
        lineHeight: 18,
    },
    lyricLineOn: {
        color: P.paper,
        fontSize: 13,
        fontWeight: "600",
    },
    lyricTrans: {
        color: P.text3,
        fontSize: 8,
    },
    lyricTransOn: {
        color: P.text2,
    },
    queueRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: 7,
        paddingVertical: 5,
        borderBottomWidth: StyleSheet.hairlineWidth,
        borderBottomColor: P.line,
    },
    queueIndex: {
        width: 16,
        color: P.text3,
        fontSize: 7,
        fontFamily: "monospace",
    },
    queueCopy: {
        flex: 1,
        minWidth: 0,
    },
    queueTitle: {
        color: P.text,
        fontSize: 9.5,
    },
    queueTitleOn: {
        color: P.brass,
    },
    queueSub: {
        color: P.text3,
        fontSize: 7,
    },
    queueTime: {
        color: P.text3,
        fontSize: 7,
    },
    infoRow: {
        flexDirection: "row",
        justifyContent: "space-between",
        paddingVertical: 6,
        borderBottomWidth: StyleSheet.hairlineWidth,
        borderBottomColor: P.line,
    },
    infoKey: {
        color: P.text3,
        fontSize: 8,
    },
    infoValue: {
        color: P.text2,
        fontSize: 8,
    },
    infoFoot: {
        marginTop: 10,
        color: P.text3,
        fontSize: 6,
        letterSpacing: 0.8,
    },
});
