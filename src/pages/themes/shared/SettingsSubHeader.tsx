import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useNavigation } from "@react-navigation/native";
import Icon, { IIconName } from "@/components/base/icon";
import useColors from "@/hooks/useColors";
import Theme from "@/core/theme";
import { navigationRef } from "@/core/router/navigationRef";
import rpx from "@/utils/rpx";
import { variantOf } from "@/components/panels/base/panelChrome";

interface ISettingsSubHeaderProps {
    title: string;
    /** 覆盖默认 kicker 文案 */
    kicker?: string;
    /** 头部右侧操作按钮（如插件页的订阅/排序/卸载全部） */
    actions?: Array<{
        icon: IIconName;
        label: string;
        onPress?: () => void;
    }>;
}

const KICKERS: Record<string, string> = {
    cupertino: "SETTINGS · 本机",
    orbit: "SYSTEM · SETTINGS",
    cinema: "CONCIERGE · SETTINGS",
    paper: "FRONT DESK · SETTINGS",
};

/**
 * 设置子页的共享主题化头部。
 * 仅用于非 Mono 主题；Mono 继续使用原 AppBar。
 */
export default function SettingsSubHeader(props: ISettingsSubHeaderProps) {
    const { title, kicker, actions } = props;
    const theme = Theme.useTheme();
    const colors = useColors();
    const navigation = useNavigation<any>();
    const variant = variantOf(theme.id);

    const goBack = () => {
        if (navigation.canGoBack?.()) {
            navigation.goBack();
            return;
        }
        // 插件设置等嵌套 Stack 的首屏无法自身返回，回退到根导航
        if (navigationRef.isReady() && navigationRef.canGoBack()) {
            navigationRef.goBack();
        }
    };

    const backStyle = (() => {
        switch (variant) {
        case "cupertino":
            return [
                styles.cupertinoBack,
                {
                    backgroundColor: colors.surface,
                    shadowColor: colors.text,
                },
            ];
        case "orbit":
            return [styles.orbitBack, { borderColor: colors.divider }];
        case "cinema":
            return [
                styles.cinemaBack,
                { borderColor: colors.divider },
            ];
        case "paper":
            return [styles.paperBack, { borderColor: colors.divider }];
        default:
            return [styles.monoBack];
        }
    })();

    const titleStyle = (() => {
        switch (variant) {
        case "cupertino":
            return {
                fontSize: rpx(42),
                lineHeight: rpx(54),
                fontWeight: "700" as const,
                color: colors.text,
            };
        case "orbit":
            return {
                fontSize: rpx(36),
                lineHeight: rpx(48),
                fontFamily: "monospace",
                fontWeight: "700" as const,
                letterSpacing: 1.6,
                color: colors.text,
            };
        case "cinema":
        case "paper":
            return {
                fontSize: rpx(46),
                lineHeight: rpx(58),
                fontFamily: "NotoSerifSC",
                fontWeight: "600" as const,
                color: colors.text,
            };
        default:
            return {
                fontSize: rpx(38),
                lineHeight: rpx(50),
                fontWeight: "600" as const,
                color: colors.text,
            };
        }
    })();

    const kickerColor =
        variant === "cupertino" ? colors.textSecondary : colors.primary;

    return (
        <View style={styles.wrap}>
            <View style={styles.row}>
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="返回"
                    onPress={goBack}
                    style={({ pressed }) => [
                        ...backStyle,
                        pressed && styles.pressed,
                    ]}>
                    <Icon
                        name="arrow-left"
                        size={rpx(34)}
                        color={
                            variant === "orbit"
                                ? colors.textSecondary
                                : colors.text
                        }
                    />
                </Pressable>
                <View style={styles.headCopy}>
                    {KICKERS[variant] ? (
                        <Text
                            style={[
                                styles.kicker,
                                {
                                    color: kickerColor,
                                    fontFamily:
                                        variant === "cupertino"
                                            ? undefined
                                            : "monospace",
                                    letterSpacing:
                                        variant === "cupertino" ? 1.2 : 2.2,
                                },
                            ]}>
                            {kicker ?? KICKERS[variant]}
                        </Text>
                    ) : null}
                    <Text
                        numberOfLines={1}
                        style={titleStyle}>
                        {title}
                    </Text>
                </View>
                {actions?.length ? (
                    <View style={styles.actions}>
                        {actions.map(action => (
                            <Pressable
                                key={action.label}
                                accessibilityRole="button"
                                accessibilityLabel={action.label}
                                onPress={action.onPress}
                                hitSlop={4}
                                style={({ pressed }) => [
                                    styles.actionButton,
                                    variant === "cupertino"
                                        ? styles.cupertinoAction
                                        : styles.outlineAction,
                                    {
                                        backgroundColor:
                                            variant === "cupertino"
                                                ? colors.surface
                                                : "transparent",
                                        borderColor: colors.divider,
                                    },
                                    pressed && styles.pressed,
                                ]}>
                                <Icon
                                    name={action.icon}
                                    size={rpx(30)}
                                    color={colors.text}
                                />
                            </Pressable>
                        ))}
                    </View>
                ) : null}
            </View>
            {variant === "orbit" ? (
                <View style={styles.ruleRow}>
                    <View
                        style={[
                            styles.rule,
                            { backgroundColor: colors.primary },
                        ]}
                    />
                    <View
                        style={[
                            styles.ruleLine,
                            { backgroundColor: colors.divider },
                        ]}
                    />
                </View>
            ) : null}
            {variant === "cinema" ? (
                <View style={styles.ruleRow}>
                    <View
                        style={[
                            styles.led,
                            { backgroundColor: colors.primary },
                        ]}
                    />
                    <View
                        style={[
                            styles.ruleLine,
                            { backgroundColor: colors.divider },
                        ]}
                    />
                </View>
            ) : null}
            {variant === "paper" ? (
                <View style={styles.paperFoot}>
                    <View
                        style={[
                            styles.paperSquare,
                            { backgroundColor: colors.primary },
                        ]}
                    />
                    <View
                        style={[
                            styles.paperLine,
                            { borderColor: colors.divider },
                        ]}
                    />
                </View>
            ) : null}
            {variant === "cupertino" ? (
                <View
                    style={[
                        styles.cupertinoRule,
                        { backgroundColor: colors.divider },
                    ]}
                />
            ) : null}
        </View>
    );
}

