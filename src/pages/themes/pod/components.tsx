import React, { useEffect, useRef, useState } from "react";
import {
    Animated,
    Easing,
    PanResponder,
    Pressable,
    ScrollView,
    StyleProp,
    StyleSheet,
    Text,
    TextStyle,
    Vibration,
    View,
    ViewStyle,
} from "react-native";
import LinearGradient from "react-native-linear-gradient";
import Svg, {
    Circle,
    ClipPath,
    Defs,
    G,
    Image as SvgImage,
    LinearGradient as SvgLinearGradient,
    Mask,
    RadialGradient,
    Rect,
    Stop,
} from "react-native-svg";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useNavigation } from "@react-navigation/native";
import ImageColors from "react-native-image-colors";
import StatusBar from "@/components/base/statusBar";
import FastImage from "@/components/base/fastImage";
import Icon, { IIconName } from "@/components/base/icon";
import { ImgAsset } from "@/constants/assetsConst";
import PersistStatus from "@/utils/persistStatus";
import TrackPlayer, {
    useCurrentMusic,
    useMusicState,
    useProgress,
} from "@/core/trackPlayer";
import { musicIsPaused } from "@/utils/trackUtils";
import { playPodWheelTick } from "@/native/podSound";
import { goPodPlayer } from "./deviceState";
import { P, MONO_FONT, SERIF_FONT, POD_DYE_FALLBACK } from "./theme";

export const PRESSED = { opacity: 0.72 };

/* ==================== 反馈（触感 + 滚轮声） ==================== */

export function podHaptic(ms = 6) {
    if (PersistStatus.get("pod.wheelHaptic") === false) {
        return;
    }
    try {
        Vibration.vibrate(ms);
    } catch {}
}

let lastTickAt = 0;
/** 滚轮过格「嗒」声：唯一出声项，24ms 节流，受「滚轮声」开关控制 */
export function podWheelTick() {
    const now = Date.now();
    if (now - lastTickAt < 24) {
        return;
    }
    lastTickAt = now;
    if (PersistStatus.get("pod.wheelSound") === false) {
        return;
    }
    playPodWheelTick();
}

/* ==================== 封面主色（染色） ==================== */

const tintCache = new Map<string, string>();
const tintInflight = new Map<string, Promise<string>>();

function pickTint(res: any, fallback: string): string {
    const candidates = [
        res?.dominant,
        res?.average,
        res?.primary,
        res?.vibrant,
        res?.darkVibrant,
        res?.lightVibrant,
    ];
    for (const c of candidates) {
        if (typeof c === "string" && c.length > 0) {
            return c;
        }
    }
    return fallback;
}

function requestCoverTint(uri: string, fallback: string): Promise<string> {
    const running = tintInflight.get(uri);
    if (running) {
        return running;
    }
    const task = ImageColors.getColors(uri, { fallback, cache: true, key: uri })
        .then((res: any) => {
            const picked = pickTint(res, fallback);
            tintCache.set(uri, picked);
            return picked;
        })
        .catch(() => {
            tintCache.set(uri, fallback);
            return fallback;
        })
        .finally(() => {
            tintInflight.delete(uri);
        });
    tintInflight.set(uri, task);
    return task;
}

export function useCoverTint(
    uri?: string | null,
    fallback: string = POD_DYE_FALLBACK,
) {
    const [color, setColor] = useState<string>(() => {
        if (uri && tintCache.has(uri)) {
            return tintCache.get(uri)!;
        }
        return fallback;
    });

    useEffect(() => {
        if (!uri) {
            setColor(fallback);
            return;
        }
        const cached = tintCache.get(uri);
        if (cached) {
            setColor(cached);
            return;
        }
        let alive = true;
        /* 稍后取色：快速连续切卡时只对停下来的那张封面调用原生取色 */
        const timer = setTimeout(() => {
            requestCoverTint(uri, fallback).then(picked => {
                if (alive) {
                    setColor(picked);
                }
            });
        }, 140);
        return () => {
            alive = false;
            clearTimeout(timer);
        };
    }, [uri, fallback]);

    return color;
}

/* ==================== 基础面 ==================== */

