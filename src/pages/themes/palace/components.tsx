import React from "react";
import {
    Pressable,
    ScrollView,
    StyleProp,
    StyleSheet,
    Text,
    View,
    ViewStyle,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useNavigation } from "@react-navigation/native";
import LinearGradient from "react-native-linear-gradient";
import Svg, {
    Defs as SvgDefs,
    RadialGradient as SvgRadialGradient,
    Rect as SvgRect,
    Stop as SvgStop,
} from "react-native-svg";
import StatusBar from "@/components/base/statusBar";
import Icon, { IIconName } from "@/components/base/icon";
import FastImage from "@/components/base/fastImage";
import { ImgAsset } from "@/constants/assetsConst";
import TrackPlayer, {
    useCurrentMusic,
    useMusicState,
    useProgress,
} from "@/core/trackPlayer";
import { musicIsPaused } from "@/utils/trackUtils";
import { ROUTE_PATH, useNavigate } from "@/core/router";
import { useAtomValue } from "jotai";
import { neteaseAccountAtom } from "@/core/netease/session";
import { NETEASE_DAILY_SHEET_ID } from "@/core/netease/cloud";

export const P = {
    bg: "#050608",
    groundTop: "#0A0B0E",
    groundMid: "#050608",
    groundBottom: "#030405",
    deep: "#030405",
    panel: "#0B0D11",
    panel2: "#12151B",
    panel3: "#181C23",
    brass: "#E8B464",
    brassDim: "#9B7B48",
    brassBright: "#FFD899",
    onAmber: "#140E06",
    paper: "#F2EEE5",
    paperMain: "#0E1116",
    paperHi: "#141821",
    paperDeep: "#0A0B0E",
    paperDim: "#0E1116",
    ink: "#F2EEE5",
    accent: "#E8B464",
    velvet: "#12151B",
    text: "#F2EEE5",
    text2: "#A2998A",
    text3: "#776F61",
    line: "rgba(255,255,255,0.08)",
    lineStrong: "rgba(232,180,100,0.24)",
};

export function PalaceAtmosphere() {
    return (
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
            <Svg width="100%" height="100%">
                <SvgDefs>
                    <SvgRadialGradient
                        id="dolbyTopGlow"
                        cx="50%"
                        cy="-8%"
                        rx="90%"
                        ry="38%">
                        <SvgStop
                            offset="0"
                            stopColor="#E8B464"
                            stopOpacity="0.16"
                        />
                        <SvgStop
                            offset="1"
                            stopColor="#E8B464"
                            stopOpacity="0"
                        />
                    </SvgRadialGradient>
                    <SvgRadialGradient
                        id="dolbySideGlow"
                        cx="100%"
                        cy="18%"
                        rx="60%"
                        ry="52%">
                        <SvgStop
                            offset="0"
                            stopColor="#C9863F"
                            stopOpacity="0.08"
                        />
                        <SvgStop
                            offset="1"
                            stopColor="#C9863F"
                            stopOpacity="0"
                        />
                    </SvgRadialGradient>
                    <SvgRadialGradient
                        id="dolbyVignette"
                        cx="50%"
                        cy="45%"
                        rx="120%"
                        ry="85%">
                        <SvgStop
                            offset="0.45"
                            stopColor="#000000"
                            stopOpacity="0"
                        />
                        <SvgStop
                            offset="1"
                            stopColor="#000000"
                            stopOpacity="0.42"
                        />
                    </SvgRadialGradient>
                </SvgDefs>
                <SvgRect
                    width="100%"
                    height="100%"
                    fill="url(#dolbyTopGlow)"
                />
                <SvgRect
                    width="100%"
                    height="100%"
                    fill="url(#dolbySideGlow)"
                />
                <SvgRect
                    width="100%"
                    height="100%"
                    fill="url(#dolbyVignette)"
                />
            </Svg>
        </View>
    );
}

export const PRESSED = { opacity: 0.7 };

export function formatDuration(seconds?: number) {
    if (!seconds || seconds <= 0) {
        return "";
    }
    const m = Math.floor(seconds / 60);
    const s = Math.floor(seconds % 60);
    return `${m}:${`${s}`.padStart(2, "0")}`;
}

export function Cover({
    uri,
    size,
    radius = 0,
    style,
}: {
    uri?: string | null;
    size: number;
    radius?: number;
    style?: any;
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
                    backgroundColor: P.panel2,
                },
                style,
            ]}
        />
    );
}

export function CineCover({
    uri,
    size,
    radius = 0,
    style,
}: {
    uri?: string | null;
    size: number;
    radius?: number;
    style?: any;
}) {
    return <Cover uri={uri} size={size} radius={radius} style={style} />;
}

