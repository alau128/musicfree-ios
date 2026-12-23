import React, { useEffect, useMemo, useState } from "react";
import {
    Modal,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    useWindowDimensions,
    View,
} from "react-native";
import LinearGradient from "react-native-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAtomValue } from "jotai";
import Icon, { IIconName } from "@/components/base/icon";
import FastImage from "@/components/base/fastImage";
import { ImgAsset } from "@/constants/assetsConst";
import { useSheetItem, useSheetsBase } from "@/core/musicSheet";
import { useMusicHistory } from "@/core/musicHistory";
import PluginManager from "@/core/pluginManager";
import TrackPlayer, {
    useCurrentMusic,
    useMusicState,
} from "@/core/trackPlayer";
import { musicIsPaused } from "@/utils/trackUtils";
import { ROUTE_PATH, useNavigate } from "@/core/router";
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
import { P, DISPLAY_FONT, MONO_FONT } from "./theme";
import FolioDrawer from "./drawer";
import { folioHaptic, Screen, StatusStrip } from "./components";

interface FlowItem {
    key: string;
    name: string;
    sub: string;
    cover?: string | null;
    special?: "deck" | "chat" | "search";
    tint: string;
    onActivate: () => void;
}

interface CardTone {
    bg: string;
    fg: string;
    dim: string;
    tag: string;
    icon: IIconName;
}

const TONE: Record<string, CardTone> = {
    daily: {
        bg: P.red,
        fg: "#FFFFFF",
        dim: "rgba(255,255,255,0.74)",
        tag: "NETEASE",
        icon: "inbox-arrow-down",
    },
    night: {
        bg: P.card,
        fg: P.ink,
        dim: P.ink2,
        tag: "SHEETS",
        icon: "playlist",
    },
    recent: {
        bg: P.cobalt,
        fg: "#FFFFFF",
        dim: "rgba(255,255,255,0.72)",
        tag: "HISTORY",
        icon: "clock-outline",
    },
    chart1: {
        bg: P.acid,
        fg: P.ink,
        dim: "rgba(17,17,17,0.62)",
        tag: "CHARTS",
        icon: "fire",
    },
    rec1: {
        bg: P.card,
        fg: P.ink,
        dim: P.ink2,
        tag: "PICKS",
        icon: "musical-note",
    },
    infinite: {
        bg: P.ink,
        fg: P.acid,
        dim: "rgba(226,255,63,0.62)",
        tag: "INFINITE",
        icon: "repeat-song",
    },
    deck: {
        bg: P.card,
        fg: P.ink,
        dim: P.ink2,
        tag: "DECK",
        icon: "playlist",
    },
    chat: {
        bg: P.cobalt,
        fg: "#FFFFFF",
        dim: "rgba(255,255,255,0.72)",
        tag: "AI",
        icon: "chat-bubble-oval-left-ellipsis",
    },
    search: {
        bg: P.ink,
        fg: P.paper,
        dim: "rgba(242,239,231,0.58)",
        tag: "SEARCH",
        icon: "magnifying-glass",
    },
    ai: {
        bg: P.red,
        fg: "#FFFFFF",
        dim: "rgba(255,255,255,0.74)",
        tag: "AI",
        icon: "motion-play",
    },
};

