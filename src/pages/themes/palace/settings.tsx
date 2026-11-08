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
import { getLatestRecord } from "@/pages/aiDaily/aiDailyService";
import { ROUTE_PATH, useNavigate } from "@/core/router";
import PersistStatus from "@/utils/persistStatus";
import { openPlayRatePanel } from "@/pages/themes/shared/player/playerActions";
import { Marquee, P, PRESSED } from "./components";

function MenuRow({
    label,
    active,
    onPress,
}: {
    label: string;
    active?: boolean;
    onPress?: () => void;
}) {
    return (
        <Pressable
            accessibilityRole="button"
            accessibilityLabel={label}
            onPress={onPress}
            style={({ pressed }) => [
                styles.menuRow,
                active && styles.menuRowOn,
                pressed && PRESSED,
            ]}>
            <Text
                style={[
                    styles.menuText,
                    active && styles.menuTextOn,
                ]}>
                {label}
            </Text>
        </Pressable>
    );
}

export default function PalaceSettings() {
    const insets = useSafeAreaInsets();
    const navigation = useNavigation<any>();
    const navigate = useNavigate();
    const rate = PersistStatus.useValue("music.rate", 100);
    const latestRecord = getLatestRecord();
    const activeModel = getActiveModel();
    const modelInstalled = isModelInstalled();
    const modelTier = activeModel.id.split("-").pop()?.toUpperCase() ?? "";
    const totalMemory = DeviceInfo.getTotalMemorySync();
    const storagePercent =
        modelInstalled && totalMemory > 0
            ? Math.min(100, (activeModel.sizeBytes / totalMemory) * 100)
            : 0;
    const modelLabel = modelInstalled
        ? `Qwen2.5-3B · ${modelTier}`
        : "未安装";
    const logRows = [
        ["MODEL", modelLabel, modelInstalled ? "OK" : "—"],
        [
            "DAILY",
            latestRecord
                ? `今日日推 · ${latestRecord.songCount} 首`
                : "今日日推 · 待生成",
            latestRecord ? "OK" : "—",
        ],
    ] as const;
    const slide = useRef(new Animated.Value(340)).current;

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
            <StatusBar barStyle="light-content" backgroundColor={P.deep} />
            <Marquee
                kicker="AL 影院"
                title="服务台"
                right="本机 · 0 流量"
            />

            <View style={styles.officeBg} pointerEvents="none">
                <View style={styles.officeLight} />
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
                    <View style={styles.handle} />
                    <View style={styles.profile}>
                        <View style={styles.avatar}>
                            <Text style={styles.avatarText}>AL</Text>
                        </View>
                        <View style={styles.profileCopy}>
                            <Text style={styles.profileName}>AL</Text>
                            <Text style={styles.profileSub}>
                                AL Cinema · 本机
                            </Text>
                        </View>
                        <Text style={styles.profileOn}>全景声</Text>
                    </View>

                    <View style={styles.menu}>
                        {[
                            ["日推", () => navigate(ROUTE_PATH.AI_DAILY)],
                            ["资料库", () => navigate(ROUTE_PATH.LIBRARY)],
                            ["搜索", () => navigate(ROUTE_PATH.SEARCH_PAGE)],
                            ["AI 聊天", () => navigate(ROUTE_PATH.AI_CHAT)],
                        ].map(([label, action]) => (
                            <MenuRow
                                key={label as string}
                                label={label as string}
                                onPress={action as () => void}
                            />
                        ))}
                    </View>

                    <View style={styles.section}>
                        <Text style={styles.sectionLabel}>
                            系统设置
                        </Text>
                        <Pressable
                            accessibilityRole="button"
                            accessibilityLabel="播放倍速"
                            onPress={() => openPlayRatePanel()}
                            style={({ pressed }) => [
                                styles.row,
                                pressed && PRESSED,
                            ]}>
                            <View style={styles.rowCopy}>
                                <Text style={styles.rowTitle}>播放倍速</Text>
                                <Text style={styles.rowSub}>
                                    4K 激光 · 24 FPS
                                </Text>
                            </View>
                            <Text style={styles.rowKey}>
                                {(Number(rate) / 100).toFixed(1)}×
                            </Text>
                        </Pressable>
                        <Pressable
                            accessibilityRole="button"
                            accessibilityLabel="外观"
                            onPress={() => openSetting("theme")}
                            style={({ pressed }) => [
                                styles.row,
                                pressed && PRESSED,
                            ]}>
                            <View style={styles.rowCopy}>
                                <Text style={styles.rowTitle}>外观</Text>
                                <Text style={styles.rowSub}>
                                    AL Cinema · 深色
                                </Text>
                            </View>
                            <Text style={styles.rowValue}>全景声</Text>
                        </Pressable>
                        <Pressable
                            accessibilityRole="button"
                            accessibilityLabel="备份"
                            onPress={() => openSetting("backup")}
                            style={({ pressed }) => [
                                styles.row,
                                pressed && PRESSED,
                            ]}>
                            <View style={styles.rowCopy}>
                                <Text style={styles.rowTitle}>备份</Text>
                                <Text style={styles.rowSub}>
                                    本机 · 手动备份
                                </Text>
                            </View>
                            <Text style={styles.rowValue}>OK</Text>
                        </Pressable>
                    </View>

                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="本地模型"
                        onPress={openModelSetup}
                        style={({ pressed }) => [
                            styles.card,
                            pressed && PRESSED,
                        ]}>
                        <View style={styles.cardHead}>
                            <Text style={styles.sectionLabel}>
                                本地模型
                            </Text>
                            <Text style={styles.cardValue}>
                                {modelInstalled
                                    ? `${formatModelBytes(activeModel.sizeBytes)} / ${formatModelBytes(totalMemory)}`
                                    : "未安装"}
                            </Text>
                        </View>
                        <View style={styles.bar}>
                            <View
                                style={[
                                    styles.barFill,
                                    { width: `${storagePercent}%` },
                                ]}
                            />
                        </View>
                        <Text style={styles.cardHint}>
                            本机模型 · 无需联网 · 已授权
                        </Text>
                    </Pressable>

                    <View style={styles.note}>
                        <Text style={styles.sectionLabel}>今晚日推</Text>
                        <Text style={styles.noteTitle}>
                            {latestRecord
                                ? `${latestRecord.songCount} 首 · 已生成`
                                : "尚未生成"}
                        </Text>
                        <Text style={styles.noteSub}>
                            本机 AI · 0 流量
                        </Text>
                    </View>

                    <View style={styles.section}>
                        <Text style={styles.sectionLabel}>
                            系统日志
                        </Text>
                        {logRows.map(([label, title, state]) => (
                            <View key={label} style={styles.logRow}>
                                <Text style={styles.logTime}>{label}</Text>
                                <Text style={styles.logTitle}>{title}</Text>
                                <Text style={styles.logState}>{state}</Text>
                            </View>
                        ))}
                    </View>

                    <View style={styles.stamp}>
                        <Text style={styles.stampText}>全景声就绪</Text>
                    </View>

                    <View style={styles.foot}>
                        <Text style={styles.footText}>
                            {`BUILD ${DeviceInfo.getVersion()}`}
                        </Text>
                        <Text style={styles.footText}>
                            AL 影院 · 本机
                        </Text>
                    </View>
                </ScrollView>
            </Animated.View>

            <Pressable
                accessibilityRole="button"
                accessibilityLabel="关闭"
                onPress={close}
                style={styles.hint}>
                <Text style={styles.hintText}>点击空白关闭</Text>
            </Pressable>
        </View>
    );
}

