import React, { useEffect, useRef, useState } from "react";
import {
    Animated,
    Easing,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Slider from "@react-native-community/slider";
import Svg, { Circle as SvgCircle } from "react-native-svg";
import StatusBar from "@/components/base/statusBar";
import Icon from "@/components/base/icon";
import { useParams } from "@/core/router";
import TrackPlayer from "@/core/trackPlayer";
import { usePlayerController } from "@/pages/themes/shared/player/usePlayerController";
import ThemedLyricsPanel from "@/pages/themes/shared/player/ThemedLyricsPanel";
import { Cover, O, OrbitAtmosphere, PRESSED, formatDuration } from "./components";

type Segment = "lyrics" | "queue" | "source";

const LYRICS_THEME = {
    background: "#08080C",
    scrim: [
        "rgba(8,8,12,0.55)",
        "rgba(8,8,12,0.86)",
        "#08080C",
    ] as [string, string, string],
    text: "#F5F5F7",
    textMuted: "rgba(245,245,247,0.55)",
    textFaint: "rgba(245,245,247,0.36)",
    accent: "#FF453A",
    accentInk: "#FFFFFF",
    border: "rgba(255,255,255,0.12)",
    dark: true,
    coverRadius: 12,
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
                size={15}
                color={active ? O.accent2 : O.text2}
            />
            <Text
                numberOfLines={1}
                style={[styles.quickText, active && styles.quickTextOn]}>
                {label}
            </Text>
        </Pressable>
    );
}

