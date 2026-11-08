import React, {
    useCallback,
    useEffect,
    useMemo,
    useRef,
    useState,
} from "react";
import {
    ActivityIndicator,
    Animated,
    PanResponder,
    Pressable,
    StatusBar as RNStatusBar,
    StyleSheet,
    Text,
    useWindowDimensions,
    View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import FastImage from "@/components/base/fastImage";
import Icon from "@/components/base/icon";
import ThemeText from "@/components/base/themeText";
import { ImgAsset } from "@/constants/assetsConst";
import MusicSheet from "@/core/musicSheet";
import pluginManager from "@/core/pluginManager";
import TrackPlayer from "@/core/trackPlayer";
import PersistStatus from "@/utils/persistStatus";
import { generateDiscoverBatch } from "@/pages/aiDaily/aiDailyService";
import Toast from "@/utils/toast";
import rpx from "@/utils/rpx";
import timeformat from "@/utils/timeformat";
import {
    SCENE_COLORS,
    SCENE_PRESS_OPACITY,
} from "@/pages/home/components/sceneHome/palette";

const PREVIEW_SECONDS = 30;

type PreviewStatus =
    | "pending"
    | "loading"
    | "playing"
    | "ended"
    | "error";

interface IDeckProps {
    tracks: IMusic.IMusicItem[];
    onClose: () => void;
    variant?: "paper";
}

const PAPER = {
    bg: "#14100B",
    wood: "#5A3A22",
    woodDark: "#3C2616",
    paper: "#F2E5C7",
    ink: "#191309",
    text2: "#574B3B",
    text3: "#746753",
    orange: "#C24A2B",
    cream: "#FFF6E7",
    line: "rgba(239,230,212,0.16)",
};

function queueTrack(item: IMusic.IMusicItem) {
    TrackPlayer.add(item);
    Toast.success("已加入队列");
}

function favoriteTrack(item: IMusic.IMusicItem) {
    MusicSheet.addMusic(MusicSheet.defaultSheet.id, item)
        .then(() => Toast.success("已收藏"))
        .catch(() => {});
}

function mediaKey(item: IMusic.IMusicItem) {
    return `${item.platform}@${item.id}`;
}

export default function Deck(props: IDeckProps) {
    const { tracks, onClose, variant } = props;
    const { width, height } = useWindowDimensions();
    const insets = useSafeAreaInsets();
    const isLandscape = width > height;

    const cardWidth = isLandscape
        ? Math.min(width * 0.44, height * 0.66)
        : Math.min(width - rpx(56), rpx(620));
    const cardHeight = isLandscape
        ? Math.max(150, height - 200)
        : Math.min(cardWidth + rpx(230), height * 0.54);
    const artHeight = Math.min(
        cardWidth,
        Math.max(rpx(220), cardHeight * 0.66),
    );

    const [index, setIndex] = useState(0);
    const rate = PersistStatus.useValue("music.rate", 100);
    // 33/45 旋钮映射到真实播放速率: 33 = 1.0x, 45 = 1.25x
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
    const [batchTracks, setBatchTracks] = useState<
        IMusic.IMusicItem[] | null
    >(null);
    const [queueCount, setQueueCount] = useState(0);
    const [previewStatus, setPreviewStatus] =
        useState<PreviewStatus>("pending");
    const [previewElapsed, setPreviewElapsed] = useState(0);
    const [generating, setGenerating] = useState(false);
    const [genText, setGenText] = useState("AI 正在挑新的一组…");

    const activeTracks = batchTracks ?? tracks;
    const current = activeTracks[index];
    const nextCards = activeTracks.slice(index + 1, index + 3);

    const animatingRef = useRef(false);
    const position = useRef(new Animated.ValueXY()).current;
    const previewTimerRef = useRef<ReturnType<typeof setInterval> | null>(
        null,
    );
    const autoSkipRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const sourceCacheRef = useRef<
        Map<string, IPlugin.IMediaSourceResult | null>
    >(new Map());
    const mountedRef = useRef(true);
    const continueRef = useRef(false);
    const activeTracksRef = useRef(activeTracks);
    activeTracksRef.current = activeTracks;
    const advanceRef = useRef<
        ((direction: "left" | "right" | "up") => void) | null
            >(null);

    const rotate = position.x.interpolate({
        inputRange: [-cardWidth, 0, cardWidth],
        outputRange: ["-11deg", "0deg", "11deg"],
        extrapolate: "clamp",
    });
    const queueOpacity = position.x.interpolate({
        inputRange: [0, cardWidth * 0.45],
        outputRange: [0, 1],
        extrapolate: "clamp",
    });
    const skipOpacity = position.x.interpolate({
        inputRange: [-cardWidth * 0.45, 0],
        outputRange: [1, 0],
        extrapolate: "clamp",
    });
    const favoriteOpacity = position.y.interpolate({
        inputRange: [-cardHeight * 0.3, 0],
        outputRange: [1, 0],
        extrapolate: "clamp",
    });

    const clearPreviewTimers = useCallback(() => {
        if (previewTimerRef.current) {
            clearInterval(previewTimerRef.current);
            previewTimerRef.current = null;
        }
        if (autoSkipRef.current) {
            clearTimeout(autoSkipRef.current);
            autoSkipRef.current = null;
        }
    }, []);

    const resolveSource = useCallback(
        async (item: IMusic.IMusicItem) => {
            const key = mediaKey(item);
            if (sourceCacheRef.current.has(key)) {
                return sourceCacheRef.current.get(key) ?? null;
            }
            try {
                const source = await pluginManager
                    .getByName(item.platform)
                    ?.methods.getMediaSource?.(item, "standard");
                const value = source?.url ? source : null;
                sourceCacheRef.current.set(key, value);
                return value;
            } catch {
                sourceCacheRef.current.set(key, null);
                return null;
            }
        },
        [],
    );

    const advance = useCallback(
        (direction: "left" | "right" | "up") => {
            const item = activeTracks[index];
            if (!item || animatingRef.current) {
                return;
            }
            animatingRef.current = true;
            let toValue = { x: 0, y: 0 };
            if (direction === "left") {
                toValue = { x: -cardWidth * 1.5, y: 0 };
            } else if (direction === "right") {
                toValue = { x: cardWidth * 1.5, y: 0 };
            } else {
                toValue = { x: 0, y: -cardHeight * 1.4 };
            }
            Animated.timing(position, {
                toValue,
                duration: 200,
                useNativeDriver: true,
            }).start(() => {
                if (direction === "right") {
                    queueTrack(item);
                    setQueueCount(count => count + 1);
                } else if (direction === "up") {
                    favoriteTrack(item);
                }
                position.setValue({ x: 0, y: 0 });
                setIndex(value => value + 1);
                animatingRef.current = false;
            });
        },
        [activeTracks, index, cardWidth, cardHeight, position],
    );

    const resetPosition = useCallback(() => {
        Animated.spring(position, {
            toValue: { x: 0, y: 0 },
            useNativeDriver: true,
            bounciness: 4,
        }).start();
    }, [position]);

    const panResponder = useMemo(
        () =>
            PanResponder.create({
                onStartShouldSetPanResponder: () => true,
                onMoveShouldSetPanResponder: (_, gesture) =>
                    Math.abs(gesture.dx) > 6 || Math.abs(gesture.dy) > 6,
                onPanResponderMove: (_, gesture) => {
                    position.setValue({ x: gesture.dx, y: gesture.dy });
                },
                onPanResponderRelease: (_, gesture) => {
                    if (
                        gesture.dx > cardWidth * 0.28 ||
                        gesture.vx > 0.8
                    ) {
                        advance("right");
                    } else if (
                        gesture.dx < -cardWidth * 0.28 ||
                        gesture.vx < -0.8
                    ) {
                        advance("left");
                    } else if (
                        gesture.dy < -cardHeight * 0.22 ||
                        gesture.vy < -0.8
                    ) {
                        advance("up");
                    } else {
                        resetPosition();
                    }
                },
                onPanResponderTerminate: resetPosition,
            }),
        [advance, cardWidth, cardHeight, position, resetPosition],
    );

    // 试听：卡片变化 -> 自动播放 30 秒，失败提示并跳下一张
    useEffect(() => {
        clearPreviewTimers();
        if (!current) {
            setPreviewStatus("pending");
            TrackPlayer.pausePreview().catch(() => {});
            return;
        }
        let cancelled = false;
        setPreviewStatus("loading");
        setPreviewElapsed(0);

        (async () => {
            const source = await resolveSource(current);
            if (cancelled || !mountedRef.current) {
                return;
            }
            if (!source) {
                setPreviewStatus("error");
                Toast.warn("这首暂时不能试听，仍可加入队列");
                autoSkipRef.current = setTimeout(() => {
                    if (!cancelled && mountedRef.current) {
                        advanceRef.current?.("left");
                    }
                }, 1200);
                return;
            }
            const ok = await TrackPlayer.playPreview(current, source);
            if (cancelled || !mountedRef.current) {
                return;
            }
            if (!ok) {
                setPreviewStatus("error");
                Toast.warn("试听启动失败，可加入队列");
                return;
            }
            setPreviewStatus("playing");
            previewTimerRef.current = setInterval(() => {
                setPreviewElapsed(value => {
                    const next = value + 1;
                    if (next >= PREVIEW_SECONDS) {
                        clearPreviewTimers();
                        TrackPlayer.pausePreview().catch(() => {});
                        setPreviewStatus("ended");
                        return PREVIEW_SECONDS;
                    }
                    return next;
                });
            }, 1000);

            const nextItem = activeTracksRef.current[index + 1];
            if (nextItem) {
                resolveSource(nextItem).catch(() => {});
            }
        })();

        return () => {
            cancelled = true;
            clearPreviewTimers();
        };
    }, [current, clearPreviewTimers, resolveSource]);

    useEffect(() => {
        mountedRef.current = true;
        return () => {
            mountedRef.current = false;
            clearPreviewTimers();
            if (!continueRef.current) {
                TrackPlayer.stopPreview(true).catch(() => {});
            }
        };
    }, [clearPreviewTimers]);

    const listenFull = useCallback(async () => {
        const item = current;
        if (!item) {
            return;
        }
        continueRef.current = true;
        clearPreviewTimers();
        await TrackPlayer.stopPreview(false).catch(() => {});
        TrackPlayer.add(item);
        TrackPlayer.play(item, true).catch(() => {});
        onClose();
    }, [current, clearPreviewTimers, onClose]);

    const generateMore = useCallback(async () => {
        if (generating) {
            return;
        }
        setGenerating(true);
        setGenText("AI 正在挑选新的口味关键词…");
        try {
            const next = await generateDiscoverBatch({
                excludeItems: activeTracks,
                onStatus: setGenText,
            });
            if (!next.length) {
                Toast.warn("没搜到新的歌，稍后再试");
                return;
            }
            position.setValue({ x: 0, y: 0 });
            setBatchTracks(next);
            setIndex(0);
            setQueueCount(0);
            Toast.success(`AI 挑好了 ${next.length} 首新歌`);
        } catch (e: any) {
            Toast.warn(e?.message ?? "生成失败，请重试");
        } finally {
            setGenerating(false);
        }
    }, [activeTracks, generating, position]);

    advanceRef.current = advance;

    const previewLabel = useMemo(() => {
        if (previewStatus === "loading") {
            return "正在准备试听";
        }
        if (previewStatus === "playing") {
            return `试听中 ${timeformat(previewElapsed)} / 00:30`;
        }
        if (previewStatus === "ended") {
            return "试听结束";
        }
        if (previewStatus === "error") {
            return "暂时不能试听";
        }
        return "准备试听";
    }, [previewStatus, previewElapsed]);

    if (variant === "paper" && !current) {
        return (
            <View
                style={[
                    styles.root,
                    styles.paperRoot,
                    { backgroundColor: PAPER.bg },
                ]}>
                <RNStatusBar
                    barStyle="light-content"
                    backgroundColor="transparent"
                    translucent
                />
                <View style={styles.paperHeader}>
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="关闭卡组"
                        onPress={onClose}
                        style={({ pressed }) => [
                            styles.paperRoundBtn,
                            pressed ? styles.pressed : null,
                        ]}>
                        <Icon
                            name="x-mark"
                            size={rpx(30)}
                            color={PAPER.paper}
                        />
                    </Pressable>
                    <View style={styles.paperHeaderCopy}>
                        <Text style={styles.paperKicker}>
                            AL RECORDS · LISTENING BOOTH
                        </Text>
                        <Text style={styles.paperHeaderTitle}>试听间</Text>
                    </View>
                    <Text style={styles.paperCount}>00 / 00</Text>
                </View>
                <View style={styles.paperEmpty}>
                    <Text style={styles.paperEmptyTitle}>
                        试听间今天还没有唱片
                    </Text>
                    <Text style={styles.paperEmptySub}>
                        先在 AI 日推生成一组歌，再把唱片放上转盘。
                    </Text>
                </View>
            </View>
        );
    }

    if (variant === "paper" && current) {
        const discSize = Math.min(width * 0.72, 282);
        const plinthWidth = Math.min(width - rpx(64), 332);
        const paperActions = (
            <>
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="跳过"
                    onPress={() => advance("left")}
                    style={({ pressed }) => [
                        styles.paperSideBtn,
                        pressed ? styles.pressed : null,
                    ]}>
                    <Icon name="x-mark" size={rpx(30)} color={PAPER.paper} />
                </Pressable>
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="收藏"
                    onPress={() => advance("up")}
                    style={({ pressed }) => [
                        styles.paperFavBtn,
                        pressed ? styles.pressed : null,
                    ]}>
                    <Icon
                        name="heart"
                        size={rpx(34)}
                        color={PAPER.cream}
                    />
                </Pressable>
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="加入队列"
                    onPress={() => advance("right")}
                    style={({ pressed }) => [
                        styles.paperSideBtn,
                        pressed ? styles.pressed : null,
                    ]}>
                    <Icon name="plus" size={rpx(34)} color={PAPER.paper} />
                </Pressable>
            </>
        );
        return (
            <View
                style={[
                    styles.root,
                    styles.paperRoot,
                    { backgroundColor: PAPER.bg },
                ]}>
                <RNStatusBar
                    barStyle="light-content"
                    backgroundColor="transparent"
                    translucent
                />
                <View style={styles.paperHeader}>
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="关闭卡组"
                        onPress={onClose}
                        style={({ pressed }) => [
                            styles.paperRoundBtn,
                            pressed ? styles.pressed : null,
                        ]}>
                        <Icon name="x-mark" size={rpx(30)} color={PAPER.paper} />
                    </Pressable>
                    <View style={styles.paperHeaderCopy}>
                        <Text style={styles.paperKicker}>
                            AL RECORDS · LISTENING BOOTH
                        </Text>
                        <Text style={styles.paperHeaderTitle}>试听间</Text>
                    </View>
                    <Text style={styles.paperCount}>
                        {`${index + 1}`.padStart(2, "0")} /{" "}
                        {activeTracks.length}
                    </Text>
                </View>

                <View style={styles.paperBooth}>
                    <View
                        style={[
                            styles.paperPlinth,
                            {
                                width: plinthWidth,
                                height: plinthWidth * 1.08,
                            },
                        ]}>
                        <View style={styles.paperPlinthInner} />
                        <View style={styles.paperScrewTL} />
                        <View style={styles.paperScrewTR} />
                        <View style={styles.paperScrewBL} />
                        <View style={styles.paperScrewBR} />
                        <Animated.View
                            {...panResponder.panHandlers}
                            style={[
                                styles.paperDiscWrap,
                                {
                                    width: discSize,
                                    height: discSize,
                                    marginRight: rpx(28),
                                    transform: [
                                        { translateX: position.x },
                                        { translateY: position.y },
                                        { rotate },
                                    ],
                                },
                            ]}>
                            <View
                                style={[
                                    styles.paperDisc,
                                    {
                                        width: discSize,
                                        height: discSize,
                                        borderRadius: discSize / 2,
                                    },
                                ]}>
                                <View style={styles.paperGrooves} />
                                <View
                                    style={[
                                        styles.paperLabel,
                                        {
                                            width: discSize * 0.34,
                                            height: discSize * 0.34,
                                            borderRadius: discSize * 0.17,
                                        },
                                    ]}>
                                    <Text style={styles.paperLabelKicker}>
                                        SIDE A ·{" "}
                                        {`${index + 1}`.padStart(2, "0")}
                                    </Text>
                                    <Text
                                        numberOfLines={1}
                                        style={styles.paperLabelTitle}>
                                        AL RECORDS
                                    </Text>
                                    <Text style={styles.paperLabelSub}>
                                        33⅓ RPM · STEREO
                                    </Text>
                                </View>
                                <View style={styles.paperSpindle} />
                            </View>
                            <View style={styles.paperPreviewChip}>
                                {previewStatus === "loading" ? (
                                    <ActivityIndicator
                                        size="small"
                                        color={PAPER.orange}
                                    />
                                ) : (
                                    <View style={styles.paperPreviewDot} />
                                )}
                                <Text style={styles.paperPreviewText}>
                                    {previewLabel}
                                </Text>
                            </View>
                            <Animated.View
                                pointerEvents="none"
                                style={[
                                    styles.paperStamp,
                                    styles.paperStampRight,
                                    { opacity: queueOpacity },
                                ]}>
                                <Text style={styles.paperStampText}>入队</Text>
                            </Animated.View>
                            <Animated.View
                                pointerEvents="none"
                                style={[
                                    styles.paperStamp,
                                    styles.paperStampLeft,
                                    { opacity: skipOpacity },
                                ]}>
                                <Text style={styles.paperStampText}>跳过</Text>
                            </Animated.View>
                            <Animated.View
                                pointerEvents="none"
                                style={[
                                    styles.paperStamp,
                                    styles.paperStampUp,
                                    { opacity: favoriteOpacity },
                                ]}>
                                <Text style={styles.paperStampText}>收藏</Text>
                            </Animated.View>
                        </Animated.View>
                        <View style={styles.paperTonearm}>
                            <View style={styles.paperArmWeight} />
                            <View style={styles.paperArm} />
                            <View style={styles.paperArmPivot} />
                            <View style={styles.paperArmHead} />
                        </View>
                        <View style={styles.paperSpeedRow}>
                            {(["33", "45"] as const).map(item => (
                                <Pressable
                                    key={item}
                                    accessibilityRole="button"
                                    accessibilityLabel={`${item} RPM`}
                                    onPress={() => setSpeed(item)}
                                    style={[
                                        styles.paperSpeedBtn,
                                        speed === item &&
                                            styles.paperSpeedBtnOn,
                                    ]}>
                                    <Text
                                        style={[
                                            styles.paperSpeedText,
                                            speed === item &&
                                                styles.paperSpeedTextOn,
                                        ]}>
                                        {item}
                                    </Text>
                                </Pressable>
                            ))}
                            <Pressable
                                accessibilityRole="button"
                                accessibilityLabel="继续听整首"
                                onPress={listenFull}
                                style={({ pressed }) => [
                                    styles.paperStartBtn,
                                    pressed ? styles.pressed : null,
                                ]}>
                                <Icon
                                    name="play"
                                    size={rpx(20)}
                                    color={PAPER.ink}
                                />
                            </Pressable>
                        </View>
                        <Text style={styles.paperBrand}>
                            AL RECORDS · DIRECT DRIVE
                        </Text>
                    </View>
                </View>

                <View style={styles.paperConsole}>
                    <View style={styles.paperConsoleHead}>
                        <FastImage
                            style={styles.paperConsoleCover}
                            source={current.artwork}
                            placeholderSource={ImgAsset.albumDefault}
                        />
                        <View style={styles.paperConsoleCopy}>
                            <Text style={styles.paperTag}>
                                {current.aiDailyReason
                                    ? current.aiDailyReason.split("·")[0]
                                    : "AI DAILY"}
                            </Text>
                            <Text style={styles.paperCatalog}>
                                AL-{`${index + 1}`.padStart(3, "0")}
                            </Text>
                        </View>
                    </View>
                    <Text numberOfLines={1} style={styles.paperTitle}>
                        {current.title || "未知歌曲"}
                    </Text>
                    <Text numberOfLines={1} style={styles.paperArtist}>
                        {[current.artist, current.album]
                            .filter(Boolean)
                            .join(" · ") || "未知歌手"}
                    </Text>
                    <Text numberOfLines={2} style={styles.paperReason}>
                        {current.aiDailyReason || "来自今天的 AI 日推"}
                    </Text>
                    <View style={styles.paperActions}>{paperActions}</View>
                    <View style={styles.paperHints}>
                        <Text style={styles.paperHint}>左滑跳过</Text>
                        <Text style={styles.paperHint}>上滑收藏</Text>
                        <Text style={styles.paperHint}>右滑入队</Text>
                    </View>
                </View>

                <View style={styles.paperGrow} />

                <View
                    style={[
                        styles.paperFooter,
                        {
                            paddingBottom: Math.max(
                                insets.bottom + rpx(8),
                                rpx(20),
                            ),
                        },
                    ]}>
                    <Text style={styles.paperFooterText}>
                        本次加入队列 {queueCount} 首
                    </Text>
                    <Text style={styles.paperFooterNote}>
                        试听 30 秒自动暂停 · 退出恢复原播放
                    </Text>
                </View>
            </View>
        );
    }

    return (
        <View style={styles.root}>
            <View style={styles.header}>
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="关闭卡组"
                    onPress={onClose}
                    style={({ pressed }) => [
                        styles.headerButton,
                        pressed ? styles.pressed : null,
                    ]}>
                    <Icon
                        name="x-mark"
                        size={rpx(32)}
                        color={SCENE_COLORS.text}
                    />
                </Pressable>
                <View style={styles.headerTitle}>
                    <ThemeText fontSize="tag" color={SCENE_COLORS.text3}>
                        AI 日推 · 为你挑
                    </ThemeText>
                    <ThemeText
                        fontSize="subTitle"
                        fontWeight="bold"
                        color={SCENE_COLORS.text}>
                        滑动试听
                    </ThemeText>
                </View>
                <ThemeText
                    fontSize="description"
                    color={SCENE_COLORS.text3}
                    style={styles.headerCount}>
                    {current
                        ? `${index + 1} / ${activeTracks.length}`
                        : `0 / ${activeTracks.length}`}
                </ThemeText>
            </View>

            <View style={styles.stage}>
                {current ? (
                    <View style={{ width: cardWidth, height: cardHeight }}>
                        {nextCards
                            .slice()
                            .reverse()
                            .map((item, backIndex) => {
                                const depth = nextCards.length - backIndex;
                                return (
                                    <View
                                        key={mediaKey(item)}
                                        pointerEvents="none"
                                        style={[
                                            styles.card,
                                            styles.backCard,
                                            {
                                                width: cardWidth,
                                                height: cardHeight,
                                                opacity: 0.72 - depth * 0.18,
                                                transform: [
                                                    {
                                                        scale:
                                                            1 - depth * 0.035,
                                                    },
                                                    {
                                                        translateY:
                                                            depth * rpx(14),
                                                    },
                                                ],
                                            },
                                        ]}>
                                        <FastImage
                                            style={styles.art}
                                            source={item.artwork}
                                            placeholderSource={
                                                ImgAsset.albumDefault
                                            }
                                        />
                                    </View>
                                );
                            })}
                        <Animated.View
                            {...panResponder.panHandlers}
                            style={[
                                styles.card,
                                styles.frontCard,
                                {
                                    width: cardWidth,
                                    height: cardHeight,
                                    transform: [
                                        { translateX: position.x },
                                        { translateY: position.y },
                                        { rotate },
                                    ],
                                },
                            ]}>
                            <View style={[styles.artWrap, { height: artHeight }]}>
                                <FastImage
                                    style={styles.art}
                                    source={current.artwork}
                                    placeholderSource={ImgAsset.albumDefault}
                                />
                                <View style={styles.previewChip}>
                                    {previewStatus === "loading" ? (
                                        <ActivityIndicator
                                            size="small"
                                            color={SCENE_COLORS.lime}
                                        />
                                    ) : (
                                        <View
                                            style={[
                                                styles.previewDot,
                                                previewStatus === "playing"
                                                    ? {
                                                        backgroundColor:
                                                              SCENE_COLORS.lime,
                                                    }
                                                    : null,
                                            ]}
                                        />
                                    )}
                                    <ThemeText
                                        fontSize="tag"
                                        color={
                                            previewStatus === "error"
                                                ? SCENE_COLORS.danger
                                                : SCENE_COLORS.lime
                                        }>
                                        {previewLabel}
                                    </ThemeText>
                                </View>
                                <Animated.View
                                    style={[
                                        styles.stamp,
                                        styles.queueStamp,
                                        { opacity: queueOpacity },
                                    ]}
                                    pointerEvents="none">
                                    <ThemeText
                                        fontSize="content"
                                        fontWeight="bold"
                                        color={SCENE_COLORS.lime}>
                                        加入队列
                                    </ThemeText>
                                </Animated.View>
                                <Animated.View
                                    style={[
                                        styles.stamp,
                                        styles.skipStamp,
                                        { opacity: skipOpacity },
                                    ]}
                                    pointerEvents="none">
                                    <ThemeText
                                        fontSize="content"
                                        fontWeight="bold"
                                        color={SCENE_COLORS.danger}>
                                        跳过
                                    </ThemeText>
                                </Animated.View>
                                <Animated.View
                                    style={[
                                        styles.stamp,
                                        styles.favoriteStamp,
                                        { opacity: favoriteOpacity },
                                    ]}
                                    pointerEvents="none">
                                    <ThemeText
                                        fontSize="content"
                                        fontWeight="bold"
                                        color={SCENE_COLORS.pink}>
                                        收藏
                                    </ThemeText>
                                </Animated.View>
                            </View>
                            <View style={styles.cardInfo}>
                                <ThemeText
                                    fontSize="appbar"
                                    fontWeight="bold"
                                    color={SCENE_COLORS.text}
                                    numberOfLines={1}>
                                    {current.title || "未知歌曲"}
                                </ThemeText>
                                <ThemeText
                                    fontSize="description"
                                    color={SCENE_COLORS.text2}
                                    numberOfLines={1}
                                    style={styles.artist}>
                                    {current.artist || "未知歌手"}
                                </ThemeText>
                                <View style={styles.reasonRow}>
                                    <Icon
                                        name="musical-note"
                                        size={rpx(22)}
                                        color={SCENE_COLORS.ai}
                                    />
                                    <ThemeText
                                        fontSize="tag"
                                        color={SCENE_COLORS.ai}
                                        numberOfLines={1}
                                        style={styles.reasonText}>
                                        {current.aiDailyReason ||
                                            "来自今天的 AI 日推"}
                                    </ThemeText>
                                    <View style={styles.platformTag}>
                                        <ThemeText
                                            fontSize="tag"
                                            color={SCENE_COLORS.text3}>
                                            {current.platform}
                                        </ThemeText>
                                    </View>
                                </View>
                            </View>
                        </Animated.View>
                    </View>
                ) : (
                    <View style={styles.empty}>
                        {generating ? (
                            <ActivityIndicator
                                size="large"
                                color={SCENE_COLORS.lime}
                            />
                        ) : (
                            <View style={styles.emptyIcon}>
                                <Icon
                                    name="musical-note"
                                    size={rpx(44)}
                                    color={SCENE_COLORS.lime}
                                />
                            </View>
                        )}
                        <ThemeText
                            fontSize="appbar"
                            fontWeight="bold"
                            color={SCENE_COLORS.text}
                            style={styles.emptyTitle}>
                            {generating
                                ? "AI 正在挑歌"
                                : activeTracks.length
                                    ? "这一组挑完了"
                                    : "暂时没有可挑的歌"}
                        </ThemeText>
                        <ThemeText
                            fontSize="description"
                            color={SCENE_COLORS.text3}
                            style={styles.emptyDesc}>
                            {generating
                                ? genText
                                : activeTracks.length
                                    ? "队列里已经存好你选的歌，可以让 AI 再来一组。"
                                    : "回到日推生成一组，或先收藏几首歌。"}
                        </ThemeText>
                        {!generating ? (
                            <View style={styles.emptyActions}>
                                <Pressable
                                    onPress={generateMore}
                                    style={({ pressed }) => [
                                        styles.primaryButton,
                                        pressed ? styles.pressed : null,
                                    ]}>
                                    <ThemeText
                                        fontSize="description"
                                        fontWeight="bold"
                                        color={SCENE_COLORS.limeInk}>
                                        AI 再挑一组
                                    </ThemeText>
                                </Pressable>
                                <Pressable
                                    onPress={onClose}
                                    style={({ pressed }) => [
                                        styles.ghostButton,
                                        pressed ? styles.pressed : null,
                                    ]}>
                                    <ThemeText
                                        fontSize="description"
                                        color={SCENE_COLORS.text2}>
                                        返回日推
                                    </ThemeText>
                                </Pressable>
                            </View>
                        ) : null}
                    </View>
                )}
            </View>

            {current ? (
                <>
                    <View style={styles.hints}>
                        <ThemeText
                            fontSize="tag"
                            color={SCENE_COLORS.text3}>
                            左滑跳过
                        </ThemeText>
                        <ThemeText
                            fontSize="tag"
                            color={SCENE_COLORS.text3}>
                            上滑收藏
                        </ThemeText>
                        <ThemeText
                            fontSize="tag"
                            color={SCENE_COLORS.text3}>
                            右滑入队
                        </ThemeText>
                    </View>
                    <View style={styles.actions}>
                        <Pressable
                            accessibilityRole="button"
                            accessibilityLabel="跳过"
                            onPress={() => advance("left")}
                            style={({ pressed }) => [
                                styles.sideButton,
                                pressed ? styles.pressed : null,
                            ]}>
                            <Icon
                                name="x-mark"
                                size={rpx(32)}
                                color={SCENE_COLORS.text2}
                            />
                        </Pressable>
                        <Pressable
                            accessibilityRole="button"
                            accessibilityLabel="收藏"
                            onPress={() => advance("up")}
                            style={({ pressed }) => [
                                styles.favoriteButton,
                                pressed ? styles.pressed : null,
                            ]}>
                            <Icon
                                name="heart"
                                size={rpx(38)}
                                color={SCENE_COLORS.limeInk}
                            />
                        </Pressable>
                        <Pressable
                            accessibilityRole="button"
                            accessibilityLabel="加入队列"
                            onPress={() => advance("right")}
                            style={({ pressed }) => [
                                styles.sideButton,
                                pressed ? styles.pressed : null,
                            ]}>
                            <Icon
                                name="plus"
                                size={rpx(38)}
                                color={SCENE_COLORS.text2}
                            />
                        </Pressable>
                    </View>
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="继续听整首"
                        onPress={listenFull}
                        style={({ pressed }) => [
                            styles.listenFull,
                            pressed ? styles.pressed : null,
                        ]}>
                        <Icon
                            name="play"
                            size={rpx(24)}
                            color={SCENE_COLORS.lime}
                        />
                        <ThemeText
                            fontSize="tag"
                            fontWeight="semibold"
                            color={SCENE_COLORS.lime}>
                            继续听整首
                        </ThemeText>
                    </Pressable>
                    <ThemeText
                        fontSize="tag"
                        color={SCENE_COLORS.text3}
                        style={styles.previewNote}>
                        试听不写播放历史 · 退出恢复原来的播放
                    </ThemeText>
                </>
            ) : null}

            <View
                style={[
                    styles.footer,
                    { paddingBottom: Math.max(insets.bottom, rpx(16)) },
                ]}>
                <ThemeText fontSize="tag" color={SCENE_COLORS.text3}>
                    本次加入队列
                </ThemeText>
                <ThemeText
                    fontSize="tag"
                    fontWeight="bold"
                    color={SCENE_COLORS.lime}
                    style={styles.queueCount}>
                    {`${queueCount}`}
                </ThemeText>
                <ThemeText fontSize="tag" color={SCENE_COLORS.text3}>
                    首
                </ThemeText>
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    root: {
        flex: 1,
        backgroundColor: SCENE_COLORS.bg,
        paddingHorizontal: rpx(28),
    },
    header: {
        height: rpx(116),
        flexDirection: "row",
        alignItems: "center",
    },
    headerButton: {
        width: rpx(64),
        height: rpx(64),
        borderRadius: rpx(32),
        borderWidth: 1,
        borderColor: SCENE_COLORS.line,
        backgroundColor: SCENE_COLORS.surface,
        alignItems: "center",
        justifyContent: "center",
    },
    headerTitle: {
        flex: 1,
        alignItems: "center",
    },
    headerCount: {
        width: rpx(90),
        textAlign: "right",
    },
    stage: {
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
    },
    card: {
        position: "absolute",
        borderRadius: rpx(32),
        overflow: "hidden",
        backgroundColor: SCENE_COLORS.surface,
        borderWidth: 1,
        borderColor: SCENE_COLORS.lineStrong,
    },
    backCard: {
        alignSelf: "center",
    },
    frontCard: {
        alignSelf: "center",
    },
    artWrap: {
        width: "100%",
        overflow: "hidden",
    },
    art: {
        width: "100%",
        height: "100%",
    },
    previewChip: {
        position: "absolute",
        left: rpx(18),
        top: rpx(18),
        flexDirection: "row",
        alignItems: "center",
        gap: rpx(8),
        paddingHorizontal: rpx(14),
        paddingVertical: rpx(8),
        borderRadius: rpx(18),
        backgroundColor: SCENE_COLORS.raised2,
        borderWidth: 1,
        borderColor: SCENE_COLORS.limeLine,
    },
    previewDot: {
        width: rpx(12),
        height: rpx(12),
        borderRadius: rpx(6),
        backgroundColor: SCENE_COLORS.text3,
    },
    stamp: {
        position: "absolute",
        paddingHorizontal: rpx(18),
        paddingVertical: rpx(10),
        borderRadius: rpx(14),
        borderWidth: 2,
        backgroundColor: SCENE_COLORS.raised2,
    },
    queueStamp: {
        right: rpx(18),
        top: rpx(70),
        borderColor: SCENE_COLORS.lime,
    },
    skipStamp: {
        left: rpx(18),
        top: rpx(70),
        borderColor: SCENE_COLORS.danger,
    },
    favoriteStamp: {
        top: "42%",
        alignSelf: "center",
        borderColor: SCENE_COLORS.pink,
    },
    cardInfo: {
        paddingHorizontal: rpx(24),
        paddingTop: rpx(18),
    },
    artist: {
        marginTop: rpx(4),
    },
    reasonRow: {
        flexDirection: "row",
        alignItems: "center",
        marginTop: rpx(10),
    },
    reasonText: {
        flex: 1,
        marginLeft: rpx(6),
    },
    platformTag: {
        paddingHorizontal: rpx(10),
        paddingVertical: rpx(4),
        borderRadius: rpx(10),
        borderWidth: 1,
        borderColor: SCENE_COLORS.line,
    },
    empty: {
        alignItems: "center",
        paddingHorizontal: rpx(32),
    },
    emptyIcon: {
        width: rpx(108),
        height: rpx(108),
        borderRadius: rpx(54),
        backgroundColor: SCENE_COLORS.surface,
        borderWidth: 1,
        borderColor: SCENE_COLORS.line,
        alignItems: "center",
        justifyContent: "center",
        marginBottom: rpx(22),
    },
    emptyTitle: {
        marginTop: rpx(12),
    },
    emptyDesc: {
        marginTop: rpx(10),
        textAlign: "center",
        lineHeight: rpx(34),
    },
    emptyActions: {
        flexDirection: "row",
        alignItems: "center",
        gap: rpx(12),
        marginTop: rpx(26),
    },
    primaryButton: {
        backgroundColor: SCENE_COLORS.lime,
        paddingHorizontal: rpx(28),
        paddingVertical: rpx(16),
        borderRadius: rpx(32),
    },
    ghostButton: {
        paddingHorizontal: rpx(20),
        paddingVertical: rpx(16),
    },
    hints: {
        flexDirection: "row",
        justifyContent: "center",
        gap: rpx(32),
        marginTop: rpx(8),
    },
    actions: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: rpx(44),
        marginTop: rpx(10),
    },
    sideButton: {
        width: rpx(96),
        height: rpx(96),
        borderRadius: rpx(48),
        borderWidth: 1,
        borderColor: SCENE_COLORS.lineStrong,
        backgroundColor: SCENE_COLORS.raised,
        alignItems: "center",
        justifyContent: "center",
    },
    favoriteButton: {
        width: rpx(124),
        height: rpx(124),
        borderRadius: rpx(62),
        backgroundColor: SCENE_COLORS.lime,
        alignItems: "center",
        justifyContent: "center",
    },
    listenFull: {
        alignSelf: "center",
        flexDirection: "row",
        alignItems: "center",
        gap: rpx(6),
        marginTop: rpx(12),
        paddingHorizontal: rpx(22),
        paddingVertical: rpx(12),
        borderRadius: rpx(28),
        borderWidth: 1,
        borderColor: SCENE_COLORS.limeLine,
        backgroundColor: SCENE_COLORS.limeSubtle,
    },
    pressed: {
        opacity: SCENE_PRESS_OPACITY,
    },
    previewNote: {
        textAlign: "center",
        marginTop: rpx(8),
    },
    footer: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        paddingTop: rpx(10),
    },
    queueCount: {
        marginHorizontal: rpx(6),
    },
    paperRoot: {
        backgroundColor: PAPER.bg,
    },
    paperHeader: {
        height: rpx(110),
        flexShrink: 0,
        flexDirection: "row",
        alignItems: "center",
        paddingHorizontal: rpx(24),
        paddingTop: rpx(18),
        paddingBottom: rpx(12),
        backgroundColor: PAPER.bg,
        zIndex: 30,
        elevation: 30,
        overflow: "visible",
    },
    paperRoundBtn: {
        width: rpx(64),
        height: rpx(64),
        borderRadius: rpx(32),
        borderWidth: 1,
        borderColor: PAPER.line,
        alignItems: "center",
        justifyContent: "center",
    },
    paperHeaderCopy: {
        flex: 1,
        alignItems: "center",
    },
    paperKicker: {
        color: "#C7A45A",
        fontSize: rpx(14),
        fontWeight: "800",
        letterSpacing: rpx(2),
    },
    paperHeaderTitle: {
        marginTop: rpx(4),
        color: PAPER.paper,
        fontFamily: "NotoSerifSC",
        fontSize: rpx(30),
        fontWeight: "700",
    },
    paperCount: {
        color: PAPER.text3,
        fontSize: rpx(18),
        fontFamily: "monospace",
    },
    paperEmpty: {
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
        paddingHorizontal: rpx(40),
    },
    paperEmptyTitle: {
        color: PAPER.paper,
        fontFamily: "NotoSerifSC",
        fontSize: rpx(26),
        fontWeight: "700",
        textAlign: "center",
    },
    paperEmptySub: {
        marginTop: rpx(12),
        color: PAPER.text3,
        fontSize: rpx(15),
        lineHeight: rpx(24),
        textAlign: "center",
    },
    paperBooth: {
        alignItems: "center",
        justifyContent: "center",
        paddingTop: rpx(12),
    },
    paperGrow: { flex: 1 },
    paperPlinth: {
        height: rpx(440),
        borderRadius: rpx(28),
        backgroundColor: PAPER.wood,
        borderWidth: 1,
        borderColor: "rgba(239,230,212,0.16)",
        alignItems: "center",
        justifyContent: "center",
        shadowColor: "#000",
        shadowOffset: { width: 0, height: rpx(24) },
        shadowOpacity: 0.5,
        shadowRadius: rpx(30),
        elevation: 12,
    },
    paperPlinthInner: {
        position: "absolute",
        left: rpx(12),
        right: rpx(12),
        top: rpx(12),
        bottom: rpx(12),
        borderWidth: 1,
        borderColor: "rgba(239,230,212,0.10)",
        borderRadius: rpx(20),
    },
    paperScrewTL: {
        position: "absolute",
        left: rpx(14),
        top: rpx(14),
        width: rpx(10),
        height: rpx(10),
        borderRadius: rpx(5),
        backgroundColor: "#E4D7BE",
    },
    paperScrewTR: {
        position: "absolute",
        right: rpx(14),
        top: rpx(14),
        width: rpx(10),
        height: rpx(10),
        borderRadius: rpx(5),
        backgroundColor: "#E4D7BE",
    },
    paperScrewBL: {
        position: "absolute",
        left: rpx(14),
        bottom: rpx(14),
        width: rpx(10),
        height: rpx(10),
        borderRadius: rpx(5),
        backgroundColor: "#E4D7BE",
    },
    paperScrewBR: {
        position: "absolute",
        right: rpx(14),
        bottom: rpx(14),
        width: rpx(10),
        height: rpx(10),
        borderRadius: rpx(5),
        backgroundColor: "#E4D7BE",
    },
    paperDiscWrap: {
        alignItems: "center",
        justifyContent: "center",
    },
    paperDisc: {
        backgroundColor: "#0E0B08",
        alignItems: "center",
        justifyContent: "center",
        borderWidth: 1,
        borderColor: "rgba(239,230,212,0.10)",
        overflow: "hidden",
    },
    paperGrooves: {
        ...StyleSheet.absoluteFillObject,
        borderRadius: 999,
        borderWidth: 1,
        borderColor: "rgba(239,230,212,0.06)",
        margin: "8%",
    },
    paperDiscCover: {
        borderWidth: 1,
        borderColor: "rgba(239,230,212,0.2)",
    },
    paperLabel: {
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: "#E9DFCC",
        borderWidth: 1,
        borderColor: "rgba(23,18,12,0.3)",
    },
    paperLabelKicker: {
        color: PAPER.orange,
        fontSize: rpx(11),
        fontWeight: "800",
        letterSpacing: rpx(0.6),
    },
    paperLabelTitle: {
        marginTop: rpx(3),
        maxWidth: "86%",
        color: PAPER.ink,
        fontFamily: "NotoSerifSC",
        fontSize: rpx(15),
        fontWeight: "700",
    },
    paperLabelSub: {
        marginTop: rpx(2),
        color: PAPER.text3,
        fontSize: rpx(8),
        letterSpacing: rpx(0.4),
    },
    paperSpindle: {
        position: "absolute",
        width: rpx(10),
        height: rpx(10),
        borderRadius: rpx(5),
        backgroundColor: "#0A0806",
        borderWidth: 1,
        borderColor: "rgba(239,230,212,0.18)",
    },
    paperPreviewChip: {
        position: "absolute",
        bottom: rpx(26),
        zIndex: 6,
        flexDirection: "row",
        alignItems: "center",
        gap: rpx(6),
        paddingHorizontal: rpx(10),
        paddingVertical: rpx(4),
        borderRadius: rpx(3),
        backgroundColor: "rgba(20,16,11,0.9)",
        borderWidth: 1,
        borderColor: PAPER.line,
    },
    paperPreviewDot: {
        width: rpx(6),
        height: rpx(6),
        borderRadius: rpx(3),
        backgroundColor: PAPER.orange,
    },
    paperPreviewText: {
        color: PAPER.paper,
        fontSize: rpx(14),
        fontFamily: "monospace",
    },
    paperStamp: {
        position: "absolute",
        paddingHorizontal: rpx(10),
        paddingVertical: rpx(5),
        borderWidth: 2,
        borderColor: PAPER.orange,
        borderRadius: rpx(3),
        transform: [{ rotate: "-8deg" }],
    },
    paperStampRight: {
        right: rpx(10),
        top: rpx(80),
    },
    paperStampLeft: {
        left: rpx(10),
        top: rpx(80),
        transform: [{ rotate: "8deg" }],
    },
    paperStampUp: {
        left: "50%",
        top: rpx(20),
        marginLeft: -rpx(24),
    },
    paperStampText: {
        color: PAPER.orange,
        fontFamily: "NotoSerifSC",
        fontSize: rpx(22),
        fontWeight: "700",
    },
    paperTonearm: {
        position: "absolute",
        right: rpx(16),
        top: rpx(28),
        width: rpx(120),
        height: rpx(300),
        zIndex: 5,
    },
    paperArmWeight: {
        position: "absolute",
        right: 0,
        top: 0,
        width: rpx(36),
        height: rpx(36),
        borderRadius: rpx(18),
        backgroundColor: "#8A7C67",
        borderWidth: 1,
        borderColor: "#E4D7BE",
    },
    paperArm: {
        position: "absolute",
        right: rpx(20),
        top: rpx(30),
        width: rpx(8),
        height: rpx(200),
        borderRadius: rpx(4),
        backgroundColor: "#E4D7BE",
        borderWidth: 1,
        borderColor: "#8A7C67",
        transform: [{ rotate: "17deg" }],
    },
    paperArmPivot: {
        position: "absolute",
        right: rpx(30),
        top: rpx(18),
        width: rpx(48),
        height: rpx(48),
        borderRadius: rpx(24),
        backgroundColor: "#8A7C67",
        borderWidth: 1,
        borderColor: "#E4D7BE",
    },
    paperArmHead: {
        position: "absolute",
        right: rpx(2),
        bottom: rpx(30),
        width: rpx(28),
        height: rpx(58),
        borderRadius: rpx(4),
        backgroundColor: PAPER.ink,
        borderWidth: 1,
        borderColor: "rgba(239,230,212,0.22)",
    },
    paperSpeedRow: {
        position: "absolute",
        left: rpx(18),
        bottom: rpx(18),
        flexDirection: "row",
        alignItems: "center",
        gap: rpx(8),
    },
    paperSpeedBtn: {
        width: rpx(52),
        height: rpx(38),
        borderRadius: rpx(4),
        borderWidth: 1,
        borderColor: PAPER.line,
        backgroundColor: "rgba(0,0,0,0.28)",
        alignItems: "center",
        justifyContent: "center",
    },
    paperSpeedBtnOn: {
        backgroundColor: "#E4D7BE",
        borderColor: "#E4D7BE",
    },
    paperSpeedText: {
        color: "rgba(239,230,212,0.55)",
        fontSize: rpx(14),
        fontWeight: "800",
    },
    paperSpeedTextOn: {
        color: PAPER.ink,
    },
    paperStartBtn: {
        width: rpx(46),
        height: rpx(46),
        borderRadius: rpx(23),
        backgroundColor: PAPER.paper,
        alignItems: "center",
        justifyContent: "center",
    },
    paperBrand: {
        position: "absolute",
        right: rpx(18),
        bottom: rpx(22),
        color: "rgba(239,230,212,0.42)",
        fontSize: rpx(11),
        fontWeight: "700",
        letterSpacing: rpx(1.4),
    },
    paperConsole: {
        marginHorizontal: rpx(24),
        marginTop: rpx(14),
        padding: rpx(22),
        borderRadius: rpx(8),
        backgroundColor: PAPER.paper,
        borderWidth: 1,
        borderColor: "rgba(23,18,12,0.35)",
        shadowColor: "#000",
        shadowOffset: { width: 0, height: rpx(-12) },
        shadowOpacity: 0.35,
        shadowRadius: rpx(24),
        elevation: 10,
    },
    paperConsoleHead: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
    },
    paperConsoleCover: {
        width: rpx(64),
        height: rpx(64),
        borderWidth: 1,
        borderColor: "rgba(23,18,12,0.3)",
    },
    paperConsoleCopy: {
        flex: 1,
        marginLeft: rpx(12),
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
    },
    paperTag: {
        color: PAPER.orange,
        fontSize: rpx(14),
        fontWeight: "800",
        letterSpacing: rpx(1),
    },
    paperCatalog: {
        color: PAPER.text3,
        fontSize: rpx(13),
        fontFamily: "monospace",
    },
    paperTitle: {
        marginTop: rpx(8),
        color: PAPER.ink,
        fontFamily: "NotoSerifSC",
        fontSize: rpx(46),
        fontWeight: "700",
    },
    paperArtist: {
        marginTop: rpx(4),
        color: PAPER.text2,
        fontSize: rpx(20),
    },
    paperReason: {
        marginTop: rpx(6),
        color: PAPER.text3,
        fontSize: rpx(14),
        lineHeight: rpx(20),
    },
    paperActions: {
        marginTop: rpx(14),
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: rpx(30),
    },
    paperSideBtn: {
        width: rpx(62),
        height: rpx(62),
        borderRadius: rpx(31),
        backgroundColor: PAPER.ink,
        alignItems: "center",
        justifyContent: "center",
    },
    paperFavBtn: {
        width: rpx(76),
        height: rpx(76),
        borderRadius: rpx(38),
        backgroundColor: PAPER.orange,
        alignItems: "center",
        justifyContent: "center",
    },
    paperHints: {
        marginTop: rpx(12),
        flexDirection: "row",
        justifyContent: "center",
        gap: rpx(26),
    },
    paperHint: {
        color: PAPER.text3,
        fontSize: rpx(13),
    },
    paperFooter: {
        paddingVertical: rpx(12),
        alignItems: "center",
        gap: rpx(3),
    },
    paperFooterText: {
        color: PAPER.paper,
        fontSize: rpx(14),
        fontWeight: "700",
    },
    paperFooterNote: {
        color: PAPER.text3,
        fontSize: rpx(12),
    },
});
