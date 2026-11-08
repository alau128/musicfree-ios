import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useNavigation } from "@react-navigation/native";
import Icon, { IIconName } from "@/components/base/icon";
import Config, { useAppConfig } from "@/core/appConfig";
import { getThemePreset } from "@/core/themePresets";
import { ROUTE_PATH, useNavigate } from "@/core/router";
import { openModelSetup } from "@/core/model/modelManager";
import { C, PRESSED, Header, Screen } from "./components";

function SettingsRow({
    icon,
    iconColor,
    iconBg,
    title,
    subtitle,
    value,
    onPress,
}: {
    icon?: IIconName;
    iconColor?: string;
    iconBg?: string;
    title: string;
    subtitle?: string;
    value?: string;
    onPress?: () => void;
}) {
    return (
        <Pressable
            accessibilityRole="button"
            accessibilityLabel={title}
            onPress={onPress}
            style={({ pressed }) => [
                styles.row,
                pressed && PRESSED,
            ]}>
            {icon ? (
                <View
                    style={[
                        styles.rowIcon,
                        { backgroundColor: iconBg ?? C.jadeSoft },
                    ]}>
                    <Icon
                        name={icon}
                        size={16}
                        color={iconColor ?? C.jade}
                    />
                </View>
            ) : null}
            <View style={styles.rowCopy}>
                <Text style={styles.rowTitle}>{title}</Text>
                {subtitle ? (
                    <Text numberOfLines={1} style={styles.rowSub}>
                        {subtitle}
                    </Text>
                ) : null}
            </View>
            <Text style={styles.rowValue}>{value ?? "›"}</Text>
        </Pressable>
    );
}

function SwitchPill({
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
            style={[
                styles.switchPill,
                value && styles.switchPillOn,
            ]}>
            <View
                style={[
                    styles.switchKnob,
                    value && styles.switchKnobOn,
                ]}
            />
        </Pressable>
    );
}

export default function CupertinoSettings() {
    const navigate = useNavigate();
    const navigation = useNavigation<any>();
    const themeId = useAppConfig("theme.selectedTheme") ?? "cupertino-records";
    const theme = getThemePreset(themeId);
    const celluarDownload =
        useAppConfig("basic.useCelluarNetworkDownload") ?? false;

    const close = () => {
        if (navigation.canGoBack?.()) {
            navigation.goBack();
        } else {
            navigate(ROUTE_PATH.HOME);
        }
    };

    const openSetting = (type: string) => {
        navigation.push(ROUTE_PATH.SETTING, { type });
    };

    return (
        <Screen tab="settings">
            <Header
                kicker="设置 · 本机"
                title="Settings"
                leading="arrow-left"
                onLeading={close}
                actionIcon="check-circle-outline"
                onAction={close}
            />

            <View style={styles.profile}>
                <View style={styles.profileAvatar}>
                    <Text style={styles.profileAvatarText}>AL</Text>
                </View>
                <View style={styles.profileCopy}>
                    <Text style={styles.profileName}>AL</Text>
                    <Text style={styles.profileSub}>
                        所有数据仅存储在本机
                    </Text>
                </View>
                <View style={styles.profileBadge}>
                    <View style={styles.profileDot} />
                    <Text style={styles.profileBadgeText}>0 流量</Text>
                </View>
            </View>

            <View style={styles.card}>
                <SettingsRow
                    icon="motion-play"
                    title="AI 与本地模型"
                    subtitle="本地推理 · 模型管理"
                    value="ON"
                    onPress={openModelSetup}
                />
                <SettingsRow
                    icon="strategy"
                    iconColor="#5B7CFA"
                    iconBg="rgba(91,124,250,0.10)"
                    title="外观"
                    subtitle={theme?.name ?? "Cupertino Records"}
                    onPress={() => openSetting("theme")}
                />
                <SettingsRow
                    icon="musical-note"
                    iconColor={C.jade}
                    iconBg={C.jadeSoft}
                    title="音频"
                    subtitle="本地播放 · 音质与倍速"
                    onPress={() => openSetting("basic")}
                />
                <SettingsRow
                    icon="folder-outline"
                    iconColor="#C78A2D"
                    iconBg="rgba(199,138,45,0.12)"
                    title="下载与存储"
                    subtitle="本地优先 · 0 流量"
                    onPress={() => openSetting("basic")}
                />
            </View>

            <View style={styles.card}>
                <View style={styles.row}>
                    <View style={styles.rowCopy}>
                        <Text style={styles.rowTitle}>移动网络下载</Text>
                        <Text style={styles.rowSub}>
                            关闭时仅 Wi-Fi 下载
                        </Text>
                    </View>
                    <SwitchPill
                        value={celluarDownload}
                        onValueChange={value =>
                            Config.setConfig(
                                "basic.useCelluarNetworkDownload",
                                value,
                            )
                        }
                    />
                </View>
            </View>

            <View style={styles.card}>
                <SettingsRow
                    icon="shield-keyhole-outline"
                    title="隐私与权限"
                    subtitle="本地优先 · 0 流量"
                    onPress={() => navigation.push(ROUTE_PATH.PERMISSIONS)}
                />
                <SettingsRow
                    icon="arrow-path"
                    iconColor="#5B7CFA"
                    iconBg="rgba(91,124,250,0.10)"
                    title="备份与恢复"
                    subtitle="歌单、设置、插件"
                    onPress={() => openSetting("backup")}
                />
                <SettingsRow
                    icon="javascript"
                    iconColor="#C78A2D"
                    iconBg="rgba(199,138,45,0.12)"
                    title="插件"
                    subtitle="音源插件 · 已启用"
                    onPress={() => openSetting("plugin")}
                />
            </View>

            <View style={styles.themeCard}>
                <View style={styles.themeTop}>
                    <View>
                        <Text style={styles.themeKicker}>当前主题</Text>
                        <Text style={styles.themeName}>
                            {theme?.name ?? "Cupertino Records"}
                        </Text>
                    </View>
                    <View style={styles.swatches}>
                        <View
                            style={[
                                styles.swatch,
                                { backgroundColor: "#F3EFE8" },
                            ]}
                        />
                        <View
                            style={[
                                styles.swatch,
                                { backgroundColor: "#F26D35" },
                            ]}
                        />
                        <View
                            style={[
                                styles.swatch,
                                { backgroundColor: "#1C1C1E" },
                            ]}
                        />
                        <View
                            style={[
                                styles.swatch,
                                { backgroundColor: "#FFFFFF" },
                            ]}
                        />
                    </View>
                </View>
                <Pressable
                    accessibilityRole="button"
                    onPress={() => openSetting("theme")}
                    style={({ pressed }) => [
                        styles.themeButton,
                        pressed && PRESSED,
                    ]}>
                    <Text style={styles.themeButtonText}>更换</Text>
                </Pressable>
            </View>

            <Text style={styles.footer}>本机 AI · 30 首/天 · 不上传</Text>
        </Screen>
    );
}