export function Screen({
    children,
    scroll = true,
    contentStyle,
    style,
}: {
    children: React.ReactNode;
    scroll?: boolean;
    contentStyle?: StyleProp<ViewStyle>;
    style?: StyleProp<ViewStyle>;
}) {
    const insets = useSafeAreaInsets();

    return (
        <View style={[styles.screen, { paddingTop: insets.top }, style]}>
            <LinearGradient
                colors={[P.groundTop, P.groundMid, P.groundBottom]}
                locations={[0, 0.58, 1]}
                style={StyleSheet.absoluteFill}
            />
            <StatusBar barStyle="light-content" backgroundColor={P.deep} />
            <PalaceAtmosphere />
            {scroll ? (
                <ScrollView
                    showsVerticalScrollIndicator={false}
                    contentContainerStyle={[
                        styles.content,
                        { paddingBottom: 96 + insets.bottom },
                        contentStyle,
                    ]}>
                    {children}
                </ScrollView>
            ) : (
                <View style={[styles.content, styles.flex1, contentStyle]}>
                    {children}
                </View>
            )}
        </View>
    );
}

export function Page({
    marquee,
    children,
    ticket = true,
    scroll = true,
    contentStyle,
}: {
    marquee?: React.ReactNode;
    children: React.ReactNode;
    ticket?: boolean;
    scroll?: boolean;
    contentStyle?: StyleProp<ViewStyle>;
}) {
    const insets = useSafeAreaInsets();
    return (
        <View style={[styles.pageRoot, { paddingTop: insets.top }]}>
            <LinearGradient
                colors={[P.groundTop, P.groundMid, P.groundBottom]}
                locations={[0, 0.58, 1]}
                style={StyleSheet.absoluteFill}
            />
            <StatusBar barStyle="light-content" backgroundColor={P.deep} />
            <PalaceAtmosphere />
            {marquee}
            {scroll ? (
                <ScrollView
                    showsVerticalScrollIndicator={false}
                    contentContainerStyle={[
                        styles.pageContent,
                        { paddingBottom: (ticket ? 96 : 24) + insets.bottom },
                        contentStyle,
                    ]}>
                    {children}
                </ScrollView>
            ) : (
                <View style={styles.flex1}>{children}</View>
            )}
            {ticket ? <TicketPlayer /> : null}
        </View>
    );
}

export function Marquee({
    kicker,
    title,
    right,
    onBack,
}: {
    kicker: string;
    title: string;
    right?: string;
    onBack?: () => void;
}) {
    return (
        <View style={styles.marquee}>
            <LinearGradient
                colors={[
                    "rgba(232,180,100,0)",
                    "rgba(232,180,100,0.65)",
                    "rgba(232,180,100,0)",
                ]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.marqueeLed}
            />
            {onBack ? (
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="返回"
                    onPress={onBack}
                    style={({ pressed }) => [
                        styles.marqueeBack,
                        pressed && PRESSED,
                    ]}>
                    <Icon name="arrow-left" size={14} color={P.text2} />
                </Pressable>
            ) : null}
            <Text style={styles.marqueeKicker}>{kicker}</Text>
            <Text numberOfLines={1} style={styles.marqueeTitle}>
                {title}
            </Text>
            {right ? <Text style={styles.marqueeRight}>{right}</Text> : null}
        </View>
    );
}

export function SectionHead({
    title,
    action,
    onAction,
}: {
    title: string;
    action?: string;
    onAction?: () => void;
}) {
    return (
        <View style={styles.sectionHead}>
            <Text style={styles.sectionTitle}>{title}</Text>
            {action ? (
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={action}
                    onPress={onAction}
                    style={({ pressed }) => pressed && PRESSED}>
                    <Text style={styles.sectionAction}>{action}</Text>
                </Pressable>
            ) : null}
        </View>
    );
}

export function PaperCard({
    children,
    style,
}: {
    children: React.ReactNode;
    style?: StyleProp<ViewStyle>;
    rotation?: number;
}) {
    return <View style={[styles.panel, style]}>{children}</View>;
}