const styles = StyleSheet.create({
    root: {
        flex: 1,
        backgroundColor: P.bg,
    },
    officeBg: {
        ...StyleSheet.absoluteFillObject,
        top: 38,
        overflow: "hidden",
    },
    officeLight: {
        position: "absolute",
        left: -60,
        top: -80,
        width: 320,
        height: 320,
        borderRadius: 160,
        backgroundColor: "rgba(255,190,90,0.08)",
    },
    officeCover: {
        position: "absolute",
        left: 40,
        top: 160,
        width: 220,
        height: 300,
        borderWidth: 1,
        borderColor: P.line,
        backgroundColor: "rgba(255,255,255,0.03)",
        transform: [{ rotate: "-4deg" }],
    },
    staff: {
        position: "absolute",
        left: 90,
        top: 300,
        color: P.brassDim,
        fontSize: 26,
        letterSpacing: 8,
        opacity: 0.2,
    },
    backdrop: {
        ...StyleSheet.absoluteFillObject,
        top: 38,
    },
    drawer: {
        position: "absolute",
        left: 0,
        top: 38,
        bottom: 0,
        width: 322,
        backgroundColor: P.panel2,
        borderRightWidth: 1,
        borderRightColor: P.lineStrong,
        shadowColor: "#000",
        shadowOffset: { width: 8, height: 0 },
        shadowOpacity: 0.45,
        shadowRadius: 18,
        elevation: 20,
    },
    drawerContent: {
        paddingHorizontal: 16,
        paddingTop: 10,
    },
    handle: {
        width: 48,
        height: 4,
        borderRadius: 2,
        backgroundColor: P.brassDim,
        alignSelf: "center",
        marginBottom: 10,
    },
    profile: {
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
        paddingBottom: 12,
        borderBottomWidth: StyleSheet.hairlineWidth,
        borderBottomColor: P.line,
    },
    avatar: {
        width: 42,
        height: 42,
        borderRadius: 21,
        borderWidth: 1,
        borderColor: P.lineStrong,
        backgroundColor: P.panel2,
        alignItems: "center",
        justifyContent: "center",
    },
    avatarText: {
        color: P.brass,
        fontSize: 13,
        fontWeight: "800",
    },
    profileCopy: {
        flex: 1,
    },
    profileName: {
        color: P.text,
        fontSize: 12,
        fontWeight: "600",
    },
    profileSub: {
        marginTop: 2,
        color: P.text3,
        fontSize: 7.5,
    },
    profileOn: {
        color: P.brass,
        fontSize: 6.5,
        fontWeight: "800",
        letterSpacing: 1,
    },
    menu: {
        marginTop: 8,
        flexDirection: "row",
        flexWrap: "wrap",
        gap: 4,
    },
    menuRow: {
        width: "48%",
        height: 26,
        paddingHorizontal: 8,
        justifyContent: "center",
        borderWidth: 1,
        borderColor: "rgba(255,255,255,0.07)",
        backgroundColor: "rgba(255,255,255,0.025)",
        borderRadius: 7,
    },
    menuRowOn: {
        borderColor: "rgba(232,180,100,0.4)",
        backgroundColor: "rgba(232,180,100,0.10)",
    },
    menuText: {
        color: P.brassDim,
        fontSize: 8,
        fontFamily: "monospace",
        letterSpacing: 1,
    },
    menuTextOn: {
        color: P.brass,
        fontWeight: "800",
    },
    section: {
        marginTop: 12,
    },
    sectionLabel: {
        color: P.brassDim,
        fontSize: 5.5,
        letterSpacing: 1.2,
        fontWeight: "800",
    },
    row: {
        minHeight: 44,
        flexDirection: "row",
        alignItems: "center",
        paddingVertical: 5,
        borderBottomWidth: StyleSheet.hairlineWidth,
        borderBottomColor: P.line,
    },
    rowCopy: {
        flex: 1,
        minWidth: 0,
    },
    rowTitle: {
        color: P.text,
        fontSize: 9,
        fontWeight: "600",
    },
    rowSub: {
        marginTop: 2,
        color: P.text3,
        fontSize: 7,
    },
    rowKey: {
        color: P.brass,
        fontSize: 9,
        fontFamily: "monospace",
    },
    rowValue: {
        color: P.brass,
        fontSize: 6.5,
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
        backgroundColor: P.brass,
    },
    knob: {
        width: 18,
        height: 18,
        borderRadius: 9,
        backgroundColor: P.paper,
    },
    knobOn: {
        transform: [{ translateX: 16 }],
    },
    card: {
        marginTop: 12,
        borderWidth: 1,
        borderColor: P.line,
        padding: 9,
    },
    cardHead: {
        flexDirection: "row",
        justifyContent: "space-between",
    },
    cardValue: {
        color: P.text2,
        fontSize: 7,
    },
    bar: {
        marginTop: 7,
        height: 4,
        backgroundColor: "rgba(255,255,255,0.08)",
    },
    barFill: {
        height: "100%",
        backgroundColor: P.brass,
    },
    cardHint: {
        marginTop: 6,
        color: P.text3,
        fontSize: 6.5,
    },
    note: {
        marginTop: 10,
        padding: 10,
        borderWidth: 1,
        borderColor: "rgba(255,255,255,0.08)",
        backgroundColor: "rgba(255,255,255,0.035)",
        borderRadius: 8,
    },
    noteTitle: {
        marginTop: 4,
        color: P.text,
        fontFamily: "monospace",
        fontSize: 10,
        fontWeight: "700",
    },
    noteSub: {
        marginTop: 2,
        color: P.text3,
        fontSize: 6.5,
        letterSpacing: 0.8,
    },
    logRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
        paddingVertical: 5,
    },
    logTime: {
        color: P.brass,
        fontSize: 6.5,
        fontFamily: "monospace",
    },
    logTitle: {
        flex: 1,
        color: P.text2,
        fontSize: 7,
        letterSpacing: 0.5,
    },
    logState: {
        color: P.text3,
        fontSize: 6.5,
    },
    reel: {
        marginTop: 12,
        alignSelf: "flex-end",
        width: 54,
        height: 54,
        borderRadius: 27,
        borderWidth: 2,
        borderColor: P.brassDim,
        alignItems: "center",
        justifyContent: "center",
    },
    reelHub: {
        width: 10,
        height: 10,
        borderRadius: 5,
        backgroundColor: P.brassDim,
    },
    stamp: {
        marginTop: 12,
        alignSelf: "flex-end",
        paddingHorizontal: 9,
        paddingVertical: 5,
        borderWidth: 1,
        borderColor: "rgba(232,180,100,0.4)",
        borderRadius: 4,
    },
    stampText: {
        color: P.accent,
        fontSize: 7,
        fontWeight: "800",
        letterSpacing: 1.2,
    },
    foot: {
        marginTop: 12,
        flexDirection: "row",
        justifyContent: "space-between",
    },
    footText: {
        color: P.text3,
        fontSize: 6,
        letterSpacing: 0.6,
    },
    hint: {
        position: "absolute",
        left: 16,
        bottom: 16,
    },
    hintText: {
        color: P.brassDim,
        fontSize: 7,
        letterSpacing: 0.8,
    },
});