export default function FolioHome() {
    useAiDailyAutoTrigger();
    useInfiniteAutoExtend();
    const navigate = useNavigate();
    const insets = useSafeAreaInsets();
    const { width: winW } = useWindowDimensions();
    const sheets = useSheetsBase();
    const history = useMusicHistory();
    useAtomValue(aiDailyStatusAtom);
    const latestRecord = getLatestRecord();
    const dailySheet = useSheetItem(latestRecord?.sheetId ?? "__no_daily__");
    const online = useOnlineSheets(10);
    const neteaseAccount = useAtomValue(neteaseAccountAtom);
    const neteaseDaily = useAtomValue(neteaseDailyAtom);
    const currentMusic = useCurrentMusic();
    const musicState = useMusicState();
    const paused = musicIsPaused(musicState);
    const [menuOpen, setMenuOpen] = useState(false);
    const [deckOpen, setDeckOpen] = useState(false);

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
        dailySheet.coverImg || dailySheet.artwork || dailyList[0]?.artwork;
    const createdSheets = sheets.filter(
        sheet =>
            sheet.id !== "favorite" &&
            !isNeteaseSheetId(sheet.id) &&
            !sheet.title?.startsWith("AI日推 "),
    );
    const neteaseSongs = neteaseDaily.songs ?? [];
    const neteaseCover = neteaseSongs[0]?.artwork;
    const firstSheetCover =
        createdSheets[0]?.coverImg ||
        createdSheets[0]?.artwork ||
        sheets[0]?.coverImg ||
        sheets[0]?.artwork;
    const deckTracks = dailyList.length ? dailyList : history;

    const items: FlowItem[] = [
        {
            key: "ai",
            name: "AI 日推",
            sub: dailyList.length
                ? `每日 ${dailyList.length} 首 · 本地模型 · 0 流量`
                : "今日日推还没生成 · 点开生成",
            cover: dailyCover,
            tint: "#FF3B1F",
            onActivate: () => navigate(ROUTE_PATH.AI_DAILY),
        },
        {
            key: "daily",
            name: "网易云每日推荐",
            sub: neteaseAccount
                ? neteaseDaily.state === "loading"
                    ? "云端 · 正在读取…"
                    : neteaseSongs.length
                        ? `云端 · ${neteaseSongs.length} 首 · 实时更新`
                        : "云端 · 点击同步今日歌单"
                : "未登录 · 点击登录网易云",
            cover: neteaseCover,
            tint: "#D65640",
            onActivate: () => {
                if (!neteaseAccount) {
                    navigate(ROUTE_PATH.NETEASE_ACCOUNT);
                    return;
                }
                if (neteaseSongs.length) {
                    TrackPlayer.playWithReplacePlayList(
                        neteaseSongs[0],
                        neteaseSongs,
                    );
                    Toast.success("已入队 · 网易云每日推荐");
                } else {
                    loadNeteaseDaily(true).catch(() => {});
                    Toast.warn("正在同步网易云每日推荐…");
                }
            },
        },
        {
            key: "night",
            name: "我的歌单",
            sub: `${createdSheets.length} 张 · 我创建`,
            cover: firstSheetCover,
            tint: "#6E5CD6",
            onActivate: () => navigate(ROUTE_PATH.LIBRARY),
        },
        {
            key: "recent",
            name: "最近播放",
            sub: `最近 ${history.length} 首`,
            cover: history[0]?.artwork,
            tint: "#C49246",
            onActivate: () => {
                if (history.length) {
                    TrackPlayer.playWithReplacePlayList(
                        history[0],
                        history,
                    );
                    Toast.success("已入队 · 最近播放");
                } else {
                    navigate(ROUTE_PATH.HISTORY);
                }
            },
        },
        {
            key: "chart1",
            name: "榜单",
            sub: charts.length
                ? `飙升榜 / 热歌榜 / 新歌榜 · ${charts.length} 榜`
                : "飙升榜 / 热歌榜 / 新歌榜",
            cover: charts[0]?.item?.coverImg || charts[0]?.item?.artwork,
            tint: "#D64C60",
            onActivate: () => navigate(ROUTE_PATH.TOP_LIST),
        },
        {
            key: "rec1",
            name: "推荐歌单",
            sub: "网易云推荐 · 每日更新",
            cover: online[0]?.item?.coverImg || online[0]?.item?.artwork,
            tint: "#4094A0",
            onActivate: () => navigate(ROUTE_PATH.RECOMMEND_SHEETS),
        },
        {
            key: "infinite",
            name: "无限听",
            sub: "AI 连续放送 · 0 流量",
            cover: dailyCover,
            tint: "#6C5CE7",
            onActivate: () =>
                navigate(ROUTE_PATH.AI_DAILY, { tab: "inf" }),
        },
        {
            key: "deck",
            name: "挑歌卡组",
            sub: "试听 30 秒 · 跳过 / 入队 / 收藏",
            special: "deck",
            tint: "#3C5878",
            onActivate: () => {
                if (deckTracks.length) {
                    setDeckOpen(true);
                } else {
                    Toast.warn("暂无曲目可试听");
                }
            },
        },
        {
            key: "chat",
            name: "AI 聊天",
            sub: "自然语言点歌 · 本地模型",
            special: "chat",
            tint: "#4D86EE",
            onActivate: () => navigate(ROUTE_PATH.AI_CHAT),
        },
        {
            key: "search",
            name: "搜索",
            sub: "歌名 · 艺人 · 专辑",
            special: "search",
            tint: "#5A6470",
            onActivate: () => navigate(ROUTE_PATH.SEARCH_PAGE),
        },
    ];
    const len = items.length;
    const hero = items[0];
    const heroTone = TONE[hero.key];
    const grid = items.slice(1);
    const cardW = Math.floor((winW - 32 - 10) / 2);

    const today = useMemo(() => {
        const d = new Date();
        return `${d.getMonth() + 1}.${d.getDate()}`;
    }, []);

    const activate = (item: FlowItem) => {
        folioHaptic(10);
        item.onActivate();
    };

    const pressPlay = async () => {
        folioHaptic(10);
        if (!currentMusic) {
            Toast.warn("还没有正在播放的歌曲");
            return;
        }
        if (paused) {
            await TrackPlayer.play();
        } else {
            await TrackPlayer.pause();
        }
    };

    return (
        <>
            <Screen
                scroll={false}
                header={
                    <StatusStrip
                        left="ALmusic"
                        title="FOLIO"
                        actionLabel="菜单"
                        onAction={() => {
                            folioHaptic(10);
                            setMenuOpen(true);
                        }}
                    />
                }>
                <ScrollView
                    style={styles.flex1}
                    showsVerticalScrollIndicator={false}
                    contentContainerStyle={{
                        paddingBottom: 28 + insets.bottom + 66,
                    }}>
                    {/* 报头 */}
                    <View style={styles.mast}>
                        <View style={styles.mastRow}>
                            <Text style={styles.mastKicker}>
                                VOL.07 · 动态乐志
                            </Text>
                            <Text style={styles.mastDate}>{today}</Text>
                        </View>
                        <Text style={styles.mastTitle}>乐志</Text>
                        <Text style={styles.mastSub}>
                            AL·FOLIO — 排版、节奏与唱片
                        </Text>
                    </View>

                    {/* 封面故事 */}
                    <View style={styles.heroWrap}>
                        <Pressable
                            accessibilityRole="button"
                            accessibilityLabel={hero.name}
                            onPress={() => activate(hero)}
                            style={({ pressed }) => [
                                styles.hero,
                                pressed && { opacity: 0.86 },
                            ]}>
                            <View style={styles.heroOffset} />
                            <View style={styles.heroCover}>
                                {hero.cover ? (
                                    <FastImage
                                        source={hero.cover}
                                        placeholderSource={
                                            ImgAsset.albumDefault
                                        }
                                        style={styles.heroImg}
                                    />
                                ) : (
                                    <LinearGradient
                                        colors={[...CAR_GRAD]}
                                        style={StyleSheet.absoluteFill}>
                                        <Icon
                                            name={heroTone.icon}
                                            size={54}
                                            color="#FFFFFF"
                                        />
                                    </LinearGradient>
                                )}
                                <View style={styles.heroIndex}>
                                    <Text style={styles.heroIndexText}>
                                        01
                                    </Text>
                                </View>
                            </View>
                            <View style={styles.heroBody}>
                                <Text style={styles.heroKicker}>
                                    COVER STORY · 封面故事
                                </Text>
                                <Text style={styles.heroTitle}>
                                    {hero.name}
                                </Text>
                                <Text style={styles.heroSub}>
                                    {hero.sub}
                                </Text>
                                <View style={styles.heroBtn}>
                                    <Text style={styles.heroBtnText}>
                                        打开本期 →
                                    </Text>
                                </View>
                            </View>
                        </Pressable>
                    </View>

                    {/* 目录 */}
                    <View style={styles.secHead}>
                        <View style={styles.secMark} />
                        <Text style={styles.secTitle}>本期目录</Text>
                        <Text style={styles.secEn}>
                            INDEX — {`${len}`.padStart(2, "0")}
                        </Text>
                    </View>

                    <View style={styles.grid}>
                        {grid.map((item, i) => {
                            const tone = TONE[item.key] ?? TONE.search;
                            const isWide = item.key === "search";
                            const w = isWide ? winW - 32 : cardW;
                            const idx = `${i + 2}`.padStart(2, "0");
                            return (
                                <Pressable
                                    key={item.key}
                                    accessibilityRole="button"
                                    accessibilityLabel={item.name}
                                    onPress={() => activate(item)}
                                    style={({ pressed }) => [
                                        styles.card,
                                        {
                                            width: w,
                                            backgroundColor: tone.bg,
                                            borderColor: P.ink,
                                        },
                                        pressed && {
                                            transform: [{ translateY: 2 }],
                                        },
                                    ]}>
                                    {item.cover && !isWide ? (
                                        <View style={styles.cardImgWrap}>
                                            <FastImage
                                                source={item.cover}
                                                placeholderSource={
                                                    ImgAsset.albumDefault
                                                }
                                                style={styles.cardImg}
                                            />
                                        </View>
                                    ) : !isWide ? (
                                        <View
                                            style={[
                                                styles.cardImgWrap,
                                                styles.cardIconWrap,
                                                {
                                                    borderBottomColor:
                                                        tone.fg,
                                                },
                                            ]}>
                                            <Text
                                                style={[
                                                    styles.cardBigIdx,
                                                    { color: tone.fg },
                                                ]}>
                                                {idx}
                                            </Text>
                                            <Icon
                                                name={tone.icon}
                                                size={38}
                                                color={tone.fg}
                                            />
                                        </View>
                                    ) : null}
                                    <View
                                        style={[
                                            styles.cardBody,
                                            isWide && styles.cardBodyWide,
                                        ]}>
                                        <View style={styles.cardTop}>
                                            <Text
                                                style={[
                                                    styles.cardIdx,
                                                    { color: tone.fg },
                                                ]}>
                                                {idx}
                                            </Text>
                                            <Text
                                                style={[
                                                    styles.cardTag,
                                                    {
                                                        color: tone.fg,
                                                        borderColor:
                                                            tone.fg,
                                                    },
                                                ]}>
                                                {tone.tag}
                                            </Text>
                                        </View>
                                        <Text
                                            numberOfLines={1}
                                            style={[
                                                styles.cardTitle,
                                                { color: tone.fg },
                                            ]}>
                                            {item.name}
                                        </Text>
                                        <Text
                                            numberOfLines={2}
                                            style={[
                                                styles.cardSub,
                                                { color: tone.dim },
                                            ]}>
                                            {item.sub}
                                        </Text>
                                        {isWide ? (
                                            <Icon
                                                name="magnifying-glass"
                                                size={26}
                                                color={tone.fg}
                                                style={styles.cardWideIcon}
                                            />
                                        ) : null}
                                    </View>
                                </Pressable>
                            );
                        })}
                    </View>

                    <Text style={styles.foot}>
                        AL·FOLIO · 第 07 期 · 本地优先 / 无账号 / 开源
                    </Text>
                </ScrollView>
            </Screen>

            {/* 底部 NOW PLAYING 条 */}
            <View
                style={[
                    styles.nowBar,
                    { paddingBottom: Math.max(insets.bottom, 8) },
                ]}>
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={paused ? "播放" : "暂停"}
                    onPress={pressPlay}
                    style={styles.nowPlay}>
                    <Icon
                        name={paused ? "play" : "pause"}
                        size={18}
                        color={P.ink}
                    />
                </Pressable>
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="打开播放页"
                    onPress={() => {
                        if (currentMusic) {
                            navigate(ROUTE_PATH.MUSIC_DETAIL);
                        }
                    }}
                    style={styles.nowMain}>
                    <Text numberOfLines={1} style={styles.nowTitle}>
                        {currentMusic?.title ?? "尚未播放 · 翻开任意一页"}
                    </Text>
                    <Text numberOfLines={1} style={styles.nowSub}>
                        {currentMusic
                            ? [
                                currentMusic.artist,
                                currentMusic.album,
                            ]
                                .filter(Boolean)
                                .join(" · ")
                            : "NOW PLAYING — 等待选碟"}
                    </Text>
                </Pressable>
                <Text style={styles.nowMark}>♪</Text>
            </View>

            <FolioDrawer
                visible={menuOpen}
                onClose={() => setMenuOpen(false)}
            />

            <Modal
                visible={deckOpen}
                animationType="slide"
                onRequestClose={() => setDeckOpen(false)}>
                <View
                    style={[styles.deckModal, { paddingTop: insets.top }]}>
                    <Deck
                        tracks={deckTracks}
                        onClose={() => setDeckOpen(false)}
                    />
                </View>
            </Modal>
        </>
    );
}

