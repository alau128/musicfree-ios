import React, { useEffect, useMemo, useState } from "react";
import {
    Modal,
    Pressable,
    StyleSheet,
    Text,
    View,
} from "react-native";
import LinearGradient from "react-native-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAtomValue } from "jotai";
import DeviceInfo from "react-native-device-info";
import Icon from "@/components/base/icon";
import { showDialog } from "@/components/dialogs/useDialog";
import { useSheetItem, useSheetsBase } from "@/core/musicSheet";
import { useMusicHistory } from "@/core/musicHistory";
import LocalMusicSheet from "@/core/localMusicSheet";
import PluginManager from "@/core/pluginManager";
import TrackPlayer from "@/core/trackPlayer";
import { ROUTE_PATH, useNavigate } from "@/core/router";
import { openModelSetup } from "@/core/model/modelManager";
import { neteaseAccountAtom } from "@/core/netease/session";
import {
    isNeteaseSheetId,
    loadNeteaseDaily,
    neteaseDailyAtom,
} from "@/core/netease/cloud";
import {
    aiDailyStatusAtom,
    getLatestRecord,
} from "@/pages/aiDaily/aiDailyService";
import useAiDailyAutoTrigger from "@/pages/aiDaily/useAiDailyAutoTrigger";
import { useInfiniteAutoExtend } from "@/pages/aiDaily/infiniteService";
import Deck from "@/pages/aiDaily/components/deck";
import useGetTopList from "@/pages/topList/hooks/useGetTopList";
import { pluginsTopListAtom } from "@/pages/topList/store/atoms";
import { useOnlineSheets } from "@/hooks/useOnlineSheets";
import Toast from "@/utils/toast";
import { D, NARROW_FONT } from "./theme";
import DiscDrawer from "./drawer";
import {
    Case,
    HomeTop,
    Overlay,
    OvOpt,
    PRESSED,
    Screen,
    SectionHead,
} from "./components";

function SheetDisc({
    sheet,
    onOpen,
}: {
    sheet: IMusic.IMusicSheetItem;
    onOpen?: (sheet: IMusic.IMusicSheetItem) => void;
}) {
    const item = useSheetItem(sheet.id);
    const list = item.musicList ?? [];
    const cover =
        item.coverImg || item.artwork || sheet.coverImg || sheet.artwork;
    const onPress = () => {
        if (onOpen) {
            onOpen(item);
            return;
        }
        if (list.length) {
            TrackPlayer.playWithReplacePlayList(list[0], list);
            Toast.success(`已入碟 · ${item.title ?? sheet.title}`);
        } else {
            Toast.warn("这张碟还没有曲目");
        }
    };
    return (
        <Pressable
            accessibilityRole="button"
            accessibilityLabel={item.title ?? sheet.title ?? "歌单"}
            onPress={onPress}
            style={({ pressed }) => [styles.disc, pressed && PRESSED]}>
            <Case uri={cover} width={84} height={74} spine={8} />
            <Text numberOfLines={1} style={styles.discT}>
                {item.title ?? sheet.title ?? "未命名歌单"}
            </Text>
            <Text numberOfLines={1} style={styles.discS}>
                {isNeteaseSheetId(sheet.id)
                    ? `网易云 · ${item.worksNum ?? sheet.worksNum ?? 0} 首`
                    : `我创建 · ${item.worksNum ?? sheet.worksNum ?? list.length} 首`}
            </Text>
        </Pressable>
    );
}

function FixedDisc({
    uri,
    title,
    sub,
    onPress,
}: {
    uri?: string | null;
    title: string;
    sub: string;
    onPress: () => void;
}) {
    return (
        <Pressable
            accessibilityRole="button"
            accessibilityLabel={title}
            onPress={onPress}
            style={({ pressed }) => [styles.disc, pressed && PRESSED]}>
            <Case uri={uri} width={84} height={74} spine={8} />
            <Text numberOfLines={1} style={styles.discT}>
                {title}
            </Text>
            <Text numberOfLines={1} style={styles.discS}>
                {sub}
            </Text>
        </Pressable>
    );
}

