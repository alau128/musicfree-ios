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
import StatusBar from "@/components/base/statusBar";
import Icon, { IIconName } from "@/components/base/icon";
import FastImage from "@/components/base/fastImage";
import { ImgAsset } from "@/constants/assetsConst";
import { ROUTE_PATH, useNavigate } from "@/core/router";
import Theme from "@/core/theme";

export const C = {
    bg: "#F3EFE8",
    card: "#FFFFFF",
    card2: "#F7F1E7",
    ink: "#1C1C1E",
    muted: "#6E6E73",
    faint: "#8A8A8F",
    line: "rgba(28,28,30,0.08)",
    accent: "#F26D35",
    accentSoft: "rgba(242,109,53,0.12)",
    blue: "#5B7CFA",
    green: "#2E9E5B",
    jade: "#2E9E5B",
    jadeSoft: "rgba(46,158,91,0.12)",
    danger: "#E5484D",
    glass: "rgba(255,255,255,0.86)",
};

export const PRESSED = { opacity: 0.68 };

export function useIsCupertinoTheme() {
    const theme = Theme.useTheme();
    return theme.id === "cupertino-records";
}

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
    radius = 12,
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
                    backgroundColor: C.card2,
                },
                style,
            ]}
        />
    );
}

export function RoundButton({
    icon,
    size = 18,
    onPress,
    label,
    light,
    color,
    style,
}: {
    icon: IIconName;
    size?: number;
    onPress?: () => void;
    label?: string;
    light?: boolean;
    color?: string;
    style?: StyleProp<ViewStyle>;
}) {
    return (
        <Pressable
            accessibilityRole="button"
            accessibilityLabel={label ?? icon}
            onPress={onPress}
            style={({ pressed }) => [
                styles.roundBtn,
                light && styles.roundBtnLight,
                style,
                pressed && PRESSED,
            ]}>
            <Icon name={icon} size={size} color={color ?? C.ink} />
        </Pressable>
    );
}

export function Screen({
    children,
    tab,
    scroll = true,
    contentStyle,
    style,
}: {
    children: React.ReactNode;
    tab?: "home" | "ai" | "search" | "library" | "settings";
    scroll?: boolean;
    contentStyle?: StyleProp<ViewStyle>;
    style?: StyleProp<ViewStyle>;
}) {
    const insets = useSafeAreaInsets();

    return (
        <View style={[styles.screen, { paddingTop: insets.top + 12 }, style]}>
            <StatusBar barStyle="dark-content" backgroundColor={C.bg} />
            {scroll ? (
                <ScrollView
                    showsVerticalScrollIndicator={false}
                    contentContainerStyle={[
                        styles.content,
                        { paddingBottom: 126 + insets.bottom },
                        contentStyle,
                    ]}>
                    {children}
                </ScrollView>
            ) : (
                <View style={[styles.content, styles.flex1, contentStyle]}>
                    {children}
                </View>
            )}
            {tab ? <TabBar tab={tab} /> : null}
        </View>
    );
}

export function TabBar({ tab }: { tab: "home" | "ai" | "search" | "library" | "settings" }) {
    const insets = useSafeAreaInsets();
    const navigation = useNavigation<any>();

    const items: Array<{
        key: typeof tab;
        label: string;
        icon: IIconName;
        route: string;
        params?: any;
    }> = [
        {
            key: "home",
            label: "今天",
            icon: "home-outline",
            route: ROUTE_PATH.HOME,
        },
        {
            key: "ai",
            label: "AI",
            icon: "motion-play",
            route: ROUTE_PATH.AI_DAILY,
        },
        {
            key: "search",
            label: "搜索",
            icon: "magnifying-glass",
            route: ROUTE_PATH.SEARCH_PAGE,
        },
        {
            key: "library",
            label: "歌单",
            icon: "playlist",
            route: ROUTE_PATH.LIBRARY,
        },
        {
            key: "settings",
            label: "设置",
            icon: "cog-8-tooth",
            route: ROUTE_PATH.SETTING,
            params: { type: "root" },
        },
    ];

    return (
        <View style={[styles.tabbarWrap, { bottom: insets.bottom + 10 }]}>
            <View style={styles.tabbar}>
                {items.map(item => {
                    const active = item.key === tab;
                    return (
                        <Pressable
                            key={item.key}
                            accessibilityRole="button"
                            accessibilityState={{ selected: active }}
                            accessibilityLabel={item.label}
                            onPress={() => {
                                if (active) {
                                    return;
                                }
                                navigation.reset({
                                    index: 0,
                                    routes: [
                                        {
                                            name: item.route,
                                            params: item.params,
                                        },
                                    ],
                                });
                            }}
                            style={({ pressed }) => [
                                styles.tabItem,
                                pressed && PRESSED,
                            ]}>
                            <Icon
                                name={item.icon}
                                size={19}
                                color={active ? C.accent : C.faint}
                            />
                            <Text
                                style={[
                                    styles.tabLabel,
                                    active && styles.tabLabelActive,
                                ]}>
                                {item.label}
                            </Text>
                        </Pressable>
                    );
                })}
            </View>
        </View>
    );
}

