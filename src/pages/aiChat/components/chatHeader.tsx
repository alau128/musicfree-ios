import Icon from "@/components/base/icon";
import rpx from "@/utils/rpx";
import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useChatTheme } from "../chatTheme";

interface IChatHeaderProps {
    onBack: () => void;
    onSettings: () => void;
    onClear?: () => void;
    canClear: boolean;
    cloudEnabled: boolean;
}

export default function ChatHeader(props: IChatHeaderProps) {
    const { onBack, onSettings, onClear, canClear, cloudEnabled } = props;
    const { variant, scene, labels } = useChatTheme();
    const top = rpx(14);

    const actions = (
        <View style={styles.actions}>
            {canClear && onClear ? (
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="清空对话"
                    onPress={onClear}
                    style={({ pressed }) => [
                        actionStyle(variant, scene),
                        pressed && styles.pressed,
                    ]}>
                    <Icon
                        name="trash-outline"
                        size={rpx(34)}
                        color={scene.text2}
                    />
                </Pressable>
            ) : null}
            <Pressable
                accessibilityRole="button"
                accessibilityLabel="AI 设置"
                onPress={onSettings}
                style={({ pressed }) => [
                    actionStyle(variant, scene),
                    pressed && styles.pressed,
                ]}>
                <Icon
                    name="cog-8-tooth"
                    size={rpx(34)}
                    color={
                        variant === "orbit" || variant === "cinema"
                            ? scene.lime
                            : scene.text2
                    }
                />
                {cloudEnabled ? (
                    <View
                        style={[
                            styles.cloudDot,
                            { backgroundColor: scene.lime },
                        ]}
                    />
                ) : null}
            </Pressable>
        </View>
    );

    if (variant === "cupertino") {
        return (
            <View style={[styles.wrap, { paddingTop: top, backgroundColor: scene.bg }]}>
                <View style={styles.row}>
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="返回"
                        onPress={onBack}
                        style={({ pressed }) => [
                            styles.cupertinoCircle,
                            {
                                backgroundColor: scene.surface,
                                shadowColor: scene.text,
                            },
                            pressed && styles.pressed,
                        ]}>
                        <Icon
                            name="arrow-left"
                            size={rpx(34)}
                            color={scene.text}
                        />
                    </Pressable>
                    <View style={styles.headCopy}>
                        <Text style={[styles.kicker, { color: scene.text3 }]}>
                            {labels.kicker}
                        </Text>
                        <Text
                            style={[
                                styles.title,
                                { color: scene.text, fontWeight: "700" },
                            ]}>
                            {labels.title}
                        </Text>
                    </View>
                    {actions}
                </View>
                <View style={styles.subRow}>
                    <View
                        style={[
                            styles.signalDot,
                            { backgroundColor: scene.ai },
                        ]}
                    />
                    <Text style={[styles.subtitle, { color: scene.text2 }]}>
                        {labels.subtitle}
                        {cloudEnabled ? " · 云端已开" : ""}
                    </Text>
                </View>
            </View>
        );
    }

    if (variant === "orbit") {
        return (
            <View style={[styles.wrap, { paddingTop: top, backgroundColor: scene.bg }]}>
                <View style={styles.row}>
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="返回"
                        onPress={onBack}
                        style={({ pressed }) => [
                            styles.orbitBack,
                            { borderColor: scene.line },
                            pressed && styles.pressed,
                        ]}>
                        <Icon
                            name="arrow-left"
                            size={rpx(32)}
                            color={scene.text2}
                        />
                    </Pressable>
                    <View style={styles.headCopy}>
                        <Text
                            style={[
                                styles.kickerMono,
                                { color: scene.lime },
                            ]}>
                            {labels.kicker}
                        </Text>
                        <Text
                            style={[
                                styles.title,
                                styles.titleMono,
                                { color: scene.text },
                            ]}>
                            {labels.title}
                        </Text>
                    </View>
                    {actions}
                </View>
                <View style={styles.orbitRuleRow}>
                    <View
                        style={[styles.orbitRule, { backgroundColor: scene.lime }]}
                    />
                    <Text
                        style={[
                            styles.subtitleMono,
                            { color: scene.text3 },
                        ]}>
                        {labels.subtitle}
                        {cloudEnabled ? " · CLOUD ON" : ""}
                    </Text>
                </View>
            </View>
        );
    }

    if (variant === "cinema") {
        return (
            <View style={[styles.wrap, { paddingTop: top, backgroundColor: scene.bg }]}>
                <View style={styles.row}>
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="返回"
                        onPress={onBack}
                        style={({ pressed }) => [
                            styles.cinemaCircle,
                            { borderColor: scene.lineStrong },
                            pressed && styles.pressed,
                        ]}>
                        <Icon
                            name="arrow-left"
                            size={rpx(32)}
                            color={scene.text}
                        />
                    </Pressable>
                    <View style={styles.headCopy}>
                        <Text
                            style={[
                                styles.kickerMono,
                                { color: scene.lime },
                            ]}>
                            {labels.kicker}
                        </Text>
                        <Text
                            style={[
                                styles.titleSerif,
                                { color: scene.text },
                            ]}>
                            {labels.title}
                        </Text>
                    </View>
                    {actions}
                </View>
                <View style={styles.cinemaFoot}>
                    <View
                        style={[
                            styles.cinemaLed,
                            { backgroundColor: scene.lime },
                        ]}
                    />
                    <Text style={[styles.subtitle, { color: scene.text2 }]}>
                        {labels.subtitle}
                        {cloudEnabled ? " · 云端已开" : ""}
                    </Text>
                    <View
                        style={[
                            styles.cinemaLine,
                            { backgroundColor: scene.limeLine },
                        ]}
                    />
                </View>
            </View>
        );
    }

    if (variant === "paper") {
        return (
            <View style={[styles.wrap, { paddingTop: top, backgroundColor: scene.bg }]}>
                <View style={styles.row}>
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="返回"
                        onPress={onBack}
                        style={({ pressed }) => [
                            styles.paperBack,
                            { borderColor: scene.lineStrong },
                            pressed && styles.pressed,
                        ]}>
                        <Icon
                            name="arrow-left"
                            size={rpx(32)}
                            color={scene.text}
                        />
                    </Pressable>
                    <View style={styles.headCopy}>
                        <Text
                            style={[
                                styles.kickerMono,
                                { color: scene.lime },
                            ]}>
                            {labels.kicker}
                        </Text>
                        <Text
                            style={[
                                styles.titleSerif,
                                { color: scene.text },
                            ]}>
                            {labels.title}
                        </Text>
                    </View>
                    {actions}
                </View>
                <View style={styles.paperFoot}>
                    <View
                        style={[
                            styles.paperSquare,
                            { backgroundColor: scene.lime },
                        ]}
                    />
                    <Text style={[styles.subtitle, { color: scene.text2 }]}>
                        {labels.subtitle}
                        {cloudEnabled ? " · 云端已开" : ""}
                    </Text>
                </View>
            </View>
        );
    }

    if (variant === "disc" || variant === "pod") {
        const isDisc = variant === "disc";
        return (
            <View
                style={[
                    styles.wrap,
                    { paddingTop: top, backgroundColor: scene.bg },
                ]}>
                <View style={styles.row}>
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="返回"
                        onPress={onBack}
                        style={({ pressed }) => [
                            isDisc ? styles.discBack : styles.podBack,
                            pressed && styles.pressed,
                        ]}>
                        <Icon
                            name="arrow-left"
                            size={rpx(32)}
                            color={isDisc ? "#141C21" : "#F2F4F8"}
                        />
                    </Pressable>
                    <View style={styles.headCopy}>
                        <Text
                            style={[
                                styles.kickerMono,
                                { color: isDisc ? "#1F7A96" : "#245BD0" },
                            ]}>
                            {labels.kicker}
                        </Text>
                        <Text
                            style={[
                                styles.title,
                                { color: scene.text },
                            ]}>
                            {labels.title}
                        </Text>
                    </View>
                    {actions}
                </View>
                <Text
                    style={[
                        styles.subtitle,
                        { color: scene.text2, marginTop: rpx(8) },
                    ]}>
                    {labels.subtitle}
                    {cloudEnabled ? " · 云端已开" : ""}
                </Text>
            </View>
        );
    }

    return (
        <View style={[styles.wrap, { paddingTop: top, backgroundColor: scene.bg }]}>
            <View style={styles.row}>
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="返回"
                    onPress={onBack}
                    style={({ pressed }) => [
                        styles.monoBack,
                        pressed && styles.pressed,
                    ]}>
                    <Icon
                        name="arrow-left"
                        size={rpx(36)}
                        color={scene.text}
                    />
                </Pressable>
                <Text
                    style={[
                        styles.title,
                        styles.monoTitle,
                        { color: scene.text },
                    ]}>
                    {labels.title}
                </Text>
                {actions}
            </View>
        </View>
    );
}

