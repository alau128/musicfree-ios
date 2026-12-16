import React, { useState } from "react";
import {
    Modal,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    View,
} from "react-native";
import { useAtomValue } from "jotai";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Icon from "@/components/base/icon";
import { useSheetItem, useSheetsBase } from "@/core/musicSheet";
import { useMusicHistory } from "@/core/musicHistory";
import { ROUTE_PATH, useNavigate } from "@/core/router";
import TrackPlayer from "@/core/trackPlayer";
import { modelStatusAtom, openModelSetup } from "@/core/model/modelManager";
import {
    aiDailyStatusAtom,
    getLatestRecord,
    retry,
} from "@/pages/aiDaily/aiDailyService";
import useAiDailyAutoTrigger from "@/pages/aiDaily/useAiDailyAutoTrigger";
import { useInfiniteAutoExtend } from "@/pages/aiDaily/infiniteService";
import { confirmRegenerateToday } from "@/pages/aiDaily/regenerate";
import Deck from "@/pages/aiDaily/components/deck";
import { useOnlineSheets } from "@/hooks/useOnlineSheets";
import { neteaseAccountAtom } from "@/core/netease/session";
import { neteaseDailyAtom } from "@/core/netease/state";
import { NETEASE_DAILY_SHEET_ID, isNeteaseSheetId } from "@/core/netease/cloud";
import {
    Cover,
    PRESSED,
    R,
    Screen,
    SectionRule,
} from "./components";
import PaperDrawer from "./drawer";

function homeClock() {
    const now = new Date();
    const week = "日一二三四五六"[now.getDay()];
    const hh = `${now.getHours()}`.padStart(2, "0");
    const mm = `${now.getMinutes()}`.padStart(2, "0");
    return `周${week} · ${hh}:${mm} · OPEN`;
}

const RAIL_ART = {
    liked: "#B6472C",
    created: "#B9862B",
    recent: "#2E5C54",
    daily: "#1B1610",
    netease: "#A8322A",
};

