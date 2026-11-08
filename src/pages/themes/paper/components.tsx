import React, { useRef } from "react";
import {
    Platform,
    Pressable,
    ScrollView,
    StyleProp,
    StyleSheet,
    Text,
    View,
    ViewStyle,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import StatusBar from "@/components/base/statusBar";
import { showPanel } from "@/components/panels/usePanel";
import Icon, { IIconName } from "@/components/base/icon";
import FastImage from "@/components/base/fastImage";
import { ImgAsset } from "@/constants/assetsConst";
import TrackPlayer, {
    useCurrentMusic,
    useMusicState,
    usePlayList,
    useProgress,
} from "@/core/trackPlayer";
import { musicIsPaused } from "@/utils/trackUtils";
import { ROUTE_PATH } from "@/core/router";
import { navigationRef } from "@/core/router/navigationRef";
import { openPaperPlayer } from "@/pages/themes/paper/playerStore";
import { setPlayerHeroOrigin } from "@/pages/themes/shared/player/playerHero";

export const R = {
    paper: "#EDE4D1",
    surface: "#F8F2E4",
    raised: "#FCF7EB",
    ink: "#191309",
    text2: "#574B3B",
    text3: "#746753",
    orange: "#C24A2B",
    cream: "#FFF6E7",
    playerBg: "#14100B",
    playerSurface: "#211A12",
    vinyl: "#0E0B08",
    wood: "#5A3A22",
    woodDark: "#3C2616",
    metal: "#8A7C67",
    metalLight: "#E4D7BE",
    line: "rgba(25,19,9,0.14)",
    lineStrong: "rgba(25,19,9,0.28)",
    white: "#FFFFFF",
};

export const PRESSED = { opacity: 0.68 };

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
    radius = 2,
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
                    backgroundColor: R.surface,
                    borderWidth: 1,
                    borderColor: R.line,
                },
                style,
            ]}
        />
    );
}

