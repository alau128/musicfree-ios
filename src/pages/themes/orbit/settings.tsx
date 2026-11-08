import React, { useEffect, useRef } from "react";
import {
    Animated,
    Easing,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import DeviceInfo from "react-native-device-info";
import { useNavigation } from "@react-navigation/native";
import StatusBar from "@/components/base/statusBar";
import { getActiveModel, isModelInstalled, openModelSetup } from "@/core/model/modelManager";
import { formatModelBytes } from "@/core/model/modelCatalog";
import Icon from "@/components/base/icon";
import { useMusicHistory } from "@/core/musicHistory";
import { useSheetsBase } from "@/core/musicSheet";
import { ROUTE_PATH, useNavigate } from "@/core/router";
import { getLatestRecord } from "@/pages/aiDaily/aiDailyService";
import { Cover, O, PRESSED, SectionLabel } from "./components";

function MenuRow({
    icon,
    title,
    value,
    active,
    onPress,
}: {
    icon: any;
    title: string;
    value?: string;
    active?: boolean;
    onPress?: () => void;
}) {
    return (
        <Pressable
            accessibilityRole="button"
            accessibilityLabel={title}
            onPress={onPress}
            style={({ pressed }) => [
                styles.menuRow,
                active && styles.menuRowOn,
                pressed && PRESSED,
            ]}>
            <Icon
                name={icon}
                size={15}
                color={active ? O.accent2 : O.text2}
            />
            <Text
                style={[
                    styles.menuText,
                    active && styles.menuTextOn,
                ]}>
                {title}
            </Text>
            {value ? <Text style={styles.menuValue}>{value}</Text> : null}
        </Pressable>
    );
}

export default function OrbitSettings() {
    const insets = useSafeAreaInsets();
    const navigation = useNavigation<any>();
    const navigate = useNavigate();
    const history = useMusicHistory();
    const sheets = useSheetsBase();
    const latestRecord = getLatestRecord();
    const activeModel = getActiveModel();
    const modelInstalled = isModelInstalled();
    const modelTier = activeModel.id.split("-").pop()?.toUpperCase() ?? "";
    const totalMemory = DeviceInfo.getTotalMemorySync();
    const storagePercent =
        modelInstalled && totalMemory > 0
            ? Math.min(100, (activeModel.sizeBytes / totalMemory) * 100)
            : 0;
    const storageLabel = modelInstalled
        ? `${formatModelBytes(activeModel.sizeBytes)} / ${formatModelBytes(totalMemory)}`
        : "未安装";
    const playlistCount = sheets.filter(
        it => it.id !== "favorite" && !it.title?.startsWith("AI日推 "),
    ).length;
    const libraryCount = sheets.reduce(
        (total, sheet) => total + (sheet.worksNum ?? 0),
        0,
    );
    const slide = useRef(new Animated.Value(-360)).current;

    useEffect(() => {
        Animated.timing(slide, {
            toValue: 0,
            duration: 260,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
        }).start();
    }, [slide]);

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
        <View style={[styles.root, { paddingTop: insets.top }]}>
            <StatusBar barStyle="light-content" backgroundColor={O.bg} />
            <View style={styles.bg} pointerEvents="none">
                <View style={styles.bgRing1} />
                <View style={styles.bgRing2} />
                <View style={styles.bgOrb} />
            </View>

            <View style={styles.top}>
                <SectionLabel>SYSTEM · DRAWER</SectionLabel>
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="关闭"
                    onPress={close}
                    style={({ pressed }) => pressed && PRESSED}>
                    <Text style={styles.close}>关闭</Text>
                </Pressable>
            </View>

            <Pressable
                accessibilityRole="button"
                accessibilityLabel="关闭设置"
                onPress={close}
                style={styles.backdrop}
            />

            <Animated.View
                style={[
                    styles.drawer,
                    { transform: [{ translateX: slide }] },
                ]}>
                <ScrollView
                    showsVerticalScrollIndicator={false}
                    contentContainerStyle={[
                        styles.drawerContent,
                        { paddingBottom: insets.bottom + 16 },
                    ]}>
                    <View style={styles.profile}>
                        <View style={styles.avatar}>
                            <Text style={styles.avatarText}>AL</Text>
                        </View>
                        <View style={styles.profileCopy}>
                            <Text style={styles.profileName}>AL</Text>
                            <Text style={styles.profileSub}>
                                After Hours · 本机
                            </Text>
                        </View>
                        <Text style={styles.profileBadge}>0 流量</Text>
                    </View>

                    <View style={styles.menu}>
                        <MenuRow
                            icon="motion-play"
                            title="AI 日推"
                            value={latestRecord ? `${latestRecord.songCount}` : "0"}
                            onPress={() => navigate(ROUTE_PATH.AI_DAILY)}
                        />
                        <MenuRow
                            icon="playlist"
                            title="我的歌单"
                            value={`${playlistCount}`}
                            onPress={() =>
                                navigate(ROUTE_PATH.LIBRARY, {
                                    tab: "sheets",
                                })
                            }
                        />
                        <MenuRow
                            icon="musical-note"
                            title="音乐库"
                            value={`${libraryCount}`}
                            onPress={() =>
                                navigate(ROUTE_PATH.LIBRARY, {
                                    tab: "recent",
                                })
                            }
                        />
                        <MenuRow
                            icon="magnifying-glass"
                            title="搜索"
                            value="›"
                            onPress={() => navigate(ROUTE_PATH.SEARCH_PAGE)}
                        />
                        <MenuRow
                            icon="chat-bubble-oval-left-ellipsis"
                            title="AI 聊天"
                            value="LOCAL"
                            onPress={() => navigate(ROUTE_PATH.AI_CHAT)}
                        />
                    </View>

                    <View style={styles.system}>
                        <SectionLabel>系统设置</SectionLabel>
                        <Pressable
                            accessibilityRole="button"
                            accessibilityLabel="本地模型"
                            onPress={openModelSetup}
                            style={({ pressed }) => [
                                styles.settingRow,
                                pressed && PRESSED,
                            ]}>
                            <View style={styles.settingCopy}>
                                <Text style={styles.settingTitle}>本地模型</Text>
                                <Text style={styles.settingSub}>
                                    本机推理 · 0 流量
                                </Text>
                            </View>
                            <Text style={styles.settingValue}>管理</Text>
                        </Pressable>
                        <Pressable
                            accessibilityRole="button"
                            accessibilityLabel="外观"
                            onPress={() => openSetting("theme")}
                            style={({ pressed }) => [
                                styles.settingRow,
                                pressed && PRESSED,
                            ]}>
                            <View style={styles.settingCopy}>
                                <Text style={styles.settingTitle}>外观</Text>
                                <Text style={styles.settingSub}>
                                    After Hours · 夜间
                                </Text>
                            </View>
                            <Text style={styles.settingValue}>ORBIT</Text>
                        </Pressable>
                        <Pressable
                            accessibilityRole="button"
                            accessibilityLabel="备份"
                            onPress={() => openSetting("backup")}
                            style={({ pressed }) => [
                                styles.settingRow,
                                pressed && PRESSED,
                            ]}>
                            <View style={styles.settingCopy}>
                                <Text style={styles.settingTitle}>备份</Text>
                                <Text style={styles.settingSub}>
                                    本机 · 手动备份
                                </Text>
                            </View>
                            <Text style={styles.settingValue}>OK</Text>
                        </Pressable>
                    </View>

                    <View style={styles.storage}>
                        <View style={styles.storageHead}>
                            <SectionLabel>LOCAL MODEL</SectionLabel>
                            <Text style={styles.storageValue}>
                                {storageLabel}
                            </Text>
                        </View>
                        <View style={styles.storageBar}>
                            <View
                                style={[
                                    styles.storageFill,
                                    { width: `${storagePercent}%` },
                                ]}
                            />
                        </View>
                        <Text style={styles.storageHint}>
                            本机 AI · 0 流量 · 已授权
                        </Text>
                    </View>

                    <View style={styles.log}>
                        <SectionLabel>ORBIT LOG</SectionLabel>
                        <View style={styles.logRow}>
                            <Text style={styles.logTime}>MODEL</Text>
                            <Text style={styles.logTitle}>
                                {modelInstalled
                                    ? `Qwen2.5-3B · ${modelTier}`
                                    : "未安装"}
                            </Text>
                            <Text style={styles.logState}>
                                {modelInstalled ? "OK" : "—"}
                            </Text>
                        </View>
                        <View style={styles.logRow}>
                            <Text style={styles.logTime}>DAILY</Text>
                            <Text style={styles.logTitle}>今日日推</Text>
                            <Text style={styles.logState}>
                                {latestRecord
                                    ? `${latestRecord.songCount} 首`
                                    : "待生成"}
                            </Text>
                        </View>
                    </View>

                    <View style={styles.recent}>
                        <SectionLabel>RECENT COVERS</SectionLabel>
                        <View style={styles.recentCovers}>
                            {history.slice(0, 4).map((item, index) => (
                                <Cover
                                    key={`${item.platform}-${item.id}-${index}`}
                                    uri={item.artwork}
                                    size={34}
                                    radius={9}
                                />
                            ))}
                        </View>
                    </View>

                    <View style={styles.foot}>
                        <Text style={styles.footText}>
                            {`BUILD ${DeviceInfo.getVersion()}`}
                        </Text>
                        <Text style={styles.footText}>ORBIT · LOCAL</Text>
                    </View>
                </ScrollView>
            </Animated.View>
        </View>
    );
}