export default function PaperHome() {
    useAiDailyAutoTrigger();
    useInfiniteAutoExtend();
    const navigate = useNavigate();
    const insets = useSafeAreaInsets();
    const sheets = useSheetsBase();
    const favorite = useSheetItem("favorite");
    const history = useMusicHistory();
    // 订阅日推状态: 生成完成后首页需要重新读取最新记录
    useAtomValue(aiDailyStatusAtom);
    const latestRecord = getLatestRecord();
    const dailySheet = useSheetItem(latestRecord?.sheetId ?? "__no_daily__");
    const online = useOnlineSheets(10);
    const modelStatus = useAtomValue(modelStatusAtom);
    const neteaseAccount = useAtomValue(neteaseAccountAtom);
    const neteaseDaily = useAtomValue(neteaseDailyAtom);
    const [drawerVisible, setDrawerVisible] = useState(false);
    const [deckVisible, setDeckVisible] = useState(false);

    const dailyList = dailySheet.musicList ?? [];
    const dailyCover =
        dailySheet.coverImg ||
        dailySheet.artwork ||
        dailyList[0]?.artwork;
    const displaySheets = sheets.filter(
        sheet =>
            sheet.id !== "favorite" &&
            !sheet.title?.startsWith("AI日推 ") &&
            !isNeteaseSheetId(sheet.id),
    );
    const favoriteCount = favorite.musicList?.length ?? 0;
    const dailyCount = dailyList.length;

    let neteaseSub = "未登录";
    let neteaseBadge = "登录";
    if (neteaseAccount) {
        if (neteaseDaily.state === "loading") {
            neteaseSub = "读取中…";
            neteaseBadge = "…";
        } else if (
            neteaseDaily.state === "done" &&
            neteaseDaily.songs.length
        ) {
            neteaseSub = `今日 ${neteaseDaily.songs.length} 首`;
            neteaseBadge = `${neteaseDaily.songs.length} 首`;
        } else if (neteaseDaily.state === "error") {
            neteaseSub = "加载失败，点开重试";
            neteaseBadge = "重试";
        } else {
            neteaseSub = neteaseAccount.nickname || "已登录";
            neteaseBadge = "每日";
        }
    }

    const regenerate = () => {
        if (modelStatus.setup !== "installed") {
            openModelSetup();
            return;
        }
        if (latestRecord) {
            confirmRegenerateToday();
        } else {
            retry().catch(() => {});
        }
    };

    const rails = [
        {
            key: "liked",
            color: RAIL_ART.liked,
            code: "AL-01",
            icon: "heart" as const,
            iconColor: "#F7EEDD",
            badge: `${favoriteCount} 首`,
            title: "我喜欢的",
            sub: "收藏的歌单",
            onPress: () =>
                navigate(ROUTE_PATH.LOCAL_SHEET_DETAIL, { id: "favorite" }),
        },
        {
            key: "created",
            color: RAIL_ART.created,
            code: "AL-02",
            icon: "plus" as const,
            iconColor: "#F7EEDD",
            badge: `${displaySheets.length} 个`,
            title: "我创建的",
            sub: "管理歌单",
            onPress: () => navigate(ROUTE_PATH.LIBRARY),
        },
        {
            key: "recent",
            color: RAIL_ART.recent,
            code: "AL-03",
            icon: "clock-outline" as const,
            iconColor: "#F7EEDD",
            badge: `${history.length} 首`,
            title: "最近播放",
            sub: "继续上次",
            onPress: () => navigate(ROUTE_PATH.HISTORY),
        },
        {
            key: "daily",
            color: RAIL_ART.daily,
            code: "AL-04",
            icon: "motion-play" as const,
            iconColor: "#E0875C",
            badge: `${dailyCount} 首`,
            title: "AI 日推",
            sub: latestRecord ? "今日已生成" : "等待生成",
            onPress: () => navigate(ROUTE_PATH.AI_DAILY),
        },
        {
            key: "netease",
            color: RAIL_ART.netease,
            code: "AL-05",
            icon: "user" as const,
            iconColor: "#F7EEDD",
            badge: neteaseBadge,
            title: "网易云日推",
            sub: neteaseSub,
            onPress: () =>
                navigate(
                    neteaseAccount
                        ? ROUTE_PATH.LOCAL_SHEET_DETAIL
                        : ROUTE_PATH.NETEASE_ACCOUNT,
                    neteaseAccount
                        ? { id: NETEASE_DAILY_SHEET_ID }
                        : undefined,
                ),
        },
    ];

    return (
        <>
            <Screen contentStyle={{ paddingBottom: 98 }}>
                <View style={styles.homeHead}>
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="打开唱片店前台"
                        onPress={() => setDrawerVisible(true)}
                        style={({ pressed }) => [
                            styles.avatar,
                            pressed && PRESSED,
                        ]}>
                        <Text style={styles.avatarText}>AL</Text>
                        <View style={styles.avatarDot} />
                    </Pressable>
                    <View style={styles.hello}>
                        <Text style={styles.helloDate}>{homeClock()}</Text>
                        <Text style={styles.helloTitle}>
                            此刻，想听什么？
                        </Text>
                    </View>
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="搜索"
                        onPress={() => navigate(ROUTE_PATH.SEARCH_PAGE)}
                        style={({ pressed }) => [
                            styles.roundBtn,
                            pressed && PRESSED,
                        ]}>
                        <Icon
                            name="magnifying-glass"
                            size={16}
                            color="#FFF8EC"
                        />
                    </Pressable>
                </View>

                <View style={styles.railHead}>
                    <View>
                        <Text style={styles.railKicker}>MY RECORDS</Text>
                        <Text style={styles.railHeadTitle}>我的歌单</Text>
                    </View>
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="全部歌单"
                        onPress={() => navigate(ROUTE_PATH.LIBRARY)}
                        style={({ pressed }) => pressed && PRESSED}>
                        <Text style={styles.railAll}>全部</Text>
                    </Pressable>
                </View>
                <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.rail}>
                    {rails.map(card => (
                        <Pressable
                            key={card.key}
                            accessibilityRole="button"
                            accessibilityLabel={card.title}
                            onPress={card.onPress}
                            style={({ pressed }) => [
                                styles.railCard,
                                pressed && PRESSED,
                            ]}>
                            <View
                                style={[
                                    styles.railArt,
                                    { backgroundColor: card.color },
                                ]}>
                                <Text style={styles.railCode}>
                                    {card.code}
                                </Text>
                                <Icon
                                    name={card.icon}
                                    size={24}
                                    color={card.iconColor}
                                />
                                <Text style={styles.railBadge}>
                                    {card.badge}
                                </Text>
                            </View>
                            <Text
                                numberOfLines={1}
                                style={styles.railTitle}>
                                {card.title}
                            </Text>
                            <Text style={styles.railSub}>{card.sub}</Text>
                        </Pressable>
                    ))}
                </ScrollView>

                <SectionRule
                    no="01"
                    title="此刻推荐"
                    en="按你的收藏与播放"
                    action="全部推荐"
                    onAction={() => navigate(ROUTE_PATH.RECOMMEND_SHEETS)}
                />
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="打开 AI 日推"
                    onPress={() => navigate(ROUTE_PATH.AI_DAILY)}
                    style={({ pressed }) => [
                        styles.card,
                        pressed && PRESSED,
                    ]}>
                    <View style={styles.cardSpine} />
                    <View style={styles.stamp} pointerEvents="none">
                        <Text style={styles.stampText}>AL{"\n"}PICK</Text>
                    </View>
                    <View style={styles.cardHead}>
                        <View style={styles.aiTag}>
                            <Icon
                                name="motion-play"
                                size={8}
                                color="#E89A6D"
                            />
                            <Text style={styles.aiTagText}>
                                AI 日推 · {latestRecord ? "今天" : "未生成"}
                            </Text>
                        </View>
                        <Text style={styles.cardMeta}>
                            {dailyList.length} 首
                        </Text>
                    </View>
                    <Text numberOfLines={1} style={styles.cardTitle}>
                        {latestRecord?.playlistName || "今日日推还没生成"}
                    </Text>
                    <Text numberOfLines={2} style={styles.cardDesc}>
                        {latestRecord?.description ||
                            "点「重新生成」，让店员 AL 按你的收藏与播放挑一组。"}
                        <Text style={styles.cardDescSign}>
                            {" "}
                            — 店员 AL
                        </Text>
                    </Text>
                    <View style={styles.tiles}>
                        {(dailyList.length
                            ? dailyList.slice(0, 3)
                            : [null, null, null]
                        ).map((item: any, index) => (
                            <Cover
                                key={index}
                                uri={item?.artwork ?? dailyCover}
                                size={50}
                                radius={3}
                                style={[
                                    styles.tile,
                                    index === 1 && styles.tileTiltR,
                                    index === 2 && styles.tileTiltL,
                                ]}
                            />
                        ))}
                        {dailyList.length > 3 ? (
                            <View style={styles.moreTile}>
                                <Text style={styles.moreTileText}>
                                    +{dailyList.length - 3}
                                </Text>
                            </View>
                        ) : null}
                    </View>
                    <View style={styles.cardActions}>
                        <Pressable
                            accessibilityRole="button"
                            accessibilityLabel="播放全部"
                            accessibilityState={{
                                disabled: !dailyList.length,
                            }}
                            disabled={!dailyList.length}
                            onPress={() => {
                                if (dailyList.length) {
                                    TrackPlayer.playWithReplacePlayList(
                                        dailyList[0],
                                        dailyList,
                                    );
                                }
                            }}
                            style={({ pressed }) => [
                                styles.playPill,
                                !dailyList.length &&
                                    styles.playPillDisabled,
                                pressed && PRESSED,
                            ]}>
                            <Icon name="play" size={10} color={R.cream} />
                            <Text style={styles.playPillText}>
                                播放 {dailyList.length} 首
                            </Text>
                        </Pressable>
                        <Pressable
                            accessibilityRole="button"
                            accessibilityLabel="滑动试听"
                            onPress={() => setDeckVisible(true)}
                            style={({ pressed }) => [
                                styles.swipeCta,
                                pressed && PRESSED,
                            ]}>
                            <Text style={styles.swipeCtaText}>
                                滑动试听
                            </Text>
                            <Icon
                                name="arrow-right-end-on-rectangle"
                                size={9}
                                color={R.text2}
                            />
                        </Pressable>
                        <View style={styles.actionSpacer} />
                        <Pressable
                            accessibilityRole="button"
                            accessibilityLabel="重新生成"
                            onPress={regenerate}
                            style={({ pressed }) => pressed && PRESSED}>
                            <Text style={styles.textAction}>重新生成</Text>
                        </Pressable>
                        <Pressable
                            accessibilityRole="button"
                            accessibilityLabel="查看歌单"
                            onPress={() => navigate(ROUTE_PATH.AI_DAILY)}
                            style={({ pressed }) => pressed && PRESSED}>
                            <Text style={styles.textAction}>查看歌单</Text>
                        </Pressable>
                    </View>
                </Pressable>

                <SectionRule
                    no="02"
                    title="店内榜单"
                    en="IN-STORE CHARTS"
                    action="全部"
                    onAction={() => navigate(ROUTE_PATH.TOP_LIST)}
                />
                <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.chartRow}>
                    {online.slice(0, 3).map(({ pluginHash, item }, index) => (
                        <Pressable
                            key={`${item.platform}-${item.id}`}
                            accessibilityRole="button"
                            accessibilityLabel={`榜单 ${item.title}`}
                            onPress={() =>
                                navigate(ROUTE_PATH.PLUGIN_SHEET_DETAIL, {
                                    pluginHash,
                                    sheetInfo: item,
                                })
                            }
                            style={({ pressed }) => [
                                styles.chartCard,
                                pressed && PRESSED,
                            ]}>
                            <View style={styles.chartCover}>
                                <Cover
                                    uri={item.coverImg || item.artwork}
                                    size={104}
                                    radius={3}
                                    style={styles.chartArt}
                                />
                                <Text style={styles.rank}>
                                    {`${index + 1}`.padStart(2, "0")}
                                </Text>
                                <View style={styles.plays}>
                                    <Text style={styles.playsText}>
                                        {item.worksNum
                                            ? `${item.worksNum} 首`
                                            : item.platform}
                                    </Text>
                                </View>
                            </View>
                            <Text
                                numberOfLines={1}
                                style={styles.chartTitle}>
                                {item.title}
                            </Text>
                            <Text style={styles.chartSub}>
                                {item.description || "今日上升"}
                            </Text>
                            <Text
                                numberOfLines={1}
                                style={styles.chartTop}>
                                {item.platform} · 在线歌单
                            </Text>
                        </Pressable>
                    ))}
                </ScrollView>

                <SectionRule
                    no="03"
                    title="店员货架"
                    en="CLERK'S SHELF"
                    action="更多"
                    onAction={() => navigate(ROUTE_PATH.RECOMMEND_SHEETS)}
                />
                <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.chartRow}>
                    {online.slice(3, 7).map(({ pluginHash, item }) => (
                        <Pressable
                            key={`${item.platform}-${item.id}-shelf`}
                            accessibilityRole="button"
                            accessibilityLabel={`货架 ${item.title}`}
                            onPress={() =>
                                navigate(ROUTE_PATH.PLUGIN_SHEET_DETAIL, {
                                    pluginHash,
                                    sheetInfo: item,
                                })
                            }
                            style={({ pressed }) => [
                                styles.shelfCard,
                                pressed && PRESSED,
                            ]}>
                            <View style={styles.shelfCover}>
                                <Cover
                                    uri={item.coverImg || item.artwork}
                                    size={116}
                                    radius={3}
                                />
                                <View style={styles.plays}>
                                    <Text style={styles.playsText}>
                                        {item.worksNum ?? 0} 首
                                    </Text>
                                </View>
                            </View>
                            <Text
                                numberOfLines={1}
                                style={styles.chartTitle}>
                                {item.title}
                            </Text>
                            <Text style={styles.chartSub}>
                                {item.worksNum ?? 0} 首 · {item.platform}
                            </Text>
                        </Pressable>
                    ))}
                </ScrollView>

            </Screen>

            <PaperDrawer
                visible={drawerVisible}
                onClose={() => setDrawerVisible(false)}
            />

            <Modal
                visible={deckVisible}
                transparent
                statusBarTranslucent
                animationType="slide"
                onRequestClose={() => setDeckVisible(false)}>
                <View
                    style={[
                        styles.deckModal,
                        {
                            paddingTop: insets.top,
                            paddingBottom: insets.bottom,
                        },
                    ]}>
                    <Deck
                        variant="paper"
                        tracks={dailyList}
                        onClose={() => setDeckVisible(false)}
                    />
                </View>
            </Modal>
        </>
    );
}