const styles = StyleSheet.create({
    profile: {
        flexDirection: "row",
        alignItems: "center",
        borderRadius: 22,
        backgroundColor: C.card,
        borderWidth: 1,
        borderColor: C.line,
        padding: 14,
        gap: 12,
    },
    profileAvatar: {
        width: 48,
        height: 48,
        borderRadius: 24,
        backgroundColor: C.accentSoft,
        alignItems: "center",
        justifyContent: "center",
        borderWidth: 1,
        borderColor: "rgba(242,109,53,0.24)",
    },
    profileAvatarText: {
        color: C.accent,
        fontSize: 16,
        fontWeight: "800",
        letterSpacing: -0.6,
    },
    profileCopy: {
        flex: 1,
    },
    profileName: {
        color: C.ink,
        fontSize: 15,
        fontWeight: "700",
    },
    profileSub: {
        marginTop: 3,
        color: C.faint,
        fontSize: 9.5,
    },
    profileBadge: {
        flexDirection: "row",
        alignItems: "center",
        gap: 5,
        height: 24,
        paddingHorizontal: 9,
        borderRadius: 12,
        backgroundColor: C.jadeSoft,
    },
    profileDot: {
        width: 5,
        height: 5,
        borderRadius: 3,
        backgroundColor: C.jade,
    },
    profileBadgeText: {
        color: C.jade,
        fontSize: 8,
        fontWeight: "700",
    },
    card: {
        marginTop: 12,
        borderRadius: 20,
        backgroundColor: C.card,
        borderWidth: 1,
        borderColor: C.line,
        overflow: "hidden",
    },
    row: {
        flexDirection: "row",
        alignItems: "center",
        paddingHorizontal: 14,
        paddingVertical: 12,
        minHeight: 56,
        gap: 11,
    },
    rowIcon: {
        width: 32,
        height: 32,
        borderRadius: 9,
        alignItems: "center",
        justifyContent: "center",
    },
    rowCopy: {
        flex: 1,
        minWidth: 0,
    },
    rowTitle: {
        color: C.ink,
        fontSize: 12.5,
        fontWeight: "600",
    },
    rowSub: {
        marginTop: 3,
        color: C.faint,
        fontSize: 9,
    },
    rowValue: {
        color: C.faint,
        fontSize: 11,
        fontWeight: "600",
    },
    switchPill: {
        width: 42,
        height: 25,
        borderRadius: 13,
        backgroundColor: "rgba(120,120,128,0.18)",
        padding: 2,
        justifyContent: "center",
    },
    switchPillOn: {
        backgroundColor: C.accent,
    },
    switchKnob: {
        width: 21,
        height: 21,
        borderRadius: 11,
        backgroundColor: "#FFFFFF",
        shadowColor: "#000",
        shadowOpacity: 0.15,
        shadowRadius: 2,
        shadowOffset: { width: 0, height: 1 },
    },
    switchKnobOn: {
        transform: [{ translateX: 17 }],
    },
    themeCard: {
        marginTop: 12,
        borderRadius: 20,
        backgroundColor: C.card,
        borderWidth: 1,
        borderColor: C.line,
        padding: 14,
    },
    themeTop: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
    },
    themeKicker: {
        color: C.faint,
        fontSize: 8,
        fontWeight: "700",
        letterSpacing: 1,
    },
    themeName: {
        marginTop: 4,
        color: C.ink,
        fontSize: 13,
        fontWeight: "700",
    },
    swatches: {
        flexDirection: "row",
        gap: 6,
    },
    swatch: {
        width: 16,
        height: 16,
        borderRadius: 8,
        borderWidth: 1,
        borderColor: C.line,
    },
    themeButton: {
        marginTop: 12,
        height: 34,
        borderRadius: 17,
        backgroundColor: C.card2,
        alignItems: "center",
        justifyContent: "center",
    },
    themeButtonText: {
        color: C.ink,
        fontSize: 10.5,
        fontWeight: "600",
    },
    footer: {
        marginTop: 20,
        textAlign: "center",
        color: C.faint,
        fontSize: 8,
        letterSpacing: 1.2,
    },
});