export function Rail({
    active = "今日",
}: {
    active?: "今日" | "日推" | "网易云" | "资料库" | "搜索" | "AI 聊天" | "设置";
}) {
    const navigate = useNavigate();
    const neteaseAccount = useAtomValue(neteaseAccountAtom);
    const items: Array<{
        key: string;
        label: string;
        icon: IIconName;
        onPress: () => void;
    }> = [
        {
            key: "今日",
            label: "今日",
            icon: "home-outline",
            onPress: () => {},
        },
        {
            key: "日推",
            label: "日推",
            icon: "motion-play",
            onPress: () => navigate(ROUTE_PATH.AI_DAILY),
        },
        {
            key: "网易云",
            label: "网易云",
            icon: "user",
            onPress: () =>
                navigate(
                    neteaseAccount
                        ? ROUTE_PATH.LOCAL_SHEET_DETAIL
                        : ROUTE_PATH.NETEASE_ACCOUNT,
                    neteaseAccount
                        ? { id: NETEASE_DAILY_SHEET_ID }
                        : undefined,
                ),
        },
        {
            key: "资料库",
            label: "资料库",
            icon: "folder-outline",
            onPress: () => navigate(ROUTE_PATH.LIBRARY),
        },
        {
            key: "搜索",
            label: "搜索",
            icon: "magnifying-glass",
            onPress: () => navigate(ROUTE_PATH.SEARCH_PAGE),
        },
        {
            key: "AI 聊天",
            label: "聊天",
            icon: "chat-bubble-oval-left-ellipsis",
            onPress: () => navigate(ROUTE_PATH.AI_CHAT),
        },
        {
            key: "设置",
            label: "设置",
            icon: "cog-8-tooth",
            onPress: () => navigate(ROUTE_PATH.SETTING, { type: "root" }),
        },
    ];
    return (
        <View style={styles.rail}>
            {items.map(item => {
                const on = active === item.key;
                return (
                    <Pressable
                        key={item.key}
                        accessibilityRole="button"
                        accessibilityLabel={item.label}
                        onPress={item.onPress}
                        style={({ pressed }) => [
                            styles.railBtn,
                            on && styles.railBtnOn,
                            pressed && PRESSED,
                        ]}>
                        <Icon
                            name={item.icon}
                            size={13}
                            color={on ? P.brass : P.text3}
                        />
                        <Text
                            style={[
                                styles.railLabel,
                                on && styles.railLabelOn,
                            ]}>
                            {item.label}
                        </Text>
                    </Pressable>
                );
            })}
        </View>
    );
}

export function TicketPlayer() {
    const navigation = useNavigation<any>();
    const insets = useSafeAreaInsets();
    const music = useCurrentMusic();
    const state = useMusicState();
    const progress = useProgress(1000);
    const paused = musicIsPaused(state);
    const percent =
        progress?.duration && progress.duration > 0
            ? Math.min(100, (100 * progress.position) / progress.duration)
            : 0;

    if (!music) {
        return null;
    }

    return (
        <View style={[styles.ticketPlayer, { bottom: insets.bottom + 10 }]}>
            <Pressable
                accessibilityRole="button"
                accessibilityLabel="打开播放器"
                onPress={() => navigation.navigate(ROUTE_PATH.MUSIC_DETAIL)}
                style={({ pressed }) => [
                    styles.ticketCopy,
                    pressed && PRESSED,
                ]}>
                <View style={styles.ticketCover}>
                    <Cover uri={music.artwork} size={40} radius={2} />
                </View>
                <View style={styles.ticketText}>
                    <Text style={styles.ticketKicker}>正在播放 · AL</Text>
                    <Text numberOfLines={1} style={styles.ticketTitle}>
                        {music.title}
                    </Text>
                    <Text numberOfLines={1} style={styles.ticketSub}>
                        {music.artist}
                    </Text>
                    <View style={styles.ticketProgress}>
                        <View
                            style={[
                                styles.ticketFill,
                                { width: `${percent}%` },
                            ]}
                        />
                    </View>
                </View>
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
                    styles.ticketBtn,
                    pressed && PRESSED,
                ]}>
                <Icon
                    name={paused ? "play" : "pause"}
                    size={14}
                    color={P.onAmber}
                />
            </Pressable>
            <Pressable
                accessibilityRole="button"
                accessibilityLabel="队列"
                onPress={() =>
                    navigation.navigate(ROUTE_PATH.MUSIC_DETAIL, {
                        open: "queue",
                    })
                }
                style={({ pressed }) => [
                    styles.ticketBtnGhost,
                    pressed && PRESSED,
                ]}>
                <Icon name="playlist" size={15} color={P.brass} />
            </Pressable>
        </View>
    );
}

