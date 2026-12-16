import React, { useEffect, useRef, useState } from "react";
import { useAtomValue } from "jotai";
import {
    Animated,
    Dimensions,
    Easing,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useNavigation } from "@react-navigation/native";
import DeviceInfo from "react-native-device-info";
import Icon, { IIconName } from "@/components/base/icon";
import { showDialog } from "@/components/dialogs/useDialog";
import { showPanel } from "@/components/panels/usePanel";
import LocalMusicSheet from "@/core/localMusicSheet";
import { useSheetsBase } from "@/core/musicSheet";
import { ROUTE_PATH, useNavigate } from "@/core/router";
import { checkUpdateAndShowResult } from "@/hooks/useCheckUpdate";
import { isModelInstalled, openModelSetup } from "@/core/model/modelManager";
import { aiDailyStatusAtom, getLatestRecord } from "@/pages/aiDaily/aiDailyService";
import { neteaseAccountAtom } from "@/core/netease/session";
import {
    isNeteaseDailySheetId,
    isNeteaseSheetId,
} from "@/core/netease/cloud";
import { Cover, PRESSED, R } from "./components";
import { ELEVATION, Z_INDEX } from "@/constants/layers";

const WIDTH = Dimensions.get("window").width * 0.88;

function greeting() {
    const hour = new Date().getHours();
    if (hour < 6) {
        return "夜深了";
    }
    if (hour < 12) {
        return "早上好";
    }
    if (hour < 18) {
        return "下午好";
    }
    return "晚上好";
}

function DrawerRow({
    icon,
    title,
    value,
    danger,
    onPress,
}: {
    icon: IIconName;
    title: string;
    value?: string;
    danger?: boolean;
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
            <Icon
                name={icon}
                size={13}
                color={danger ? R.orange : R.text2}
            />
            <Text
                numberOfLines={1}
                style={[styles.rowTitle, danger && styles.rowDanger]}>
                {title}
            </Text>
            {value ? (
                <Text numberOfLines={1} style={styles.rowValue}>
                    {value}
                </Text>
            ) : null}
            <Text style={styles.chev}>›</Text>
        </Pressable>
    );
}

function DrawerSection({
    kicker,
    title,
    count,
    actions,
    children,
}: {
    kicker: string;
    title: string;
    count?: string;
    actions?: React.ReactNode;
    children: React.ReactNode;
}) {
    return (
        <View style={styles.section}>
            <View style={styles.sectionHead}>
                <View style={styles.sectionCopy}>
                    <Text style={styles.sectionKicker}>{kicker}</Text>
                    <Text style={styles.sectionTitle}>
                        {title}
                        {count ? (
                            <Text style={styles.sectionCount}>
                                {"  "}
                                {count}
                            </Text>
                        ) : null}
                    </Text>
                </View>
                {actions}
            </View>
            <View style={styles.sectionBody}>{children}</View>
        </View>
    );
}

