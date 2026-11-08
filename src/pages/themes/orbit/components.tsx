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
import Svg, {
    Defs,
    RadialGradient as SvgRadialGradient,
    Rect,
    Stop,
} from "react-native-svg";
import StatusBar from "@/components/base/statusBar";
import Icon, { IIconName } from "@/components/base/icon";
import FastImage from "@/components/base/fastImage";
import { ImgAsset } from "@/constants/assetsConst";
import { ROUTE_PATH, useNavigate } from "@/core/router";

export const O = {
    bg: "#08080C",
    panel: "rgba(255,255,255,0.045)",
    panelStrong: "rgba(24,22,30,0.66)",
    glass: "rgba(255,255,255,0.06)",
    line: "rgba(255,255,255,0.10)",
    lineStrong: "rgba(255,255,255,0.16)",
    text: "#F5F5F7",
    text2: "#A1A1A6",
    text3: "#6E6E73",
    accent: "#FF453A",
    accent2: "#FF8A84",
    violet: "#BF5AF2",
    ai: "#B7A6FF",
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
                    backgroundColor: "#17171C",
                },
                style,
            ]}
        />
    );
}

export function OrbitBack({
    onPress,
    icon = "arrow-left",
}: {
    onPress?: () => void;
    icon?: IIconName;
}) {
    return (
        <Pressable
            accessibilityRole="button"
            accessibilityLabel="返回"
            onPress={onPress}
            style={({ pressed }) => [
                styles.back,
                pressed && PRESSED,
            ]}>
            <Icon name={icon} size={15} color={O.text} />
        </Pressable>
    );
}

export function GlassButton({
    icon,
    onPress,
    label,
}: {
    icon: IIconName;
    onPress?: () => void;
    label?: string;
}) {
    return (
        <Pressable
            accessibilityRole="button"
            accessibilityLabel={label ?? icon}
            onPress={onPress}
            style={({ pressed }) => [
                styles.glassBtn,
                pressed && PRESSED,
            ]}>
            <Icon name={icon} size={15} color={O.text} />
        </Pressable>
    );
}

export function OrbitHeader({
    kicker,
    title,
    onBack,
    right,
}: {
    kicker: string;
    title: string;
    onBack?: () => void;
    right?: React.ReactNode;
}) {
    const navigation = useNavigation<any>();
    return (
        <View style={styles.header}>
            <OrbitBack onPress={onBack ?? (() => navigation.goBack())} />
            <View style={styles.headerCopy}>
                <Text style={styles.headerKicker}>{kicker}</Text>
                <Text style={styles.headerTitle}>{title}</Text>
            </View>
            <View style={styles.headerRight}>{right}</View>
        </View>
    );
}

export function SectionLabel({ children }: { children: React.ReactNode }) {
    return <Text style={styles.sectionLabel}>{children}</Text>;
}

export function OrbitAtmosphere() {
    return (
        <Svg
            pointerEvents="none"
            style={StyleSheet.absoluteFill}
            width="100%"
            height="100%">
            <Defs>
                <SvgRadialGradient
                    id="orbitPurpleGlow"
                    cx="88%"
                    cy="-8%"
                    rx="70%"
                    ry="62%">
                    <Stop
                        offset="0"
                        stopColor="#BF5AF2"
                        stopOpacity="0.20"
                    />
                    <Stop
                        offset="1"
                        stopColor="#BF5AF2"
                        stopOpacity="0"
                    />
                </SvgRadialGradient>
                <SvgRadialGradient
                    id="orbitRedGlow"
                    cx="6%"
                    cy="30%"
                    rx="62%"
                    ry="55%">
                    <Stop
                        offset="0"
                        stopColor="#FF453A"
                        stopOpacity="0.12"
                    />
                    <Stop
                        offset="1"
                        stopColor="#FF453A"
                        stopOpacity="0"
                    />
                </SvgRadialGradient>
            </Defs>
            <Rect
                width="100%"
                height="100%"
                fill="url(#orbitPurpleGlow)"
            />
            <Rect
                width="100%"
                height="100%"
                fill="url(#orbitRedGlow)"
            />
        </Svg>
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
        <View style={[styles.screen, { paddingTop: insets.top + 4 }, style]}>
            <StatusBar barStyle="light-content" backgroundColor={O.bg} />
            <OrbitAtmosphere />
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
                <View
                    style={[
                        styles.content,
                        styles.flex1,
                        contentStyle,
                    ]}>
                    {children}
                </View>
            )}
        </View>
    );
}