export function Header({
    kicker,
    title,
    actionIcon,
    onAction,
    leading,
    onLeading,
    profile = false,
    showSearch,
    onSearch,
}: {
    kicker: string;
    title: string;
    actionIcon?: IIconName;
    onAction?: () => void;
    leading?: IIconName;
    onLeading?: () => void;
    profile?: boolean;
    showSearch?: boolean;
    onSearch?: () => void;
}) {
    const navigate = useNavigate();
    return (
        <View style={styles.header}>
            {profile ? (
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="打开设置"
                    onPress={() => navigate(ROUTE_PATH.SETTING, { type: "root" })}
                    style={({ pressed }) => [
                        styles.profile,
                        pressed && PRESSED,
                    ]}>
                    <Text style={styles.profileText}>AL</Text>
                </Pressable>
            ) : leading ? (
                <RoundButton
                    icon={leading}
                    onPress={onLeading}
                    style={styles.headerLeading}
                />
            ) : (
                <View style={styles.headerLeadingSpace} />
            )}
            <View style={styles.headerCopy}>
                <Text style={styles.kicker}>{kicker}</Text>
                <Text numberOfLines={1} style={styles.title}>
                    {title}
                </Text>
            </View>
            {showSearch ? (
                <RoundButton icon="magnifying-glass" onPress={onSearch} />
            ) : actionIcon ? (
                <RoundButton icon={actionIcon} onPress={onAction} />
            ) : null}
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

export function ShelfCard({
    uri,
    title,
    subtitle,
    onPress,
    width = 108,
}: {
    uri?: string | null;
    title: string;
    subtitle?: string;
    onPress?: () => void;
    width?: number;
}) {
    return (
        <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${title}${subtitle ? `，${subtitle}` : ""}`}
            onPress={onPress}
            style={({ pressed }) => [
                { width, marginRight: 14 },
                pressed && PRESSED,
            ]}>
            <Cover uri={uri} size={width} radius={16} />
            <Text numberOfLines={1} style={styles.shelfTitle}>
                {title}
            </Text>
            {subtitle ? (
                <Text numberOfLines={1} style={styles.shelfSub}>
                    {subtitle}
                </Text>
            ) : null}
        </Pressable>
    );
}

export function SongRow({
    item,
    onPress,
    reason,
    current,
    showPlay = true,
}: {
    item: IMusic.IMusicItem;
    onPress?: () => void;
    reason?: string;
    current?: boolean;
    showPlay?: boolean;
}) {
    return (
        <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${item.title}，${item.artist}`}
            onPress={onPress}
            style={({ pressed }) => [styles.songRow, pressed && PRESSED]}>
            <View style={styles.songCoverWrap}>
                <Cover uri={item.artwork} size={44} radius={11} />
                {current ? (
                    <View style={styles.songPlaying}>
                        <View style={styles.songPlayingBar} />
                        <View style={[styles.songPlayingBar, { height: 12 }]} />
                        <View style={[styles.songPlayingBar, { height: 6 }]} />
                    </View>
                ) : null}
            </View>
            <View style={styles.songCopy}>
                <Text numberOfLines={1} style={styles.songTitle}>
                    {item.title}
                </Text>
                <Text numberOfLines={1} style={styles.songArtist}>
                    {[item.artist, item.album].filter(Boolean).join(" · ")}
                </Text>
            </View>
            {reason ? (
                <View style={styles.reason}>
                    <Text numberOfLines={1} style={styles.reasonText}>
                        {reason}
                    </Text>
                </View>
            ) : null}
            {item.duration ? (
                <Text style={styles.duration}>
                    {formatDuration(item.duration)}
                </Text>
            ) : null}
            {showPlay ? (
                <Icon name="play" size={12} color={C.faint} />
            ) : null}
        </Pressable>
    );
}

const styles = StyleSheet.create({
    screen: {
        flex: 1,
        backgroundColor: C.bg,
    },
    flex1: {
        flex: 1,
    },
    content: {
        paddingHorizontal: 20,
        paddingTop: 12,
    },
    roundBtn: {
        width: 38,
        height: 38,
        borderRadius: 19,
        backgroundColor: C.card,
        alignItems: "center",
        justifyContent: "center",
        borderWidth: 1,
        borderColor: C.line,
    },
    roundBtnLight: {
        backgroundColor: C.glass,
    },
    header: {
        flexDirection: "row",
        alignItems: "center",
        marginTop: 8,
        marginBottom: 18,
        gap: 12,
    },
    headerLeading: {
        width: 38,
        height: 38,
    },
    headerLeadingSpace: {
        width: 0,
    },
    profile: {
        width: 42,
        height: 42,
        borderRadius: 21,
        backgroundColor: C.accentSoft,
        alignItems: "center",
        justifyContent: "center",
        borderWidth: 1,
        borderColor: "rgba(242,109,53,0.22)",
    },
    profileText: {
        color: C.accent,
        fontSize: 14,
        fontWeight: "800",
        letterSpacing: -0.6,
    },
    headerCopy: {
        flex: 1,
        minWidth: 0,
    },
    kicker: {
        color: C.accent,
        fontSize: 8.5,
        fontWeight: "600",
        letterSpacing: 1.4,
        textTransform: "uppercase",
    },
    title: {
        marginTop: 3,
        color: C.ink,
        fontSize: 32,
        lineHeight: 36,
        fontWeight: "700",
        letterSpacing: -1.4,
    },
    sectionHead: {
        marginTop: 22,
        marginBottom: 12,
        flexDirection: "row",
        alignItems: "baseline",
        justifyContent: "space-between",
    },
    sectionTitle: {
        color: C.ink,
        fontSize: 17,
        fontWeight: "700",
        letterSpacing: -0.5,
    },
    sectionAction: {
        color: C.accent,
        fontSize: 11,
        fontWeight: "600",
    },
    shelfTitle: {
        marginTop: 8,
        color: C.ink,
        fontSize: 11.5,
        fontWeight: "600",
    },
    shelfSub: {
        marginTop: 2,
        color: C.faint,
        fontSize: 9.5,
    },
    songRow: {
        flexDirection: "row",
        alignItems: "center",
        minHeight: 56,
        paddingVertical: 6,
    },
    songCoverWrap: {
        position: "relative",
    },
    songPlaying: {
        position: "absolute",
        left: 0,
        right: 0,
        bottom: 0,
        top: 0,
        borderRadius: 11,
        backgroundColor: "rgba(242,109,53,0.82)",
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 2,
    },
    songPlayingBar: {
        width: 2,
        height: 16,
        borderRadius: 1,
        backgroundColor: "#FFFFFF",
    },
    songCopy: {
        flex: 1,
        minWidth: 0,
        marginLeft: 11,
    },
    songTitle: {
        color: C.ink,
        fontSize: 12.5,
        fontWeight: "600",
    },
    songArtist: {
        marginTop: 3,
        color: C.faint,
        fontSize: 10,
    },
    reason: {
        maxWidth: 76,
        paddingHorizontal: 7,
        paddingVertical: 3,
        borderRadius: 7,
        backgroundColor: C.accentSoft,
        marginRight: 8,
    },
    reasonText: {
        color: C.accent,
        fontSize: 8.5,
        fontWeight: "600",
    },
    duration: {
        color: C.faint,
        fontSize: 9.5,
        marginRight: 8,
        fontVariant: ["tabular-nums"],
    },
    tabbarWrap: {
        position: "absolute",
        left: 16,
        right: 16,
        alignItems: "center",
    },
    tabbar: {
        width: "100%",
        height: 58,
        borderRadius: 25,
        backgroundColor: C.glass,
        borderWidth: 1,
        borderColor: C.line,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-around",
        shadowColor: "#6E5B45",
        shadowOpacity: 0.16,
        shadowRadius: 18,
        shadowOffset: { width: 0, height: 8 },
        elevation: 8,
    },
    tabItem: {
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
        gap: 3,
        height: "100%",
    },
    tabLabel: {
        color: C.faint,
        fontSize: 8,
        fontWeight: "600",
    },
    tabLabelActive: {
        color: C.accent,
    },
});