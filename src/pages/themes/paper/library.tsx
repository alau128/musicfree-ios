import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { useAtomValue } from "jotai";
import DeviceInfo from "react-native-device-info";
import Icon from "@/components/base/icon";
import { showDialog } from "@/components/dialogs/useDialog";
import { showPanel } from "@/components/panels/usePanel";
import LocalMusicSheet from "@/core/localMusicSheet";
import { useSheetsBase } from "@/core/musicSheet";
import {
    getActiveModel,
    isModelInstalled,
    openModelSetup,
} from "@/core/model/modelManager";
import { formatModelBytes } from "@/core/model/modelCatalog";
import PluginManager from "@/core/pluginManager";
import { ROUTE_PATH, useNavigate } from "@/core/router";
import { isNeteaseDailySheetId, isNeteaseSheetId } from "@/core/netease/cloud";
import { checkUpdateAndShowResult } from "@/hooks/useCheckUpdate";
import { aiDailyStatusAtom, getLatestRecord } from "@/pages/aiDaily/aiDailyService";
import {
    Cover,
    PRESSED,
    R,
    Screen,
    SectionRule,
    ServiceRow,
} from "./components";

export default function PaperLibrary() {
    const navigation = useNavigation<any>();
    const navigate = useNavigate();
    const sheets = useSheetsBase();
    const localMusic = LocalMusicSheet.useMusicList();
    const dailyStatus = useAtomValue(aiDailyStatusAtom);
    const latestRecord = getLatestRecord();

    const displaySheets = sheets.filter(
        sheet => !sheet.title?.startsWith("AI日推 "),
    );
    const modelInstalled = isModelInstalled();
    const activeModel = getActiveModel();
    const pluginCount =
        PluginManager.getSortedSearchablePlugins("music").length;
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

    return (
        <Screen contentStyle={{ paddingBottom: 96 }}>
            <View style={styles.head}>
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="返回"
                    onPress={() => navigation.goBack()}
                    style={({ pressed }) => [
                        styles.round,
                        pressed && PRESSED,
                    ]}>
                    <Icon name="arrow-left" size={14} color={R.ink} />
                </Pressable>
                <View style={styles.headCopy}>
                    <Text style={styles.kicker}>
                        AL RECORDS · FRONT DESK · OPEN
                    </Text>
                    <Text style={styles.title}>晚上好</Text>
                    <Text style={styles.sub}>
                        ALmusic {DeviceInfo.getVersion()} · 本地优先
                    </Text>
                </View>
                <Text style={styles.stamp}>AL</Text>
            </View>

            <SectionRule
                no="01"
                title="全部歌单"
                en="SHELVES"
                action="新建"
                onAction={() => showPanel("CreateMusicSheet")}
            />
            <View style={styles.sheetActions}>
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="导入歌单"
                    onPress={() => showPanel("ImportMusicSheet")}
                    style={({ pressed }) => [
                        styles.sheetAction,
                        pressed && PRESSED,
                    ]}>
                    <Icon name="arrow-down-tray" size={12} color={R.ink} />
                    <Text style={styles.sheetActionText}>导入</Text>
                </Pressable>
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="新建歌单"
                    onPress={() => showPanel("CreateMusicSheet")}
                    style={({ pressed }) => [
                        styles.sheetAction,
                        pressed && PRESSED,
                    ]}>
                    <Icon name="plus" size={12} color={R.ink} />
                    <Text style={styles.sheetActionText}>新建</Text>
                </Pressable>
            </View>
            <View style={styles.sheetList}>
                {displaySheets.slice(0, 6).map((sheet, index) => (
                    <Pressable
                        key={sheet.id}
                        accessibilityRole="button"
                        accessibilityLabel={sheet.title ?? ""}
                        onPress={() =>
                            navigate(ROUTE_PATH.LOCAL_SHEET_DETAIL, {
                                id: sheet.id,
                            })
                        }
                        style={({ pressed }) => [
                            styles.sheetRow,
                            pressed && PRESSED,
                        ]}>
                        <Cover
                            uri={sheet.coverImg || sheet.artwork}
                            size={42}
                            radius={1}
                        />
                        <View style={styles.sheetCopy}>
                            <Text
                                numberOfLines={1}
                                style={styles.sheetTitle}>
                                {sheet.title ?? "未命名歌单"}
                            </Text>
                            <Text style={styles.sheetSub}>
                                {sheet.worksNum ?? 0} 首 ·{" "}
                                {index === 0
                                    ? "我喜欢"
                                    : isNeteaseSheetId(sheet.id)
                                        ? isNeteaseDailySheetId(sheet.id)
                                            ? "网易云每日推荐"
                                            : "网易云"
                                        : "自建"}
                            </Text>
                        </View>
                        <Text
                            style={[
                                styles.badge,
                                sheet.id === "favorite" && styles.badgeLike,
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
            </View>

            <SectionRule no="02" title="音乐库" en="LIBRARY" />
            <View style={styles.rows}>
                <ServiceRow
                    icon="musical-note"
                    title="本地音乐"
                    sub={`${localMusic.length} 首`}
                    onPress={() => navigate(ROUTE_PATH.LOCAL)}
                />
                <ServiceRow
                    icon="arrow-down-tray"
                    title="正在下载"
                    sub="2 个"
                    onPress={() => navigate(ROUTE_PATH.DOWNLOADING)}
                />
                <ServiceRow
                    icon="clock-outline"
                    title="最近播放"
                    sub="本机记录"
                    onPress={() => navigate(ROUTE_PATH.HISTORY)}
                />
            </View>

            <SectionRule no="03" title="AI / 特色" en="AI COUNTER" />
            <View style={styles.rows}>
                <ServiceRow
                    icon="chat-bubble-oval-left-ellipsis"
                    title="AI 聊天"
                    sub="本地 / 云端"
                    onPress={() => navigate(ROUTE_PATH.AI_CHAT)}
                />
                <ServiceRow
                    icon="motion-play"
                    title="AI 日推"
                    sub={dailySub}
                    onPress={() => navigate(ROUTE_PATH.AI_DAILY)}
                />
                <ServiceRow
                    icon="arrow-path"
                    title="本地模型"
                    sub={
                        modelInstalled
                            ? `${activeModel.name} · ${formatModelBytes(
                                activeModel.sizeBytes,
                            )}`
                            : "未安装 · 点击安装"
                    }
                    onPress={() => openModelSetup()}
                />
            </View>

            <SectionRule no="04" title="系统 / 设置" en="SETTINGS" />
            <View style={styles.rows}>
                <ServiceRow
                    icon="javascript"
                    title="插件管理"
                    sub={`${pluginCount} 个音源已启用`}
                    onPress={() =>
                        navigation.push(ROUTE_PATH.SETTING, {
                            type: "plugin",
                        })
                    }
                />
                <ServiceRow
                    icon="cog-8-tooth"
                    title="基本设置"
                    onPress={() =>
                        navigation.push(ROUTE_PATH.SETTING, {
                            type: "root",
                        })
                    }
                />
                <ServiceRow
                    icon="strategy"
                    title="主题与外观"
                    sub="纸本唱片店"
                    onPress={() =>
                        navigation.push(ROUTE_PATH.SETTING, {
                            type: "theme",
                        })
                    }
                />
                <ServiceRow
                    icon="clock-outline"
                    title="定时关闭"
                    sub="未开启"
                    onPress={() => showPanel("TimingClose")}
                />
                <ServiceRow
                    icon="arrow-path"
                    title="备份与恢复"
                    sub="2 天前"
                    onPress={() =>
                        navigation.push(ROUTE_PATH.SETTING, {
                            type: "backup",
                        })
                    }
                />
                <ServiceRow
                    icon="shield-keyhole-outline"
                    title="权限管理"
                    onPress={() =>
                        navigation.push(ROUTE_PATH.PERMISSIONS)
                    }
                />
            </View>

            <SectionRule no="05" title="软件" en="SOFTWARE" />
            <View style={styles.rows}>
                <ServiceRow
                    icon="arrow-path"
                    title="检查更新"
                    sub={`v${DeviceInfo.getVersion()}`}
                    onPress={() => checkUpdateAndShowResult(false, false)}
                />
                <ServiceRow
                    icon="information-circle"
                    title="关于 ALmusic"
                    onPress={() =>
                        showDialog("SimpleDialog", {
                            title: "关于 ALmusic",
                            okText: "好的",
                            content: `版本 ${DeviceInfo.getVersion()} · 纸本唱片店\n所有数据只保存在本机`,
                        })
                    }
                />
                <ServiceRow
                    icon="home-outline"
                    title="返回桌面"
                    onPress={() => navigate(ROUTE_PATH.HOME)}
                />
            </View>

            <View style={styles.note}>
                <Text style={styles.noteStamp}>AL</Text>
                <View style={styles.noteCopy}>
                    <Text style={styles.noteTitle}>
                        所有设置只保存在本机
                    </Text>
                    <Text style={styles.noteSub}>
                        不上传、不读取账号 · AL RECORDS SERVICE DESK
                    </Text>
                </View>
            </View>

            <View style={styles.foot}>
                <Text style={styles.footText}>
                    AL RECORDS · 所有数据只在本机
                </Text>
            </View>

        </Screen>
    );
}

const styles = StyleSheet.create({
    head: {
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
        paddingTop: 6,
        paddingBottom: 8,
        borderBottomWidth: 2,
        borderBottomColor: R.orange,
    },
    round: {
        width: 32,
        height: 32,
        borderWidth: 1,
        borderColor: R.lineStrong,
        backgroundColor: R.surface,
        alignItems: "center",
        justifyContent: "center",
    },
    headCopy: { flex: 1 },
    kicker: {
        color: R.orange,
        fontSize: 5.5,
        fontWeight: "800",
        letterSpacing: 1,
    },
    title: {
        marginTop: 3,
        color: R.ink,
        fontFamily: "NotoSerifSC",
        fontSize: 23,
        fontWeight: "700",
        letterSpacing: -0.5,
    },
    sub: {
        marginTop: 2,
        color: R.text3,
        fontSize: 7,
    },
    stamp: {
        width: 34,
        height: 34,
        borderWidth: 2,
        borderColor: R.orange,
        color: R.orange,
        fontFamily: "NotoSerifSC",
        fontSize: 13,
        fontWeight: "700",
        textAlign: "center",
        lineHeight: 30,
        overflow: "hidden",
        transform: [{ rotate: "-6deg" }],
    },
    sheetActions: {
        flexDirection: "row",
        gap: 6,
        marginTop: 6,
    },
    sheetAction: {
        flex: 1,
        height: 30,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 5,
        borderWidth: 1,
        borderColor: R.lineStrong,
        backgroundColor: R.surface,
    },
    sheetActionText: {
        color: R.ink,
        fontSize: 8,
        fontWeight: "600",
    },
    sheetList: {
        marginTop: 6,
        borderWidth: 1,
        borderColor: R.line,
        backgroundColor: R.surface,
    },
    sheetRow: {
        minHeight: 52,
        paddingHorizontal: 8,
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
        borderBottomWidth: StyleSheet.hairlineWidth,
        borderBottomColor: R.line,
    },
    sheetCopy: { flex: 1, minWidth: 0 },
    sheetTitle: {
        color: R.ink,
        fontSize: 9.5,
        fontWeight: "600",
    },
    sheetSub: {
        marginTop: 2,
        color: R.text3,
        fontSize: 7,
    },
    badge: {
        paddingHorizontal: 5,
        paddingVertical: 2,
        borderWidth: 1,
        borderColor: R.line,
        color: R.text3,
        fontSize: 5.5,
    },
    badgeLike: {
        borderColor: R.orange,
        color: R.orange,
    },
    rows: {
        borderWidth: 1,
        borderColor: R.line,
        backgroundColor: R.surface,
        paddingHorizontal: 8,
    },
    note: {
        marginTop: 14,
        padding: 9,
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
        borderWidth: 1,
        borderColor: R.lineStrong,
        backgroundColor: R.raised,
    },
    noteStamp: {
        width: 28,
        height: 28,
        borderRadius: 14,
        backgroundColor: R.orange,
        color: R.cream,
        fontFamily: "NotoSerifSC",
        fontSize: 11,
        fontWeight: "700",
        textAlign: "center",
        lineHeight: 28,
        overflow: "hidden",
    },
    noteCopy: { flex: 1 },
    noteTitle: {
        color: R.ink,
        fontSize: 8.5,
        fontWeight: "600",
    },
    noteSub: {
        marginTop: 2,
        color: R.text3,
        fontSize: 6,
    },
    foot: {
        marginTop: 14,
        alignItems: "center",
    },
    footText: {
        color: R.text3,
        fontSize: 6,
        letterSpacing: 0.6,
    },
});