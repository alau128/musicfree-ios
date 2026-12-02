import React, { useEffect, useMemo, useRef, useState } from "react";
import {
    Animated,
    Easing,
    PanResponder,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useNavigation } from "@react-navigation/native";
import LinearGradient from "react-native-linear-gradient";
import StatusBar from "@/components/base/statusBar";
import Icon from "@/components/base/icon";
import { showPanel } from "@/components/panels/usePanel";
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
import {
    useCurrentLyricItem,
    useLyricState,
} from "@/core/lyricManager";
import { getLatestRecord } from "@/pages/aiDaily/aiDailyService";
import { openPlayRatePanel } from "@/pages/themes/shared/player/playerActions";
import { Cover, R, PRESSED, Vinyl, formatDuration } from "./components";

type Tab = "lyrics" | "queue";

const QUALITY_LABEL: Record<string, string> = {
    low: "低",
    standard: "标准",
    high: "高",
    super: "超高",
    master: "母带",
};

export default function PaperPlayer() {
    const navigation = useNavigation<any>();
    const insets = useSafeAreaInsets();
    const music = useCurrentMusic();
    const state = useMusicState();
    const progress = useProgress(500);
    const playList = usePlayList();
    const repeatMode = useRepeatMode();
    const isFavorite = useFavorite(music);
    const currentQuality = useMusicQuality();
    const isDownloaded = LocalMusicSheet.useIsLocal(music);
    const rate = PersistStatus.useValue("music.rate", 100);
    const lyricState = useLyricState();
    const currentLyric = useCurrentLyricItem();
    const [tab, setTab] = useState<Tab | null>(null);
    const latestRecord = getLatestRecord();

    const paused = musicIsPaused(state);
    const duration =
        progress?.duration && progress.duration > 0 ? progress.duration : 0;
    const position =
        progress?.position && progress.position > 0 ? progress.position : 0;
    const percent =
        duration > 0 ? Math.min(100, (100 * position) / duration) : 0;
    const rateLabel = `${(Number(rate) / 100).toFixed(1)}x`;
    // 唱机 33/45 旋钮映射到真实播放速率: 33 = 1.0x, 45 = 1.25x
    const speed: "33" | "45" = Number(rate) >= 120 ? "45" : "33";
    const setSpeed = (next: "33" | "45") => {
        const nextRate = next === "45" ? 125 : 100;
        if (nextRate === Number(rate)) {
            return;
        }
        TrackPlayer.setRate(nextRate / 100)
            .then(() => PersistStatus.set("music.rate", nextRate))
            .catch(() => Toast.warn("当前音源不支持倍速调节"));
    };

    const [dragPercent, setDragPercent] = useState<number | null>(null);
    const barWidthRef = useRef(0);
    const panResponder = useMemo(
        () =>
            PanResponder.create({
                onStartShouldSetPanResponder: () => true,
                onMoveShouldSetPanResponder: () => true,
                onPanResponderGrant: event => {
                    const width = barWidthRef.current;
                    if (!width) {
                        return;
                    }
                    setDragPercent(
                        Math.max(
                            0,
                            Math.min(
                                100,
                                (event.nativeEvent.locationX / width) * 100,
                            ),
                        ),
                    );
                },
                onPanResponderMove: event => {
                    const width = barWidthRef.current;
                    if (!width) {
                        return;
                    }
                    setDragPercent(
                        Math.max(
                            0,
                            Math.min(
                                100,
                                (event.nativeEvent.locationX / width) * 100,
                            ),
                        ),
                    );
                },
                onPanResponderRelease: event => {
                    const width = barWidthRef.current;
                    if (width && duration > 0) {
                        const ratio = Math.max(
                            0,
                            Math.min(
                                1,
                                event.nativeEvent.locationX / width,
                            ),
                        );
                        TrackPlayer.seekTo(duration * ratio);
                    }
                    setDragPercent(null);
                },
                onPanResponderTerminate: () => setDragPercent(null),
            }),
        [duration],
    );
    const shownPercent = dragPercent ?? percent;
    const repeat =
        repeatModeConst[repeatMode] ?? repeatModeConst[MusicRepeatMode.QUEUE];
    const lyrics = useMemo(
        () => lyricState.lyrics ?? [],
        [lyricState],
    );
    const displayLyrics = useMemo(
        () => lyrics.filter(line => !!line.lrc?.trim()).slice(0, 120),
        [lyrics],
    );

    const spin = useRef(new Animated.Value(0)).current;
    useEffect(() => {
        if (!paused) {
            const loop = Animated.loop(
                Animated.timing(spin, {
                    toValue: 1,
                    duration: 14000,
                    easing: Easing.linear,
                    useNativeDriver: true,
                }),
            );
            loop.start();
            return () => loop.stop();
        }
        return undefined;
    }, [paused, spin]);

    if (!music) {
        return (
            <View
                style={[
                    styles.empty,
                    { paddingTop: insets.top + 20 },
                ]}>
                <StatusBar barStyle="light-content" backgroundColor={R.playerBg} />
                <Text style={styles.emptyText}>唱机上还没有唱片</Text>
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

    const rotate = spin.interpolate({
        inputRange: [0, 1],
        outputRange: ["0deg", "360deg"],
    });

    return (
        <View style={[styles.root, { paddingTop: insets.top + 2 }]}>
            <StatusBar barStyle="light-content" backgroundColor={R.playerBg} />
            <LinearGradient
                pointerEvents="none"
                colors={["#7A4526", "#3A1E12", "#14100B"]}
                locations={[0, 0.42, 0.78]}
                start={{ x: 0.5, y: 0 }}
                end={{ x: 0.5, y: 1 }}
                style={StyleSheet.absoluteFill}
            />
            <View pointerEvents="none" style={styles.glow} />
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
                            styles.round,
                            pressed && PRESSED,
                        ]}>
                        <Icon name="arrow-left" size={14} color={R.cream} />
                    </Pressable>
                    <View style={styles.topCopy}>
                        <Text style={styles.topKicker}>Now Spinning</Text>
                        <Text numberOfLines={1} style={styles.topTitle}>
                            来自 AI 日推 ·{" "}
                            {latestRecord?.playlistName || "周末精选"}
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
                            styles.round,
                            pressed && PRESSED,
                        ]}>
                        <Icon
                            name="ellipsis-vertical"
                            size={14}
                            color={R.cream}
                        />
                    </Pressable>
                </View>

                <View style={styles.stage}>
                    <View style={styles.plinth}>
                        <View style={styles.plinthInner} pointerEvents="none" />
                        {Array.from({ length: 6 }).map((_, index) => (
                            <View
                                key={`grain-${index}`}
                                pointerEvents="none"
                                style={[
                                    styles.grainLine,
                                    { top: 26 + index * 44 },
                                ]}
                            />
                        ))}
                        <View style={styles.screwTL} />
                        <View style={styles.screwTR} />
                        <View style={styles.screwBL} />
                        <View style={styles.screwBR} />
                        <View style={styles.sleeve}>
                            <Cover
                                uri={music.artwork}
                                size={86}
                                radius={1}
                                style={styles.sleeveCover}
                            />
                            <Text style={styles.sleeveTag}>
                                NOW SPINNING
                            </Text>
                        </View>
                        <View style={styles.platter}>
                            <Animated.View
                                style={{ transform: [{ rotate }] }}>
                                <Vinyl
                                    size={224}
                                    spinning={!paused}
                                    label={
                                        <View style={styles.vinylLabelWrap}>
                                            <Text style={styles.vinylLabel}>
                                                AL RECORDS
                                            </Text>
                                            <Text style={styles.vinylSide}>
                                                SIDE A · 03
                                            </Text>
                                            <Text style={styles.vinylSpeed}>
                                                33⅓ RPM
                                            </Text>
                                            <Text style={styles.vinylStereo}>
                                                STEREO
                                            </Text>
                                        </View>
                                    }
                                />
                            </Animated.View>
                        </View>
                        <View style={styles.tonearm}>
                            <View style={styles.armWeight} />
                            <View style={styles.arm} />
                            <View style={styles.armPivot} />
                            <View style={styles.armHead} />
                        </View>
                        <View style={styles.ttControls}>
                            <View style={styles.speed}>
                                {["33", "45"].map(item => (
                                    <Pressable
                                        key={item}
                                        accessibilityRole="button"
                                        accessibilityLabel={`${item} RPM`}
                                        onPress={() =>
                                            setSpeed(item as "33" | "45")
                                        }
                                        style={[
                                            styles.speedBtn,
                                            speed === item &&
                                                styles.speedBtnOn,
                                        ]}>
                                        <Text
                                            style={[
                                                styles.speedText,
                                                speed === item &&
                                                    styles.speedTextOn,
                                            ]}>
                                            {item}
                                        </Text>
                                    </Pressable>
                                ))}
                            </View>
                            <View style={styles.pitch}>
                                <Text style={styles.pitchLabel}>PITCH</Text>
                                <View style={styles.pitchBar}>
                                    <View style={styles.pitchKnob} />
                                </View>
                            </View>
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
                                    styles.startBtn,
                                    pressed && PRESSED,
                                ]}>
                                <View style={styles.startDot} />
                            </Pressable>
                        </View>
                        <Text style={styles.brand}>
                            AL RECORDS · DIRECT DRIVE
                        </Text>
                    </View>
                </View>

                <View style={styles.sheet}>
                    <View style={styles.grabber} />
                    <View style={styles.trackRow}>
                        <View style={styles.trackCopy}>
                            <Text style={styles.sheetKicker}>
                                AL · 33⅓ RPM · STEREO
                            </Text>
                            <Text numberOfLines={1} style={styles.trackTitle}>
                                {music.title}
                            </Text>
                            <Text numberOfLines={1} style={styles.trackSub}>
                                {[music.artist, music.album]
                                    .filter(Boolean)
                                    .join(" · ")}
                            </Text>
                        </View>
                        <Pressable
                            accessibilityRole="button"
                            accessibilityLabel="看歌词"
                            onPress={() => setTab("lyrics")}
                            style={({ pressed }) => [
                                styles.lyricBadgeHit,
                                pressed && PRESSED,
                            ]}>
                            <Text style={styles.lyricBadge}>
                                看歌词
                            </Text>
                        </Pressable>
                    </View>

                    <View
                        style={styles.barHit}
                        onLayout={event => {
                            barWidthRef.current =
                                event.nativeEvent.layout.width;
                        }}
                        {...panResponder.panHandlers}>
                        <View style={styles.bar}>
                            <View
                                style={[
                                    styles.barFill,
                                    { width: `${shownPercent}%` },
                                ]}
                            />
                            <View
                                style={[
                                    styles.barThumb,
                                    { left: `${shownPercent}%` },
                                ]}
                            />
                        </View>
                    </View>
                    <View style={styles.times}>
                        <Text style={styles.time}>
                            {formatDuration(position)}
                        </Text>
                        <Text style={styles.time}>
                            {formatDuration(duration)}
                        </Text>
                    </View>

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
                                color={R.text2}
                            />
                            <Text style={styles.ctrlLabel}>{repeat.text}</Text>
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
                                size={20}
                                color={R.ink}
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
                                styles.playMain,
                                pressed && PRESSED,
                            ]}>
                            <Icon
                                name={paused ? "play" : "pause"}
                                size={20}
                                color={R.cream}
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
                                size={20}
                                color={R.ink}
                            />
                        </Pressable>
                        <Pressable
                            accessibilityRole="button"
                            accessibilityLabel="播放队列"
                            onPress={() => setTab("queue")}
                            style={({ pressed }) => [
                                styles.ctrlSmall,
                                pressed && PRESSED,
                            ]}>
                            <Icon
                                name="playlist"
                                size={15}
                                color={R.text2}
                            />
                            <Text style={styles.ctrlLabel}>
                                {playList.length}
                            </Text>
                        </Pressable>
                    </View>

                    <View style={styles.quickRow}>
                        <Pressable
                            accessibilityRole="button"
                            accessibilityLabel="收藏"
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
                                styles.quick,
                                pressed && PRESSED,
                            ]}>
                            <Icon
                                name={isFavorite ? "heart" : "heart-outline"}
                                size={14}
                                color={isFavorite ? R.orange : R.metalLight}
                            />
                            <Text style={styles.quickText}>收藏</Text>
                        </Pressable>
                        <Pressable
                            accessibilityRole="button"
                            accessibilityLabel="音质"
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
                            style={({ pressed }) => [
                                styles.quick,
                                pressed && PRESSED,
                            ]}>
                            <Icon
                                name="identification"
                                size={14}
                                color={R.text2}
                            />
                            <Text style={styles.quickText}>
                                {QUALITY_LABEL[currentQuality] ??
                                    currentQuality ??
                                    "音质"}
                            </Text>
                        </Pressable>
                        <Pressable
                            accessibilityRole="button"
                            accessibilityLabel="下载"
                            onPress={() => {
                                if (!isDownloaded) {
                                    downloader.download(music);
                                }
                            }}
                            style={({ pressed }) => [
                                styles.quick,
                                pressed && PRESSED,
                            ]}>
                            <Icon
                                name="arrow-down-tray"
                                size={14}
                                color={
                                    isDownloaded ? R.orange : R.metalLight
                                }
                            />
                            <Text style={styles.quickText}>
                                {isDownloaded ? "已下载" : "下载"}
                            </Text>
                        </Pressable>
                        <Pressable
                            accessibilityRole="button"
                            accessibilityLabel="倍速"
                            onPress={() => openPlayRatePanel()}
                            style={({ pressed }) => [
                                styles.quick,
                                pressed && PRESSED,
                            ]}>
                            <Icon name="clock-outline" size={14} color={R.text2} />
                            <Text style={styles.quickText}>{rateLabel}</Text>
                        </Pressable>
                        <Pressable
                            accessibilityRole="button"
                            accessibilityLabel="歌词"
                            onPress={() =>
                                setTab(
                                    tab === "lyrics" ? null : "lyrics",
                                )
                            }
                            style={({ pressed }) => [
                                styles.quick,
                                pressed && PRESSED,
                            ]}>
                            <Icon name="lyric" size={14} color={R.text2} />
                            <Text style={styles.quickText}>歌词</Text>
                        </Pressable>
                        <Pressable
                            accessibilityRole="button"
                            accessibilityLabel="更多"
                            onPress={() =>
                                showPanel("MusicItemOptions", {
                                    musicItem: music,
                                })
                            }
                            style={({ pressed }) => [
                                styles.quick,
                                pressed && PRESSED,
                            ]}>
                            <Icon
                                name="ellipsis-vertical"
                                size={14}
                                color={R.text2}
                            />
                            <Text style={styles.quickText}>更多</Text>
                        </Pressable>
                    </View>
                    <View style={styles.sheetSafe}>
                        <View style={styles.gestureBar} />
                    </View>
                </View>

                {tab === "lyrics" ? (
                    <View style={styles.panel}>
                        {lyricState.loading ? (
                            <Text style={styles.muted}>正在读取歌词…</Text>
                        ) : displayLyrics.length ? (
                            <ScrollView
                                nestedScrollEnabled
                                showsVerticalScrollIndicator={false}
                                style={styles.scroll}>
                                {displayLyrics.map((line, index) => {
                                    const active =
                                        currentLyric?.index === line.index;
                                    return (
                                        <Pressable
                                            key={`${line.index}-${index}`}
                                            onPress={() =>
                                                TrackPlayer.seekTo(line.time)
                                            }
                                            style={styles.lyricWrap}>
                                            <Text
                                                style={[
                                                    styles.lyric,
                                                    active &&
                                                        styles.lyricOn,
                                                ]}>
                                                {line.lrc}
                                            </Text>
                                            {line.translation ? (
                                                <Text
                                                    style={[
                                                        styles.lyricTrans,
                                                        active &&
                                                            styles.lyricTransOn,
                                                    ]}>
                                                    {line.translation}
                                                </Text>
                                            ) : null}
                                        </Pressable>
                                    );
                                })}
                            </ScrollView>
                        ) : (
                            <Text style={styles.muted}>
                                暂无歌词 · 可在「更多」里关联
                            </Text>
                        )}
                    </View>
                ) : null}

                {tab === "queue" ? (
                    <View style={styles.panel}>
                        <ScrollView
                            nestedScrollEnabled
                            showsVerticalScrollIndicator={false}
                            style={styles.scroll}>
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
                                            size={28}
                                            radius={1}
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
                                        <Text style={styles.queueDur}>
                                            {formatDuration(item.duration)}
                                        </Text>
                                    </Pressable>
                                );
                            })}
                        </ScrollView>
                    </View>
                ) : null}
            </ScrollView>
        </View>
    );
}