export default function DiscHome() {
    useAiDailyAutoTrigger();
    useInfiniteAutoExtend();
    const navigate = useNavigate();
    const insets = useSafeAreaInsets();
    const sheets = useSheetsBase();
    const history = useMusicHistory();
    const localMusic = LocalMusicSheet.useMusicList();
    useAtomValue(aiDailyStatusAtom);
    const latestRecord = getLatestRecord();
    const dailySheet = useSheetItem(latestRecord?.sheetId ?? "__no_daily__");
    const online = useOnlineSheets(10);
    const neteaseAccount = useAtomValue(neteaseAccountAtom);
    const neteaseDaily = useAtomValue(neteaseDailyAtom);
    const [drawerOpen, setDrawerOpen] = useState(false);
    const [deckOpen, setDeckOpen] = useState(false);
    const [funcOpen, setFuncOpen] = useState(false);

    const topHash = useMemo(
        () =>
            PluginManager.getSortedPluginsWithAbility("getTopLists")[0]
                ?.hash ?? "",
        [],
    );
    const getTopList = useGetTopList();
    const topLists = useAtomValue(pluginsTopListAtom);
    useEffect(() => {
        if (topHash) {
            getTopList(topHash);
        }
    }, [getTopList, topHash]);
    const charts = useMemo(() => {
        const res = topLists[topHash];
        const groups = res?.data ?? [];
        const arr: Array<{
            pluginHash: string;
            item: IMusic.IMusicSheetItemBase;
        }> = [];
        groups.forEach(group => {
            (group.data ?? []).forEach(item => {
                if (arr.length < 3) {
                    arr.push({ pluginHash: topHash, item });
                }
            });
        });
        if (arr.length) {
            return arr;
        }
        return online.slice(0, 3);
    }, [online, topHash, topLists]);

    const dailyList = dailySheet.musicList ?? [];
    const dailyCover =
        dailySheet.coverImg ||
        dailySheet.artwork ||
        dailyList[0]?.artwork;
    const createdSheets = sheets.filter(
        sheet =>
            sheet.id !== "favorite" &&
            !isNeteaseSheetId(sheet.id) &&
            !sheet.title?.startsWith("AI日推 "),
    );
    const neteaseSongs = neteaseDaily.songs ?? [];
    const neteaseCover = neteaseSongs[0]?.artwork;

    const deckTracks = dailyList.length ? dailyList : history;

    const playHistory = () => {
        if (history.length) {
            TrackPlayer.playWithReplacePlayList(history[0], history);
            Toast.success("已入碟 · 最近播放");
        } else {
            navigate(ROUTE_PATH.HISTORY);
        }
    };
    const playLocal = () => {
        if (localMusic.length) {
            TrackPlayer.playWithReplacePlayList(
                localMusic[0],
                localMusic,
            );
            Toast.success("已入碟 · 本地音乐");
        } else {
            navigate(ROUTE_PATH.LOCAL);
        }
    };

    const neteaseFeatPress = () => {
        if (!neteaseAccount) {
            navigate(ROUTE_PATH.NETEASE_ACCOUNT);
            return;
        }
        if (neteaseSongs.length) {
            TrackPlayer.playWithReplacePlayList(
                neteaseSongs[0],
                neteaseSongs,
            );
            Toast.success("已入碟 · 每日推荐");
        } else if (neteaseDaily.state === "loading") {
            Toast.warn("正在读取网易云每日推荐…");
        } else {
            loadNeteaseDaily(true).catch(() => {});
            Toast.warn("正在同步网易云每日推荐…");
        }
    };

    const cells: React.ReactNode[] = [];
    createdSheets.slice(0, 2).forEach(sheet => {
        cells.push(<SheetDisc key={`sheet-${sheet.id}`} sheet={sheet} />);
    });
    cells.push(
        <FixedDisc
            key="recent"
            uri={history[0]?.artwork}
            title="最近播放"
            sub={`${history.length} 首`}
            onPress={playHistory}
        />,
        <FixedDisc
            key="local"
            uri={localMusic[0]?.artwork}
            title="本地音乐"
            sub={`离线 · ${localMusic.length} 首`}
            onPress={playLocal}
        />,
    );
    charts.forEach(({ pluginHash, item }, i) => {
        cells.push(
            <FixedDisc
                key={`chart-${item.platform}-${item.id}-${i}`}
                uri={item.coverImg || item.artwork}
                title={item.title ?? "榜单"}
                sub={`${item.platform || "网易云"} · ${
                    item.worksNum ? `${item.worksNum} 首` : "榜单"
                }`}
                onPress={() =>
                    navigate(ROUTE_PATH.PLUGIN_SHEET_DETAIL, {
                        pluginHash,
                        sheetInfo: item,
                    })
                }
            />,
        );
    });
    // 补齐到 8 格（更多歌单 / 网易云歌单）
    const extraSheets = sheets.filter(
        sheet =>
            !createdSheets.slice(0, 2).some(s => s.id === sheet.id) &&
            sheet.id !== "favorite",
    );
    extraSheets.forEach(sheet => {
        if (cells.length < 7) {
            cells.push(
                <SheetDisc key={`extra-${sheet.id}`} sheet={sheet} />,
            );
        }
    });
    cells.push(
        <FixedDisc
            key="all-charts"
            uri={charts[0]?.item?.coverImg || charts[0]?.item?.artwork}
            title="全部榜单"
            sub="榜单 ›"
            onPress={() => navigate(ROUTE_PATH.TOP_LIST)}
        />,
    );
    const gridCells = cells.slice(0, 8);

    const featOpenDeck = () => {
        if (!deckTracks.length) {
            Toast.warn("暂无曲目可试听");
            return;
        }
        setDeckOpen(true);
    };

    return (
        <>
            <Screen contentStyle={styles.homeContent} header={
                <HomeTop
                    sub="PORTABLE CD PLAYER · AL·DISC"
                    rightTop="MODEL AL"
                    rightEm="DISC SHELF"
                    onMenu={() => setDrawerOpen(true)}
                />
            }>
                <View>
                    <SectionHead
                        title="今日选碟"
                        en="TODAY'S DISCS · AI + 网易云"
                    />
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="AI 选碟"
                        onPress={() => navigate(ROUTE_PATH.AI_DAILY)}
                        style={({ pressed }) => [
                            styles.feat,
                            pressed && PRESSED,
                        ]}>
                        <LinearGradient
                            colors={[
                                "rgba(255,255,255,0.55)",
                                "rgba(255,255,255,0.14)",
                            ]}
                            style={styles.featBg}>
                            <Case
                                uri={dailyCover}
                                width={142}
                                height={130}
                                spine={10}
                            />
                            <View style={styles.featTxt}>
                                <Text numberOfLines={1} style={styles.featT}>
                                    AI 选碟
                                </Text>
                                <Text numberOfLines={2} style={styles.featS}>
                                    AI 日推 · 今日 {dailyList.length}{" "}
                                    首 · 本地模型 · 0 流量
                                </Text>
                                <View style={styles.featTagWrap}>
                                    <Text style={styles.featTag}>
                                        打开 AI 日推 ▶
                                    </Text>
                                </View>
                            </View>
                        </LinearGradient>
                    </Pressable>

                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="每日推荐"
                        onPress={neteaseFeatPress}
                        style={({ pressed }) => [
                            styles.feat,
                            styles.featGap,
                            pressed && PRESSED,
                        ]}>
                        <LinearGradient
                            colors={[
                                "rgba(255,255,255,0.55)",
                                "rgba(255,255,255,0.14)",
                            ]}
                            style={styles.featBg}>
                            <Case
                                uri={neteaseCover}
                                width={142}
                                height={130}
                                spine={10}
                            />
                            <View style={styles.featTxt}>
                                <Text numberOfLines={1} style={styles.featT}>
                                    每日推荐
                                </Text>
                                <Text numberOfLines={2} style={styles.featS}>
                                    {neteaseAccount
                                        ? neteaseDaily.state === "loading"
                                            ? "网易云每日推荐 · 正在读取…"
                                            : neteaseSongs.length
                                                ? `网易云每日推荐 · ${neteaseSongs.length} 首 · 实时云端`
                                                : "网易云每日推荐 · 点击同步今日歌单"
                                        : "网易云每日推荐 · 未登录 · 点击登录"}
                                </Text>
                                <View style={styles.featTagWrap}>
                                    <Text style={styles.featTag}>
                                        {neteaseAccount
                                            ? "装入播放 ▶"
                                            : "登录网易云 ▶"}
                                    </Text>
                                </View>
                            </View>
                        </LinearGradient>
                    </Pressable>

                    <SectionHead
                        title="我的碟架"
                        en="MY DISCS · PLAYLISTS & CHARTS"
                    />
                    <View style={styles.grid}>{gridCells}</View>

                    <SectionHead title="试听与工具" en="SPECIAL · FUNC" />
                    <View style={styles.special}>
                        <Pressable
                            accessibilityRole="button"
                            accessibilityLabel="试听卡组"
                            onPress={featOpenDeck}
                            style={({ pressed }) => [
                                styles.sp,
                                pressed && styles.spPressed,
                            ]}>
                            <LinearGradient
                                colors={[D.keyHi, D.keyMid, D.keyLo]}
                                style={styles.spBg}>
                                <View style={styles.spCopy}>
                                    <Text style={styles.spB}>DECK · 30s</Text>
                                    <Text style={styles.spT}>试听卡组</Text>
                                </View>
                                <LinearGradient
                                    colors={[D.keyHi, D.keyLo]}
                                    style={styles.spR}>
                                    <Icon
                                        name="playlist"
                                        size={14}
                                        color={D.aqua}
                                    />
                                </LinearGradient>
                            </LinearGradient>
                        </Pressable>
                        <Pressable
                            accessibilityRole="button"
                            accessibilityLabel="搜索碟"
                            onPress={() => navigate(ROUTE_PATH.SEARCH_PAGE)}
                            style={({ pressed }) => [
                                styles.sp,
                                pressed && styles.spPressed,
                            ]}>
                            <LinearGradient
                                colors={[D.keyHi, D.keyMid, D.keyLo]}
                                style={styles.spBg}>
                                <View style={styles.spCopy}>
                                    <Text style={styles.spB}>SEARCH</Text>
                                    <Text style={styles.spT}>搜索碟</Text>
                                </View>
                                <LinearGradient
                                    colors={[D.keyHi, D.keyLo]}
                                    style={styles.spR}>
                                    <Icon
                                        name="magnifying-glass"
                                        size={14}
                                        color={D.aqua}
                                    />
                                </LinearGradient>
                            </LinearGradient>
                        </Pressable>
                        <Pressable
                            accessibilityRole="button"
                            accessibilityLabel="更多入口"
                            onPress={() => setFuncOpen(true)}
                            style={({ pressed }) => [
                                styles.sp,
                                styles.spLast,
                                pressed && styles.spPressed,
                            ]}>
                            <LinearGradient
                                colors={[D.keyHi, D.keyMid, D.keyLo]}
                                style={styles.spBg}>
                                <View style={styles.spCopy}>
                                    <Text style={styles.spB}>FUNC</Text>
                                    <Text style={styles.spT}>更多入口</Text>
                                </View>
                                <LinearGradient
                                    colors={[D.keyHi, D.keyLo]}
                                    style={styles.spR}>
                                    <Icon
                                        name="bars-3"
                                        size={14}
                                        color={D.aqua}
                                    />
                                </LinearGradient>
                            </LinearGradient>
                        </Pressable>
                    </View>

                    <Text style={styles.decal}>
                        G-PROTECTION · 1-BIT DAC · 20mW OUTPUT
                    </Text>
                    <Text style={styles.foot}>
                        ALMUSIC · COMPACT DISC DIGITAL AUDIO · MODEL AL
                    </Text>
                </View>
            </Screen>

            <DiscDrawer
                visible={drawerOpen}
                onClose={() => setDrawerOpen(false)}
            />

            <Overlay
                visible={funcOpen}
                title="FUNC"
                right="AL·DISC"
                onClose={() => setFuncOpen(false)}>
                <Text style={styles.ovNote}>
                    ALmusic {DeviceInfo.getVersion()} · 本地优先 · 0 流量
                </Text>
                <OvOpt
                    label="点唱台 · AI 聊天"
                    value="本地 AI"
                    onPress={() => {
                        setFuncOpen(false);
                        navigate(ROUTE_PATH.AI_CHAT);
                    }}
                />
                <OvOpt
                    label="本地模型"
                    value="管理"
                    onPress={() => {
                        setFuncOpen(false);
                        setTimeout(openModelSetup, 80);
                    }}
                />
                <OvOpt
                    label="网易云账号"
                    value={neteaseAccount?.nickname || "未登录"}
                    onPress={() => {
                        setFuncOpen(false);
                        navigate(ROUTE_PATH.NETEASE_ACCOUNT);
                    }}
                />
                <OvOpt
                    label="系统设置"
                    value="主题 · 播放"
                    onPress={() => {
                        setFuncOpen(false);
                        navigate(ROUTE_PATH.SETTING, { type: "root" });
                    }}
                />
                <OvOpt
                    label="关于 ALmusic"
                    value={DeviceInfo.getVersion()}
                    onPress={() =>
                        showDialog("SimpleDialog", {
                            title: "关于 ALmusic",
                            okText: "好的",
                            content: `版本 ${DeviceInfo.getVersion()} · AL·DISC · CD 随身听\n本地优先 · 无账号 · AGPL-3.0`,
                        })
                    }
                />
            </Overlay>

            <Modal
                visible={deckOpen}
                animationType="slide"
                onRequestClose={() => setDeckOpen(false)}>
                <View
                    style={[
                        styles.deckModal,
                        { paddingTop: insets.top },
                    ]}>
                    <Deck
                        tracks={deckTracks}
                        onClose={() => setDeckOpen(false)}
                    />
                </View>
            </Modal>
        </>
    );
}

