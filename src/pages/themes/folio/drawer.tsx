import React from "react";
import {
    Modal,
    Pressable,
    StyleSheet,
    Text,
    View,
} from "react-native";
import ModalScrollView from "@/pages/themes/shared/ModalScrollView";
import LinearGradient from "react-native-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAtomValue } from "jotai";
import DeviceInfo from "react-native-device-info";
import StatusBar from "@/components/base/statusBar";
import { showDialog } from "@/components/dialogs/useDialog";
import { useSheetsBase } from "@/core/musicSheet";
import { ROUTE_PATH, useNavigate } from "@/core/router";
import { checkUpdateAndShowResult } from "@/hooks/useCheckUpdate";
import {
    isNeteaseDailySheetId,
    isNeteaseSheetId,
} from "@/core/netease/cloud";
import { neteaseAccountAtom } from "@/core/netease/session";
import {
    getActiveModel,
    isModelInstalled,
    modelStatusAtom,
    openModelSetup,
} from "@/core/model/modelManager";
import { formatModelBytes } from "@/core/model/modelCatalog";
import { P, DISPLAY_FONT, MONO_FONT } from "./theme";
import {
    EntryRow,
    Key,
    LibRow,
    SectionHead,
} from "./components";

export default function FolioDrawer({
    visible,
    onClose,
}: {
    visible: boolean;
    onClose: () => void;
}) {
    const insets = useSafeAreaInsets();
    const navigate = useNavigate();
    const sheets = useSheetsBase();
    const neteaseAccount = useAtomValue(neteaseAccountAtom);
    const modelStatus = useAtomValue(modelStatusAtom);
    const modelInstalled = isModelInstalled();
    const activeModel = getActiveModel();
    const displaySheets = sheets.slice(0, 6);

    const go = (path: string, params?: any) => {
        onClose();
        setTimeout(() => navigate(path as any, params as any), 60);
    };

    return (
        <Modal
            visible={visible}
            animationType="slide"
            statusBarTranslucent
            onRequestClose={onClose}>
            <View style={[styles.root, { paddingTop: insets.top }]}>
                <LinearGradient
                    colors={[P.body0, P.body1, P.body2, P.body3]}
                    locations={[0, 0.3, 0.58, 1]}
                    style={StyleSheet.absoluteFill}
                />
                <StatusBar
                    barStyle="dark-content"
                    backgroundColor="transparent"
                />
                <View style={styles.top}>
                    <Key
                        tone="dark"
                        label="← 返回"
                        onPress={onClose}
                        style={styles.backKey}
                        textStyle={styles.backText}
                        accessibilityLabel="返回"
                    />
                    <View style={styles.topCopy}>
                        <Text style={styles.topTitle}>主菜单</Text>
                        <Text style={styles.topSub}>
                            ALmusic · {DeviceInfo.getVersion()}
                        </Text>
                    </View>
                    <Text style={styles.topRight}>MENU</Text>
                </View>

                <ModalScrollView
                    style={styles.scroll}
                    showsVerticalScrollIndicator={false}
                    contentContainerStyle={[
                        styles.body,
                        { paddingBottom: 24 + insets.bottom },
                    ]}>
                    <SectionHead title="全部歌单" en="ALL PLAYLISTS" />
                    {displaySheets.map(sheet => {
                        const isNc = isNeteaseSheetId(sheet.id);
                        const isDaily = isNeteaseDailySheetId(sheet.id);
                        return (
                            <LibRow
                                key={sheet.id}
                                cover={sheet.coverImg || sheet.artwork}
                                title={sheet.title ?? "未命名歌单"}
                                sub={`${
                                    isDaily
                                        ? "网易云每日推荐"
                                        : isNc
                                            ? "网易云歌单"
                                            : sheet.id === "favorite"
                                                ? "收藏"
                                                : "我创建"
                                } · ${sheet.worksNum ?? 0} 首`}
                                tag={isNc ? "网易云" : undefined}
                                tagTone={isDaily ? "ai" : "nc"}
                                onPress={() =>
                                    go(ROUTE_PATH.LOCAL_SHEET_DETAIL, {
                                        id: sheet.id,
                                    })
                                }
                            />
                        );
                    })}
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="查看全部歌单"
                        onPress={() => go(ROUTE_PATH.LIBRARY)}
                        style={styles.more}>
                        <Text style={styles.moreText}>查看全部歌单 ›</Text>
                    </Pressable>

                    <SectionHead title="音乐库" en="LIBRARY" />
                    <EntryRow
                        icon="musical-note"
                        title="本地音乐"
                        sub="离线可播"
                        onPress={() => go(ROUTE_PATH.LOCAL)}
                    />
                    <EntryRow
                        icon="arrow-down-tray"
                        title="下载管理"
                        sub="下载队列与离线曲目"
                        onPress={() => go(ROUTE_PATH.DOWNLOADING)}
                    />
                    <EntryRow
                        icon="clock-outline"
                        title="最近播放"
                        sub="历史曲目"
                        onPress={() => go(ROUTE_PATH.HISTORY)}
                    />

                    <SectionHead title="AI" en="LOCAL AI · 0 TRAFFIC" />
                    <EntryRow
                        icon="motion-play"
                        title="AI 日推"
                        sub="每日 30 首 · 本地模型"
                        tag="LOCAL"
                        tagTone="ai"
                        onPress={() => go(ROUTE_PATH.AI_DAILY)}
                    />
                    <EntryRow
                        icon="repeat-song"
                        title="无限听"
                        sub="整晚放送 · AI 连续放送"
                        tag="LOCAL"
                        tagTone="ai"
                        onPress={() =>
                            go(ROUTE_PATH.AI_DAILY, { tab: "inf" })
                        }
                    />
                    <EntryRow
                        icon="chat-bubble-oval-left-ellipsis"
                        title="AI 聊天"
                        sub="点唱台 · 自然语言点歌"
                        onPress={() => go(ROUTE_PATH.AI_CHAT)}
                    />
                    <EntryRow
                        icon="circle-stack"
                        title="本地模型"
                        sub={
                            modelStatus.setup === "downloading"
                                ? "模型下载中…"
                                : modelInstalled
                                    ? `${activeModel.name} · ${formatModelBytes(activeModel.sizeBytes)} · 已安装`
                                    : "未安装 · 点击安装"
                        }
                        tone="dark"
                        onPress={() => {
                            onClose();
                            setTimeout(openModelSetup, 80);
                        }}
                    />

                    <SectionHead title="网易云音乐" en="NETEASE" />
                    <EntryRow
                        icon="user"
                        title="账号与每日推荐"
                        sub={
                            neteaseAccount
                                ? `${neteaseAccount.nickname || "已登录"} · 已登录`
                                : "未登录 · 仅用于歌单与每日推荐"
                        }
                        tag={neteaseAccount ? "已登录" : "去登录"}
                        tagTone={neteaseAccount ? "ai" : "plain"}
                        onPress={() => go(ROUTE_PATH.NETEASE_ACCOUNT)}
                    />

                    <SectionHead title="系统设置" en="SYSTEM" />
                    <EntryRow
                        icon="cog-8-tooth"
                        title="系统设置"
                        sub="主题 · 播放 · 歌词 · 存储 · 插件"
                        tone="dark"
                        onPress={() =>
                            go(ROUTE_PATH.SETTING, { type: "root" })
                        }
                    />

                    <SectionHead title="软件" en="ABOUT" />
                    <EntryRow
                        icon="arrow-down-tray"
                        title="检查更新"
                        sub={`当前 ${DeviceInfo.getVersion()} · 国内直连`}
                        tone="dark"
                        onPress={() => {
                            onClose();
                            setTimeout(
                                () =>
                                    checkUpdateAndShowResult(false, false),
                                80,
                            );
                        }}
                    />
                    <EntryRow
                        icon="information-circle"
                        title="关于 ALmusic"
                        sub="本地优先 · 无账号 · AGPL-3.0"
                        tone="dark"
                        onPress={() => {
                            showDialog("SimpleDialog", {
                                title: "关于 ALmusic",
                                okText: "好的",
                                content: `版本 ${DeviceInfo.getVersion()} · AL·FOLIO · 动态乐志\n本地优先 · 无账号 · 所有数据只保存在本机`,
                            });
                        }}
                    />

                    <Text style={styles.foot}>
                        ALMUSIC · FOLIO — 排版、节奏与唱片
                    </Text>
                </ModalScrollView>
            </View>
        </Modal>
    );
}