export default function PaperDrawer({
    visible,
    onClose,
}: {
    visible: boolean;
    onClose: () => void;
}) {
    const insets = useSafeAreaInsets();
    const navigation = useNavigation<any>();
    const navigate = useNavigate();
    const sheets = useSheetsBase();
    const localMusic = LocalMusicSheet.useMusicList();
    const anim = useRef(new Animated.Value(0)).current;
    const [mounted, setMounted] = useState(visible);
    const version = DeviceInfo.getVersion();
    const dailyStatus = useAtomValue(aiDailyStatusAtom);
    const neteaseAccount = useAtomValue(neteaseAccountAtom);
    const neteaseSheetCount = sheets.filter(sheet =>
        isNeteaseSheetId(sheet.id),
    ).length;
    const latestRecord = getLatestRecord();
    const dailySub =
        dailyStatus.state === "done"
            ? `今日 ${dailyStatus.songCount} 首`
            : dailyStatus.state === "generating"
                ? "正在生成…"
                : dailyStatus.state === "failed"
                    ? "生成失败，可重试"
                    : latestRecord
                        ? `最近 ${latestRecord.songCount} 首`
                        : "等待首次生成";

    useEffect(() => {
        if (visible) {
            setMounted(true);
            Animated.timing(anim, {
                toValue: 1,
                duration: 260,
                easing: Easing.out(Easing.cubic),
                useNativeDriver: true,
            }).start();
        } else if (mounted) {
            Animated.timing(anim, {
                toValue: 0,
                duration: 210,
                easing: Easing.in(Easing.cubic),
                useNativeDriver: true,
            }).start(({ finished }) => {
                if (finished) {
                    setMounted(false);
                }
            });
        }
    }, [anim, mounted, visible]);

    if (!mounted) {
        return null;
    }

    const translateX = anim.interpolate({
        inputRange: [0, 1],
        outputRange: [-WIDTH, 0],
    });

    const go = (callback: () => void) => {
        onClose();
        setTimeout(callback, 120);
    };

    const playlistRows = sheets.slice(0, 6);

    return (
        <View style={styles.root}>
            <Animated.View style={[styles.scrim, { opacity: anim }]}>
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="关闭抽屉"
                    onPress={onClose}
                    style={StyleSheet.absoluteFill}
                />
            </Animated.View>
            <Animated.View
                style={[
                    styles.drawer,
                    {
                        width: WIDTH,
                        paddingTop: insets.top + 12,
                        paddingBottom: insets.bottom + 12,
                        transform: [{ translateX }],
                    },
                ]}>
                <View style={styles.head}>
                    <View style={styles.avatar}>
                        <Text style={styles.avatarText}>AL</Text>
                    </View>
                    <View style={styles.hello}>
                        <Text style={styles.helloKicker}>
                            AL RECORDS · FRONT DESK · OPEN
                        </Text>
                        <Text style={styles.helloTitle}>{greeting()}</Text>
                        <Text style={styles.helloSub}>
                            ALmusic {version} · 本地优先
                        </Text>
                    </View>
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="关闭抽屉"
                        onPress={onClose}
                        style={({ pressed }) => [
                            styles.close,
                            pressed && PRESSED,
                        ]}>
                        <Icon name="x-mark" size={14} color={R.ink} />
                    </Pressable>
                </View>

                <ScrollView
                    showsVerticalScrollIndicator={false}
                    style={styles.body}
                    contentContainerStyle={styles.bodyContent}>
                    <DrawerSection
                        kicker="FRONT DESK · 01"
                        title="全部歌单"
                        count={`${sheets.length} 个`}
                        actions={
                            <View style={styles.headActions}>
                                <Pressable
                                    accessibilityRole="button"
                                    accessibilityLabel="导入"
                                    onPress={() =>
                                        go(() =>
                                            showPanel("ImportMusicSheet"),
                                        )
                                    }
                                    style={({ pressed }) => [
                                        styles.headAction,
                                        pressed && PRESSED,
                                    ]}>
                                    <Icon
                                        name="arrow-down-tray"
                                        size={10}
                                        color={R.ink}
                                    />
                                    <Text style={styles.headActionText}>
                                        导入
                                    </Text>
                                </Pressable>
                                <Pressable
                                    accessibilityRole="button"
                                    accessibilityLabel="新建"
                                    onPress={() =>
                                        go(() =>
                                            showPanel("CreateMusicSheet"),
                                        )
                                    }
                                    style={({ pressed }) => [
                                        styles.headAction,
                                        pressed && PRESSED,
                                    ]}>
                                    <Icon
                                        name="plus"
                                        size={10}
                                        color={R.ink}
                                    />
                                    <Text style={styles.headActionText}>
                                        新建
                                    </Text>
                                </Pressable>
                            </View>
                        }>
                        {playlistRows.map(sheet => (
                            <Pressable
                                key={sheet.id}
                                accessibilityRole="button"
                                accessibilityLabel={sheet.title ?? ""}
                                onPress={() =>
                                    go(() =>
                                        navigate(
                                            ROUTE_PATH.LOCAL_SHEET_DETAIL,
                                            { id: sheet.id },
                                        ),
                                    )
                                }
                                style={({ pressed }) => [
                                    styles.playlist,
                                    pressed && PRESSED,
                                ]}>
                                <Cover
                                    uri={sheet.coverImg || sheet.artwork}
                                    size={38}
                                    radius={1}
                                />
                                <View style={styles.playlistCopy}>
                                    <Text
                                        numberOfLines={1}
                                        style={styles.playlistTitle}>
                                        {sheet.title || "未命名歌单"}
                                    </Text>
                                    <Text style={styles.playlistSub}>
                                        {sheet.worksNum ?? 0} 首 ·{" "}
                                        {sheet.id === "favorite"
                                            ? "我喜欢"
                                            : isNeteaseSheetId(sheet.id)
                                                ? isNeteaseDailySheetId(
                                                    sheet.id,
                                                )
                                                    ? "网易云每日推荐"
                                                    : "网易云"
                                                : "自建"}
                                    </Text>
                                </View>
                                <Text
                                    style={[
                                        styles.playlistBadge,
                                        sheet.id === "favorite" &&
                                            styles.playlistBadgeLike,
                                    ]}>
                                    {sheet.id === "favorite"
                                        ? "喜欢"
                                        : isNeteaseSheetId(sheet.id)
                                            ? isNeteaseDailySheetId(sheet.id)
                                                ? "日推"
                                                : "网易云"
                                            : "自建"}
                                </Text>
                            </Pressable>
                        ))}
                    </DrawerSection>

                    <DrawerSection
                        kicker="NETEASE · 02"
                        title="网易云音乐">
                        <DrawerRow
                            icon="user"
                            title="网易云账号"
                            value={
                                neteaseAccount
                                    ? `${neteaseAccount.nickname} · ${neteaseSheetCount} 个歌单`
                                    : "未登录 · 登录同步歌单"
                            }
                            onPress={() =>
                                go(() =>
                                    navigate(ROUTE_PATH.NETEASE_ACCOUNT),
                                )
                            }
                        />
                    </DrawerSection>

                    <DrawerSection
                        kicker="LIBRARY · 03"
                        title="音乐库">
                        <DrawerRow
                            icon="musical-note"
                            title="本地音乐"
                            value={`${localMusic.length} 首`}
                            onPress={() =>
                                go(() => navigate(ROUTE_PATH.LOCAL))
                            }
                        />
                        <DrawerRow
                            icon="arrow-down-tray"
                            title="正在下载"
                            value="本机任务"
                            onPress={() =>
                                go(() => navigate(ROUTE_PATH.DOWNLOADING))
                            }
                        />
                    </DrawerSection>

                    <DrawerSection
                        kicker="AI COUNTER · 04"
                        title="AI / 特色">
                        <DrawerRow
                            icon="chat-bubble-oval-left-ellipsis"
                            title="AI 聊天"
                            value="本地 / 云端"
                            onPress={() =>
                                go(() => navigate(ROUTE_PATH.AI_CHAT))
                            }
                        />
                        <DrawerRow
                            icon="motion-play"
                            title="AI 日推"
                            value={dailySub}
                            onPress={() =>
                                go(() => navigate(ROUTE_PATH.AI_DAILY))
                            }
                        />
                        <DrawerRow
                            icon="strategy"
                            title="本地模型"
                            value={isModelInstalled() ? "已安装" : "未安装"}
                            onPress={() => go(() => openModelSetup())}
                        />
                    </DrawerSection>

                    <DrawerSection
                        kicker="SETTINGS · 05"
                        title="系统 / 设置">
                        <DrawerRow
                            icon="javascript"
                            title="插件管理"
                            value="网易云 · 已启用"
                            onPress={() =>
                                go(() =>
                                    navigation.push(ROUTE_PATH.SETTING, {
                                        type: "plugin",
                                    }),
                                )
                            }
                        />
                        <DrawerRow
                            icon="cog-8-tooth"
                            title="基本设置"
                            onPress={() =>
                                go(() =>
                                    navigation.push(ROUTE_PATH.SETTING, {
                                        type: "root",
                                    }),
                                )
                            }
                        />
                        <DrawerRow
                            icon="strategy"
                            title="主题与外观"
                            value="纸本唱片店"
                            onPress={() =>
                                go(() =>
                                    navigation.push(ROUTE_PATH.SETTING, {
                                        type: "theme",
                                    }),
                                )
                            }
                        />
                        <DrawerRow
                            icon="clock-outline"
                            title="定时关闭"
                            value="未开启"
                            onPress={() =>
                                go(() => showPanel("TimingClose"))
                            }
                        />
                        <DrawerRow
                            icon="language"
                            title="语言"
                            value="简体中文"
                            onPress={() =>
                                go(() =>
                                    navigation.push(ROUTE_PATH.SETTING, {
                                        type: "basic",
                                    }),
                                )
                            }
                        />
                        <DrawerRow
                            icon="arrow-path"
                            title="备份与恢复"
                            onPress={() =>
                                go(() =>
                                    navigation.push(ROUTE_PATH.SETTING, {
                                        type: "backup",
                                    }),
                                )
                            }
                        />
                        <DrawerRow
                            icon="shield-keyhole-outline"
                            title="权限管理"
                            onPress={() =>
                                go(() => navigate(ROUTE_PATH.PERMISSIONS))
                            }
                        />
                    </DrawerSection>

                    <DrawerSection
                        kicker="SOFTWARE · 06"
                        title="软件">
                        <DrawerRow
                            icon="arrow-up-tray"
                            title="检查更新"
                            value={`v${version}`}
                            onPress={() =>
                                go(() => checkUpdateAndShowResult(false, false))
                            }
                        />
                        <DrawerRow
                            icon="information-circle"
                            title="关于 ALmusic"
                            onPress={() =>
                                go(() =>
                                    showDialog("SimpleDialog", {
                                        title: "关于 ALmusic",
                                        okText: "好的",
                                        content: `版本 ${version}\n纸本唱片店 · 所有数据只保存在本机`,
                                    }),
                                )
                            }
                        />
                    </DrawerSection>

                    <Text style={styles.foot}>
                        AL RECORDS · 所有数据只在本机
                    </Text>
                </ScrollView>
            </Animated.View>
        </View>
    );
}