export function Vinyl({
    size = 120,
    label,
}: {
    size?: number;
    spinning?: boolean;
    label?: React.ReactNode;
}) {
    return (
        <View
            style={[
                styles.vinyl,
                {
                    width: size,
                    height: size,
                    borderRadius: size / 2,
                },
            ]}>
            {Array.from({ length: 4 }).map((_, index) => (
                <View
                    key={index}
                    style={[
                        styles.groove,
                        {
                            width: size - 14 - index * 16,
                            height: size - 14 - index * 16,
                            borderRadius: (size - 14 - index * 16) / 2,
                        },
                    ]}
                />
            ))}
            <View
                style={[
                    styles.vinylLabel,
                    {
                        width: size * 0.32,
                        height: size * 0.32,
                        borderRadius: size * 0.16,
                        backgroundColor: R.paper,
                    },
                ]}>
                {label ?? <Text style={styles.vinylLabelText}>AL</Text>}
            </View>
            <View style={styles.spindle} />
        </View>
    );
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
            <StatusBar barStyle="dark-content" backgroundColor={R.paper} />
            {scroll ? (
                <ScrollView
                    showsVerticalScrollIndicator={false}
                    contentContainerStyle={[
                        styles.content,
                        { paddingBottom: 24 + insets.bottom },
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

export function TopBar({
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
        <View style={styles.top}>
            {onBack ? (
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="返回"
                    onPress={onBack}
                    style={({ pressed }) => [
                        styles.back,
                        pressed && PRESSED,
                    ]}>
                    <Icon name="arrow-left" size={14} color={R.ink} />
                </Pressable>
            ) : null}
            <View style={styles.topCopy}>
                <Text style={styles.topKicker}>{kicker}</Text>
                <Text style={styles.topTitle}>{title}</Text>
            </View>
            {right ? <Text style={styles.topRight}>{right}</Text> : null}
        </View>
    );
}

export function SectionRule({
    no: _no,
    title,
    en,
    action,
    onAction,
}: {
    no: string;
    title: string;
    en?: string;
    action?: string;
    onAction?: () => void;
}) {
    return (
        <View style={styles.sectionRule}>
            <View style={styles.sectionMark} />
            <View style={styles.sectionCopy}>
                <Text style={styles.sectionTitle}>{title}</Text>
                {en ? <Text style={styles.sectionEn}>{en}</Text> : null}
            </View>
            {action ? (
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={action}
                    onPress={onAction}
                    style={({ pressed }) => [
                        styles.sectionActionBtn,
                        pressed && PRESSED,
                    ]}>
                    <Text style={styles.sectionAction}>{action}</Text>
                </Pressable>
            ) : null}
        </View>
    );
}

export function MiniPlayer() {
    const insets = useSafeAreaInsets();
    const music = useCurrentMusic();
    const state = useMusicState();
    const progress = useProgress(1000);
    const playList = usePlayList();
    const paused = musicIsPaused(state);
    const trackIndex =
        playList.findIndex(
            item =>
                item.id === music?.id && item.platform === music?.platform,
        ) + 1;
    const percent =
        progress?.duration && progress.duration > 0
            ? Math.min(100, (100 * progress.position) / progress.duration)
            : 0;
    const coverRef = useRef<View>(null);

    if (!music) {
        return null;
    }

    const openPlayer = () => {
        if (Platform.OS === "android") {
            const node = coverRef.current;
            if (node) {
                node.measureInWindow((x, y, width, height) => {
                    setPlayerHeroOrigin({ x, y, width, height });
                    openPaperPlayer();
                });
                return;
            }
            openPaperPlayer();
            return;
        }
        navigationRef.navigate(ROUTE_PATH.MUSIC_DETAIL);
    };

    return (
        <View style={[styles.mini, { bottom: insets.bottom + 10 }]}>
            <View style={styles.miniBar}>
                <View
                    style={[styles.miniFill, { width: `${percent}%` }]}
                />
            </View>
            <Pressable
                accessibilityRole="button"
                accessibilityLabel="打开播放器"
                onPress={openPlayer}
                style={({ pressed }) => [
                    styles.miniMain,
                    pressed && PRESSED,
                ]}>
                <View
                    ref={coverRef}
                    collapsable={false}
                    style={styles.miniCover}>
                    <Cover uri={music.artwork} size={36} radius={2} />
                </View>
                <View style={styles.miniCopy}>
                    <Text numberOfLines={1} style={styles.miniTitle}>
                        {music.title}
                    </Text>
                    <Text numberOfLines={1} style={styles.miniSub}>
                        {music.artist
                            ? `${music.artist}${
                                trackIndex > 0
                                    ? ` · 第 ${trackIndex} 首`
                                    : ""
                            }`
                            : "正在播放"}
                    </Text>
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
                    styles.miniPlay,
                    pressed && PRESSED,
                ]}>
                <Icon
                    name={paused ? "play" : "pause"}
                    size={13}
                    color={R.cream}
                />
            </Pressable>
            <Pressable
                accessibilityRole="button"
                accessibilityLabel="播放队列"
                onPress={() => showPanel("PlayList")}
                style={({ pressed }) => [
                    styles.miniQueue,
                    pressed && PRESSED,
                ]}>
                <Icon
                    name="playlist"
                    size={15}
                    color="rgba(246,238,221,0.72)"
                />
                <Text style={styles.miniQueueCount}>
                    {playList.length || 11}
                </Text>
            </Pressable>
        </View>
    );
}

export function PaperSwitch({
    value,
    onValueChange,
}: {
    value: boolean;
    onValueChange: (value: boolean) => void;
}) {
    return (
        <Pressable
            accessibilityRole="switch"
            accessibilityState={{ checked: value }}
            onPress={() => onValueChange(!value)}
            style={[styles.switch, value && styles.switchOn]}>
            <View style={[styles.switchKnob, value && styles.switchKnobOn]} />
        </Pressable>
    );
}

export function ServiceRow({
    icon,
    title,
    sub,
    right,
    onPress,
    danger,
}: {
    icon?: IIconName;
    title: string;
    sub?: string;
    right?: string;
    onPress?: () => void;
    danger?: boolean;
}) {
    return (
        <Pressable
            accessibilityRole="button"
            accessibilityLabel={title}
            onPress={onPress}
            style={({ pressed }) => [
                styles.serviceRow,
                pressed && PRESSED,
            ]}>
            {icon ? (
                <Icon
                    name={icon}
                    size={14}
                    color={danger ? R.orange : R.text2}
                />
            ) : null}
            <View style={styles.serviceCopy}>
                <Text
                    style={[
                        styles.serviceTitle,
                        danger && { color: R.orange },
                    ]}>
                    {title}
                </Text>
                {sub ? (
                    <Text style={styles.serviceSub}>{sub}</Text>
                ) : null}
            </View>
            <Text style={styles.serviceRight}>{right ?? "›"}</Text>
        </Pressable>
    );
}

const styles = StyleSheet.create({
    screen: {
        flex: 1,
        backgroundColor: R.paper,
    },
    flex1: { flex: 1 },
    content: {
        paddingHorizontal: 18,
        paddingTop: 4,
    },
    vinyl: {
        position: "relative",
        backgroundColor: R.vinyl,
        alignItems: "center",
        justifyContent: "center",
        overflow: "hidden",
    },
    groove: {
        position: "absolute",
        borderWidth: StyleSheet.hairlineWidth,
        borderColor: "rgba(255,255,255,0.08)",
    },
    vinylLabel: {
        alignItems: "center",
        justifyContent: "center",
    },
    vinylLabelText: {
        color: R.orange,
        fontSize: 8,
        fontWeight: "800",
        letterSpacing: 1,
    },
    spindle: {
        position: "absolute",
        width: 4,
        height: 4,
        borderRadius: 2,
        backgroundColor: R.ink,
    },
    top: {
        minHeight: 46,
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
        paddingBottom: 6,
        borderBottomWidth: 1,
        borderBottomColor: R.lineStrong,
        marginBottom: 10,
    },
    back: {
        width: 30,
        height: 30,
        borderWidth: 1,
        borderColor: R.lineStrong,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: R.surface,
    },
    topCopy: { flex: 1, minWidth: 0 },
    topKicker: {
        color: R.orange,
        fontSize: 6,
        fontWeight: "800",
        letterSpacing: 1.3,
    },
    topTitle: {
        marginTop: 2,
        color: R.ink,
        fontFamily: "NotoSerifSC",
        fontSize: 18,
        fontWeight: "700",
        letterSpacing: -0.4,
    },
    topRight: {
        color: R.text3,
        fontSize: 6.5,
        fontFamily: "monospace",
        letterSpacing: 0.6,
    },
    sectionRule: {
        marginTop: 22,
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
    },
    sectionMark: {
        width: 8,
        height: 8,
        backgroundColor: R.orange,
    },
    sectionCopy: { flex: 1, flexDirection: "row", alignItems: "baseline", gap: 6 },
    sectionTitle: {
        color: R.ink,
        fontFamily: "NotoSerifSC",
        fontSize: 18,
        fontWeight: "700",
    },
    sectionEn: {
        color: R.text3,
        fontSize: 10,
    },
    sectionActionBtn: {
        height: 24,
        paddingHorizontal: 9,
        borderWidth: 1,
        borderColor: R.lineStrong,
        justifyContent: "center",
    },
    sectionAction: {
        color: R.text2,
        fontSize: 10,
    },
    mini: {
        position: "absolute",
        left: 12,
        right: 12,
        bottom: 12,
        height: 58,
        paddingHorizontal: 9,
        paddingTop: 2,
        flexDirection: "row",
        alignItems: "center",
        gap: 7,
        backgroundColor: "#1B1610",
        borderWidth: 1,
        borderColor: "#1B1610",
        borderRadius: 6,
        shadowColor: R.orange,
        shadowOffset: { width: 5, height: 5 },
        shadowOpacity: 0.85,
        shadowRadius: 0,
        elevation: 6,
    },
    miniMain: {
        flex: 1,
        minWidth: 0,
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
    },
    miniCopy: { flex: 1, minWidth: 0 },
    miniTitle: {
        color: "#F8F2E4",
        fontSize: 11.5,
        fontWeight: "600",
    },
    miniSub: {
        marginTop: 2,
        color: "rgba(246,238,221,0.62)",
        fontSize: 9,
    },
    miniPlay: {
        width: 32,
        height: 32,
        borderRadius: 16,
        backgroundColor: R.orange,
        alignItems: "center",
        justifyContent: "center",
    },
    miniQueue: {
        width: 30,
        alignItems: "center",
        justifyContent: "center",
        gap: 2,
    },
    miniQueueCount: {
        minWidth: 16,
        height: 13,
        paddingHorizontal: 3,
        borderRadius: 2,
        backgroundColor: R.paper,
        color: R.ink,
        fontSize: 7,
        fontWeight: "800",
        textAlign: "center",
        lineHeight: 13,
        overflow: "hidden",
    },
    miniCover: {
        width: 36,
        height: 36,
        borderRadius: 2,
        overflow: "hidden",
    },
    miniBar: {
        position: "absolute",
        left: 0,
        right: 0,
        top: 0,
        height: 2,
        backgroundColor: "rgba(246,238,221,0.18)",
    },
    miniFill: {
        height: "100%",
        backgroundColor: "#E0875C",
    },
    switch: {
        width: 36,
        height: 20,
        borderRadius: 10,
        borderWidth: 1,
        borderColor: "rgba(23,18,12,0.3)",
        backgroundColor: "rgba(23,18,12,0.1)",
        justifyContent: "center",
    },
    switchOn: {
        backgroundColor: R.orange,
        borderColor: R.orange,
    },
    switchKnob: {
        position: "absolute",
        left: 2,
        width: 14,
        height: 14,
        borderRadius: 7,
        backgroundColor: R.surface,
        borderWidth: 1,
        borderColor: "rgba(23,18,12,0.25)",
    },
    switchKnobOn: {
        left: 18,
        backgroundColor: R.paper,
        borderColor: "transparent",
    },
    serviceRow: {
        minHeight: 42,
        paddingHorizontal: 2,
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
        borderBottomWidth: StyleSheet.hairlineWidth,
        borderBottomColor: R.line,
    },
    serviceCopy: { flex: 1, minWidth: 0 },
    serviceTitle: {
        color: R.ink,
        fontSize: 10,
        fontWeight: "600",
    },
    serviceSub: {
        marginTop: 2,
        color: R.text3,
        fontSize: 8.5,
    },
    serviceRight: {
        color: R.text3,
        fontSize: 8.5,
    },
});