const styles = StyleSheet.create({
    root: { flex: 1, backgroundColor: R.playerBg },
    glow: {
        position: "absolute",
        top: -70,
        alignSelf: "center",
        width: 340,
        height: 230,
        borderRadius: 170,
        backgroundColor: "rgba(224,135,92,0.26)",
    },
    content: { paddingHorizontal: 18, flexGrow: 1 },
    empty: {
        flex: 1,
        backgroundColor: R.playerBg,
        alignItems: "center",
        justifyContent: "center",
        gap: 14,
    },
    emptyText: { color: R.cream, fontSize: 12 },
    ghost: {
        height: 32,
        paddingHorizontal: 14,
        borderWidth: 1,
        borderColor: "rgba(255,246,231,0.3)",
        alignItems: "center",
        justifyContent: "center",
    },
    ghostText: { color: R.cream, fontSize: 8 },
    top: { height: 50, flexDirection: "row", alignItems: "center", gap: 9 },
    round: {
        width: 35,
        height: 35,
        borderRadius: 6,
        borderWidth: 1,
        borderColor: "rgba(239,230,212,0.18)",
        backgroundColor: "rgba(33,26,18,0.55)",
        alignItems: "center",
        justifyContent: "center",
    },
    topCopy: { flex: 1, alignItems: "center", paddingHorizontal: 10 },
    topKicker: {
        color: "#D08A62",
        fontSize: 7,
        fontWeight: "800",
        letterSpacing: 1.4,
    },
    topTitle: {
        marginTop: 2,
        color: "rgba(246,238,220,0.66)",
        fontFamily: "NotoSerifSC",
        fontSize: 10.2,
    },
    stage: {
        height: 447,
    },
    plinth: {
        width: 309,
        height: 307,
        marginTop: 70,
        alignSelf: "center",
        borderRadius: 17,
        backgroundColor: R.wood,
        borderWidth: 1,
        borderColor: "rgba(239,230,212,0.16)",
        position: "relative",
        overflow: "hidden",
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 24 },
        shadowOpacity: 0.5,
        shadowRadius: 28,
        elevation: 10,
    },
    plinthInner: {
        position: "absolute",
        left: 7,
        right: 7,
        top: 7,
        bottom: 7,
        borderWidth: 1,
        borderColor: "rgba(239,230,212,0.1)",
        borderRadius: 11,
    },
    grainLine: {
        position: "absolute",
        left: 12,
        right: 12,
        height: StyleSheet.hairlineWidth,
        backgroundColor: "rgba(239,230,212,0.045)",
    },
    screwTL: {
        position: "absolute",
        left: 7,
        top: 7,
        width: 5,
        height: 5,
        borderRadius: 3,
        backgroundColor: R.metalLight,
    },
    screwTR: {
        position: "absolute",
        right: 7,
        top: 7,
        width: 5,
        height: 5,
        borderRadius: 3,
        backgroundColor: R.metalLight,
    },
    screwBL: {
        position: "absolute",
        left: 7,
        bottom: 7,
        width: 5,
        height: 5,
        borderRadius: 3,
        backgroundColor: R.metalLight,
    },
    screwBR: {
        position: "absolute",
        right: 7,
        bottom: 7,
        width: 5,
        height: 5,
        borderRadius: 3,
        backgroundColor: R.metalLight,
    },
    sleeve: {
        position: "absolute",
        left: 6,
        top: 8,
        width: 89,
        height: 89,
        padding: 4,
        backgroundColor: "#E9DFCC",
        borderWidth: 1,
        borderColor: "rgba(23,18,12,0.4)",
        overflow: "hidden",
        zIndex: 4,
        transform: [{ rotate: "-6deg" }],
        shadowColor: "#000",
        shadowOffset: { width: 5, height: 7 },
        shadowOpacity: 0.5,
        shadowRadius: 10,
        elevation: 6,
    },
    sleeveCover: { width: "100%", height: "100%" },
    sleeveTag: {
        position: "absolute",
        left: 4,
        bottom: -7,
        color: R.ink,
        fontSize: 5,
        fontWeight: "800",
        letterSpacing: 0.8,
        backgroundColor: R.paper,
        borderWidth: 1,
        borderColor: "rgba(23,18,12,0.35)",
        paddingHorizontal: 3,
        paddingVertical: 1,
        transform: [{ rotate: "2deg" }],
    },
    platter: {
        position: "absolute",
        left: 30,
        top: 31,
        zIndex: 1,
    },
    vinylLabelWrap: {
        alignItems: "center",
        justifyContent: "center",
        gap: 1,
    },
    vinylLabel: {
        color: R.ink,
        fontSize: 5,
        fontWeight: "800",
        letterSpacing: 0.8,
    },
    vinylSide: {
        color: R.ink,
        fontSize: 6,
        fontWeight: "700",
        letterSpacing: 0.4,
    },
    vinylSpeed: {
        color: R.text3,
        fontSize: 5,
        letterSpacing: 0.4,
    },
    vinylStereo: {
        color: R.text3,
        fontSize: 4,
        letterSpacing: 1,
    },
    tonearm: {
        position: "absolute",
        right: 36,
        top: 52,
        width: 6.5,
        height: 194,
        zIndex: 5,
        transform: [{ rotate: "14deg" }],
        transformOrigin: "top center",
    },
    armWeight: {
        position: "absolute",
        left: -8,
        top: -28,
        width: 23,
        height: 23,
        borderRadius: 12,
        backgroundColor: R.metalLight,
        borderWidth: 1,
        borderColor: R.metalLight,
        shadowColor: "#000",
        shadowOffset: { width: 2, height: 3 },
        shadowOpacity: 0.5,
        shadowRadius: 4,
    },
    arm: {
        position: "absolute",
        left: 0,
        top: 0,
        width: 6.5,
        height: 194,
        borderRadius: 3,
        backgroundColor: R.metalLight,
        borderWidth: 1,
        borderColor: R.metal,
    },
    armPivot: {
        position: "absolute",
        left: -13,
        top: -15,
        width: 33,
        height: 33,
        borderRadius: 17,
        backgroundColor: R.metal,
        borderWidth: 1,
        borderColor: R.metalLight,
    },
    armHead: {
        position: "absolute",
        left: -5,
        bottom: -6,
        width: 18,
        height: 30,
        borderRadius: 3,
        backgroundColor: R.ink,
        borderWidth: 1,
        borderColor: "rgba(239,230,212,0.2)",
    },
    ttControls: {
        position: "absolute",
        left: 17,
        bottom: 22,
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        zIndex: 4,
    },
    speed: {
        flexDirection: "row",
        gap: 3,
    },
    speedBtn: {
        width: 28,
        height: 23,
        borderWidth: 1,
        borderColor: R.metal,
        alignItems: "center",
        justifyContent: "center",
    },
    speedBtnOn: { backgroundColor: R.metalLight, borderColor: R.metalLight },
    speedText: {
        color: R.metalLight,
        fontSize: 6,
        fontFamily: "monospace",
    },
    speedTextOn: { color: R.ink },
    startBtn: {
        width: 25,
        height: 25,
        borderRadius: 13,
        backgroundColor: R.metalLight,
        borderWidth: 1,
        borderColor: "rgba(239,230,212,0.22)",
        alignItems: "center",
        justifyContent: "center",
    },
    startDot: {
        width: 7,
        height: 7,
        borderRadius: 4,
        backgroundColor: R.orange,
    },
    pitch: {
        gap: 2,
    },
    pitchLabel: {
        color: "rgba(239,230,212,0.45)",
        fontSize: 4.6,
        fontWeight: "700",
        letterSpacing: 0.8,
    },
    pitchBar: {
        width: 48,
        height: 4,
        borderRadius: 2,
        backgroundColor: "rgba(0,0,0,0.45)",
    },
    pitchKnob: {
        position: "absolute",
        left: "60%",
        top: -3,
        width: 7,
        height: 10,
        borderRadius: 1,
        backgroundColor: "#C9BEAA",
    },
    brand: {
        position: "absolute",
        left: 12,
        bottom: 8,
        color: "rgba(255,246,231,0.45)",
        fontSize: 5,
        letterSpacing: 1,
    },
    sheet: {
        height: 261,
        marginHorizontal: -18,
        paddingTop: 13,
        paddingHorizontal: 17,
        paddingBottom: 0,
        borderTopLeftRadius: 8,
        borderTopRightRadius: 8,
        backgroundColor: "#EFE6D4",
        borderWidth: 1,
        borderBottomWidth: 0,
        borderColor: "rgba(23,18,12,0.35)",
        shadowColor: "#000",
        shadowOffset: { width: 0, height: -12 },
        shadowOpacity: 0.4,
        shadowRadius: 24,
        elevation: 10,
    },
    grabber: {
        width: 34,
        height: 4,
        borderRadius: 2,
        backgroundColor: "rgba(23,18,12,0.28)",
        alignSelf: "center",
        marginBottom: 13,
    },
    trackRow: { flexDirection: "row", alignItems: "center", gap: 8 },
    trackCopy: { flex: 1, minWidth: 0 },
    sheetKicker: {
        color: "#8B7D68",
        fontSize: 7,
        fontWeight: "700",
        letterSpacing: 1.2,
        marginBottom: 4,
    },
    trackTitle: {
        color: R.ink,
        fontFamily: "NotoSerifSC",
        fontSize: 23.3,
        fontWeight: "600",
    },
    trackSub: {
        marginTop: 2,
        color: R.text2,
        fontSize: 10.2,
    },
    lyricBadge: {
        color: R.text2,
        fontSize: 7.4,
        fontWeight: "600",
        borderWidth: 1,
        borderColor: "rgba(23,18,12,0.3)",
        borderRadius: 2,
        paddingHorizontal: 7.4,
        paddingVertical: 4.6,
        overflow: "hidden",
    },
    lyricBadgeHit: {
        justifyContent: "center",
    },
    barHit: {
        marginTop: 8,
        height: 34,
        justifyContent: "center",
    },
    bar: {
        height: 4,
        borderRadius: 1,
        backgroundColor: "rgba(23,18,12,0.16)",
    },
    barFill: { height: "100%", borderRadius: 1, backgroundColor: R.orange },
    barThumb: {
        position: "absolute",
        top: -3.5,
        width: 10,
        height: 10,
        marginLeft: -5,
        borderRadius: 2,
        backgroundColor: R.orange,
    },
    times: {
        marginTop: 5,
        flexDirection: "row",
        justifyContent: "space-between",
    },
    time: {
        color: "#7C6E5A",
        fontSize: 8.4,
        fontFamily: "monospace",
    },
    controls: {
        height: 58,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        paddingHorizontal: 6,
    },
    ctrlSmall: {
        width: 39,
        height: 39,
        alignItems: "center",
        justifyContent: "center",
        gap: 2,
    },
    ctrlLabel: {
        color: R.text3,
        fontSize: 6.5,
    },
    ctrl: {
        width: 39,
        height: 39,
        alignItems: "center",
        justifyContent: "center",
    },
    playMain: {
        width: 58,
        height: 58,
        borderRadius: 29,
        backgroundColor: R.orange,
        alignItems: "center",
        justifyContent: "center",
    },
    quickRow: {
        height: 42,
        flexDirection: "row",
        justifyContent: "space-between",
        paddingHorizontal: 2,
        borderTopWidth: StyleSheet.hairlineWidth,
        borderTopColor: "rgba(23,18,12,0.12)",
    },
    quick: { width: 43, alignItems: "center", gap: 3 },
    quickText: {
        color: R.text2,
        fontSize: 8.8,
    },
    sheetSafe: {
        height: 12,
        alignItems: "center",
        justifyContent: "flex-end",
        paddingBottom: 2,
    },
    gestureBar: {
        width: 110,
        height: 4,
        borderRadius: 2,
        backgroundColor: "rgba(23,18,12,0.35)",
    },
    tabs: {
        marginTop: 10,
        height: 30,
        flexDirection: "row",
        borderWidth: 1,
        borderColor: "rgba(23,18,12,0.25)",
        borderRadius: 2,
        overflow: "hidden",
    },
    tab: { flex: 1, alignItems: "center", justifyContent: "center" },
    tabOn: { backgroundColor: "#1B1610" },
    tabText: {
        color: R.text3,
        fontSize: 9,
    },
    tabTextOn: { color: R.paper, fontWeight: "700" },
    panel: {
        marginTop: 8,
        minHeight: 140,
        maxHeight: 200,
        borderWidth: 1,
        borderColor: "rgba(23,18,12,0.18)",
        backgroundColor: "rgba(239,230,212,0.55)",
        padding: 9,
    },
    muted: {
        color: R.text3,
        fontSize: 8,
        paddingVertical: 16,
        textAlign: "center",
    },
    scroll: { flex: 1 },
    lyricWrap: { paddingVertical: 3 },
    lyric: {
        color: "rgba(23,18,12,0.42)",
        fontFamily: "NotoSerifSC",
        fontSize: 11,
        lineHeight: 17,
    },
    lyricOn: { color: R.ink, fontSize: 13, fontWeight: "600" },
    lyricTrans: {
        color: "rgba(23,18,12,0.35)",
        fontSize: 7.5,
    },
    lyricTransOn: { color: "rgba(23,18,12,0.6)" },
    queueRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: 7,
        paddingVertical: 5,
        borderBottomWidth: StyleSheet.hairlineWidth,
        borderBottomColor: "rgba(23,18,12,0.1)",
    },
    queueIndex: {
        width: 16,
        color: R.text3,
        fontSize: 6,
        fontFamily: "monospace",
    },
    queueCopy: { flex: 1, minWidth: 0 },
    queueTitle: { color: R.ink, fontSize: 9 },
    queueTitleOn: { color: R.orange },
    queueSub: {
        color: R.text3,
        fontSize: 6.5,
    },
    queueDur: {
        color: R.text3,
        fontSize: 6.5,
    },
});