const styles = StyleSheet.create({
    scroll: { flex: 1 },
    root: {
        flex: 1,
        backgroundColor: P.paper,
    },
    top: {
        height: 62,
        flexDirection: "row",
        alignItems: "center",
        paddingHorizontal: 14,
        borderBottomWidth: 2,
        borderBottomColor: P.ink,
        backgroundColor: P.paper,
    },
    backKey: { height: 34 },
    backText: {
        fontSize: 11,
        letterSpacing: 0.6,
        paddingHorizontal: 10,
    },
    topCopy: { flex: 1, minWidth: 0, marginLeft: 12 },
    topTitle: {
        fontFamily: DISPLAY_FONT,
        fontSize: 20,
        fontWeight: "800",
        letterSpacing: 1.4,
        color: P.ink,
    },
    topSub: {
        fontFamily: MONO_FONT,
        fontSize: 8.5,
        letterSpacing: 1,
        color: P.ink2,
        marginTop: 1,
    },
    topRight: {
        fontFamily: MONO_FONT,
        fontSize: 9,
        letterSpacing: 1.6,
        color: P.red,
        fontWeight: "700",
    },
    body: { paddingBottom: 26, paddingHorizontal: 16 },
    more: {
        paddingHorizontal: 2,
        paddingVertical: 11,
    },
    moreText: {
        fontFamily: DISPLAY_FONT,
        fontSize: 12,
        fontWeight: "800",
        letterSpacing: 0.6,
        color: P.red,
    },
    foot: {
        textAlign: "center",
        marginTop: 20,
        fontFamily: MONO_FONT,
        fontSize: 8,
        letterSpacing: 1.6,
        color: P.ink3,
    },
});
