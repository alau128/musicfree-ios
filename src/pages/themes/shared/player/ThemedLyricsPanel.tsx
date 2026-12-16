import React, { useEffect, useMemo, useRef, useState } from "react";
import {
    Animated,
    Image,
    Modal,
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
import StatusBar from "@/components/base/statusBar";
import FastImage from "@/components/base/fastImage";
import { showPanel } from "@/components/panels/usePanel";
import { ImgAsset } from "@/constants/assetsConst";
import lyricManager, { useLyricState } from "@/core/lyricManager";
import { getMediaExtraProperty } from "@/utils/mediaExtra";
import Toast from "@/utils/toast";
import { usePlayerController } from "@/pages/themes/shared/player/usePlayerController";

const LINE_HEIGHTS = [34, 38, 42];
const LINE_FONTS = [15, 17, 19];
const ACTIVE_FONTS = [17, 19, 22];

export interface ILyricsPanelTheme {
    background: string;
    scrim: [string, string, string];
    text: string;
    textMuted: string;
    textFaint: string;
    accent: string;
    accentInk: string;
    border: string;
    dark: boolean;
    coverRadius?: number;
    fontFamily?: string;
}

interface IThemedLyricsPanelProps {
    visible: boolean;
    onClose: () => void;
    theme: ILyricsPanelTheme;
    kicker: string;
    sideLabel: string;
}

export default function ThemedLyricsPanel({
    visible,
    onClose,
    theme,
    kicker,
    sideLabel,
}: IThemedLyricsPanelProps) {
    const insets = useSafeAreaInsets();
    const {
        track,
        lyrics,
        paused,
        position,
        duration,
        percent,
        actions,
    } = usePlayerController();
    const lyricState = useLyricState();
    const scrollRef = useRef<ScrollView>(null);
    const [viewport, setViewport] = useState(0);
    const [offset, setOffset] = useState(0);
    const [showTranslation, setShowTranslation] = useState(true);
    const [fontStep, setFontStep] = useState(0);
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
        setOffset(getMediaExtraProperty(track, "lyricOffset") ?? 0);
    }, [track]);

    useEffect(() => {
        if (!visible) {
            app.setValue(0);
            return;
        }
        Animated.timing(app, {
            toValue: 1,
            duration: 240,
            useNativeDriver: true,
        }).start();
    }, [app, visible]);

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
        // 用户停止拖动 4 秒后恢复自动跟随
        resumeTimerRef.current = setTimeout(() => {
            setUserScrolling(false);
        }, 4000);
    };

    const lineHeight = LINE_HEIGHTS[fontStep];
    // 记录每一行歌词的实际布局位置与高度：含翻译或折行时行高不一致，
    // 不能再按固定行高 * index 估算滚动位置，否则会越滚越跟不上
    const lineLayoutsRef = useRef<
        Record<number, { y: number; height: number }>
    >({});
    const activeIndexRef = useRef(activeIndex);
    activeIndexRef.current = activeIndex;
    const userScrollingRef = useRef(userScrolling);
    userScrollingRef.current = userScrolling;
    const dragPositionRef = useRef(dragPosition);
    dragPositionRef.current = dragPosition;

    useEffect(() => {
        lineLayoutsRef.current = {};
    }, [lines]);

    const scrollToActive = React.useCallback(
        (index: number) => {
            if (index < 0 || viewport <= 0) {
                return;
            }
            const layout = lineLayoutsRef.current[index];
            // ScrollView 内容顶部有 viewport/2 padding：
            // 居中真实行 = 行中心位置 - 视口高度的一半
            const y = layout
                ? layout.y + layout.height / 2 - viewport / 2
                : index * lineHeight + lineHeight / 2;
            scrollRef.current?.scrollTo({
                y: Math.max(0, y),
                animated: true,
            });
        },
        [lineHeight, viewport],
    );

    useEffect(() => {
        if (
            activeIndex < 0 ||
            viewport <= 0 ||
            userScrolling ||
            dragPosition !== null
        ) {
            return;
        }
        scrollToActive(activeIndex);
    }, [
        activeIndex,
        lineHeight,
        viewport,
        userScrolling,
        dragPosition,
        scrollToActive,
    ]);

    const shownPercent =
        dragPosition !== null && duration > 0
            ? Math.min(100, (100 * dragPosition) / duration)
            : percent;
    const fontFamily = theme.fontFamily;
    const offsetLabel =
        offset === 0
            ? "0.0s"
            : `${offset > 0 ? "+" : ""}${offset.toFixed(1)}s`;

    const applyOffset = (next: number) => {
        if (!track) {
            return;
        }
        const value = Math.round(next * 10) / 10;
        setOffset(value);
        lyricManager.updateLyricOffset(track, value);
    };

    const autoCalibrate = () => {
        if (!track || !activeLine) {
            Toast.warn("还没有可校准的当前歌词");
            return;
        }
        // lrcOffset 已包含当前用户偏移，反推新的用户偏移需把它加回来
        applyOffset(activeLine.time + lrcOffset + offset - position);
        Toast.success("已按当前句校准");
    };

    const seekLine = (time: number) => {
        // lrcOffset 是解析器实际使用的偏移，直接加即可
        actions.seekTo(Math.max(0, time + lrcOffset));
    };

    return (
        <Modal
            visible={visible}
            transparent={false}
            animationType="fade"
            statusBarTranslucent
            onRequestClose={onClose}>
            <View style={[styles.root, { backgroundColor: theme.background }]}>
                <StatusBar
                    barStyle={theme.dark ? "light-content" : "dark-content"}
                    backgroundColor={theme.background}
                />
                {track?.artwork ? (
                    <Image
                        source={{ uri: track.artwork }}
                        blurRadius={56}
                        resizeMode="cover"
                        style={styles.bg}
                    />
                ) : null}
                <LinearGradient
                    colors={theme.scrim}
                    locations={[0, 0.5, 1]}
                    style={StyleSheet.absoluteFill}
                />
                <Animated.View style={[styles.content, { opacity: app }]}>
                    <View
                        style={[
                            styles.head,
                            { paddingTop: insets.top + 10 },
                        ]}>
                        <Pressable
                            accessibilityRole="button"
                            accessibilityLabel="收起歌词"
                            onPress={onClose}
                            style={({ pressed }) => [
                                styles.round,
                                {
                                    borderColor: theme.border,
                                    backgroundColor: `${theme.text}12`,
                                },
                                pressed && styles.pressed,
                            ]}>
                            <Icon
                                name="x-mark"
                                size={16}
                                color={theme.text}
                            />
                        </Pressable>
                        <Text style={[styles.kicker, { color: theme.accent }]}>
                            {kicker}
                        </Text>
                        <View style={styles.roundGhost} />
                    </View>

                    <View
                        style={[
                            styles.track,
                            { borderBottomColor: theme.border },
                        ]}>
                        <FastImage
                            source={track?.artwork ?? undefined}
                            placeholderSource={ImgAsset.albumDefault}
                            style={{
                                width: 54,
                                height: 54,
                                borderRadius: theme.coverRadius ?? 6,
                                backgroundColor: theme.border,
                            }}
                        />
                        <View style={styles.trackCopy}>
                            <Text
                                numberOfLines={1}
                                style={[
                                    styles.trackTitle,
                                    {
                                        color: theme.text,
                                        fontFamily,
                                    },
                                ]}>
                                {track?.title || "未知歌曲"}
                            </Text>
                            <Text
                                numberOfLines={1}
                                style={[
                                    styles.trackSub,
                                    { color: theme.textMuted, fontFamily },
                                ]}>
                                {[track?.artist, track?.album]
                                    .filter(Boolean)
                                    .join(" · ") || "ALmusic"}
                            </Text>
                        </View>
                        <Text
                            style={[styles.side, { color: theme.accent }]}>
                            {sideLabel}
                        </Text>
                    </View>

                    <View
                        style={[
                            styles.toolbar,
                            { borderBottomColor: theme.border },
                        ]}>
                        {lyricState.hasTranslation ? (
                            <Pressable
                                onPress={() =>
                                    setShowTranslation(value => !value)
                                }
                                style={({ pressed }) => [
                                    styles.tool,
                                    showTranslation && {
                                        backgroundColor: `${theme.accent}18`,
                                    },
                                    pressed && styles.pressed,
                                ]}>
                                <Text
                                    style={[
                                        styles.toolText,
                                        {
                                            color: showTranslation
                                                ? theme.accent
                                                : theme.textMuted,
                                        },
                                    ]}>
                                    翻译
                                </Text>
                            </Pressable>
                        ) : null}
                        <Pressable
                            onPress={() =>
                                setFontStep(step => (step + 1) % 3)
                            }
                            style={({ pressed }) => [
                                styles.tool,
                                pressed && styles.pressed,
                            ]}>
                            <Icon
                                name="font-size"
                                size={13}
                                color={theme.textMuted}
                            />
                            <Text
                                style={[
                                    styles.toolText,
                                    { color: theme.textMuted },
                                ]}>
                                字号
                            </Text>
                        </Pressable>
                        <Pressable
                            onPress={autoCalibrate}
                            style={({ pressed }) => [
                                styles.tool,
                                pressed && styles.pressed,
                            ]}>
                            <Icon
                                name="arrow-path"
                                size={13}
                                color={theme.accent}
                            />
                            <Text
                                style={[
                                    styles.toolText,
                                    { color: theme.accent },
                                ]}>
                                自动校准
                            </Text>
                        </Pressable>
                        <Pressable
                            onPress={() =>
                                track &&
                                showPanel("MusicItemLyricOptions", {
                                    musicItem: track,
                                })
                            }
                            style={({ pressed }) => [
                                styles.tool,
                                pressed && styles.pressed,
                            ]}>
                            <Icon
                                name="ellipsis-vertical"
                                size={13}
                                color={theme.textMuted}
                            />
                            <Text
                                style={[
                                    styles.toolText,
                                    { color: theme.textMuted },
                                ]}>
                                更多
                            </Text>
                        </Pressable>
                    </View>

                    <View style={styles.offsetRow}>
                        <Pressable
                            onPress={() => applyOffset(offset - 0.2)}
                            style={({ pressed }) => [
                                styles.offsetBtn,
                                { borderColor: theme.border },
                                pressed && styles.pressed,
                            ]}>
                            <Text
                                style={[
                                    styles.offsetBtnText,
                                    { color: theme.textMuted },
                                ]}>
                                -0.2s
                            </Text>
                        </Pressable>
                        <Text
                            style={[
                                styles.offsetLabel,
                                { color: theme.textMuted },
                            ]}>
                            歌词偏移 {offsetLabel}
                        </Text>
                        <Pressable
                            onPress={() => applyOffset(offset + 0.2)}
                            style={({ pressed }) => [
                                styles.offsetBtn,
                                { borderColor: theme.border },
                                pressed && styles.pressed,
                            ]}>
                            <Text
                                style={[
                                    styles.offsetBtnText,
                                    { color: theme.textMuted },
                                ]}>
                                +0.2s
                            </Text>
                        </Pressable>
                    </View>

                    <View
                        style={styles.body}
                        onLayout={event =>
                            setViewport(event.nativeEvent.layout.height)
                        }>
                        {lines.length ? (
                            <>
                                <ScrollView
                                    ref={scrollRef}
                                    showsVerticalScrollIndicator={false}
                                    onScrollBeginDrag={() =>
                                        setUserScrolling(true)
                                    }
                                    onScrollEndDrag={scheduleResume}
                                    onMomentumScrollEnd={scheduleResume}
                                    contentContainerStyle={{
                                        paddingVertical: viewport / 2,
                                    }}>
                                    {lines.map((line, index) => {
                                        const active = activeLine === line;
                                        return (
                                            <Pressable
                                                key={`${line.time}-${index}`}
                                                onLayout={event => {
                                                    const { y, height } =
                                                        event.nativeEvent.layout;
                                                    const prev =
                                                        lineLayoutsRef.current[
                                                            index
                                                        ];
                                                    lineLayoutsRef.current[
                                                        index
                                                    ] = { y, height };
                                                    // 当前高亮行位置/高度变化（切换翻译、字号、折行）后重新对齐
                                                    if (
                                                        activeIndexRef.current ===
                                                            index &&
                                                        !userScrollingRef.current &&
                                                        dragPositionRef.current ===
                                                            null &&
                                                        (!prev ||
                                                            Math.abs(prev.y - y) >
                                                                0.5 ||
                                                            Math.abs(
                                                                prev.height -
                                                                    height,
                                                            ) > 0.5)
                                                    ) {
                                                        scrollToActive(index);
                                                    }
                                                }}
                                                onPress={() => {
                                                    setUserScrolling(false);
                                                    seekLine(line.time);
                                                }}
                                                style={[
                                                    styles.lineWrap,
                                                    {
                                                        minHeight: lineHeight,
                                                    },
                                                ]}>
                                                <Text
                                                    style={[
                                                        styles.line,
                                                        {
                                                            color: theme.textFaint,
                                                            fontFamily,
                                                            fontSize:
                                                                LINE_FONTS[
                                                                    fontStep
                                                                ],
                                                        },
                                                        active && {
                                                            color: theme.text,
                                                            fontSize:
                                                                ACTIVE_FONTS[
                                                                    fontStep
                                                                ],
                                                            fontWeight: "700",
                                                            opacity: 1,
                                                        },
                                                        !active && {
                                                            opacity: 0.55,
                                                        },
                                                    ]}>
                                                    {line.lrc}
                                                </Text>
                                                {showTranslation &&
                                                lyricState.hasTranslation &&
                                                line.translation ? (
                                                        <Text
                                                            style={[
                                                                styles.translation,
                                                                {
                                                                    color: active
                                                                        ? theme.textMuted
                                                                        : theme.textFaint,
                                                                    fontFamily,
                                                                },
                                                            ]}>
                                                            {line.translation}
                                                        </Text>
                                                    ) : null}
                                            </Pressable>
                                        );
                                    })}
                                </ScrollView>
                                <LinearGradient
                                    pointerEvents="none"
                                    colors={[
                                        theme.background,
                                        `${theme.background}00`,
                                    ]}
                                    style={styles.fadeTop}
                                />
                                <LinearGradient
                                    pointerEvents="none"
                                    colors={[
                                        `${theme.background}00`,
                                        theme.background,
                                    ]}
                                    style={styles.fadeBottom}
                                />
                            </>
                        ) : (
                            <Text
                                style={[
                                    styles.empty,
                                    {
                                        color: theme.textMuted,
                                        fontFamily,
                                    },
                                ]}>
                                这首歌还没有歌词
                            </Text>
                        )}
                    </View>

                    <View
                        style={[
                            styles.foot,
                            { paddingBottom: insets.bottom + 18 },
                        ]}>
                        <View style={styles.progressWrap}>
                            <View
                                style={[
                                    styles.progress,
                                    { backgroundColor: theme.border },
                                ]}>
                                <View
                                    style={[
                                        styles.progressFill,
                                        {
                                            width: `${shownPercent}%`,
                                            backgroundColor: theme.accent,
                                        },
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
                                    pressed && styles.pressed,
                                ]}>
                                <Icon
                                    name="skip-left"
                                    size={20}
                                    color={theme.text}
                                />
                            </Pressable>
                            <Pressable
                                accessibilityRole="button"
                                accessibilityLabel={paused ? "播放" : "暂停"}
                                onPress={actions.toggle}
                                style={({ pressed }) => [
                                    styles.play,
                                    { backgroundColor: theme.accent },
                                    pressed && styles.pressed,
                                ]}>
                                <Icon
                                    name={paused ? "play" : "pause"}
                                    size={20}
                                    color={theme.accentInk}
                                />
                            </Pressable>
                            <Pressable
                                accessibilityRole="button"
                                accessibilityLabel="下一首"
                                onPress={actions.next}
                                style={({ pressed }) => [
                                    styles.ctl,
                                    pressed && styles.pressed,
                                ]}>
                                <Icon
                                    name="skip-right"
                                    size={20}
                                    color={theme.text}
                                />
                            </Pressable>
                        </View>
                    </View>
                </Animated.View>
            </View>
        </Modal>
    );
}

