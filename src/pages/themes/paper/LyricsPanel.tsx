import React, { useEffect, useMemo, useRef, useState } from "react";
import {
    Animated,
    Image,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    View,
} from "react-native";
import Slider from "@react-native-community/slider";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import LinearGradient from "react-native-linear-gradient";
import Icon from "@/components/base/icon";
import { Cover, PRESSED, R } from "./components";
import { usePlayerController } from "@/pages/themes/shared/player/usePlayerController";
import { useLyricState } from "@/core/lyricManager";

const LINE_HEIGHT = 34;

export default function PaperLyricsPanel({
    onClose,
}: {
    onClose: () => void;
}) {
    const insets = useSafeAreaInsets();
    const { track, lyrics, paused, position, duration, percent, actions } =
        usePlayerController();
    const lyricState = useLyricState();
    const scrollRef = useRef<ScrollView>(null);
    const [viewport, setViewport] = useState(0);
    const [userScrolling, setUserScrolling] = useState(false);
    const [dragPosition, setDragPosition] = useState<number | null>(null);
    const resumeTimerRef = useRef<any>();
    const app = useRef(new Animated.Value(0)).current;

    const lines = useMemo(
        () => lyrics.filter(line => !!line.lrc?.trim()),
        [lyrics],
    );
    const lrcOffset = Number(lyricState.meta?.offset ?? 0);
    const activeIndex = useMemo(() => {
        const effective = position - lrcOffset;
        let index = -1;
        for (let i = 0; i < lines.length; i += 1) {
            if (lines[i].time <= effective) {
                index = i;
            } else {
                break;
            }
        }
        return index;
    }, [lines, position, lrcOffset]);
    const activeLine = activeIndex >= 0 ? lines[activeIndex] : undefined;

    useEffect(() => {
        Animated.timing(app, {
            toValue: 1,
            duration: 260,
            useNativeDriver: true,
        }).start();
    }, [app]);

    useEffect(() => {
        return () => {
            if (resumeTimerRef.current) {
                clearTimeout(resumeTimerRef.current);
            }
        };
    }, []);

    const scheduleResume = () => {
        if (resumeTimerRef.current) {
            clearTimeout(resumeTimerRef.current);
        }
        resumeTimerRef.current = setTimeout(() => {
            setUserScrolling(false);
        }, 4000);
    };

    useEffect(() => {
        if (
            activeIndex < 0 ||
            viewport <= 0 ||
            userScrolling ||
            dragPosition !== null
        ) {
            return;
        }
        scrollRef.current?.scrollTo({
            y: Math.max(0, activeIndex * LINE_HEIGHT + LINE_HEIGHT / 2),
            animated: true,
        });
    }, [activeIndex, viewport, userScrolling, dragPosition]);

    const shownPercent =
        dragPosition !== null && duration > 0
            ? Math.min(100, (100 * dragPosition) / duration)
            : percent;

    return (
        <Animated.View style={[styles.root, { opacity: app }]}>
            {track?.artwork ? (
                <Image
                    source={{ uri: track.artwork }}
                    blurRadius={56}
                    resizeMode="cover"
                    style={styles.bg}
                />
            ) : null}
            <LinearGradient
                colors={[
                    "rgba(12,9,6,0.55)",
                    "rgba(12,9,6,0.86)",
                    "#0E0B08",
                ]}
                locations={[0, 0.5, 1]}
                style={StyleSheet.absoluteFill}
            />

            <View style={[styles.head, { paddingTop: insets.top + 8 }]}>
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="收起歌词"
                    onPress={onClose}
                    style={({ pressed }) => [
                        styles.round,
                        pressed && PRESSED,
                    ]}>
                    <Icon name="x-mark" size={16} color={R.paper} />
                </Pressable>
                <Text style={styles.kicker}>LYRICS · 33⅓ RPM</Text>
                <View style={styles.roundGhost} />
            </View>

            <View style={styles.track}>
                <Cover
                    uri={track?.artwork}
                    size={54}
                    radius={6}
                />
                <View style={styles.trackCopy}>
                    <Text numberOfLines={1} style={styles.trackTitle}>
                        {track?.title || "未知歌曲"}
                    </Text>
                    <Text numberOfLines={1} style={styles.trackSub}>
                        {[track?.artist, track?.album]
                            .filter(Boolean)
                            .join(" · ") || "AL RECORDS"}
                    </Text>
                </View>
                <Text style={styles.side}>SIDE B</Text>
            </View>

            <View
                style={styles.body}
                onLayout={event =>
                    setViewport(event.nativeEvent.layout.height)
                }>
                {lines.length ? (
                    <ScrollView
                        ref={scrollRef}
                        showsVerticalScrollIndicator={false}
                        onScrollBeginDrag={() => setUserScrolling(true)}
                        onScrollEndDrag={scheduleResume}
                        onMomentumScrollEnd={scheduleResume}
                        contentContainerStyle={{
                            paddingVertical: viewport / 2,
                        }}>
                        {lines.map((line, index) => {
                            const active = activeLine === line;
                            return (
                                <Text
                                    key={`${line.time}-${index}`}
                                    style={[
                                        styles.line,
                                        active && styles.lineActive,
                                    ]}>
                                    {line.lrc}
                                </Text>
                            );
                        })}
                    </ScrollView>
                ) : (
                    <Text style={styles.empty}>这张唱片还没有歌词</Text>
                )}
            </View>

            <View
                style={[
                    styles.foot,
                    { paddingBottom: insets.bottom + 18 },
                ]}>
                <View style={styles.progressWrap}>
                    <View style={styles.progress}>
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
                        onSlidingStart={() => {
                            setDragPosition(position);
                            setUserScrolling(true);
                        }}
                        onValueChange={setDragPosition}
                        onSlidingComplete={value => {
                            setDragPosition(null);
                            actions.seekTo(value);
                            scheduleResume();
                        }}
                    />
                </View>
                <View style={styles.controls}>
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="上一首"
                        onPress={actions.prev}
                        style={({ pressed }) => [
                            styles.ctl,
                            pressed && PRESSED,
                        ]}>
                        <Icon
                            name="skip-left"
                            size={20}
                            color={R.paper}
                        />
                    </Pressable>
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={paused ? "播放" : "暂停"}
                        onPress={actions.toggle}
                        style={({ pressed }) => [
                            styles.play,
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
                        onPress={actions.next}
                        style={({ pressed }) => [
                            styles.ctl,
                            pressed && PRESSED,
                        ]}>
                        <Icon
                            name="skip-right"
                            size={20}
                            color={R.paper}
                        />
                    </Pressable>
                </View>
            </View>
        </Animated.View>
    );
}

const styles = StyleSheet.create({
    root: {
        ...StyleSheet.absoluteFillObject,
        backgroundColor: "#0E0B08",
    },
    bg: {
        ...StyleSheet.absoluteFillObject,
        opacity: 0.5,
        transform: [{ scale: 1.2 }],
    },
    head: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        paddingHorizontal: 20,
        paddingBottom: 8,
    },
    round: {
        width: 36,
        height: 36,
        borderRadius: 18,
        borderWidth: 1,
        borderColor: "rgba(239,230,212,0.22)",
        backgroundColor: "rgba(239,230,212,0.08)",
        alignItems: "center",
        justifyContent: "center",
    },
    roundGhost: { width: 36, height: 36 },
    kicker: {
        color: "#C7A45A",
        fontSize: 8,
        fontWeight: "800",
        letterSpacing: 2,
    },
    track: {
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        marginHorizontal: 20,
        marginTop: 10,
        paddingBottom: 12,
        borderBottomWidth: 1,
        borderBottomColor: "rgba(239,230,212,0.14)",
    },
    trackCopy: { flex: 1, minWidth: 0 },
    trackTitle: {
        color: R.paper,
        fontFamily: "NotoSerifSC",
        fontSize: 17,
        fontWeight: "700",
    },
    trackSub: {
        marginTop: 3,
        color: "rgba(242,229,199,0.55)",
        fontSize: 10,
    },
    side: {
        color: R.orange,
        fontSize: 8,
        fontWeight: "800",
        letterSpacing: 1.2,
    },
    body: {
        flex: 1,
        marginHorizontal: 20,
        marginTop: 6,
    },
    line: {
        minHeight: LINE_HEIGHT,
        color: "rgba(242,229,199,0.36)",
        fontFamily: "NotoSerifSC",
        fontSize: 15,
        lineHeight: 26,
        textAlign: "center",
        paddingVertical: 4,
    },
    lineActive: {
        color: R.paper,
        fontSize: 17,
        fontWeight: "700",
    },
    empty: {
        marginTop: 60,
        color: "rgba(242,229,199,0.5)",
        fontFamily: "NotoSerifSC",
        fontSize: 14,
        textAlign: "center",
    },
    foot: {
        paddingHorizontal: 28,
    },
    progressWrap: {
        position: "relative",
        height: 20,
        justifyContent: "center",
        marginBottom: 8,
    },
    progressSlider: {
        position: "absolute",
        left: -10,
        right: -10,
        top: -8,
        bottom: -8,
    },
    progress: {
        height: 2,
        borderRadius: 1,
        backgroundColor: "rgba(239,230,212,0.16)",
        overflow: "hidden",
    },
    progressFill: {
        height: "100%",
        backgroundColor: R.orange,
    },
    controls: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 34,
    },
    ctl: {
        width: 44,
        height: 44,
        alignItems: "center",
        justifyContent: "center",
    },
    play: {
        width: 56,
        height: 56,
        borderRadius: 28,
        backgroundColor: R.orange,
        alignItems: "center",
        justifyContent: "center",
    },
});