const styles = StyleSheet.create({
    wrap: {
        paddingHorizontal: rpx(32),
        paddingTop: rpx(16),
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
        marginLeft: rpx(12),
    },
    actionButton: {
        width: rpx(64),
        height: rpx(64),
        alignItems: "center",
        justifyContent: "center",
        marginLeft: rpx(10),
    },
    cupertinoAction: {
        borderRadius: rpx(32),
    },
    outlineAction: {
        borderRadius: rpx(4),
        borderWidth: 1,
    },
    kicker: {
        fontSize: rpx(19),
        fontWeight: "600",
        includeFontPadding: false,
        marginBottom: rpx(2),
    },
    cupertinoBack: {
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
    cinemaBack: {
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
    ruleRow: {
        flexDirection: "row",
        alignItems: "center",
        marginTop: rpx(14),
    },
    rule: {
        width: rpx(48),
        height: rpx(2),
        marginRight: rpx(12),
    },
    led: {
        width: rpx(18),
        height: rpx(4),
        marginRight: rpx(12),
    },
    ruleLine: {
        flex: 1,
        height: 1,
    },
    paperFoot: {
        flexDirection: "row",
        alignItems: "center",
        marginTop: rpx(14),
        paddingBottom: rpx(10),
    },
    paperSquare: {
        width: rpx(14),
        height: rpx(14),
        marginRight: rpx(12),
    },
    paperLine: {
        flex: 1,
        borderTopWidth: 1,
        borderStyle: "dashed",
    },
    cupertinoRule: {
        height: 1,
        marginTop: rpx(14),
    },
    pressed: {
        opacity: 0.62,
    },
});