const styles = StyleSheet.create({
    root: {
        flex: 1,
    },
    bg: {
        ...StyleSheet.absoluteFillObject,
        opacity: 0.45,
        transform: [{ scale: 1.2 }],
    },
    content: {
        flex: 1,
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
        alignItems: "center",
        justifyContent: "center",
    },
    roundGhost: { width: 36, height: 36 },
    kicker: {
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
    },
    trackCopy: { flex: 1, minWidth: 0 },
    trackTitle: {
        fontSize: 17,
        fontWeight: "700",
    },
    trackSub: {
        marginTop: 3,
        fontSize: 10,
    },
    side: {
        fontSize: 8,
        fontWeight: "800",
        letterSpacing: 1.2,
    },
    body: {
        flex: 1,
        marginHorizontal: 20,
        marginTop: 6,
        position: "relative",
    },
    fadeTop: {
        position: "absolute",
        left: 0,
        right: 0,
        top: 0,
        height: 34,
        zIndex: 2,
    },
    fadeBottom: {
        position: "absolute",
        left: 0,
        right: 0,
        bottom: 0,
        height: 34,
        zIndex: 2,
    },
    toolbar: {
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        marginHorizontal: 20,
        marginTop: 10,
        paddingBottom: 8,
        borderBottomWidth: 1,
    },
    tool: {
        flexDirection: "row",
        alignItems: "center",
        gap: 3,
        height: 26,
        paddingHorizontal: 8,
        borderRadius: 13,
    },
    toolText: {
        fontSize: 9,
        fontWeight: "600",
    },
    offsetRow: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        marginHorizontal: 20,
        marginTop: 8,
    },
    offsetBtn: {
        height: 24,
        paddingHorizontal: 10,
        borderRadius: 12,
        borderWidth: 1,
        alignItems: "center",
        justifyContent: "center",
    },
    offsetBtnText: {
        fontSize: 9,
        fontFamily: "monospace",
    },
    offsetLabel: {
        fontSize: 9,
        letterSpacing: 0.4,
    },
    lineWrap: {
        justifyContent: "center",
        paddingVertical: 3,
    },
    line: {
        fontSize: 15,
        lineHeight: 26,
        textAlign: "center",
    },
    translation: {
        marginTop: 2,
        fontSize: 11,
        lineHeight: 16,
        textAlign: "center",
    },
    empty: {
        marginTop: 60,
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
        overflow: "hidden",
    },
    progressFill: {
        height: "100%",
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
        alignItems: "center",
        justifyContent: "center",
    },
    pressed: { opacity: 0.7 },
});