/** 白陶瓷底 + 斜向高光（全主题统一背景） */
export function CeramicBg({ opacity = 1 }: { opacity?: number }) {
    return (
        <View
            pointerEvents="none"
            style={[StyleSheet.absoluteFill, { opacity }]}>
            <LinearGradient
                colors={[P.body0, P.body1, "#F1EFEA", P.body3]}
                locations={[0, 0.34, 0.64, 1]}
                start={{ x: 0.5, y: 0 }}
                end={{ x: 0.5, y: 1 }}
                style={StyleSheet.absoluteFill}
            />
            <LinearGradient
                colors={[
                    "rgba(255,255,255,0.62)",
                    "rgba(255,255,255,0)",
                    "rgba(255,255,255,0)",
                    "rgba(255,255,255,0.4)",
                ]}
                locations={[0, 0.24, 0.74, 1]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={StyleSheet.absoluteFill}
            />
        </View>
    );
}

/** 玻璃薄片：只用于 hero / 汇总卡 / 浮层 / 状态块 */
export function GlassCard({
    children,
    style,
}: {
    children?: React.ReactNode;
    style?: StyleProp<ViewStyle>;
}) {
    return (
        <LinearGradient
            colors={[P.glassHi, P.glassLo]}
            start={{ x: 0, y: 0 }}
            end={{ x: 0, y: 1 }}
            style={[styles.glass, style]}>
            {children}
        </LinearGradient>
    );
}

/** 封面染色舞台（双层交叉淡化 320ms；始终柔光，无硬边） */
type DyeLayer = {
    key: number;
    uri: string | null;
    tint: string;
};

const DYE_HEIGHT = 520;

function DyeLayerView({ layer }: { layer: DyeLayer }) {
    const tid = `podDyeTint-${layer.key}`;
    const hid = `podDyeHi-${layer.key}`;
    return (
        <View style={styles.dyeLayer} pointerEvents="none">
            {/* 纯径向柔光（封面主色）：没有位图边界，不存在硬边/接缝，也避免模糊大图造成卡顿 */}
            <Svg
                style={StyleSheet.absoluteFill}
                width="100%"
                height="100%"
                viewBox="0 0 1000 1000"
                preserveAspectRatio="none"
                pointerEvents="none">
                <Defs>
                    <RadialGradient
                        id={tid}
                        gradientUnits="userSpaceOnUse"
                        cx={500}
                        cy={440}
                        r={660}>
                        <Stop
                            offset="0"
                            stopColor={layer.tint}
                            stopOpacity={0.42}
                        />
                        <Stop
                            offset="0.4"
                            stopColor={layer.tint}
                            stopOpacity={0.3}
                        />
                        <Stop
                            offset="0.68"
                            stopColor={layer.tint}
                            stopOpacity={0.12}
                        />
                        <Stop
                            offset="0.88"
                            stopColor={layer.tint}
                            stopOpacity={0.03}
                        />
                        <Stop
                            offset="1"
                            stopColor={layer.tint}
                            stopOpacity="0"
                        />
                    </RadialGradient>
                    <RadialGradient
                        id={hid}
                        gradientUnits="userSpaceOnUse"
                        cx={500}
                        cy={400}
                        r={420}>
                        <Stop
                            offset="0"
                            stopColor={layer.tint}
                            stopOpacity={0.12}
                        />
                        <Stop
                            offset="0.55"
                            stopColor={layer.tint}
                            stopOpacity={0.06}
                        />
                        <Stop
                            offset="1"
                            stopColor={layer.tint}
                            stopOpacity="0"
                        />
                    </RadialGradient>
                </Defs>
                <Rect
                    x={0}
                    y={0}
                    width={1000}
                    height={1000}
                    fill={`url(#${tid})`}
                />
                <Rect
                    x={0}
                    y={0}
                    width={1000}
                    height={1000}
                    fill={`url(#${hid})`}
                />
            </Svg>
        </View>
    );
}

/** 封面倒影：SVG 渐变遮罩做真透明淡出（不会在染色背景上出现色块/硬边） */
export function CoverReflection({
    uri,
    width,
    height,
    radius,
    opacity = 1,
    fadeFrom = 0.6,
    fadeEnd = 0.92,
}: {
    uri?: string | null;
    width: number;
    height: number;
    radius: number;
    opacity?: number;
    fadeFrom?: number;
    fadeEnd?: number;
}) {
    if (!uri) {
        return null;
    }
    const gid = `podReflGrad-${width}-${height}`;
    const mid = `podReflMask-${width}-${height}`;
    const cid = `podReflClip-${width}-${height}`;
    const imageY = -(width - height);
    return (
        <View
            pointerEvents="none"
            style={{ width, height, opacity, overflow: "hidden" }}>
            <Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
                <Defs>
                    <SvgLinearGradient
                        id={gid}
                        gradientUnits="userSpaceOnUse"
                        x1={0}
                        y1={0}
                        x2={0}
                        y2={height}>
                        <Stop
                            offset="0"
                            stopColor="#FFFFFF"
                            stopOpacity={fadeFrom}
                        />
                        <Stop
                            offset={fadeEnd}
                            stopColor="#FFFFFF"
                            stopOpacity={0}
                        />
                        <Stop offset="1" stopColor="#FFFFFF" stopOpacity={0} />
                    </SvgLinearGradient>
                    <Mask
                        id={mid}
                        maskUnits="userSpaceOnUse"
                        x={0}
                        y={0}
                        width={width}
                        height={height}>
                        <Rect
                            x={0}
                            y={0}
                            width={width}
                            height={height}
                            fill={`url(#${gid})`}
                        />
                    </Mask>
                    <ClipPath id={cid}>
                        <Rect
                            x={0}
                            y={imageY}
                            width={width}
                            height={width}
                            rx={radius}
                            ry={radius}
                        />
                    </ClipPath>
                </Defs>
                <G mask={`url(#${mid})`}>
                    <G transform={`translate(0 ${height}) scale(1 -1)`}>
                        <G clipPath={`url(#${cid})`}>
                            <SvgImage
                                x={0}
                                y={imageY}
                                width={width}
                                height={width}
                                preserveAspectRatio="xMidYMid slice"
                                href={{ uri }}
                            />
                        </G>
                    </G>
                </G>
            </Svg>
        </View>
    );
}

export function AmbientDye({
    uri,
    tint,
    bleedTop = 0,
    style,
}: {
    uri?: string | null;
    tint?: string;
    /** 向上溢出量（设计单位 dp）：让染色漫过状态栏，避免顶部硬边 */
    bleedTop?: number;
    style?: StyleProp<ViewStyle>;
}) {
    const color = useCoverTint(uri, tint || POD_DYE_FALLBACK);
    const counter = useRef(0);
    const sigRef = useRef(`${uri ?? ""}|${color}`);
    const activeKeyRef = useRef(0);
    const fade = useRef(new Animated.Value(1)).current;
    const [layers, setLayers] = useState<DyeLayer[]>(() => [
        { key: 0, uri: uri ?? null, tint: color },
    ]);

    useEffect(() => {
        const sig = `${uri ?? ""}|${color}`;
        if (sig === sigRef.current) {
            return;
        }
        /* 防抖：快速拨轮翻卡时不追每一张封面（避免并发加载模糊图 + 取色导致卡顿） */
        const timer = setTimeout(() => {
            if (sig === sigRef.current) {
                return;
            }
            sigRef.current = sig;
            counter.current += 1;
            const key = counter.current;
            const next: DyeLayer = {
                key,
                uri: uri ?? null,
                tint: color,
            };
            setLayers(prev => [...prev.slice(-1), next]);
            fade.setValue(0);
            Animated.timing(fade, {
                toValue: 1,
                duration: 320,
                easing: Easing.out(Easing.quad),
                useNativeDriver: true,
            }).start(({ finished }) => {
                if (finished && activeKeyRef.current === key) {
                    setLayers(prev => prev.slice(-1));
                }
            });
            activeKeyRef.current = key;
        }, 140);
        return () => clearTimeout(timer);
    }, [uri, color, fade]);

    const bleedStyle = bleedTop
        ? { top: -54 - bleedTop, height: DYE_HEIGHT + bleedTop }
        : null;

    return (
        <View
            style={[styles.dyeWrap, bleedStyle, style]}
            pointerEvents="none">
            {layers.length > 1 ? (
                <DyeLayerView layer={layers[0]} />
            ) : null}
            <Animated.View
                style={[
                    StyleSheet.absoluteFill,
                    layers.length > 1 ? { opacity: fade } : null,
                ]}>
                <DyeLayerView layer={layers[layers.length - 1]} />
            </Animated.View>
        </View>
    );
}

export function Cover({
    uri,
    size,
    radius = 10,
    style,
}: {
    uri?: string | null;
    size: number;
    radius?: number;
    style?: StyleProp<ViewStyle>;
}) {
    return (
        <FastImage
            source={uri ?? undefined}
            placeholderSource={ImgAsset.albumDefault}
            style={[
                {
                    width: size,
                    height: size,
                    borderRadius: radius,
                    backgroundColor: P.cardLo,
                    elevation: 2,
                },
                style as any,
            ]}
        />
    );
}

/* ==================== 顶部层栏 ==================== */

export function DeviceBar({
    title,
    onBack,
    right,
    actionLabel,
    onAction,
    actionTone = "pearl",
    compactAction,
}: {
    title: string;
    onBack?: () => void;
    right?: string;
    actionLabel?: string;
    onAction?: () => void;
    actionTone?: "blue" | "pearl" | "dark";
    compactAction?: boolean;
}) {
    const navigation = useNavigation<any>();
    const goBack = onBack ?? (() => navigation.goBack());
    return (
        <View style={styles.bar}>
            <View style={styles.barSide}>
                <Key
                    tone="dark"
                    icon="arrow-left"
                    iconSize={17}
                    onPress={goBack}
                    style={styles.barBack}
                    accessibilityLabel="返回"
                />
            </View>
            <Text numberOfLines={1} style={styles.barTitle}>
                {title}
            </Text>
            <View style={[styles.barSide, styles.barSideR]}>
                {actionLabel && onAction ? (
                    <Key
                        tone={actionTone}
                        label={actionLabel}
                        onPress={onAction}
                        size={compactAction ? "sm" : "sm"}
                        style={styles.barAction}
                        textStyle={styles.barActionText}
                        accessibilityLabel={actionLabel}
                    />
                ) : right ? (
                    <Text numberOfLines={1} style={styles.barRight}>
                        {right}
                    </Text>
                ) : null}
            </View>
        </View>
    );
}

/** 全屏二级页外壳：DeviceBar + 可滚内容 + 底部迷你播放条（无滚轮、纯触摸） */
export function PodPage({
    title,
    right,
    actionLabel,
    onAction,
    actionTone,
    onBack,
    subheader,
    children,
    scroll = true,
    contentStyle,
    style,
    showMini = true,
}: {
    title: string;
    right?: string;
    actionLabel?: string;
    onAction?: () => void;
    actionTone?: "blue" | "pearl" | "dark";
    onBack?: () => void;
    subheader?: React.ReactNode;
    children?: React.ReactNode;
    scroll?: boolean;
    contentStyle?: StyleProp<ViewStyle>;
    style?: StyleProp<ViewStyle>;
    showMini?: boolean;
}) {
    const insets = useSafeAreaInsets();
    return (
        <View style={[styles.pageRoot, style]}>
            <StatusBar barStyle="dark-content" backgroundColor="transparent" />
            <CeramicBg />
            <View style={[styles.flex1, { paddingTop: insets.top }]}>
                <DeviceBar
                    title={title}
                    right={right}
                    actionLabel={actionLabel}
                    onAction={onAction}
                    actionTone={actionTone}
                    onBack={onBack}
                />
                {subheader}
                {scroll ? (
                    <ScrollView
                        style={styles.flex1}
                        showsVerticalScrollIndicator={false}
                        keyboardShouldPersistTaps="handled"
                        contentContainerStyle={[
                            { paddingBottom: 26 },
                            contentStyle,
                        ]}>
                        {children}
                    </ScrollView>
                ) : (
                    <View style={[styles.flex1, contentStyle]}>{children}</View>
                )}
                {showMini ? (
                    <View
                        style={[
                            styles.miniWrap,
                            { paddingBottom: 12 + insets.bottom },
                        ]}>
                        <MiniPlayer />
                    </View>
                ) : (
                    <View style={{ height: insets.bottom }} />
                )}
            </View>
        </View>
    );
}

/* ==================== 实体键 ==================== */

type KeyTone = "blue" | "dark" | "pearl";

const TONES: Record<
    KeyTone,
    {
        colors: string[];
        locations: number[];
        text: string;
        icon: string;
        edge: string;
        ring?: string;
    }
> = {
    blue: {
        colors: ["#5B97FF", "#2F6FE0", "#245BD0"],
        locations: [0, 0.55, 1],
        text: "#FFFFFF",
        icon: "#FFFFFF",
        edge: P.blueEdge,
    },
    dark: {
        colors: [P.darkHi, P.darkMid, P.darkLo],
        locations: [0, 0.55, 1],
        text: P.darkText,
        icon: P.darkText,
        edge: P.darkEdge,
    },
    pearl: {
        colors: [P.pearlHi, P.pearlMid, P.pearlLo],
        locations: [0, 0.55, 1],
        text: P.keyPearlText,
        icon: P.keyPearlText,
        edge: P.pearlEdge,
        ring: P.glassLine,
    },
};

export function Key({
    tone = "blue",
    label,
    onPress,
    style,
    textStyle,
    icon,
    iconSize = 15,
    disabled,
    size = "md",
    accessibilityLabel,
}: {
    tone?: KeyTone;
    label?: string;
    onPress?: () => void;
    style?: StyleProp<ViewStyle>;
    textStyle?: StyleProp<TextStyle>;
    icon?: IIconName;
    iconSize?: number;
    disabled?: boolean;
    size?: "md" | "sm";
    accessibilityLabel?: string;
}) {
    const t = TONES[tone];
    return (
        <Pressable
            accessibilityRole="button"
            accessibilityLabel={accessibilityLabel ?? label}
            accessibilityState={{ disabled: !!disabled }}
            disabled={disabled}
            onPress={onPress}
            style={({ pressed }) => [
                styles.keyOuter,
                size === "sm" && styles.keyOuterSm,
                { backgroundColor: t.edge },
                t.ring ? { borderWidth: 1, borderColor: t.ring } : null,
                pressed && styles.keyPressed,
                disabled && { opacity: 0.55 },
                style,
            ]}>
            <LinearGradient
                colors={t.colors}
                locations={t.locations as any}
                style={[styles.keyInner, !label && styles.keyInnerIcon]}>
                {icon ? (
                    <Icon name={icon} size={iconSize} color={t.icon} />
                ) : null}
                {label ? (
                    <Text
                        numberOfLines={1}
                        style={[
                            styles.keyText,
                            size === "sm" && styles.keyTextSm,
                            { color: t.text },
                            textStyle,
                        ]}>
                        {label}
                    </Text>
                ) : null}
            </LinearGradient>
        </Pressable>
    );
}

/* ==================== 小件 ==================== */

export type TagTone = "plain" | "nc" | "ai" | "like" | "play" | "try" | "ok";

export function Tag({ text, tone = "plain" }: { text: string; tone?: TagTone }) {
    return (
        <Text
            numberOfLines={1}
            style={[
                styles.tag,
                tone === "ai" && styles.tagAi,
                tone === "nc" && styles.tagNc,
                tone === "like" && styles.tagNc,
                tone === "play" && styles.tagOk,
                tone === "ok" && styles.tagOk,
                tone === "try" && styles.tagTry,
            ]}>
            {text}
        </Text>
    );
}

export function SectionHead({ title, en }: { title: string; en?: string }) {
    return (
        <View style={styles.hsect}>
            <Text style={styles.hsectTitle}>{title}</Text>
            {en ? (
                <Text numberOfLines={1} style={styles.hsectEn}>
                    {en}
                </Text>
            ) : null}
        </View>
    );
}

export function SegTabs({
    tabs,
    value,
    onChange,
    style,
}: {
    tabs: Array<{ key: string; label: string }>;
    value: string;
    onChange: (key: string) => void;
    style?: StyleProp<ViewStyle>;
}) {
    const [w, setW] = useState(0);
    const idx = Math.max(
        0,
        tabs.findIndex(tab => tab.key === value),
    );
    const anim = useRef(new Animated.Value(idx)).current;
    useEffect(() => {
        Animated.timing(anim, {
            toValue: idx,
            duration: 180,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
        }).start();
    }, [idx, anim]);
    const segW = tabs.length > 0 ? Math.max(0, (w - 8) / tabs.length) : 0;
    const maxShift = Math.max(0, segW * (tabs.length - 1));
    const tx = anim.interpolate({
        inputRange: [0, Math.max(1, tabs.length - 1)],
        outputRange: [0, maxShift],
        extrapolate: "clamp",
    });
    return (
        <View
            style={[styles.seg, style]}
            onLayout={e => setW(e.nativeEvent.layout.width)}>
            {segW > 0 ? (
                <Animated.View
                    pointerEvents="none"
                    style={[
                        styles.segPill,
                        { width: segW, transform: [{ translateX: tx }] },
                    ]}>
                    <LinearGradient
                        colors={["#5B97FF", "#2F6FE0", "#245BD0"]}
                        locations={[0, 0.55, 1]}
                        style={StyleSheet.absoluteFill}
                    />
                </Animated.View>
            ) : null}
            {tabs.map(tab => {
                const active = tab.key === value;
                return (
                    <Pressable
                        key={tab.key}
                        accessibilityRole="button"
                        accessibilityState={{ selected: active }}
                        onPress={() => onChange(tab.key)}
                        style={styles.segItem}>
                        <Text style={[styles.segText, active && styles.segTextOn]}>
                            {tab.label}
                        </Text>
                    </Pressable>
                );
            })}
        </View>
    );
}

export function PodSwitch({
    value,
    onValueChange,
}: {
    value: boolean;
    onValueChange: (v: boolean) => void;
}) {
    const anim = useRef(new Animated.Value(value ? 1 : 0)).current;
    useEffect(() => {
        Animated.timing(anim, {
            toValue: value ? 1 : 0,
            duration: 180,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
        }).start();
    }, [value, anim]);
    return (
        <Pressable
            accessibilityRole="switch"
            accessibilityState={{ checked: value }}
            onPress={() => onValueChange(!value)}
            hitSlop={8}
            style={styles.switch}>
            <Animated.View style={[styles.switchOn, { opacity: anim }]} />
            <Animated.View
                style={[
                    styles.switchKnob,
                    {
                        transform: [
                            {
                                translateX: anim.interpolate({
                                    inputRange: [0, 1],
                                    outputRange: [0, 20],
                                }),
                            },
                        ],
                    },
                ]}
            />
        </Pressable>
    );
}

/** 正在播放的三格 EQ 指示（当前曲目行 / 侧边栏置顶行） */
export function EqBars({
    color = P.blue,
    style,
}: {
    color?: string;
    style?: StyleProp<ViewStyle>;
}) {
    const anim = useRef(new Animated.Value(0)).current;
    useEffect(() => {
        const loop = Animated.loop(
            Animated.sequence([
                Animated.timing(anim, {
                    toValue: 1,
                    duration: 500,
                    easing: Easing.inOut(Easing.quad),
                    useNativeDriver: true,
                }),
                Animated.timing(anim, {
                    toValue: 0,
                    duration: 500,
                    easing: Easing.inOut(Easing.quad),
                    useNativeDriver: true,
                }),
            ]),
        );
        loop.start();
        return () => loop.stop();
    }, [anim]);
    const heights = [7, 13, 9];
    return (
        <View style={[styles.eqWrap, style]}>
            {heights.map((h, i) => (
                <Animated.View
                    key={i}
                    style={{
                        width: 2.5,
                        height: h,
                        borderRadius: 2,
                        backgroundColor: color,
                        transform: [
                            {
                                scaleY: anim.interpolate({
                                    inputRange: [0, 1],
                                    outputRange: [0.5, 1],
                                }),
                            },
                        ],
                    }}
                />
            ))}
        </View>
    );
}

/** 行内图标按钮（收藏 / 不喜欢 / 播放入口） */
export function IconButton({
    icon,
    size = 19,
    color = P.ink2,
    onPress,
    accessibilityLabel,
    style,
}: {
    icon: IIconName;
    size?: number;
    color?: string;
    onPress?: () => void;
    accessibilityLabel: string;
    style?: StyleProp<ViewStyle>;
}) {
    return (
        <Pressable
            accessibilityRole="button"
            accessibilityLabel={accessibilityLabel}
            onPress={onPress}
            hitSlop={4}
            style={({ pressed }) => [
                styles.iconBtn,
                pressed && styles.iconBtnPressed,
                style,
            ]}>
            <Icon name={icon} size={size} color={color} />
        </Pressable>
    );
}

/* ==================== 状态组件（加载 / 空 / 错误 / 离线） ==================== */

export function SkeletonRows({ count = 3 }: { count?: number }) {
    const anim = useRef(new Animated.Value(0.45)).current;
    useEffect(() => {
        const loop = Animated.loop(
            Animated.sequence([
                Animated.timing(anim, {
                    toValue: 1,
                    duration: 700,
                    useNativeDriver: true,
                }),
                Animated.timing(anim, {
                    toValue: 0.45,
                    duration: 700,
                    useNativeDriver: true,
                }),
            ]),
        );
        loop.start();
        return () => loop.stop();
    }, [anim]);
    return (
        <View accessibilityLabel="正在加载">
            {Array.from({ length: count }).map((_, i) => (
                <Animated.View key={i} style={[styles.skelRow, { opacity: anim }]}>
                    <View style={styles.skelCover} />
                    <View style={styles.skelBox}>
                        <View style={styles.skelL1} />
                        <View style={styles.skelL2} />
                    </View>
                </Animated.View>
            ))}
        </View>
    );
}

export function StateBlock({
    icon,
    title,
    desc,
    actionLabel,
    onAction,
    actionTone = "pearl",
    warn,
    style,
}: {
    icon?: IIconName;
    title: string;
    desc?: string;
    actionLabel?: string;
    onAction?: () => void;
    actionTone?: KeyTone;
    warn?: boolean;
    style?: StyleProp<ViewStyle>;
}) {
    return (
        <View style={[styles.stateBlock, style]}>
            {icon ? (
                <View style={[styles.stateIc, warn && styles.stateIcWarn]}>
                    <Icon
                        name={icon}
                        size={21}
                        color={warn ? P.redInk : P.ink2}
                    />
                </View>
            ) : null}
            <Text style={styles.stateTitle}>{title}</Text>
            {desc ? <Text style={styles.stateDesc}>{desc}</Text> : null}
            {actionLabel && onAction ? (
                <Key
                    tone={actionTone}
                    label={actionLabel}
                    onPress={onAction}
                    size="sm"
                    style={styles.stateBtn}
                    accessibilityLabel={actionLabel}
                />
            ) : null}
        </View>
    );
}

export function InlineError({
    text,
    actionLabel = "重试",
    onAction,
    icon = "exclamation-circle",
    style,
}: {
    text: string;
    actionLabel?: string;
    onAction?: () => void;
    icon?: IIconName;
    style?: StyleProp<ViewStyle>;
}) {
    return (
        <View style={[styles.inlineErr, style]}>
            <Icon name={icon} size={16} color={P.redInk} />
            <Text style={styles.inlineErrText}>{text}</Text>
            {onAction ? (
                <Key
                    tone="pearl"
                    label={actionLabel}
                    onPress={onAction}
                    size="sm"
                    style={styles.inlineErrBtn}
                    textStyle={styles.smKeyText}
                    accessibilityLabel={actionLabel}
                />
            ) : null}
        </View>
    );
}

export function OfflineNote({
    text,
    onPress,
}: {
    text: string;
    onPress?: () => void;
}) {
    return (
        <Pressable
            accessibilityRole={onPress ? "button" : undefined}
            accessibilityLabel={text}
            disabled={!onPress}
            onPress={onPress}
            style={({ pressed }) => [styles.offline, pressed && PRESSED]}>
            <Icon name="circle-stack" size={14} color={P.ink2} />
            <Text style={styles.offlineText}>{text}</Text>
        </Pressable>
    );
}

/* ==================== 列表行 ==================== */

export function TrackRow({
    index,
    cover,
    title,
    sub,
    dur,
    active,
    onPress,
    tag,
    tagTone = "plain",
    right,
}: {
    index?: number;
    cover?: string | null;
    title: string;
    sub?: string;
    dur?: string;
    active?: boolean;
    onPress?: () => void;
    tag?: string;
    tagTone?: TagTone;
    right?: React.ReactNode;
}) {
    const hasLead = typeof index === "number" || !!cover;
    return (
        <Pressable
            accessibilityRole="button"
            accessibilityLabel={title}
            onPress={onPress}
            style={({ pressed }) => [
                styles.row,
                pressed && styles.rowPressed,
            ]}>
            {typeof index === "number" || active ? (
                <View style={styles.rowIdx}>
                    {active ? (
                        <EqBars />
                    ) : (
                        <Text style={styles.rowIdxTxt}>
                            {`${(index ?? 0) + 1}`.padStart(2, "0")}
                        </Text>
                    )}
                </View>
            ) : null}
            {cover ? (
                <Cover uri={cover} size={44} radius={10} style={styles.rowCover} />
            ) : null}
            <View style={styles.rowMain}>
                <View style={styles.rowTitleLine}>
                    <Text
                        numberOfLines={1}
                        style={[styles.rowTitle, active && styles.rowTitleActive]}>
                        {title}
                    </Text>
                    {tag ? <Tag text={tag} tone={tagTone} /> : null}
                </View>
                {sub ? (
                    <Text numberOfLines={1} style={styles.rowSub}>
                        {sub}
                    </Text>
                ) : null}
            </View>
            {right}
            {dur ? <Text style={styles.rowDur}>{dur}</Text> : null}
            <View
                pointerEvents="none"
                style={[
                    styles.rowLine,
                    { left: hasLead ? 76 : 20 },
                ]}
            />
        </Pressable>
    );
}

export function LibRow({
    cover,
    title,
    sub,
    tag,
    tagTone = "nc",
    onPress,
    compact,
    coverRadius,
    right,
    chevron = true,
}: {
    cover?: string | null;
    title: string;
    sub?: string;
    tag?: string;
    tagTone?: TagTone;
    onPress?: () => void;
    compact?: boolean;
    coverRadius?: number;
    right?: React.ReactNode;
    chevron?: boolean;
}) {
    const size = compact ? 34 : 44;
    return (
        <Pressable
            accessibilityRole="button"
            accessibilityLabel={title}
            onPress={onPress}
            style={({ pressed }) => [
                styles.row,
                compact && styles.rowCompact,
                pressed && styles.rowPressed,
            ]}>
            {cover ? (
                <Cover
                    uri={cover}
                    size={size}
                    radius={coverRadius ?? (compact ? 8 : 10)}
                    style={styles.rowCover}
                />
            ) : null}
            <View style={styles.rowMain}>
                <Text
                    numberOfLines={1}
                    style={[styles.rowTitle, compact && styles.rowTitleCompact]}>
                    {title}
                </Text>
                {sub ? (
                    <Text
                        numberOfLines={1}
                        style={[styles.rowSub, compact && styles.rowSubCompact]}>
                        {sub}
                    </Text>
                ) : null}
            </View>
            {right}
            {tag ? <Tag text={tag} tone={tagTone} /> : null}
            {!tag && !right && chevron ? (
                <Icon
                    name="chevron-right"
                    size={15}
                    color="#9AA1AB"
                    style={styles.chev}
                />
            ) : null}
            <View
                pointerEvents="none"
                style={[
                    styles.rowLine,
                    { left: cover ? (compact ? 58 : 76) : 20 },
                ]}
            />
        </Pressable>
    );
}

const TILE_TONES = {
    dark: { colors: [P.darkHi, P.darkLo], icon: "#F2F4F8" },
    blue: { colors: [P.blueHi, P.blueDeep], icon: "#FFFFFF" },
    light: { colors: [P.pearlHi, P.pearlLo], icon: P.keyPearlText },
};

export function EntryRow({
    icon,
    title,
    sub,
    tag,
    tagTone = "ai",
    tone = "dark",
    onPress,
    compact,
    cover,
}: {
    icon?: IIconName;
    title: string;
    sub?: string;
    tag?: string;
    tagTone?: TagTone;
    tone?: "blue" | "dark" | "light";
    onPress?: () => void;
    compact?: boolean;
    cover?: string | null;
}) {
    const t = TILE_TONES[tone] ?? TILE_TONES.dark;
    const tile = compact ? 28 : 34;
    return (
        <Pressable
            accessibilityRole="button"
            accessibilityLabel={title}
            onPress={onPress}
            style={({ pressed }) => [
                styles.row,
                compact && styles.rowCompact,
                pressed && styles.rowPressed,
            ]}>
            {cover ? (
                <Cover
                    uri={cover}
                    size={compact ? 34 : 44}
                    radius={compact ? 8 : 10}
                    style={styles.rowCover}
                />
            ) : icon ? (
                <LinearGradient
                    colors={t.colors}
                    style={[styles.tile, { width: tile, height: tile }]}>
                    <Icon name={icon} size={compact ? 14 : 17} color={t.icon} />
                </LinearGradient>
            ) : null}
            <View style={styles.rowMain}>
                <Text
                    numberOfLines={1}
                    style={[styles.rowTitle, compact && styles.rowTitleCompact]}>
                    {title}
                </Text>
                {sub ? (
                    <Text
                        numberOfLines={1}
                        style={[styles.rowSub, compact && styles.rowSubCompact]}>
                        {sub}
                    </Text>
                ) : null}
            </View>
            {tag ? <Tag text={tag} tone={tagTone} /> : null}
            {!tag ? (
                <Icon
                    name="chevron-right"
                    size={15}
                    color="#9AA1AB"
                    style={styles.chev}
                />
            ) : null}
            <View
                pointerEvents="none"
                style={[
                    styles.rowLine,
                    { left: cover || icon ? (compact ? 54 : 66) : 20 },
                ]}
            />
        </Pressable>
    );
}

/* ==================== 迷你播放条（舞台胶囊 / 二级页底部） ==================== */

export function MiniPlayer({
    style,
}: {
    style?: StyleProp<ViewStyle>;
}) {
    const track = useCurrentMusic();
    const musicState = useMusicState();
    const progress = useProgress(500);
    if (!track) {
        return null;
    }
    const paused = musicIsPaused(musicState);
    const ratio =
        progress?.duration && progress.duration > 0
            ? Math.max(0, Math.min(1, (progress.position ?? 0) / progress.duration))
            : 0;
    return (
        <View style={[styles.mini, style]}>
            <Pressable
                accessibilityRole="button"
                accessibilityLabel={`进入播放器 · ${track.title ?? ""}`}
                onPress={() => goPodPlayer()}
                style={({ pressed }) => [
                    styles.miniBody,
                    pressed && { opacity: 0.85 },
                ]}>
                <Cover uri={track.artwork} size={38} radius={11} />
                <View style={styles.miniTxt}>
                    <Text numberOfLines={1} style={styles.miniT}>
                        {track.title ?? ""}
                    </Text>
                    <Text numberOfLines={1} style={styles.miniS}>
                        {[track.artist, track.album].filter(Boolean).join(" · ")}
                    </Text>
                </View>
            </Pressable>
            <Pressable
                accessibilityRole="button"
                accessibilityLabel={paused ? "播放" : "暂停"}
                hitSlop={4}
                onPress={() => {
                    if (paused) {
                        TrackPlayer.play().catch(() => {});
                    } else {
                        TrackPlayer.pause().catch(() => {});
                    }
                }}
                style={({ pressed }) => [
                    styles.miniBtn,
                    pressed && styles.miniBtnPressed,
                ]}>
                <Icon name={paused ? "play" : "pause"} size={17} color={P.ink} />
            </Pressable>
            <Pressable
                accessibilityRole="button"
                accessibilityLabel="下一首"
                hitSlop={4}
                onPress={() => {
                    TrackPlayer.skipToNext();
                }}
                style={({ pressed }) => [
                    styles.miniBtn,
                    pressed && styles.miniBtnPressed,
                ]}>
                <Icon name="skip-right" size={17} color={P.ink} />
            </Pressable>
            <View pointerEvents="none" style={styles.miniProg}>
                <LinearGradient
                    colors={[P.blueHi, P.blue]}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    style={[styles.miniProgFill, { width: `${ratio * 100}%` }]}
                />
            </View>
        </View>
    );
}

/* ==================== 浮层（播放器内 MENU / 全屏歌词） ==================== */

export function SlideOverlay({
    visible,
    title,
    right,
    onClose,
    children,
}: {
    visible: boolean;
    title: string;
    right?: string;
    onClose: () => void;
    children: React.ReactNode;
}) {
    const [mounted, setMounted] = useState(visible);
    const mountedRef = useRef(visible);
    const anim = useRef(new Animated.Value(visible ? 1 : 0)).current;

    useEffect(() => {
        mountedRef.current = mounted;
    }, [mounted]);

    useEffect(() => {
        if (visible) {
            setMounted(true);
            anim.setValue(0);
            Animated.timing(anim, {
                toValue: 1,
                duration: 280,
                easing: Easing.out(Easing.cubic),
                useNativeDriver: true,
            }).start();
        } else if (mountedRef.current) {
            Animated.timing(anim, {
                toValue: 0,
                duration: 200,
                easing: Easing.in(Easing.quad),
                useNativeDriver: true,
            }).start(({ finished }) => {
                if (finished) {
                    setMounted(false);
                }
            });
        }
    }, [visible, anim]);

    if (!mounted) {
        return null;
    }
    const translateY = anim.interpolate({
        inputRange: [0, 1],
        outputRange: [520, 0],
    });
    return (
        <Animated.View
            pointerEvents={visible ? "auto" : "none"}
            style={[styles.ovRoot, { opacity: anim, transform: [{ translateY }] }]}>
            <LinearGradient
                colors={["#FAF9F6", "#EEEAE5"]}
                style={StyleSheet.absoluteFill}
            />
            <View style={styles.ovHead}>
                <Key
                    tone="dark"
                    label="关闭"
                    size="sm"
                    onPress={onClose}
                    style={styles.ovClose}
                    textStyle={styles.ovCloseText}
                    accessibilityLabel="关闭"
                />
                <Text numberOfLines={1} style={styles.ovTitle}>
                    {title}
                </Text>
                <Text numberOfLines={1} style={styles.ovRight}>
                    {right ?? ""}
                </Text>
            </View>
            <ScrollView
                style={styles.flex1}
                showsVerticalScrollIndicator={false}
                contentContainerStyle={styles.ovBody}>
                {children}
            </ScrollView>
        </Animated.View>
    );
}

export function OvLabel({ text }: { text: string }) {
    return <Text style={styles.ovLab}>{text}</Text>;
}

export function OvOpt({
    label,
    value,
    onPress,
    active,
}: {
    label: string;
    value?: string;
    onPress?: () => void;
    active?: boolean;
}) {
    return (
        <Pressable
            accessibilityRole="button"
            accessibilityLabel={label}
            onPress={onPress}
            style={({ pressed }) => [
                styles.ovOpt,
                pressed && styles.rowPressed,
            ]}>
            <Text style={styles.ovOptLabel}>{label}</Text>
            <View style={styles.ovOptRight}>
                {value ? (
                    <Text
                        numberOfLines={1}
                        style={[
                            styles.ovOptValue,
                            active && { color: P.redInk },
                        ]}>
                        {value}
                    </Text>
                ) : null}
                <Icon
                    name="chevron-right"
                    size={14}
                    color={P.blueDeep}
                />
            </View>
        </Pressable>
    );
}

export function OvTrackRow({
    index,
    title,
    sub,
    dur,
    active,
    onPress,
}: {
    index: number;
    title: string;
    sub?: string;
    dur?: string;
    active?: boolean;
    onPress?: () => void;
}) {
    return (
        <Pressable
            accessibilityRole="button"
            accessibilityLabel={title}
            onPress={onPress}
            style={({ pressed }) => [
                styles.ovRow,
                active && styles.ovRowActive,
                pressed && styles.rowPressed,
            ]}>
            {active ? <View style={styles.ovRowBar} /> : null}
            <Text style={[styles.ovIdx, active && { color: P.blueDeep }]}>
                {`${index + 1}`.padStart(2, "0")}
            </Text>
            <View style={styles.ovTrackMain}>
                <Text
                    numberOfLines={1}
                    style={[
                        styles.ovTrackTitle,
                        active && { color: P.blueDeep },
                    ]}>
                    {title}
                </Text>
                {sub ? (
                    <Text numberOfLines={1} style={styles.ovTrackSub}>
                        {sub}
                    </Text>
                ) : null}
            </View>
            {dur ? <Text style={styles.ovDur}>{dur}</Text> : null}
        </Pressable>
    );
}

/* ==================== 进度条 ==================== */

export function SeekBar({
    value,
    onSeek,
    trackStyle,
    fillStyle,
    knobStyle,
}: {
    value: number;
    onSeek: (ratio: number) => void;
    trackStyle?: StyleProp<ViewStyle>;
    fillStyle?: StyleProp<ViewStyle>;
    knobStyle?: StyleProp<ViewStyle>;
}) {
    const [drag, setDrag] = useState<number | null>(null);
    const dragRef = useRef<number | null>(null);
    const widthRef = useRef(0);
    const onSeekRef = useRef(onSeek);
    onSeekRef.current = onSeek;

    const pan = useRef(
        PanResponder.create({
            onStartShouldSetPanResponder: () => true,
            onMoveShouldSetPanResponder: () => true,
            onPanResponderGrant: evt => {
                const w = widthRef.current || 1;
                const r = Math.max(
                    0,
                    Math.min(1, evt.nativeEvent.locationX / w),
                );
                dragRef.current = r;
                setDrag(r);
            },
            onPanResponderMove: evt => {
                const w = widthRef.current || 1;
                const r = Math.max(
                    0,
                    Math.min(1, evt.nativeEvent.locationX / w),
                );
                dragRef.current = r;
                setDrag(r);
            },
            onPanResponderRelease: () => {
                const r = dragRef.current;
                dragRef.current = null;
                setDrag(null);
                if (r !== null) {
                    onSeekRef.current(r);
                }
            },
            onPanResponderTerminate: () => {
                dragRef.current = null;
                setDrag(null);
            },
        }),
    ).current;

    const pct = Math.max(0, Math.min(1, drag ?? value)) * 100;
    return (
        <View
            {...pan.panHandlers}
            onLayout={e => {
                widthRef.current = e.nativeEvent.layout.width;
            }}
            style={[styles.seekHit, trackStyle]}>
            <View style={[styles.seekTrack, fillStyle ? null : null]}>
                <View style={styles.seekTrackBg} />
                <View
                    style={[
                        styles.seekFill,
                        { width: `${pct}%` },
                        fillStyle,
                    ]}
                />
            </View>
            <View
                style={[
                    styles.seekKnob,
                    { left: `${pct}%` },
                    knobStyle,
                ]}
            />
        </View>
    );
}

/* ==================== 滚轮（点击轮内核） ==================== */

/** 可绕圈拖动的点击轮：过格触感 + 滚轮「嗒」声；松手惯性续滑（不拦截按键点击） */
export function Wheel({
    size = 244,
    step = 0.5,
    maxVel = 5.5,
    decay = 0.02,
    stopVel = 1.2,
    inertia = true,
    onAngle,
    onNotch,
    onStart,
    onEnd,
    style,
    children,
}: {
    size?: number;
    step?: number;
    maxVel?: number;
    decay?: number;
    stopVel?: number;
    inertia?: boolean;
    onAngle?: (delta: number) => void;
    onNotch?: (dir: number) => void;
    onStart?: () => void;
    onEnd?: (hadInertia: boolean) => void;
    style?: StyleProp<ViewStyle>;
    children?: React.ReactNode;
}) {
    const ref = useRef<View>(null);
    const center = useRef({ cx: 0, cy: 0 });
    const st = useRef({
        lastA: 0,
        lastT: 0,
        down: false,
        moved: 0,
        acc: 0,
        vel: 0,
        raf: 0,
        lastNotchAt: 0,
    });
    const cfg = useRef({
        onAngle,
        onNotch,
        onStart,
        onEnd,
        step,
        maxVel,
        decay,
        stopVel,
        inertia,
    });
    cfg.current = {
        onAngle,
        onNotch,
        onStart,
        onEnd,
        step,
        maxVel,
        decay,
        stopVel,
        inertia,
    };

    const measure = () => {
        ref.current?.measureInWindow((x, y, w, h) => {
            center.current = { cx: x + w / 2, cy: y + h / 2 };
        });
    };
    useEffect(() => {
        measure();
        return () => {
            if (st.current.raf) {
                cancelAnimationFrame(st.current.raf);
                st.current.raf = 0;
            }
        };
    }, [size]);

    const notch = (dir: number) => {
        const now = Date.now();
        if (now - st.current.lastNotchAt > 20) {
            podHaptic(6);
        }
        st.current.lastNotchAt = now;
        // 滚轮过格是唯一的出声项
        podWheelTick();
        cfg.current.onNotch?.(dir);
    };
    const consume = (d: number) => {
        const c = cfg.current;
        c.onAngle?.(d);
        const s = st.current;
        s.acc += d;
        while (s.acc >= c.step) {
            s.acc -= c.step;
            notch(1);
        }
        while (s.acc <= -c.step) {
            s.acc += c.step;
            notch(-1);
        }
    };
    const end = () => {
        const s = st.current;
        if (!s.down) {
            return;
        }
        s.down = false;
        const v = s.vel;
        s.vel = 0;
        const c = cfg.current;
        if (!c.inertia || Math.abs(v) < 1.0) {
            c.onEnd?.(false);
            return;
        }
        const t0 = Date.now();
        let prev = t0;
        let did = false;
        let vv = v;
        const spin = () => {
            const now = Date.now();
            const dt = (now - prev) / 1000;
            prev = now;
            vv *= Math.pow(c.decay, dt);
            if (Math.abs(vv) < c.stopVel || now - t0 > 640) {
                s.raf = 0;
                cfg.current.onEnd?.(did);
                return;
            }
            consume(vv * dt);
            did = true;
            s.raf = requestAnimationFrame(spin);
        };
        s.raf = requestAnimationFrame(spin);
    };

    const pan = useRef(
        PanResponder.create({
            onStartShouldSetPanResponder: () => false,
            onMoveShouldSetPanResponder: (_evt, g) =>
                Math.abs(g.dx) + Math.abs(g.dy) > 6,
            onPanResponderGrant: evt => {
                const s = st.current;
                if (s.raf) {
                    cancelAnimationFrame(s.raf);
                    s.raf = 0;
                }
                measure();
                const { pageX, pageY } = evt.nativeEvent;
                s.lastA = Math.atan2(
                    pageY - center.current.cy,
                    pageX - center.current.cx,
                );
                s.lastT = Date.now();
                s.down = true;
                s.moved = 0;
                s.vel = 0;
                s.acc = 0;
                cfg.current.onStart?.();
            },
            onPanResponderMove: evt => {
                const s = st.current;
                if (!s.down) {
                    return;
                }
                const { pageX, pageY } = evt.nativeEvent;
                const now = Date.now();
                const a = Math.atan2(
                    pageY - center.current.cy,
                    pageX - center.current.cx,
                );
                let d = a - s.lastA;
                const dt = Math.max(0.008, (now - s.lastT) / 1000);
                while (d > Math.PI) d -= Math.PI * 2;
                while (d < -Math.PI) d += Math.PI * 2;
                s.lastA = a;
                s.lastT = now;
                s.moved += Math.abs(d);
                if (Math.abs(d) > 0.0001) {
                    s.vel = s.vel * 0.5 + (d / dt) * 0.5;
                    if (s.vel > cfg.current.maxVel) {
                        s.vel = cfg.current.maxVel;
                    }
                    if (s.vel < -cfg.current.maxVel) {
                        s.vel = -cfg.current.maxVel;
                    }
                    consume(d);
                }
            },
            onPanResponderRelease: end,
            onPanResponderTerminate: end,
        }),
    ).current;

    return (
        <View
            ref={ref}
            onLayout={measure}
            {...pan.panHandlers}
            style={[
                styles.wheel,
                { width: size, height: size, borderRadius: size / 2 },
                style,
            ]}>
            {children}
        </View>
    );
}

/** 主页面下方控制台：LED + 珍珠白滚轮 + 五键 + 轮缘进度环 + 首次提示胶囊（不常驻） */
export function WheelDeck({
    progress,
    ledOn,
    centerLabel = "打开",
    paused,
    ring = 264,
    onMenu,
    onAl,
    onPrev,
    onNext,
    onPlay,
    onAngle,
    onNotch,
    onStart,
    onEnd,
    hint,
    hintVisible = true,
    deckStyle,
    wheelStyle,
}: {
    progress?: number | null;
    ledOn?: boolean;
    centerLabel?: string;
    paused?: boolean;
    /** 轮座外径（设计稿：舞台 244，播放器 264） */
    ring?: number;
    onMenu: () => void;
    onAl: () => void;
    onPrev: () => void;
    onNext: () => void;
    onPlay: () => void;
    onAngle: (delta: number) => void;
    onNotch: (dir: number) => void;
    onStart?: () => void;
    onEnd: (hadInertia: boolean) => void;
    hint?: React.ReactNode;
    hintVisible?: boolean;
    deckStyle?: StyleProp<ViewStyle>;
    wheelStyle?: StyleProp<ViewStyle>;
}) {
    const sheenRot = useRef(new Animated.Value(0)).current;
    const degRef = useRef(0);
    const handleAngle = (d: number) => {
        degRef.current += (d * 180) / Math.PI;
        sheenRot.setValue(degRef.current);
        onAngle(d);
    };
    const sheenTransform = {
        rotate: sheenRot.interpolate({
            inputRange: [0, 36000],
            outputRange: ["0deg", "36000deg"],
        }),
    };
    const p = typeof progress === "number" ? Math.max(0, Math.min(1, progress)) : 0;
    const ringR = ring / 2 - 4;
    const dash = 2 * Math.PI * ringR;
    return (
        <View style={[styles.deck, deckStyle]}>
            <View style={[styles.led, !!ledOn && styles.ledOn]} />
            <View
                style={[
                    styles.wring,
                    { width: ring, height: ring },
                ]}>
                {typeof progress === "number" ? (
                    <Svg
                        width={ring}
                        height={ring}
                        viewBox={`0 0 ${ring} ${ring}`}
                        style={StyleSheet.absoluteFill}
                        pointerEvents="none">
                        <Circle
                            cx={ring / 2}
                            cy={ring / 2}
                            r={ringR}
                            fill="none"
                            stroke="rgba(25,27,32,0.09)"
                            strokeWidth={3}
                        />
                        <Circle
                            cx={ring / 2}
                            cy={ring / 2}
                            r={ringR}
                            fill="none"
                            stroke={P.blue}
                            strokeWidth={3}
                            strokeLinecap="round"
                            strokeDasharray={`${dash}`}
                            strokeDashoffset={dash * (1 - p)}
                            transform={`rotate(-90 ${ring / 2} ${ring / 2})`}
                        />
                    </Svg>
                ) : null}
                <Wheel
                    size={244}
                    step={0.5}
                    maxVel={5.8}
                    decay={0.03}
                    stopVel={1.4}
                    onAngle={handleAngle}
                    onNotch={onNotch}
                    onStart={onStart}
                    onEnd={onEnd}
                    style={[styles.wheelSurface, wheelStyle]}>
                    <Svg
                        width={244}
                        height={244}
                        viewBox="0 0 244 244"
                        style={StyleSheet.absoluteFill}
                        pointerEvents="none">
                        <Defs>
                            <RadialGradient
                                id="podWheelBg"
                                cx="34%"
                                cy="26%"
                                r="82%">
                                <Stop offset="0" stopColor="#FFFFFF" />
                                <Stop offset="0.38" stopColor="#F7F5F1" />
                                <Stop offset="0.62" stopColor="#ECEBE6" />
                                <Stop offset="0.86" stopColor="#DEDAD2" />
                                <Stop offset="1" stopColor="#CFCAC0" />
                            </RadialGradient>
                        </Defs>
                        <Rect
                            x={0}
                            y={0}
                            width={244}
                            height={244}
                            fill="url(#podWheelBg)"
                        />
                        <Circle
                            cx={122}
                            cy={122}
                            r={105}
                            fill="none"
                            stroke="rgba(94,86,72,0.1)"
                            strokeWidth={1}
                        />
                        <Circle
                            cx={122}
                            cy={122}
                            r={87}
                            fill="none"
                            stroke="rgba(94,86,72,0.08)"
                            strokeWidth={1}
                        />
                    </Svg>
                    <Animated.View
                        pointerEvents="none"
                        style={[styles.sheen, { transform: [sheenTransform] }]}>
                        <LinearGradient
                            colors={[
                                "rgba(255,255,255,0.34)",
                                "rgba(255,255,255,0)",
                                "rgba(255,255,255,0)",
                                "rgba(255,255,255,0.22)",
                                "rgba(255,255,255,0)",
                            ]}
                            locations={[0, 0.16, 0.5, 0.64, 0.86]}
                            start={{ x: 0.08, y: 0.04 }}
                            end={{ x: 0.92, y: 0.96 }}
                            style={StyleSheet.absoluteFill}
                        />
                    </Animated.View>
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="MENU"
                        onPress={() => {
                            podHaptic(12);
                            onMenu();
                        }}
                        style={({ pressed }) => [
                            styles.wkTop,
                            pressed && styles.wkPressed,
                        ]}>
                        <Text style={styles.wkText}>MENU</Text>
                    </Pressable>
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="上一首"
                        onPress={() => {
                            podHaptic(12);
                            onPrev();
                        }}
                        style={({ pressed }) => [
                            styles.wkLeft,
                            pressed && styles.wkPressed,
                        ]}>
                        <Icon name="skip-left" size={18} color={P.wheelText} />
                    </Pressable>
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="下一首"
                        onPress={() => {
                            podHaptic(12);
                            onNext();
                        }}
                        style={({ pressed }) => [
                            styles.wkRight,
                            pressed && styles.wkPressed,
                        ]}>
                        <Icon name="skip-right" size={18} color={P.wheelText} />
                    </Pressable>
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={paused ? "播放" : "暂停"}
                        onPress={() => {
                            podHaptic(12);
                            onPlay();
                        }}
                        style={({ pressed }) => [
                            styles.wkBottom,
                            pressed && styles.wkPressed,
                        ]}>
                        <Icon
                            name={paused ? "play" : "pause"}
                            size={21}
                            color={P.wheelText}
                        />
                    </Pressable>
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={centerLabel}
                        onPress={() => {
                            podHaptic(12);
                            onAl();
                        }}
                        style={({ pressed }) => [
                            styles.wc,
                            pressed && styles.wcPressed,
                        ]}>
                        <Svg
                            width={108}
                            height={108}
                            viewBox="0 0 108 108"
                            style={StyleSheet.absoluteFill}
                            pointerEvents="none">
                            <Defs>
                                <RadialGradient
                                    id="podCenterBg"
                                    cx="36%"
                                    cy="28%"
                                    r="80%">
                                    <Stop offset="0" stopColor="#FFFFFF" />
                                    <Stop offset="0.44" stopColor="#F4F2EE" />
                                    <Stop offset="0.78" stopColor="#E3E0D9" />
                                    <Stop offset="1" stopColor="#CFCAC1" />
                                </RadialGradient>
                            </Defs>
                            <Rect
                                x={0}
                                y={0}
                                width={108}
                                height={108}
                                fill="url(#podCenterBg)"
                            />
                        </Svg>
                        <Text style={styles.wcText}>AL</Text>
                        <Text numberOfLines={1} style={styles.wcLabel}>
                            {centerLabel}
                        </Text>
                    </Pressable>
                </Wheel>
            </View>
            {hint ? (
                <View
                    pointerEvents="none"
                    style={[styles.hint, !hintVisible && styles.hintOff]}>
                    {hint}
                </View>
            ) : null}
        </View>
    );
}

/* ==================== styles ==================== */

const styles = StyleSheet.create({
    flex1: { flex: 1 },
    pageRoot: {
        flex: 1,
        backgroundColor: P.body2,
        overflow: "hidden",
    },

    glass: {
        borderWidth: 1,
        borderColor: P.glassLine,
        borderRadius: 18,
        shadowColor: "#463C2C",
        shadowOpacity: 0.18,
        shadowRadius: 14,
        shadowOffset: { width: 0, height: 8 },
        elevation: 3,
    },

    /* ambient dye */
    dyeWrap: {
        position: "absolute",
        left: -70,
        right: -70,
        top: -54,
        height: DYE_HEIGHT,
        overflow: "hidden",
        zIndex: 0,
    },
    dyeLayer: {
        ...StyleSheet.absoluteFillObject,
    },
    dyeImg: {
        position: "absolute",
        left: 0,
        right: 0,
        top: 0,
        bottom: 0,
        width: undefined,
        height: undefined,
        opacity: 0.66,
        transform: [{ scale: 1.3 }],
    },

    /* device bar */
    bar: {
        height: 50,
        flexDirection: "row",
        alignItems: "center",
        paddingHorizontal: 12,
        borderBottomWidth: 1,
        borderBottomColor: P.hairline,
        backgroundColor: "rgba(255,255,255,0.72)",
        zIndex: 20,
    },
    barSide: {
        minWidth: 76,
        flexDirection: "row",
        alignItems: "center",
    },
    barSideR: {
        justifyContent: "flex-end",
    },
    barBack: {
        width: 44,
        height: 40,
    },
    barTitle: {
        flex: 1,
        textAlign: "center",
        fontSize: 15,
        fontWeight: "700",
        letterSpacing: 0.1,
        color: P.ink,
        paddingHorizontal: 6,
    },
    barRight: {
        fontFamily: MONO_FONT,
        fontSize: 10.5,
        fontWeight: "600",
        letterSpacing: 0.5,
        color: P.ink2,
    },
    barAction: {
        height: 40,
        borderRadius: 10,
    },
    barActionText: {
        fontSize: 11,
        paddingHorizontal: 4,
    },

    /* keys */
    keyOuter: {
        height: 44,
        borderRadius: 10,
        paddingBottom: 2,
        elevation: 3,
    },
    keyOuterSm: {
        height: 34,
        borderRadius: 8,
        paddingBottom: 2,
    },
    keyPressed: { opacity: 0.92, transform: [{ translateY: 1 }] },
    keyInner: {
        flex: 1,
        borderRadius: 9,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 6,
        paddingHorizontal: 14,
    },
    keyInnerIcon: {
        paddingHorizontal: 0,
    },
    keyText: {
        fontSize: 12,
        fontWeight: "700",
        letterSpacing: 0.36,
    },
    keyTextSm: {
        fontSize: 11,
        paddingHorizontal: 0,
    },
    smKeyText: {
        fontSize: 11,
    },

    /* tag */
    tag: {
        flexShrink: 0,
        marginLeft: 6,
        fontSize: 10,
        fontWeight: "700",
        letterSpacing: 0.2,
        paddingHorizontal: 7,
        paddingVertical: 3,
        borderRadius: 6,
        overflow: "hidden",
        backgroundColor: "rgba(60,56,48,0.07)",
        color: "#59606B",
    },
    tagAi: {
        backgroundColor: "rgba(46,107,230,0.10)",
        color: P.blueDeep,
    },
    tagNc: {
        backgroundColor: "rgba(224,72,92,0.10)",
        color: P.redInk,
    },
    tagOk: {
        backgroundColor: "rgba(47,154,104,0.13)",
        color: P.greenInk,
    },
    tagTry: {
        backgroundColor: "rgba(192,112,24,0.13)",
        color: P.orangeInk,
    },

    /* section */
    hsect: {
        flexDirection: "row",
        alignItems: "baseline",
        justifyContent: "space-between",
        gap: 10,
        paddingHorizontal: 20,
        paddingTop: 18,
        paddingBottom: 8,
    },
    hsectTitle: {
        fontSize: 12.5,
        fontWeight: "700",
        letterSpacing: 0.2,
        color: P.ink,
    },
    hsectEn: {
        fontFamily: MONO_FONT,
        fontSize: 10,
        fontWeight: "600",
        color: P.ink2,
    },

    /* segmented */
    seg: {
        flexDirection: "row",
        marginHorizontal: 20,
        marginTop: 12,
        padding: 4,
        height: 46,
        borderRadius: 14,
        backgroundColor: "rgba(25,27,32,0.065)",
    },
    segPill: {
        position: "absolute",
        left: 4,
        top: 4,
        bottom: 4,
        borderRadius: 10,
        overflow: "hidden",
        elevation: 3,
    },
    segItem: {
        flex: 1,
        height: 38,
        borderRadius: 10,
        alignItems: "center",
        justifyContent: "center",
        zIndex: 2,
    },
    segText: {
        fontSize: 12.5,
        fontWeight: "700",
        color: P.ink2,
    },
    segTextOn: {
        color: "#FFFFFF",
    },

    /* switch */
    switch: {
        width: 48,
        height: 28,
        borderRadius: 14,
        backgroundColor: "rgba(25,27,32,0.16)",
        justifyContent: "center",
        overflow: "visible",
        marginLeft: 10,
    },
    switchOn: {
        ...StyleSheet.absoluteFillObject,
        borderRadius: 14,
        backgroundColor: P.blue,
    },
    switchKnob: {
        position: "absolute",
        left: 2,
        top: 2,
        width: 24,
        height: 24,
        borderRadius: 12,
        backgroundColor: "#FFFFFF",
        elevation: 2,
        shadowColor: "#191B20",
        shadowOpacity: 0.28,
        shadowRadius: 3,
        shadowOffset: { width: 0, height: 1 },
    },

    eqWrap: {
        flexDirection: "row",
        alignItems: "flex-end",
        justifyContent: "center",
        gap: 2,
        height: 14,
    },

    iconBtn: {
        width: 36,
        height: 40,
        borderRadius: 20,
        alignItems: "center",
        justifyContent: "center",
    },
    iconBtnPressed: {
        transform: [{ scale: 0.9 }],
        opacity: 0.8,
    },

    /* rows */
    row: {
        flexDirection: "row",
        alignItems: "center",
        minHeight: 64,
        paddingVertical: 10,
        paddingLeft: 20,
        paddingRight: 14,
        position: "relative",
    },
    rowCompact: {
        minHeight: 50,
        paddingVertical: 7,
        paddingLeft: 16,
        paddingRight: 12,
    },
    rowPressed: { opacity: 0.72 },
    rowIdx: {
        width: 18,
        alignItems: "center",
        justifyContent: "center",
        marginRight: 10,
    },
    rowIdxTxt: {
        fontFamily: MONO_FONT,
        fontSize: 10.5,
        fontWeight: "600",
        color: P.ink2,
    },
    rowCover: {
        marginRight: 10,
    },
    rowMain: { flex: 1, minWidth: 0 },
    rowTitleLine: {
        flexDirection: "row",
        alignItems: "center",
        minWidth: 0,
    },
    rowTitle: {
        flexShrink: 1,
        fontSize: 15,
        fontWeight: "600",
        lineHeight: 20,
        color: P.ink,
    },
    rowTitleActive: { color: P.blueDeep },
    rowTitleCompact: { fontSize: 14 },
    rowSub: {
        marginTop: 3,
        fontSize: 11.5,
        fontWeight: "500",
        lineHeight: 16,
        color: P.ink2,
    },
    rowSubCompact: { fontSize: 10.5, marginTop: 2 },
    rowDur: {
        marginLeft: 8,
        fontFamily: MONO_FONT,
        fontSize: 10.5,
        color: P.ink2,
    },
    rowLine: {
        position: "absolute",
        right: 14,
        bottom: 0,
        height: 1,
        backgroundColor: P.hairline,
    },
    chev: {
        marginLeft: 8,
    },
    tile: {
        borderRadius: 9,
        alignItems: "center",
        justifyContent: "center",
        marginRight: 10,
        elevation: 2,
    },

    /* states */
    skelRow: {
        flexDirection: "row",
        alignItems: "center",
        height: 64,
        paddingHorizontal: 20,
    },
    skelCover: {
        width: 44,
        height: 44,
        borderRadius: 10,
        backgroundColor: "rgba(25,27,32,0.07)",
        marginRight: 12,
    },
    skelBox: { flex: 1, minWidth: 0 },
    skelL1: {
        height: 12,
        width: "62%",
        borderRadius: 8,
        backgroundColor: "rgba(25,27,32,0.07)",
        marginBottom: 8,
    },
    skelL2: {
        height: 10,
        width: "42%",
        borderRadius: 8,
        backgroundColor: "rgba(25,27,32,0.07)",
    },
    stateBlock: {
        marginHorizontal: 20,
        marginTop: 8,
        paddingHorizontal: 16,
        paddingTop: 16,
        paddingBottom: 14,
        borderRadius: 16,
        backgroundColor: "rgba(255,255,255,0.62)",
        borderWidth: 1,
        borderColor: P.glassLine,
        alignItems: "center",
    },
    stateIc: {
        width: 44,
        height: 44,
        borderRadius: 22,
        backgroundColor: P.inkSoftBg,
        alignItems: "center",
        justifyContent: "center",
        marginBottom: 10,
    },
    stateIcWarn: {
        backgroundColor: "rgba(224,72,92,0.08)",
    },
    stateTitle: {
        fontSize: 15,
        fontWeight: "700",
        color: P.ink,
        textAlign: "center",
    },
    stateDesc: {
        marginTop: 6,
        marginBottom: 12,
        fontSize: 12,
        fontWeight: "500",
        lineHeight: 19,
        color: P.ink2,
        textAlign: "center",
    },
    stateBtn: {
        minWidth: 96,
    },
    inlineErr: {
        flexDirection: "row",
        alignItems: "center",
        marginHorizontal: 20,
        marginTop: 8,
        paddingVertical: 8,
        paddingLeft: 14,
        paddingRight: 8,
        borderRadius: 14,
        backgroundColor: "rgba(224,72,92,0.07)",
        borderWidth: 1,
        borderColor: "rgba(224,72,92,0.18)",
    },
    inlineErrText: {
        flex: 1,
        marginHorizontal: 10,
        fontSize: 12.5,
        fontWeight: "500",
        lineHeight: 18,
        color: P.ink,
    },
    inlineErrBtn: {
        height: 32,
    },
    offline: {
        flexDirection: "row",
        alignItems: "center",
        alignSelf: "center",
        gap: 6,
        marginTop: 10,
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 999,
        backgroundColor: P.inkSoftBg,
    },
    offlineText: {
        fontSize: 11,
        fontWeight: "600",
        color: P.ink2,
    },

    /* mini player */
    miniWrap: {
        paddingTop: 6,
        paddingHorizontal: 16,
    },
    mini: {
        height: 52,
        borderRadius: 26,
        flexDirection: "row",
        alignItems: "center",
        paddingRight: 6,
        backgroundColor: P.glassCapsule,
        borderWidth: 1,
        borderColor: P.glassLine,
        elevation: 5,
        shadowColor: "#463C2C",
        shadowOpacity: 0.28,
        shadowRadius: 12,
        shadowOffset: { width: 0, height: 8 },
        overflow: "hidden",
    },
    miniBody: {
        flex: 1,
        minWidth: 0,
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
        paddingLeft: 8,
        height: "100%",
    },
    miniTxt: {
        flex: 1,
        minWidth: 0,
        justifyContent: "center",
        gap: 1,
    },
    miniT: {
        fontSize: 13.5,
        fontWeight: "700",
        lineHeight: 17,
        color: P.ink,
    },
    miniS: {
        fontSize: 10.5,
        fontWeight: "500",
        lineHeight: 14,
        color: P.ink2,
    },
    miniBtn: {
        width: 38,
        height: 38,
        borderRadius: 19,
        alignItems: "center",
        justifyContent: "center",
    },
    miniBtnPressed: {
        backgroundColor: "rgba(25,27,32,0.07)",
        transform: [{ scale: 0.94 }],
    },
    miniProg: {
        position: "absolute",
        left: 24,
        right: 24,
        bottom: 0,
        height: 2,
        borderTopLeftRadius: 2,
        borderTopRightRadius: 2,
        backgroundColor: "rgba(25,27,32,0.10)",
        overflow: "hidden",
    },
    miniProgFill: {
        height: "100%",
        borderTopLeftRadius: 2,
        borderTopRightRadius: 2,
    },

    /* overlay */
    ovRoot: {
        ...StyleSheet.absoluteFillObject,
        zIndex: 60,
        overflow: "hidden",
    },
    ovHead: {
        height: 54,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        paddingHorizontal: 12,
        gap: 8,
        borderBottomWidth: 1,
        borderBottomColor: P.hairline,
        backgroundColor: "rgba(255,255,255,0.72)",
    },
    ovClose: {
        height: 36,
        minWidth: 56,
    },
    ovCloseText: {
        fontSize: 11,
        paddingHorizontal: 6,
    },
    ovTitle: {
        flex: 1,
        textAlign: "center",
        fontSize: 15,
        fontWeight: "700",
        color: P.ink,
    },
    ovRight: {
        minWidth: 64,
        textAlign: "right",
        fontFamily: MONO_FONT,
        fontSize: 10,
        fontWeight: "600",
        letterSpacing: 0.8,
        color: P.ink2,
    },
    ovBody: {
        paddingBottom: 16,
    },
    ovLab: {
        fontSize: 11,
        fontWeight: "700",
        letterSpacing: 0.6,
        color: P.ink2,
        paddingHorizontal: 20,
        paddingTop: 16,
        paddingBottom: 6,
    },
    ovOpt: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        minHeight: 52,
        paddingHorizontal: 20,
        paddingVertical: 8,
        borderBottomWidth: 1,
        borderBottomColor: "rgba(58,54,46,0.08)",
    },
    ovOptLabel: {
        fontSize: 14,
        fontWeight: "600",
        color: P.ink,
    },
    ovOptRight: {
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        flexShrink: 1,
        marginLeft: 10,
    },
    ovOptValue: {
        fontSize: 11.5,
        fontWeight: "700",
        color: P.blueDeep,
    },
    ovRow: {
        flexDirection: "row",
        alignItems: "center",
        minHeight: 52,
        paddingHorizontal: 20,
        paddingVertical: 8,
        borderBottomWidth: 1,
        borderBottomColor: "rgba(58,54,46,0.08)",
        position: "relative",
    },
    ovRowActive: {
        backgroundColor: "rgba(46,107,230,0.07)",
    },
    ovRowBar: {
        position: "absolute",
        left: 0,
        top: 10,
        bottom: 10,
        width: 3,
        borderRadius: 2,
        backgroundColor: P.blue,
    },
    ovIdx: {
        width: 24,
        marginRight: 8,
        fontFamily: MONO_FONT,
        fontSize: 10,
        fontWeight: "600",
        color: P.ink2,
    },
    ovTrackMain: { flex: 1, minWidth: 0 },
    ovTrackTitle: {
        fontSize: 14,
        fontWeight: "600",
        lineHeight: 19,
        color: P.ink,
    },
    ovTrackSub: {
        fontSize: 11,
        fontWeight: "500",
        color: P.ink2,
        marginTop: 2,
    },
    ovDur: {
        marginLeft: 8,
        fontFamily: MONO_FONT,
        fontSize: 10.5,
        color: P.ink2,
    },

    /* seek */
    seekHit: {
        height: 20,
        justifyContent: "center",
        position: "relative",
    },
    seekTrack: {
        position: "relative",
        height: 3,
    },
    seekTrackBg: {
        ...StyleSheet.absoluteFillObject,
        borderRadius: 2,
        backgroundColor: P.inkTrack,
    },
    seekFill: {
        position: "absolute",
        left: 0,
        top: 0,
        bottom: 0,
        borderRadius: 2,
        backgroundColor: P.blue,
    },
    seekKnob: {
        position: "absolute",
        top: 3.5,
        width: 13,
        height: 13,
        marginLeft: -6.5,
        borderRadius: 7,
        backgroundColor: "#FFFFFF",
        borderWidth: 2,
        borderColor: P.blue,
        elevation: 3,
    },

    /* deck + wheel */
    deck: {
        alignItems: "center",
        paddingTop: 4,
        paddingBottom: 16,
        zIndex: 6,
    },
    led: {
        width: 6,
        height: 6,
        borderRadius: 3,
        backgroundColor: P.blue,
        opacity: 0.26,
        marginBottom: 8,
    },
    ledOn: {
        opacity: 1,
    },
    wring: {
        width: 264,
        height: 264,
        alignItems: "center",
        justifyContent: "center",
    },
    wheel: {
        position: "relative",
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: "#F1EFEA",
    },
    wheelSurface: {
        overflow: "hidden",
        elevation: 10,
        shadowColor: "#463C2C",
        shadowOpacity: 0.32,
        shadowRadius: 16,
        shadowOffset: { width: 0, height: 10 },
    },
    sheen: {
        ...StyleSheet.absoluteFillObject,
        opacity: 0.75,
        zIndex: 1,
    },
    wkTop: {
        position: "absolute",
        top: 10,
        left: 70,
        width: 104,
        height: 46,
        alignItems: "center",
        justifyContent: "center",
        borderRadius: 12,
        zIndex: 3,
    },
    wkText: {
        fontSize: 11,
        fontWeight: "800",
        letterSpacing: 2.2,
        color: P.wheelText,
    },
    wkLeft: {
        position: "absolute",
        left: 10,
        top: 88,
        width: 50,
        height: 68,
        alignItems: "center",
        justifyContent: "center",
        borderRadius: 12,
        zIndex: 3,
    },
    wkRight: {
        position: "absolute",
        right: 10,
        top: 88,
        width: 50,
        height: 68,
        alignItems: "center",
        justifyContent: "center",
        borderRadius: 12,
        zIndex: 3,
    },
    wkBottom: {
        position: "absolute",
        bottom: 10,
        left: 70,
        width: 104,
        height: 46,
        alignItems: "center",
        justifyContent: "center",
        borderRadius: 12,
        zIndex: 3,
    },
    wkPressed: {
        transform: [{ scale: 0.94 }],
    },
    wc: {
        position: "absolute",
        left: 68,
        top: 68,
        width: 108,
        height: 108,
        borderRadius: 54,
        overflow: "hidden",
        alignItems: "center",
        justifyContent: "center",
        elevation: 6,
        zIndex: 3,
    },
    wcPressed: {
        transform: [{ scale: 0.972 }],
    },
    wcText: {
        fontFamily: SERIF_FONT,
        fontWeight: "700",
        fontSize: 27,
        lineHeight: 29,
        letterSpacing: 0.5,
        color: "#2B3038",
    },
    wcLabel: {
        marginTop: 2,
        fontSize: 10,
        fontWeight: "700",
        letterSpacing: 0.4,
        color: P.ink2,
        maxWidth: 86,
    },
    hint: {
        flexDirection: "row",
        alignItems: "center",
        marginTop: 12,
        height: 32,
        paddingHorizontal: 15,
        borderRadius: 999,
        backgroundColor: P.glassCapsule,
        borderWidth: 1,
        borderColor: P.glassLine,
        elevation: 2,
    },
    hintOff: {
        opacity: 0,
    },
    hintText: {
        fontSize: 10.5,
        fontWeight: "600",
        color: P.ink2,
        letterSpacing: 0.1,
    },
    hintStrong: {
        color: P.ink,
        fontWeight: "700",
    },
    hintDot: {
        opacity: 0.45,
    },
});