export default function OrbitPlayer() {
    const insets = useSafeAreaInsets();
    const { open: openTarget } = useParams<"music-detail">() ?? {};
    const controller = usePlayerController();
    const {
        track: music,
        paused,
        duration,
        position,
        percent,
        queue: playList,
        repeat,
        rate,
        quality,
        favorite: isFavorite,
        downloaded: isDownloaded,
        actions,
    } = controller;
    const [segment, setSegment] = useState<Segment | null>(
        openTarget === "queue" ? "queue" : null,
    );
    const [dragPosition, setDragPosition] = useState<number | null>(null);
    useEffect(() => {
        if (openTarget === "queue") {
            setSegment("queue");
        }
    }, [openTarget]);
    const pulse = useRef(new Animated.Value(0)).current;
    const float = useRef(new Animated.Value(0)).current;
    useEffect(() => {
        const loop = Animated.loop(
            Animated.sequence([
                Animated.timing(pulse, {
                    toValue: 1,
                    duration: 2200,
                    easing: Easing.inOut(Easing.ease),
                    useNativeDriver: true,
                }),
                Animated.timing(pulse, {
                    toValue: 0,
                    duration: 2200,
                    easing: Easing.inOut(Easing.ease),
                    useNativeDriver: true,
                }),
            ]),
        );
        loop.start();
        return () => loop.stop();
    }, [pulse]);
    useEffect(() => {
        const loop = Animated.loop(
            Animated.sequence([
                Animated.timing(float, {
                    toValue: 1,
                    duration: 3000,
                    easing: Easing.inOut(Easing.ease),
                    useNativeDriver: true,
                }),
                Animated.timing(float, {
                    toValue: 0,
                    duration: 3000,
                    easing: Easing.inOut(Easing.ease),
                    useNativeDriver: true,
                }),
            ]),
        );
        loop.start();
        return () => loop.stop();
    }, [float]);
    const ringScale = pulse.interpolate({
        inputRange: [0, 1],
        outputRange: [1, 1.035],
    });
    const ringOpacity = pulse.interpolate({
        inputRange: [0, 1],
        outputRange: [0.9, 0.42],
    });
    const coverLift = float.interpolate({
        inputRange: [0, 1],
        outputRange: [0, -5],
    });
    const rateLabel = rate.label;
    const shownPercent =
        duration > 0 && dragPosition != null
            ? Math.min(100, (100 * dragPosition) / duration)
            : percent;

    if (!music) {
        return (
            <View
                style={[
                    styles.empty,
                    { paddingTop: insets.top + 20 },
                ]}>
                <StatusBar barStyle="light-content" backgroundColor={O.bg} />
                <Text style={styles.emptyText}>还没有正在播放的歌曲</Text>
                <Pressable
                    accessibilityRole="button"
                    onPress={actions.close}
                    style={({ pressed }) => [
                        styles.ghost,
                        pressed && PRESSED,
                    ]}>
                    <Text style={styles.ghostText}>返回</Text>
                </Pressable>
            </View>
        );
    }

    const radius = 146;
    const circumference = 2 * Math.PI * radius;

    return (
        <View style={[styles.root, { paddingTop: insets.top + 4 }]}>
            <StatusBar barStyle="light-content" backgroundColor={O.bg} />
            <OrbitAtmosphere />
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
                        onPress={actions.close}
                        style={({ pressed }) => [
                            styles.round,
                            pressed && PRESSED,
                        ]}>
                        <Icon name="arrow-left" size={16} color={O.text} />
                    </Pressable>
                    <View style={styles.topCopy}>
                        <Text style={styles.topKicker}>SPATIAL AUDIO</Text>
                        <Text numberOfLines={1} style={styles.topTitle}>
                            {music.title}
                        </Text>
                    </View>
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="更多"
                        onPress={actions.openMore}
                        style={({ pressed }) => [
                            styles.round,
                            pressed && PRESSED,
                        ]}>
                        <Icon
                            name="ellipsis-vertical"
                            size={16}
                            color={O.text}
                        />
                    </Pressable>
                </View>

                <View style={styles.stage}>
                    <Animated.View
                        style={[
                            styles.soundRing1,
                            {
                                transform: [{ scale: ringScale }],
                                opacity: ringOpacity,
                            },
                        ]}
                    />
                    <Animated.View
                        style={[
                            styles.soundRing2,
                            {
                                transform: [{ scale: ringScale }],
                                opacity: ringOpacity,
                            },
                        ]}
                    />
                    <Animated.View
                        style={[
                            styles.soundRing3,
                            {
                                transform: [{ scale: ringScale }],
                                opacity: ringOpacity,
                            },
                        ]}
                    />
                    <Svg
                        width={298}
                        height={298}
                        style={styles.progressRing}>
                        <SvgCircle
                            cx={149}
                            cy={149}
                            r={radius}
                            fill="none"
                            stroke="rgba(255,255,255,0.08)"
                            strokeWidth={5}
                        />
                        <SvgCircle
                            cx={149}
                            cy={149}
                            r={radius}
                            fill="none"
                            stroke={O.accent}
                            strokeWidth={5}
                            strokeLinecap="round"
                            strokeDasharray={`${circumference} ${circumference}`}
                            strokeDashoffset={
                                circumference * (1 - shownPercent / 100)
                            }
                            transform="rotate(-90 149 149)"
                        />
                    </Svg>
                    <Animated.View
                        style={{ transform: [{ translateY: coverLift }] }}>
                        <Cover
                            uri={music.artwork}
                            size={256}
                            radius={128}
                            style={styles.cover}
                        />
                    </Animated.View>
                    <Text style={[styles.data, styles.dataLeft]}>空间</Text>
                    <Text style={[styles.data, styles.dataRight]}>7.1.4</Text>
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
                    <View style={styles.spatialBadge}>
                        <View style={styles.spatialDot} />
                        <Text style={styles.spatialText}>SPATIAL AUDIO</Text>
                    </View>
                </View>

                <View style={styles.progressWrap}>
                    <View style={styles.progressBar}>
                        <View
                            style={[
                                styles.progressFill,
                                { width: `${shownPercent}%` },
                            ]}
                        />
                    </View>
                    <Slider
                        style={styles.progressSlider}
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
                    <View style={styles.times}>
                        <Text style={styles.time}>
                            {formatDuration(dragPosition ?? position)}
                        </Text>
                        <Text style={styles.time}>
                            {formatDuration(duration)}
                        </Text>
                    </View>
                </View>

                <View style={styles.seg}>
                    {[
                        ["lyrics", "歌词"],
                        ["queue", "队列"],
                        ["source", "音源"],
                    ].map(([key, label]) => {
                        const active = segment === key;
                        return (
                            <Pressable
                                key={key}
                                accessibilityRole="button"
                                accessibilityState={{ selected: active }}
                                onPress={() => setSegment(segment === key ? null : (key as Segment))}
                                style={({ pressed }) => [
                                    styles.segItem,
                                    active && styles.segItemOn,
                                    pressed && PRESSED,
                                ]}>
                                <Text
                                    style={[
                                        styles.segText,
                                        active && styles.segTextOn,
                                    ]}>
                                    {label}
                                </Text>
                            </Pressable>
                        );
                    })}
                </View>

                <View style={styles.controls}>
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={repeat.text}
                        onPress={actions.cycleRepeat}
                        style={({ pressed }) => [
                            styles.ctrl,
                            pressed && PRESSED,
                        ]}>
                        <Icon name={repeat.icon} size={18} color={O.text3} />
                    </Pressable>
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="上一首"
                        onPress={actions.prev}
                        style={({ pressed }) => [
                            styles.ctrl,
                            pressed && PRESSED,
                        ]}>
                        <Icon name="skip-left" size={24} color={O.text} />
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
                            size={24}
                            color={O.white}
                        />
                    </Pressable>
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="下一首"
                        onPress={actions.next}
                        style={({ pressed }) => [
                            styles.ctrl,
                            pressed && PRESSED,
                        ]}>
                        <Icon name="skip-right" size={24} color={O.text} />
                    </Pressable>
                </View>

                <View style={styles.quickRow}>
                    <Quick
                        icon={isFavorite ? "heart" : "heart-outline"}
                        label={isFavorite ? "已收藏" : "收藏"}
                        active={isFavorite}
                        onPress={actions.toggleFavorite}
                    />
                    <Quick
                        icon="identification"
                        label={quality.label}
                        onPress={actions.openQuality}
                    />
                    <Quick
                        icon="arrow-down-tray"
                        label={isDownloaded ? "已下载" : "下载"}
                        active={isDownloaded}
                        onPress={actions.download}
                    />
                    <Quick
                        icon="clock-outline"
                        label={rateLabel}
                        onPress={actions.openRate}
                    />
                </View>

                {segment === "queue" ? (
                    <View style={styles.panel}>
                        <Text style={styles.panelKicker}>
                            QUEUE · {playList.length}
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
                                            size={34}
                                            radius={8}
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

                {segment === "source" ? (
                    <View style={styles.panel}>
                        <Text style={styles.panelKicker}>SIGNAL SOURCE</Text>
                        <View style={styles.sourceRow}>
                            <Text style={styles.sourceKey}>平台</Text>
                            <Text style={styles.sourceValue}>
                                {music.platform || "本地"}
                            </Text>
                        </View>
                        <View style={styles.sourceRow}>
                            <Text style={styles.sourceKey}>音质</Text>
                            <Text style={styles.sourceValue}>
                                {quality.label}
                            </Text>
                        </View>
                        <View style={styles.sourceRow}>
                            <Text style={styles.sourceKey}>倍速</Text>
                            <Text style={styles.sourceValue}>
                                {rate.label}
                            </Text>
                        </View>
                        <View style={styles.sourceRow}>
                            <Text style={styles.sourceKey}>状态</Text>
                            <Text style={styles.sourceValue}>
                                {isDownloaded ? "已下载 · 本机" : "在线流"}
                            </Text>
                        </View>
                        <Text style={styles.sourceFoot}>
                            AL RECORDS · SPATIAL · 7.1.4 · 24-BIT / 96 KHZ
                        </Text>
                    </View>
                ) : null}

                <Text style={styles.foot}>
                    AL RECORDS · SPATIAL · 7.1.4 · 24-BIT / 96 KHZ
                </Text>
            </ScrollView>
            {segment === "lyrics" ? (
                <ThemedLyricsPanel
                    visible
                    onClose={() => setSegment(null)}
                    theme={LYRICS_THEME}
                    kicker="歌词 · 空间音频"
                    sideLabel="全景声"
                />
            ) : null}
        </View>
    );
}

const styles = StyleSheet.create({
    root: {
        flex: 1,
        backgroundColor: O.bg,
    },
    content: {
        paddingHorizontal: 20,
        flexGrow: 1,
    },
    empty: {
        flex: 1,
        backgroundColor: O.bg,
        alignItems: "center",
        justifyContent: "center",
        gap: 14,
    },
    emptyText: {
        color: O.text2,
        fontSize: 12,
    },
    ghost: {
        height: 34,
        paddingHorizontal: 16,
        borderRadius: 17,
        borderWidth: 1,
        borderColor: O.lineStrong,
        alignItems: "center",
        justifyContent: "center",
    },
    ghostText: {
        color: O.text,
        fontSize: 10,
    },
    top: {
        height: 42,
        flexDirection: "row",
        alignItems: "center",
    },
    round: {
        width: 36,
        height: 36,
        borderRadius: 18,
        borderWidth: 1,
        borderColor: O.line,
        backgroundColor: O.glass,
        alignItems: "center",
        justifyContent: "center",
    },
    topCopy: {
        flex: 1,
        alignItems: "center",
        paddingHorizontal: 10,
    },
    topKicker: {
        color: O.accent2,
        fontSize: 6.5,
        fontWeight: "800",
        letterSpacing: 1.6,
    },
    topTitle: {
        marginTop: 3,
        color: O.text2,
        fontSize: 10,
    },
    stage: {
        flex: 1,
        minHeight: 320,
        alignSelf: "stretch",
        alignItems: "center",
        justifyContent: "center",
        marginTop: 14,
    },
    soundRing1: {
        position: "absolute",
        width: 356,
        height: 356,
        borderRadius: 178,
        borderWidth: 1,
        borderColor: "rgba(255,90,95,0.30)",
    },
    soundRing2: {
        position: "absolute",
        width: 408,
        height: 408,
        borderRadius: 204,
        borderWidth: 1,
        borderColor: "rgba(255,90,95,0.30)",
    },
    soundRing3: {
        position: "absolute",
        width: 460,
        height: 460,
        borderRadius: 230,
        borderWidth: 1,
        borderColor: "rgba(255,90,95,0.30)",
    },
    progressRing: {
        position: "absolute",
    },
    cover: {
        borderWidth: 1,
        borderColor: "rgba(255,255,255,0.16)",
        shadowColor: O.accent,
        shadowOffset: { width: 0, height: 18 },
        shadowOpacity: 0.2,
        shadowRadius: 32,
        elevation: 10,
    },
    data: {
        position: "absolute",
        color: O.text3,
        fontSize: 7,
        fontFamily: "monospace",
        letterSpacing: 1,
    },
    dataLeft: {
        left: 6,
        top: "50%",
        marginTop: -4,
        transform: [{ rotate: "-90deg" }],
    },
    dataRight: {
        right: 6,
        top: "50%",
        marginTop: -4,
        transform: [{ rotate: "90deg" }],
    },
    meta: {
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
        paddingTop: 54,
        paddingBottom: 6,
    },
    metaCopy: {
        flex: 1,
        minWidth: 0,
    },
    metaTitle: {
        color: O.text,
        fontSize: 26,
        fontWeight: "700",
        letterSpacing: -0.9,
    },
    metaSub: {
        marginTop: 3,
        color: O.text2,
        fontSize: 10,
    },
    spatialBadge: {
        flexDirection: "row",
        alignItems: "center",
        gap: 5,
        paddingHorizontal: 7,
        paddingVertical: 4,
        borderRadius: 6,
        backgroundColor: "rgba(12,12,16,0.72)",
        borderWidth: 1,
        borderColor: "rgba(255,90,95,0.38)",
    },
    spatialDot: {
        width: 5,
        height: 5,
        borderRadius: 3,
        backgroundColor: O.accent,
    },
    spatialText: {
        color: "#FFB3B5",
        fontSize: 7,
        fontWeight: "800",
        letterSpacing: 0.8,
    },
    seg: {
        height: 30,
        borderRadius: 999,
        backgroundColor: O.glass,
        padding: 3,
        flexDirection: "row",
    },
    segItem: {
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
        borderRadius: 999,
    },
    segItemOn: {
        backgroundColor: "rgba(255,255,255,0.10)",
    },
    segText: {
        color: O.text3,
        fontSize: 8,
        fontWeight: "600",
    },
    segTextOn: {
        color: O.text,
    },
    panel: {
        marginTop: 8,
        minHeight: 150,
        maxHeight: 250,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: O.line,
        backgroundColor: O.panel,
        padding: 10,
    },
    panelKicker: {
        color: O.text3,
        fontSize: 6.5,
        fontWeight: "800",
        letterSpacing: 1.2,
        marginBottom: 4,
    },
    panelMuted: {
        color: O.text3,
        fontSize: 9,
        paddingVertical: 12,
    },
    lyricScroll: {
        flex: 1,
    },
    lyricLineWrap: {
        paddingVertical: 3,
    },
    lyricLine: {
        color: O.text3,
        fontSize: 12,
        lineHeight: 19,
    },
    lyricLineOn: {
        color: O.text,
        fontSize: 14,
        fontWeight: "700",
    },
    lyricTrans: {
        color: O.text3,
        fontSize: 8.5,
        lineHeight: 14,
    },
    lyricTransOn: {
        color: O.text2,
    },
    queueScroll: {
        flex: 1,
    },
    queueRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
        paddingVertical: 5,
        borderBottomWidth: StyleSheet.hairlineWidth,
        borderBottomColor: "rgba(255,255,255,0.06)",
    },
    queueIndex: {
        width: 18,
        color: O.text3,
        fontSize: 8,
        fontFamily: "monospace",
        textAlign: "center",
    },
    queueCopy: {
        flex: 1,
        minWidth: 0,
    },
    queueTitle: {
        color: O.text,
        fontSize: 10,
        fontWeight: "600",
    },
    queueTitleOn: {
        color: O.accent2,
    },
    queueSub: {
        marginTop: 2,
        color: O.text3,
        fontSize: 8,
    },
    queueTime: {
        color: O.text3,
        fontSize: 8,
        fontVariant: ["tabular-nums"],
    },
    sourceRow: {
        flexDirection: "row",
        justifyContent: "space-between",
        paddingVertical: 6,
        borderBottomWidth: StyleSheet.hairlineWidth,
        borderBottomColor: "rgba(255,255,255,0.06)",
    },
    sourceKey: {
        color: O.text3,
        fontSize: 9,
    },
    sourceValue: {
        color: O.text2,
        fontSize: 9,
        fontWeight: "600",
    },
    sourceFoot: {
        marginTop: 10,
        color: O.text3,
        fontSize: 6.5,
        letterSpacing: 0.9,
    },
    progressWrap: {
        marginTop: 8,
        position: "relative",
    },
    progressBar: {
        height: 3,
        borderRadius: 3,
        backgroundColor: "rgba(255,255,255,0.10)",
        overflow: "hidden",
    },
    progressFill: {
        height: "100%",
        borderRadius: 3,
        backgroundColor: O.accent,
    },
    progressSlider: {
        position: "absolute",
        left: -10,
        right: -10,
        top: -10,
        height: 24,
    },
    times: {
        marginTop: 5,
        flexDirection: "row",
        justifyContent: "space-between",
    },
    time: {
        color: O.text3,
        fontSize: 7.5,
        fontVariant: ["tabular-nums"],
    },
    controls: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        paddingHorizontal: 4,
        paddingVertical: 6,
    },
    ctrl: {
        width: 44,
        height: 44,
        alignItems: "center",
        justifyContent: "center",
    },
    playMain: {
        width: 62,
        height: 62,
        borderRadius: 31,
        backgroundColor: O.accent,
        alignItems: "center",
        justifyContent: "center",
    },
    quickRow: {
        flexDirection: "row",
        justifyContent: "space-between",
        paddingTop: 8,
        paddingBottom: 5,
        borderTopWidth: StyleSheet.hairlineWidth,
        borderTopColor: "rgba(255,255,255,0.08)",
    },
    quick: {
        width: 44,
        alignItems: "center",
        gap: 3,
    },
    quickText: {
        color: O.text2,
        fontSize: 7,
    },
    quickTextOn: {
        color: O.accent2,
    },
    foot: {
        marginTop: "auto",
        textAlign: "center",
        color: O.text3,
        fontSize: 6.5,
        letterSpacing: 0.9,
        paddingTop: 20,
        paddingBottom: 6,
    },
});