const styles = StyleSheet.create({
    root: {
        flex: 1,
        backgroundColor: O.bg,
    },
    bg: {
        ...StyleSheet.absoluteFillObject,
        overflow: "hidden",
    },
    bgRing1: {
        position: "absolute",
        right: -120,
        top: 60,
        width: 380,
        height: 380,
        borderRadius: 190,
        borderWidth: 1,
        borderColor: "rgba(255,90,95,0.14)",
    },
    bgRing2: {
        position: "absolute",
        right: -170,
        top: 10,
        width: 480,
        height: 480,
        borderRadius: 240,
        borderWidth: 1,
        borderColor: "rgba(191,90,242,0.10)",
    },
    bgOrb: {
        position: "absolute",
        right: 40,
        top: 150,
        width: 180,
        height: 180,
        borderRadius: 90,
        backgroundColor: "rgba(191,90,242,0.10)",
    },
    top: {
        height: 40,
        paddingHorizontal: 16,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
    },
    close: {
        color: O.accent2,
        fontSize: 9,
        fontWeight: "600",
    },
    backdrop: {
        ...StyleSheet.absoluteFillObject,
        top: 40,
    },
    drawer: {
        position: "absolute",
        left: 0,
        top: 42,
        bottom: 0,
        width: 326,
        backgroundColor: "rgba(14,14,19,0.88)",
        borderRightWidth: 1,
        borderRightColor: O.line,
        borderTopRightRadius: 26,
        borderBottomRightRadius: 26,
        shadowColor: O.accent,
        shadowOffset: { width: -8, height: 0 },
        shadowOpacity: 0.35,
        shadowRadius: 18,
        elevation: 20,
    },
    drawerContent: {
        paddingTop: 18,
        paddingHorizontal: 16,
    },
    profile: {
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
        paddingBottom: 14,
        borderBottomWidth: StyleSheet.hairlineWidth,
        borderBottomColor: O.line,
    },
    avatar: {
        width: 44,
        height: 44,
        borderRadius: 22,
        backgroundColor: "rgba(255,69,58,0.16)",
        borderWidth: 1,
        borderColor: "rgba(255,90,95,0.32)",
        alignItems: "center",
        justifyContent: "center",
    },
    avatarText: {
        color: O.accent2,
        fontSize: 14,
        fontWeight: "800",
    },
    profileCopy: {
        flex: 1,
    },
    profileName: {
        color: O.text,
        fontSize: 14,
        fontWeight: "700",
    },
    profileSub: {
        marginTop: 3,
        color: O.text3,
        fontSize: 8.5,
    },
    profileBadge: {
        paddingHorizontal: 7,
        paddingVertical: 3,
        borderRadius: 999,
        borderWidth: 1,
        borderColor: O.line,
        color: O.text3,
        fontSize: 6.5,
    },
    menu: {
        marginTop: 10,
    },
    menuRow: {
        height: 38,
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
        paddingHorizontal: 9,
        borderRadius: 11,
    },
    menuRowOn: {
        backgroundColor: "rgba(255,69,58,0.10)",
        borderWidth: 1,
        borderColor: "rgba(255,90,95,0.22)",
    },
    menuText: {
        flex: 1,
        color: O.text2,
        fontSize: 10,
    },
    menuTextOn: {
        color: O.text,
        fontWeight: "600",
    },
    menuValue: {
        color: O.text3,
        fontSize: 7.5,
        letterSpacing: 0.6,
    },
    system: {
        marginTop: 14,
        paddingTop: 12,
        borderTopWidth: StyleSheet.hairlineWidth,
        borderTopColor: O.line,
    },
    settingRow: {
        minHeight: 46,
        flexDirection: "row",
        alignItems: "center",
        paddingVertical: 6,
        borderBottomWidth: StyleSheet.hairlineWidth,
        borderBottomColor: "rgba(255,255,255,0.06)",
    },
    settingCopy: {
        flex: 1,
        minWidth: 0,
    },
    settingTitle: {
        color: O.text,
        fontSize: 9.5,
        fontWeight: "600",
    },
    settingSub: {
        marginTop: 2,
        color: O.text3,
        fontSize: 7.5,
    },
    settingValue: {
        color: O.accent2,
        fontSize: 7,
        fontWeight: "700",
        letterSpacing: 0.8,
    },
    switch: {
        width: 38,
        height: 22,
        borderRadius: 11,
        backgroundColor: "rgba(255,255,255,0.12)",
        padding: 2,
        justifyContent: "center",
    },
    switchOn: {
        backgroundColor: O.accent,
    },
    knob: {
        width: 18,
        height: 18,
        borderRadius: 9,
        backgroundColor: O.white,
    },
    knobOn: {
        transform: [{ translateX: 16 }],
    },
    storage: {
        marginTop: 14,
        paddingTop: 12,
        borderTopWidth: StyleSheet.hairlineWidth,
        borderTopColor: O.line,
    },
    storageHead: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
    },
    storageValue: {
        color: O.text2,
        fontSize: 7.5,
    },
    storageBar: {
        marginTop: 7,
        height: 4,
        borderRadius: 2,
        backgroundColor: "rgba(255,255,255,0.08)",
        overflow: "hidden",
    },
    storageFill: {
        height: "100%",
        borderRadius: 2,
        backgroundColor: O.accent,
    },
    storageHint: {
        marginTop: 7,
        color: O.text3,
        fontSize: 7,
    },
    log: {
        marginTop: 14,
        paddingTop: 12,
        borderTopWidth: StyleSheet.hairlineWidth,
        borderTopColor: O.line,
    },
    logRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
        paddingVertical: 5,
    },
    logTime: {
        color: O.accent2,
        fontSize: 7,
        fontFamily: "monospace",
    },
    logTitle: {
        flex: 1,
        color: O.text2,
        fontSize: 7.5,
        letterSpacing: 0.6,
    },
    logState: {
        color: O.text3,
        fontSize: 7,
    },
    recent: {
        marginTop: 14,
        paddingTop: 12,
        borderTopWidth: StyleSheet.hairlineWidth,
        borderTopColor: O.line,
    },
    recentCovers: {
        marginTop: 8,
        flexDirection: "row",
        gap: 6,
    },
    foot: {
        marginTop: 16,
        flexDirection: "row",
        justifyContent: "space-between",
    },
    footText: {
        color: O.text3,
        fontSize: 6.5,
        letterSpacing: 0.8,
    },
});