const styles = StyleSheet.create({
    homeHead: {
        marginHorizontal: -18,
        marginTop: -4,
        paddingHorizontal: 18,
        paddingVertical: 16,
        backgroundColor: R.orange,
        flexDirection: "row",
        alignItems: "center",
        gap: 11,
    },
    avatar: {
        width: 44,
        height: 44,
        borderRadius: 6,
        backgroundColor: "#FFF3E1",
        borderWidth: 1,
        borderColor: "rgba(23,18,12,0.28)",
        alignItems: "center",
        justifyContent: "center",
        shadowColor: R.ink,
        shadowOffset: { width: 3, height: 3 },
        shadowOpacity: 0.2,
        shadowRadius: 0,
        elevation: 3,
    },
    avatarText: {
        color: R.orange,
        fontFamily: "NotoSerifSC",
        fontSize: 16,
        fontWeight: "700",
    },
    avatarDot: {
        position: "absolute",
        right: 6,
        bottom: 6,
        width: 4,
        height: 4,
        borderRadius: 2,
        backgroundColor: R.ink,
    },
    hello: { flex: 1, minWidth: 0 },
    helloDate: {
        color: "rgba(255,246,231,0.72)",
        fontSize: 9,
        letterSpacing: 1.4,
        fontWeight: "700",
    },
    helloTitle: {
        marginTop: 3,
        color: "#FFF8EC",
        fontFamily: "NotoSerifSC",
        fontSize: 24,
        fontWeight: "600",
        letterSpacing: -0.5,
    },
    roundBtn: {
        width: 38,
        height: 38,
        borderRadius: 4,
        borderWidth: 1,
        borderColor: "rgba(255,246,231,0.55)",
        alignItems: "center",
        justifyContent: "center",
    },
    railHead: {
        marginTop: 21,
        flexDirection: "row",
        alignItems: "flex-end",
        justifyContent: "space-between",
    },
    railKicker: {
        color: R.orange,
        fontSize: 7,
        fontWeight: "800",
        letterSpacing: 1.6,
    },
    railHeadTitle: {
        marginTop: 2,
        color: R.ink,
        fontFamily: "NotoSerifSC",
        fontSize: 15,
        fontWeight: "700",
    },
    railAll: {
        color: R.orange,
        fontSize: 10,
        fontWeight: "700",
        borderBottomWidth: 1,
        borderBottomColor: R.orange,
        paddingBottom: 1,
    },
    rail: {
        marginTop: 10,
        gap: 10,
        paddingBottom: 10,
        paddingRight: 4,
        borderBottomWidth: 2,
        borderBottomColor: "rgba(23,18,12,0.14)",
    },
    railCard: { width: 84 },
    railArt: {
        position: "relative",
        width: 84,
        height: 84,
        borderRadius: 4,
        borderWidth: 1,
        borderColor: "rgba(23,18,12,0.35)",
        alignItems: "center",
        justifyContent: "center",
        shadowColor: R.ink,
        shadowOffset: { width: 4, height: 4 },
        shadowOpacity: 0.14,
        shadowRadius: 0,
        elevation: 2,
    },
    railCode: {
        position: "absolute",
        top: 6,
        right: 7,
        color: "rgba(247,238,221,0.58)",
        fontSize: 6.5,
        fontWeight: "700",
        letterSpacing: 0.8,
    },
    railBadge: {
        position: "absolute",
        left: 5,
        bottom: 5,
        paddingHorizontal: 5,
        paddingVertical: 2,
        borderRadius: 2,
        backgroundColor: R.paper,
        color: R.ink,
        borderWidth: 1,
        borderColor: "rgba(23,18,12,0.35)",
        fontSize: 8,
        fontWeight: "800",
    },
    railTitle: {
        marginTop: 8,
        color: R.ink,
        fontSize: 11,
        fontWeight: "700",
    },
    railSub: {
        marginTop: 1,
        color: R.text3,
        fontSize: 9,
    },
    card: {
        marginTop: 10,
        padding: 16,
        paddingBottom: 14,
        borderRadius: 4,
        borderWidth: 1,
        borderColor: "rgba(23,18,12,0.3)",
        backgroundColor: R.surface,
        overflow: "hidden",
        shadowColor: R.ink,
        shadowOffset: { width: 6, height: 6 },
        shadowOpacity: 0.12,
        shadowRadius: 0,
        elevation: 3,
    },
    cardSpine: {
        position: "absolute",
        left: 0,
        top: 0,
        bottom: 0,
        width: 6,
        backgroundColor: R.orange,
    },
    stamp: {
        position: "absolute",
        top: 56,
        right: 16,
        width: 50,
        height: 50,
        borderRadius: 25,
        borderWidth: 2,
        borderColor: "rgba(194,74,43,0.42)",
        alignItems: "center",
        justifyContent: "center",
        transform: [{ rotate: "9deg" }],
    },
    stampText: {
        color: R.orange,
        fontSize: 7,
        fontWeight: "800",
        letterSpacing: 1,
        textAlign: "center",
        lineHeight: 10,
    },
    cardHead: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 8,
    },
    aiTag: {
        flexDirection: "row",
        alignItems: "center",
        gap: 4,
        paddingHorizontal: 6,
        paddingVertical: 2,
        backgroundColor: "#1B1610",
        borderWidth: 1,
        borderColor: "#1B1610",
        borderRadius: 2,
    },
    aiTagText: {
        color: "#F4EAD8",
        fontSize: 9,
        fontWeight: "600",
    },
    cardMeta: {
        color: R.text3,
        fontSize: 9.5,
    },
    cardTitle: {
        marginTop: 10,
        color: R.ink,
        fontFamily: "NotoSerifSC",
        fontSize: 26,
        fontWeight: "600",
        letterSpacing: -0.6,
    },
    cardDesc: {
        marginTop: 4,
        maxWidth: "72%",
        color: R.text2,
        fontSize: 11,
        lineHeight: 18,
    },
    cardDescSign: {
        color: R.orange,
        fontFamily: "NotoSerifSC",
        fontStyle: "italic",
    },
    tiles: {
        marginTop: 13,
        flexDirection: "row",
        gap: 8,
    },
    tile: {
        borderWidth: 1,
        borderColor: "rgba(23,18,12,0.3)",
        shadowColor: R.ink,
        shadowOffset: { width: 2, height: 2 },
        shadowOpacity: 0.14,
        shadowRadius: 0,
        elevation: 1,
    },
    tileTiltR: { transform: [{ rotate: "1.5deg" }] },
    tileTiltL: { transform: [{ rotate: "-1.5deg" }] },
    moreTile: {
        width: 50,
        height: 50,
        borderRadius: 3,
        borderWidth: 1,
        borderStyle: "dashed",
        borderColor: "rgba(23,18,12,0.35)",
        alignItems: "center",
        justifyContent: "center",
    },
    moreTileText: {
        color: R.text3,
        fontSize: 9,
        fontFamily: "monospace",
    },
    cardActions: {
        marginTop: 12,
        flexDirection: "row",
        alignItems: "center",
        gap: 7,
    },
    playPill: {
        height: 32,
        paddingHorizontal: 13,
        backgroundColor: R.orange,
        flexDirection: "row",
        alignItems: "center",
        gap: 5,
        borderRadius: 2,
        shadowColor: R.ink,
        shadowOffset: { width: 2, height: 2 },
        shadowOpacity: 0.2,
        shadowRadius: 0,
        elevation: 2,
    },
    playPillDisabled: {
        opacity: 0.45,
    },
    playPillText: {
        color: R.cream,
        fontSize: 10.5,
        fontWeight: "800",
    },
    swipeCta: {
        height: 32,
        paddingHorizontal: 9,
        borderWidth: 1,
        borderColor: "rgba(23,18,12,0.35)",
        borderRadius: 2,
        flexDirection: "row",
        alignItems: "center",
        gap: 3,
    },
    swipeCtaText: {
        color: R.ink,
        fontSize: 9,
    },
    actionSpacer: { flex: 1 },
    textAction: {
        color: R.orange,
        fontSize: 10,
        fontWeight: "600",
    },
    chartRow: {
        marginTop: 10,
        gap: 11,
        paddingBottom: 9,
        paddingRight: 4,
        borderBottomWidth: 2,
        borderBottomColor: "rgba(23,18,12,0.14)",
    },
    chartCard: { width: 104 },
    chartCover: { width: 104, height: 104 },
    chartArt: {
        position: "absolute",
        left: 0,
        top: 0,
        borderWidth: 1,
        borderColor: "rgba(23,18,12,0.32)",
        shadowColor: R.ink,
        shadowOffset: { width: 4, height: 4 },
        shadowOpacity: 0.12,
        shadowRadius: 0,
        elevation: 2,
    },
    rank: {
        position: "absolute",
        left: 5,
        top: 5,
        paddingHorizontal: 4,
        paddingVertical: 1,
        borderRadius: 2,
        backgroundColor: R.paper,
        color: R.ink,
        borderWidth: 1,
        borderColor: "rgba(23,18,12,0.3)",
        fontSize: 11,
        fontWeight: "800",
        fontFamily: "NotoSerifSC",
    },
    plays: {
        position: "absolute",
        right: 5,
        bottom: 5,
        paddingHorizontal: 4,
        paddingVertical: 1,
        borderRadius: 2,
        backgroundColor: "rgba(239,230,212,0.92)",
        borderWidth: 1,
        borderColor: "rgba(23,18,12,0.22)",
    },
    playsText: {
        color: R.ink,
        fontSize: 6.5,
        fontWeight: "600",
    },
    chartTitle: {
        marginTop: 7,
        color: R.ink,
        fontSize: 11,
        fontWeight: "700",
    },
    chartSub: {
        marginTop: 1,
        color: R.text3,
        fontSize: 9,
    },
    chartTop: {
        marginTop: 1,
        color: R.text2,
        fontSize: 9,
    },
    shelfCard: { width: 116 },
    shelfCover: { width: 116, height: 116 },
    deckModal: {
        flex: 1,
        backgroundColor: "rgba(9,8,6,0.92)",
    },
});