function actionStyle(
    variant: ReturnType<typeof useChatTheme>["variant"],
    scene: ReturnType<typeof useChatTheme>["scene"],
) {
    if (variant === "cupertino") {
        return [
            styles.cupertinoCircle,
            { backgroundColor: scene.surface, shadowColor: scene.text },
        ] as const;
    }
    if (variant === "orbit") {
        return [styles.orbitBack, { borderColor: scene.line }] as const;
    }
    if (variant === "cinema") {
        return [styles.cinemaCircle, { borderColor: scene.lineStrong }] as const;
    }
    if (variant === "paper") {
        return [styles.paperBack, { borderColor: scene.lineStrong }] as const;
    }
    return styles.monoBack;
}

const styles = StyleSheet.create({
    wrap: {
        paddingHorizontal: rpx(32),
        paddingBottom: rpx(18),
    },
    row: {
        flexDirection: "row",
        alignItems: "center",
    },
    headCopy: {
        flex: 1,
        marginLeft: rpx(20),
    },
    actions: {
        flexDirection: "row",
        alignItems: "center",
    },
    kicker: {
        fontSize: rpx(19),
        fontWeight: "600",
        letterSpacing: 1.4,
        includeFontPadding: false,
    },
    kickerMono: {
        fontSize: rpx(18),
        fontFamily: "monospace",
        fontWeight: "700",
        letterSpacing: 2.2,
        includeFontPadding: false,
    },
    title: {
        fontSize: rpx(46),
        lineHeight: rpx(58),
        includeFontPadding: false,
    },
    titleMono: {
        fontFamily: "monospace",
        letterSpacing: 1.4,
    },
    titleSerif: {
        fontSize: rpx(50),
        lineHeight: rpx(62),
        fontFamily: "NotoSerifSC",
        fontWeight: "600",
        includeFontPadding: false,
    },
    subtitle: {
        fontSize: rpx(21),
        includeFontPadding: false,
    },
    subtitleMono: {
        fontSize: rpx(18),
        fontFamily: "monospace",
        letterSpacing: 1.2,
        includeFontPadding: false,
    },
    subRow: {
        flexDirection: "row",
        alignItems: "center",
        marginTop: rpx(10),
    },
    signalDot: {
        width: rpx(10),
        height: rpx(10),
        borderRadius: rpx(5),
        marginRight: rpx(10),
    },
    cupertinoCircle: {
        width: rpx(84),
        height: rpx(84),
        borderRadius: rpx(42),
        alignItems: "center",
        justifyContent: "center",
        shadowOpacity: 0.08,
        shadowRadius: rpx(12),
        shadowOffset: { width: 0, height: rpx(4) },
        elevation: 2,
    },
    orbitBack: {
        width: rpx(80),
        height: rpx(80),
        borderRadius: rpx(4),
        borderWidth: 1,
        alignItems: "center",
        justifyContent: "center",
    },
    cinemaCircle: {
        width: rpx(80),
        height: rpx(80),
        borderRadius: rpx(40),
        borderWidth: 1,
        backgroundColor: "rgba(255,255,255,0.04)",
        alignItems: "center",
        justifyContent: "center",
    },
    paperBack: {
        width: rpx(80),
        height: rpx(80),
        borderRadius: rpx(2),
        borderWidth: 1,
        alignItems: "center",
        justifyContent: "center",
    },
    monoBack: {
        width: rpx(80),
        height: rpx(80),
        alignItems: "center",
        justifyContent: "center",
    },
    monoTitle: {
        flex: 1,
        textAlign: "center",
        fontWeight: "600",
    },
    orbitRuleRow: {
        flexDirection: "row",
        alignItems: "center",
        marginTop: rpx(12),
    },
    orbitRule: {
        width: rpx(48),
        height: rpx(2),
        marginRight: rpx(12),
    },
    cinemaFoot: {
        flexDirection: "row",
        alignItems: "center",
        marginTop: rpx(12),
    },
    cinemaLed: {
        width: rpx(18),
        height: rpx(4),
        marginRight: rpx(12),
    },
    cinemaLine: {
        flex: 1,
        height: 1,
        marginLeft: rpx(18),
    },
    paperFoot: {
        flexDirection: "row",
        alignItems: "center",
        marginTop: rpx(12),
        paddingBottom: rpx(12),
        borderBottomWidth: 1,
        borderStyle: "dashed",
        borderBottomColor: "rgba(25,19,9,0.18)",
    },
    paperSquare: {
        width: rpx(14),
        height: rpx(14),
        marginRight: rpx(12),
    },
    cloudDot: {
        position: "absolute",
        top: rpx(16),
        right: rpx(16),
        width: rpx(12),
        height: rpx(12),
        borderRadius: rpx(6),
    },
    pressed: {
        opacity: 0.62,
    },
    discBack: {
        height: rpx(70),
        paddingHorizontal: rpx(24),
        borderRadius: rpx(10),
        backgroundColor: "#DFE4E6",
        alignItems: "center",
        justifyContent: "center",
    },
    podBack: {
        height: rpx(70),
        paddingHorizontal: rpx(24),
        borderRadius: rpx(18),
        backgroundColor: "#262B33",
        alignItems: "center",
        justifyContent: "center",
    },
});