const CAR_GRAD = ["#FF5A3C", "#FF3B1F", "#C7200A"];

const styles = StyleSheet.create({
    flex1: { flex: 1 },
    mast: {
        paddingHorizontal: 16,
        paddingTop: 16,
        paddingBottom: 12,
        borderBottomWidth: 2,
        borderBottomColor: P.ink,
        backgroundColor: P.paper,
    },
    mastRow: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
    },
    mastKicker: {
        fontFamily: MONO_FONT,
        fontSize: 9.5,
        fontWeight: "700",
        letterSpacing: 1.6,
        color: P.red,
    },
    mastDate: {
        fontFamily: MONO_FONT,
        fontSize: 9.5,
        letterSpacing: 1.2,
        color: P.ink2,
    },
    mastTitle: {
        fontFamily: DISPLAY_FONT,
        fontSize: 64,
        lineHeight: 68,
        fontWeight: "900",
        letterSpacing: -1.5,
        color: P.ink,
        marginTop: 2,
    },
    mastSub: {
        fontFamily: MONO_FONT,
        fontSize: 9.5,
        letterSpacing: 1.8,
        color: P.ink2,
        marginTop: 2,
    },

    heroWrap: {
        paddingHorizontal: 16,
        paddingTop: 18,
    },
    hero: {
        flexDirection: "row",
        backgroundColor: P.ink,
        borderWidth: 2,
        borderColor: P.ink,
        padding: 12,
        gap: 12,
    },
    heroOffset: {
        position: "absolute",
        left: 5,
        top: 5,
        right: -5,
        bottom: -5,
        backgroundColor: P.red,
        zIndex: -1,
    },
    heroCover: {
        width: 138,
        height: 138,
        backgroundColor: P.red,
        borderWidth: 1.5,
        borderColor: P.paper,
        overflow: "hidden",
        alignItems: "center",
        justifyContent: "center",
    },
    heroImg: {
        width: "100%",
        height: "100%",
    },
    heroIndex: {
        position: "absolute",
        left: 0,
        top: 0,
        backgroundColor: P.red,
        paddingHorizontal: 6,
        paddingVertical: 2,
    },
    heroIndexText: {
        fontFamily: MONO_FONT,
        fontSize: 11,
        fontWeight: "700",
        color: "#FFFFFF",
    },
    heroBody: {
        flex: 1,
        minWidth: 0,
        justifyContent: "center",
    },
    heroKicker: {
        fontFamily: MONO_FONT,
        fontSize: 8.5,
        fontWeight: "700",
        letterSpacing: 1.4,
        color: P.acid,
    },
    heroTitle: {
        fontFamily: DISPLAY_FONT,
        fontSize: 26,
        fontWeight: "900",
        letterSpacing: 0.2,
        color: P.paper,
        marginTop: 6,
    },
    heroSub: {
        fontFamily: MONO_FONT,
        fontSize: 9,
        lineHeight: 13,
        color: "rgba(242,239,231,0.6)",
        marginTop: 5,
    },
    heroBtn: {
        alignSelf: "flex-start",
        marginTop: 10,
        backgroundColor: P.red,
        borderWidth: 1.5,
        borderColor: P.paper,
        paddingHorizontal: 10,
        paddingVertical: 5,
    },
    heroBtnText: {
        fontFamily: DISPLAY_FONT,
        fontSize: 12,
        fontWeight: "800",
        letterSpacing: 0.8,
        color: "#FFFFFF",
    },

    secHead: {
        flexDirection: "row",
        alignItems: "center",
        marginHorizontal: 16,
        marginTop: 26,
        paddingBottom: 6,
        borderBottomWidth: 2,
        borderBottomColor: P.ink,
    },
    secMark: {
        width: 6,
        height: 20,
        backgroundColor: P.red,
        marginRight: 8,
    },
    secTitle: {
        fontFamily: DISPLAY_FONT,
        fontSize: 22,
        fontWeight: "800",
        color: P.ink,
    },
    secEn: {
        marginLeft: "auto",
        fontFamily: MONO_FONT,
        fontSize: 9,
        letterSpacing: 1.4,
        color: P.ink3,
    },

    grid: {
        flexDirection: "row",
        flexWrap: "wrap",
        paddingHorizontal: 16,
        paddingTop: 12,
        gap: 10,
    },
    card: {
        borderWidth: 1.5,
        borderBottomWidth: 5,
        overflow: "hidden",
    },
    cardImgWrap: {
        width: "100%",
        aspectRatio: 1.35,
        borderBottomWidth: 1.5,
        borderBottomColor: P.ink,
        backgroundColor: P.paper3,
    },
    cardIconWrap: {
        alignItems: "center",
        justifyContent: "center",
        flexDirection: "row",
        gap: 14,
    },
    cardBigIdx: {
        fontFamily: DISPLAY_FONT,
        fontSize: 46,
        fontWeight: "900",
        letterSpacing: -1,
        opacity: 0.9,
    },
    cardImg: {
        width: "100%",
        height: "100%",
    },
    cardBody: {
        paddingHorizontal: 10,
        paddingTop: 8,
        paddingBottom: 10,
    },
    cardBodyWide: {
        flexDirection: "row",
        alignItems: "center",
        flexWrap: "wrap",
        gap: 6,
        paddingRight: 46,
    },
    cardTop: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        width: "100%",
    },
    cardIdx: {
        fontFamily: MONO_FONT,
        fontSize: 11,
        fontWeight: "700",
        letterSpacing: 0.6,
    },
    cardTag: {
        fontFamily: MONO_FONT,
        fontSize: 7.5,
        fontWeight: "700",
        letterSpacing: 1,
        borderWidth: 1,
        paddingHorizontal: 4,
        paddingVertical: 1,
        overflow: "hidden",
    },
    cardTitle: {
        width: "100%",
        fontFamily: DISPLAY_FONT,
        fontSize: 17,
        fontWeight: "800",
        letterSpacing: 0.2,
        marginTop: 7,
    },
    cardSub: {
        width: "100%",
        fontFamily: MONO_FONT,
        fontSize: 8.5,
        lineHeight: 12,
        marginTop: 3,
    },
    cardWideIcon: {
        position: "absolute",
        right: 14,
        bottom: 12,
    },

    foot: {
        marginTop: 24,
        marginHorizontal: 16,
        fontFamily: MONO_FONT,
        fontSize: 8.5,
        letterSpacing: 1.2,
        color: P.ink3,
        textAlign: "center",
    },

    nowBar: {
        position: "absolute",
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: P.ink,
        borderTopWidth: 2,
        borderTopColor: P.red,
        flexDirection: "row",
        alignItems: "center",
        paddingHorizontal: 12,
        paddingTop: 9,
        gap: 10,
    },
    nowPlay: {
        width: 38,
        height: 38,
        backgroundColor: P.acid,
        borderWidth: 1.5,
        borderColor: P.paper,
        alignItems: "center",
        justifyContent: "center",
    },
    nowMain: {
        flex: 1,
        minWidth: 0,
    },
    nowTitle: {
        fontFamily: DISPLAY_FONT,
        fontSize: 14,
        fontWeight: "800",
        color: P.paper,
        letterSpacing: 0.2,
    },
    nowSub: {
        fontFamily: MONO_FONT,
        fontSize: 8.5,
        color: "rgba(242,239,231,0.55)",
        marginTop: 1,
    },
    nowMark: {
        fontFamily: MONO_FONT,
        fontSize: 16,
        color: P.red,
    },
    deckModal: {
        flex: 1,
        backgroundColor: P.paper,
    },
});