const styles = StyleSheet.create({
    homeContent: { paddingBottom: 18 },
    root: {
        flex: 1,
        backgroundColor: D.body1,
        paddingTop: 0,
    },
    flex1: { flex: 1 },
    scroll: { flex: 1 },
    feat: {
        marginHorizontal: 16,
        marginBottom: 2,
        borderRadius: 11,
        elevation: 4,
    },
    featGap: { marginTop: 6 },
    featBg: {
        flexDirection: "row",
        alignItems: "center",
        paddingVertical: 9,
        paddingHorizontal: 11,
        borderRadius: 11,
        borderWidth: 1,
        borderColor: "rgba(255,255,255,0.6)",
    },
    featTxt: {
        flex: 1,
        minWidth: 0,
        marginLeft: 18,
    },
    featT: {
        fontSize: 21,
        fontWeight: "700",
        letterSpacing: 0.4,
        color: D.ink,
    },
    featS: {
        fontSize: 10.5,
        color: D.ink2,
        marginTop: 4,
        lineHeight: 16,
    },
    featTagWrap: { marginTop: 7, flexDirection: "row" },
    featTag: {
        fontFamily: NARROW_FONT,
        fontSize: 9.5,
        fontWeight: "700",
        letterSpacing: 1,
        color: "#C94F0E",
        paddingHorizontal: 10,
        paddingVertical: 3,
        borderRadius: 12,
        overflow: "hidden",
        backgroundColor: "rgba(255,255,255,0.6)",
        borderWidth: 1,
        borderColor: "rgba(201,79,14,0.4)",
    },
    grid: {
        flexDirection: "row",
        flexWrap: "wrap",
        justifyContent: "space-between",
        paddingHorizontal: 16,
    },
    disc: {
        width: 84,
        alignItems: "center",
        marginBottom: 8,
    },
    discT: {
        width: 84,
        marginTop: 5,
        fontSize: 11.5,
        fontWeight: "600",
        color: D.ink,
        textAlign: "center",
    },
    discS: {
        width: 84,
        fontFamily: NARROW_FONT,
        fontSize: 7.5,
        letterSpacing: 0.4,
        color: D.ink2,
        marginTop: 1,
        textAlign: "center",
    },
    special: {
        flexDirection: "row",
        paddingHorizontal: 16,
        marginTop: 2,
    },
    sp: {
        flex: 1,
        height: 52,
        marginRight: 8,
        borderRadius: 9,
        elevation: 3,
    },
    spLast: { marginRight: 0 },
    spPressed: { opacity: 0.86, transform: [{ translateY: 1 }] },
    spBg: {
        flex: 1,
        flexDirection: "row",
        alignItems: "center",
        paddingHorizontal: 12,
        borderRadius: 9,
    },
    spCopy: { flex: 1, minWidth: 0 },
    spB: {
        fontFamily: NARROW_FONT,
        fontSize: 8,
        fontWeight: "700",
        letterSpacing: 1.1,
        color: D.aqua,
    },
    spT: {
        fontSize: 12.5,
        fontWeight: "600",
        color: D.ovText,
        marginTop: 2,
    },
    spR: {
        width: 30,
        height: 30,
        borderRadius: 15,
        alignItems: "center",
        justifyContent: "center",
        marginLeft: 4,
        borderWidth: 2,
        borderColor: "rgba(127,230,255,0.35)",
    },
    decal: {
        textAlign: "center",
        marginTop: 8,
        fontFamily: NARROW_FONT,
        fontSize: 8,
        letterSpacing: 2,
        color: D.ink3,
    },
    foot: {
        textAlign: "center",
        marginTop: 2,
        marginBottom: 10,
        fontFamily: NARROW_FONT,
        fontSize: 8,
        letterSpacing: 1.8,
        color: D.ink3,
    },
    ovNote: {
        fontFamily: NARROW_FONT,
        fontSize: 10,
        letterSpacing: 0.6,
        color: D.ov2,
        paddingHorizontal: 4,
        paddingBottom: 10,
    },
    deckModal: {
        flex: 1,
        backgroundColor: "#0A1014",
    },
});