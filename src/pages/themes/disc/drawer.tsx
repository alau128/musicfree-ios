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
import { isNeteaseDailySheetId, isNeteaseSheetId } from "@/core/netease/cloud";
import { neteaseAccountAtom } from "@/core/netease/session";
import {
    getActiveModel,
    isModelInstalled,
    modelStatusAtom,
    openModelSetup,
} from "@/core/model/modelManager";
import { formatModelBytes } from "@/core/model/modelCatalog";
import {
    D,
    NARROW_FONT,
} from "./theme";
import { EntryRow, Key, LibRow, SectionHead } from "./components";

export default function DiscDrawer({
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
                    colors={[D.body0, D.body1, D.body2]}
                    locations={[0, 0.46, 1]}
                    style={StyleSheet.absoluteFill}
                />
                <StatusBar
                    barStyle="dark-content"
                    backgroundColor="transparent"
                />
                <View style={styles.top}>
                    <Key
                        tone="silver"
                        label="◀ 返回"
                        onPress={onClose}
                        style={styles.backKey}
                        textStyle={styles.backText}
                        accessibilityLabel="返回"
                    />
                    <View style={styles.topCopy}>
                        <Text style={styles.topTitle}>AL·MUSIC</Text>
                        <Text style={styles.topSub}>
                            {DeviceInfo.getVersion()} · LOCAL FIRST · 0 TRAFFIC
                        </Text>
                    </View>
                    <View style={styles.topRight}>
                        <Text style={styles.topRightTop}>DRAWER</Text>
                        <Text style={styles.topRightEm}>全部入口</Text>
                    </View>
                </View>

                <ModalScrollView
                    style={styles.scroll}
                    showsVerticalScrollIndicator={false}
                    contentContainerStyle={[
                        styles.body,
                        { paddingBottom: 24 + insets.bottom },
                    ]}>
                    <SectionHead
                        title="全部歌单"
                        en="ALL PLAYLISTS"
                    />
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
                        title="AI 选碟"
                        sub="AI 日推 · 今日推荐"
                        tag="LOCAL"
                        tagTone="ai"
                        onPress={() => go(ROUTE_PATH.AI_DAILY)}
                    />
                    <EntryRow
                        icon="repeat-song"
                        title="整晚放送"
                        sub="无限听 · AI 连续放送"
                        tag="LOCAL"
                        tagTone="ai"
                        onPress={() =>
                            go(ROUTE_PATH.AI_DAILY, { tab: "inf" })
                        }
                    />
                    <EntryRow
                        icon="chat-bubble-oval-left-ellipsis"
                        title="点唱台"
                        sub="AI 聊天 · 自然语言点歌"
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
                        onPress={() =>
                            go(ROUTE_PATH.SETTING, { type: "root" })
                        }
                    />

                    <SectionHead title="软件" en="ABOUT" />
                    <EntryRow
                        icon="arrow-down-tray"
                        title="检查更新"
                        sub={`当前 ${DeviceInfo.getVersion()} · 国内直连`}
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
                        onPress={() => {
                            showDialog("SimpleDialog", {
                                title: "关于 ALmusic",
                                okText: "好的",
                                content: `版本 ${DeviceInfo.getVersion()} · AL·DISC · CD 随身听\n本地优先 · 无账号 · 所有数据只保存在本机`,
                            });
                        }}
                    />

                    <View style={styles.footWrap}>
                        <Text style={styles.foot}>
                            ALMUSIC · PORTABLE CD PLAYER · MODEL AL
                        </Text>
                    </View>
                </ModalScrollView>
            </View>
        </Modal>
    );
}

const styles = StyleSheet.create({
    scroll: { flex: 1 },
    root: {
        flex: 1,
        backgroundColor: D.body1,
    },
    top: {
        minHeight: 56,
        flexDirection: "row",
        alignItems: "center",
        paddingHorizontal: 16,
        borderBottomWidth: 1,
        borderBottomColor: "rgba(20,28,34,0.22)",
        backgroundColor: "rgba(255,255,255,0.12)",
    },
    backKey: { marginRight: 11, height: 30 },
    backText: {
        fontFamily: NARROW_FONT,
        fontSize: 10,
        fontWeight: "700",
        letterSpacing: 1,
        paddingHorizontal: 10,
    },
    topCopy: { flex: 1, minWidth: 0 },
    topTitle: {
        fontSize: 14,
        fontWeight: "700",
        letterSpacing: 3,
        color: D.ink,
    },
    topSub: {
        fontFamily: NARROW_FONT,
        fontSize: 8,
        letterSpacing: 1.2,
        color: D.ink2,
        marginTop: 3,
    },
    topRight: { alignItems: "flex-end", marginLeft: 8 },
    topRightTop: {
        fontFamily: NARROW_FONT,
        fontSize: 8,
        letterSpacing: 1.4,
        color: "rgba(24,33,38,0.55)",
    },
    topRightEm: {
        fontFamily: NARROW_FONT,
        fontSize: 9.5,
        letterSpacing: 1.3,
        color: "#C94F0E",
        fontWeight: "700",
        marginTop: 3,
    },
    body: { paddingBottom: 26 },
    more: {
        paddingHorizontal: 18,
        paddingVertical: 11,
    },
    moreText: {
        fontSize: 11.5,
        fontWeight: "700",
        color: D.orangeDeep,
        letterSpacing: 0.4,
    },
    footWrap: {
        alignItems: "center",
        marginTop: 16,
    },
    foot: {
        fontFamily: NARROW_FONT,
        fontSize: 8,
        letterSpacing: 1.8,
        color: D.ink3,
    },
});