export function SequenceRow({
    index,
    title,
    subtitle,
    artwork,
    duration,
    active,
    onPress,
}: {
    index: string;
    title: string;
    subtitle?: string;
    artwork?: string | null;
    duration?: number;
    active?: boolean;
    onPress?: () => void;
}) {
    return (
        <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${index} ${title}`}
            onPress={onPress}
            style={({ pressed }) => [
                styles.sequenceRow,
                active && styles.sequenceRowOn,
                pressed && PRESSED,
            ]}>
            <Text style={[styles.seqIndex, active && styles.seqIndexOn]}>
                {index}
            </Text>
            <Cover uri={artwork} size={32} radius={8} />
            <View style={styles.seqCopy}>
                <Text
                    numberOfLines={1}
                    style={[styles.seqTitle, active && styles.seqTitleOn]}>
                    {title}
                </Text>
                {subtitle ? (
                    <Text numberOfLines={1} style={styles.seqSub}>
                        {subtitle}
                    </Text>
                ) : null}
            </View>
            <Text style={styles.seqTime}>{formatDuration(duration)}</Text>
        </Pressable>
    );
}

export function useGoHome() {
    const navigate = useNavigate();
    const navigation = useNavigation<any>();
    return () => {
        if (navigation.canGoBack?.()) {
            navigation.goBack();
        } else {
            navigate(ROUTE_PATH.HOME);
        }
    };
}

const styles = StyleSheet.create({
    screen: {
        flex: 1,
        backgroundColor: O.bg,
    },
    flex1: {
        flex: 1,
    },
    content: {
        paddingHorizontal: 16,
        paddingTop: 2,
    },
    back: {
        width: 32,
        height: 32,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: O.lineStrong,
        backgroundColor: O.glass,
        alignItems: "center",
        justifyContent: "center",
    },
    glassBtn: {
        width: 32,
        height: 32,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: O.lineStrong,
        backgroundColor: O.glass,
        alignItems: "center",
        justifyContent: "center",
    },
    header: {
        height: 42,
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
        marginBottom: 4,
    },
    headerCopy: {
        flex: 1,
        alignItems: "center",
        minWidth: 0,
    },
    headerKicker: {
        color: O.accent2,
        fontSize: 6.5,
        fontWeight: "800",
        letterSpacing: 1.3,
    },
    headerTitle: {
        marginTop: 3,
        color: O.text2,
        fontSize: 10,
        fontWeight: "600",
    },
    headerRight: {
        minWidth: 32,
        alignItems: "flex-end",
    },
    sectionLabel: {
        color: O.text3,
        fontSize: 6.5,
        fontWeight: "800",
        letterSpacing: 1.2,
    },
    sequenceRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: 7,
        paddingVertical: 5,
        paddingHorizontal: 4,
        borderRadius: 8,
    },
    sequenceRowOn: {
        backgroundColor: "rgba(255,69,58,0.08)",
    },
    seqIndex: {
        width: 14,
        color: O.accent2,
        fontSize: 7,
        fontFamily: "monospace",
        fontWeight: "700",
    },
    seqIndexOn: {
        color: O.white,
    },
    seqCopy: {
        flex: 1,
        minWidth: 0,
    },
    seqTitle: {
        color: O.text,
        fontSize: 8.5,
        fontWeight: "600",
    },
    seqTitleOn: {
        color: O.accent2,
    },
    seqSub: {
        marginTop: 1,
        color: O.text3,
        fontSize: 7,
    },
    seqTime: {
        color: O.text3,
        fontSize: 7,
        fontVariant: ["tabular-nums"],
    },
});