const styles = StyleSheet.create({
    screen: {
        flex: 1,
        backgroundColor: P.bg,
    },
    flex1: {
        flex: 1,
    },
    content: {
        paddingHorizontal: 16,
    },
    pageRoot: {
        flex: 1,
        backgroundColor: P.bg,
    },
    pageContent: {
        paddingHorizontal: 16,
        paddingTop: 10,
    },
    marquee: {
        height: 46,
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
        paddingHorizontal: 12,
        backgroundColor: "rgba(5,6,8,0.92)",
        borderBottomWidth: 1,
        borderBottomColor: "rgba(255,255,255,0.06)",
    },
    marqueeLed: {
        position: "absolute",
        left: 18,
        right: 18,
        bottom: 0,
        height: 1,
    },
    marqueeBack: {
        width: 28,
        height: 28,
        borderRadius: 14,
        borderWidth: 1,
        borderColor: P.line,
        backgroundColor: "rgba(255,255,255,0.04)",
        alignItems: "center",
        justifyContent: "center",
    },
    marqueeKicker: {
        color: P.brass,
        fontSize: 6,
        fontWeight: "800",
        letterSpacing: 1.6,
    },
    marqueeTitle: {
        flex: 1,
        color: P.text,
        fontSize: 12.5,
        fontWeight: "700",
        letterSpacing: 0.2,
    },
    marqueeRight: {
        color: P.text3,
        fontSize: 6,
        fontFamily: "monospace",
        letterSpacing: 0.8,
    },
    sectionHead: {
        marginTop: 18,
        marginBottom: 9,
        flexDirection: "row",
        alignItems: "baseline",
        justifyContent: "space-between",
    },
    sectionTitle: {
        color: P.text,
        fontSize: 11,
        fontWeight: "700",
        letterSpacing: 1.2,
    },
    sectionAction: {
        color: P.brass,
        fontSize: 8,
        fontWeight: "600",
    },
    panel: {
        backgroundColor: "rgba(255,255,255,0.035)",
        borderWidth: 1,
        borderColor: "rgba(255,255,255,0.08)",
        borderRadius: 10,
        padding: 12,
    },
    rail: {
        width: 56,
        paddingVertical: 8,
        paddingHorizontal: 6,
        gap: 7,
        backgroundColor: "#08090C",
        borderRightWidth: 1,
        borderRightColor: "rgba(255,255,255,0.06)",
    },
    railBtn: {
        height: 56,
        borderWidth: 1,
        borderColor: "rgba(255,255,255,0.07)",
        backgroundColor: "rgba(255,255,255,0.025)",
        alignItems: "center",
        justifyContent: "center",
        gap: 3,
        borderRadius: 10,
    },
    railBtnOn: {
        borderColor: "rgba(232,180,100,0.45)",
        backgroundColor: "rgba(232,180,100,0.10)",
    },
    railLabel: {
        color: P.text3,
        fontSize: 5,
        letterSpacing: 0.3,
    },
    railLabelOn: {
        color: P.brass,
    },
    ticketPlayer: {
        position: "absolute",
        left: 66,
        right: 14,
        bottom: 12,
        height: 66,
        padding: 8,
        paddingHorizontal: 10,
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
        backgroundColor: "rgba(14,17,22,0.96)",
        borderWidth: 1,
        borderColor: "rgba(255,255,255,0.10)",
        borderRadius: 12,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 12 },
        shadowOpacity: 0.5,
        shadowRadius: 24,
        elevation: 6,
    },
    ticketCover: {
        borderWidth: 1,
        borderColor: "rgba(232,180,100,0.26)",
        borderRadius: 3,
        overflow: "hidden",
    },
    ticketCopy: {
        flex: 1,
        minWidth: 0,
        flexDirection: "row",
        alignItems: "center",
        gap: 9,
    },
    ticketText: {
        flex: 1,
        minWidth: 0,
    },
    ticketKicker: {
        color: P.brass,
        fontSize: 5,
        letterSpacing: 1.1,
        fontWeight: "800",
    },
    ticketTitle: {
        marginTop: 2,
        color: P.text,
        fontSize: 10.5,
        fontWeight: "600",
    },
    ticketSub: {
        color: P.text2,
        fontSize: 7,
    },
    ticketProgress: {
        marginTop: 5,
        height: 2,
        backgroundColor: "rgba(255,255,255,0.10)",
    },
    ticketFill: {
        height: "100%",
        backgroundColor: P.brass,
    },
    ticketBtn: {
        width: 36,
        height: 36,
        borderRadius: 18,
        backgroundColor: P.brass,
        alignItems: "center",
        justifyContent: "center",
    },
    ticketBtnGhost: {
        width: 36,
        height: 36,
        borderRadius: 18,
        borderWidth: 1,
        borderColor: "rgba(232,180,100,0.26)",
        alignItems: "center",
        justifyContent: "center",
    },
});