const styles = StyleSheet.create({
    root: {
        ...StyleSheet.absoluteFillObject,
        zIndex: Z_INDEX.paperDrawer,
        elevation: ELEVATION.paperDrawer,
    },
    scrim: {
        ...StyleSheet.absoluteFillObject,
        backgroundColor: "rgba(25,19,9,0.45)",
    },
    drawer: {
        position: "absolute",
        left: 0,
        top: 0,
        bottom: 0,
        backgroundColor: R.paper,
        borderRightWidth: 1,
        borderRightColor: R.lineStrong,
        paddingHorizontal: 16,
    },
    head: {
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
        paddingBottom: 14,
        borderBottomWidth: 2,
        borderBottomColor: "rgba(23,18,12,0.14)",
    },
    avatar: {
        width: 44,
        height: 44,
        borderRadius: 6,
        backgroundColor: R.orange,
        alignItems: "center",
        justifyContent: "center",
        shadowColor: R.ink,
        shadowOffset: { width: 3, height: 3 },
        shadowOpacity: 0.22,
        shadowRadius: 0,
        elevation: 3,
    },
    avatarText: {
        color: R.cream,
        fontFamily: "NotoSerifSC",
        fontSize: 16,
        fontWeight: "700",
    },
    hello: { flex: 1, minWidth: 0 },
    helloKicker: {
        color: R.orange,
        fontSize: 6.5,
        fontWeight: "800",
        letterSpacing: 1.1,
    },
    helloTitle: {
        marginTop: 3,
        color: R.ink,
        fontFamily: "NotoSerifSC",
        fontSize: 22,
        fontWeight: "700",
    },
    helloSub: {
        marginTop: 2,
        color: R.text3,
        fontSize: 8,
    },
    close: {
        width: 28,
        height: 28,
        borderWidth: 1,
        borderColor: R.lineStrong,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: R.surface,
    },
    body: { flex: 1, marginTop: 4 },
    bodyContent: { paddingBottom: 18 },
    section: { marginTop: 16 },
    sectionHead: {
        flexDirection: "row",
        alignItems: "flex-end",
        gap: 8,
    },
    sectionCopy: { flex: 1, minWidth: 0 },
    sectionKicker: {
        color: R.orange,
        fontSize: 6.5,
        fontWeight: "800",
        letterSpacing: 1.1,
    },
    sectionTitle: {
        marginTop: 2,
        color: R.ink,
        fontFamily: "NotoSerifSC",
        fontSize: 16,
        fontWeight: "700",
    },
    sectionCount: {
        color: R.text3,
        fontSize: 9,
        fontFamily: "sans-serif",
        fontWeight: "400",
    },
    sectionBody: {
        marginTop: 8,
        borderTopWidth: 1,
        borderTopColor: R.lineStrong,
        backgroundColor: "rgba(252,247,235,0.5)",
        paddingHorizontal: 8,
    },
    headActions: { flexDirection: "row", gap: 5 },
    headAction: {
        height: 24,
        paddingHorizontal: 7,
        flexDirection: "row",
        alignItems: "center",
        gap: 3,
        borderWidth: 1,
        borderColor: R.lineStrong,
    },
    headActionText: { color: R.ink, fontSize: 7.5 },
    playlist: {
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
        paddingVertical: 7,
        borderBottomWidth: StyleSheet.hairlineWidth,
        borderBottomColor: R.line,
    },
    playlistCopy: { flex: 1, minWidth: 0 },
    playlistTitle: {
        color: R.ink,
        fontSize: 9.5,
        fontWeight: "600",
    },
    playlistSub: {
        marginTop: 2,
        color: R.text3,
        fontSize: 7.5,
    },
    playlistBadge: {
        color: R.text3,
        fontSize: 7,
        paddingHorizontal: 5,
        paddingVertical: 2,
        borderWidth: 1,
        borderColor: R.line,
    },
    playlistBadgeLike: {
        color: R.orange,
        borderColor: R.orange,
    },
    row: {
        minHeight: 40,
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
        borderBottomWidth: StyleSheet.hairlineWidth,
        borderBottomColor: R.line,
    },
    rowTitle: {
        flex: 1,
        minWidth: 0,
        color: R.ink,
        fontSize: 9.5,
        fontWeight: "600",
    },
    rowDanger: { color: R.orange },
    rowValue: {
        color: R.text3,
        fontSize: 7.5,
        maxWidth: 120,
    },
    chev: {
        color: R.text3,
        fontSize: 10,
        marginTop: -2,
    },
    foot: {
        marginTop: 18,
        color: R.text3,
        fontSize: 7,
        textAlign: "center",
        letterSpacing: 0.8,
    },
});