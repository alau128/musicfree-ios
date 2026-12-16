import React from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useAtomValue } from "jotai";
import LinearGradient from "react-native-linear-gradient";
import Icon from "@/components/base/icon";
import { ImgAsset } from "@/constants/assetsConst";
import { useMusicHistory } from "@/core/musicHistory";
import { useSheetsBase, useSheetItem } from "@/core/musicSheet";
import { ROUTE_PATH, useNavigate } from "@/core/router";
import TrackPlayer, {
    useCurrentMusic,
    useMusicState,
    useProgress,
} from "@/core/trackPlayer";
import { musicIsPaused } from "@/utils/trackUtils";
import {
    aiDailyStatusAtom,
    getLatestRecord,
} from "@/pages/aiDaily/aiDailyService";
import { modelStatusAtom } from "@/core/model/modelManager";
import useAiDailyAutoTrigger from "@/pages/aiDaily/useAiDailyAutoTrigger";
import { useInfiniteAutoExtend } from "@/pages/aiDaily/infiniteService";
import { useOnlineSheets } from "@/hooks/useOnlineSheets";
import { neteaseAccountAtom } from "@/core/netease/session";
import { neteaseDailyAtom } from "@/core/netease/state";
import { NETEASE_DAILY_SHEET_ID } from "@/core/netease/cloud";
import {
    C,
    Cover,
    Header,
    PRESSED,
    Screen,
    SectionHead,
    ShelfCard,
    SongRow,
} from "./components";

function weekdayOverline() {
    const now = new Date();
    const week = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"];
    return `${week[now.getDay()]} · ${`${now.getHours()}`.padStart(2, "0")}:${`${now.getMinutes()}`.padStart(2, "0")}`;
}

function sheetCover(sheet: any) {
    return sheet?.coverImg || sheet?.artwork;
}

function formatPlayCount(value?: number) {
    if (!value) {
        return "";
    }
    if (value >= 100000000) {
        return `${(value / 100000000).toFixed(1)} 亿`;
    }
    if (value >= 10000) {
        return `${(value / 10000).toFixed(1)} 万`;
    }
    return `${value}`;
}

function NowProgress() {
    const progress = useProgress(1000);
    const percent =
        progress?.duration && progress.duration > 0
            ? Math.min(100, (100 * progress.position) / progress.duration)
            : 0;
    return (
        <View style={styles.nowProgress}>
            <View
                style={[styles.nowProgressFill, { width: `${percent}%` }]}
            />
        </View>
    );
}

export default function CupertinoHome() {
    useAiDailyAutoTrigger();
    useInfiniteAutoExtend();
    const navigate = useNavigate();
    const music = useCurrentMusic();
    const state = useMusicState();
    const history = useMusicHistory();
    const sheets = useSheetsBase();
    const onlineSheets = useOnlineSheets(10);
    const latestRecord = getLatestRecord();
    const dailyStatus = useAtomValue(aiDailyStatusAtom);
    const modelStatus = useAtomValue(modelStatusAtom);
    const neteaseAccount = useAtomValue(neteaseAccountAtom);
    const neteaseDaily = useAtomValue(neteaseDailyAtom);
    const dailySheet = useSheetItem(latestRecord?.sheetId ?? "__no_daily__");

    let neteaseSubtitle = "登录后同步每日推荐与我的歌单";
    if (neteaseAccount) {
        if (neteaseDaily.state === "loading") {
            neteaseSubtitle = "正在读取今日推荐…";
        } else if (
            neteaseDaily.state === "done" &&
            neteaseDaily.songs.length
        ) {
            neteaseSubtitle = `${neteaseDaily.songs.length} 首 · ${neteaseDaily.date}`;
        } else if (neteaseDaily.state === "error") {
            neteaseSubtitle = "加载失败，点开重试";
        } else {
            neteaseSubtitle = `已登录 · ${neteaseAccount.nickname} · 每日 30 首`;
        }
    }

    const paused = musicIsPaused(state);

    const displaySheets = sheets
        .filter(
            sheet =>
                sheet.id !== "favorite" &&
                !sheet.title?.startsWith("AI日推 "),
        )
        .slice(0, 4);

    const dailyTitle =
        latestRecord?.playlistName ||
        (dailyStatus.state === "generating" ? "正在生成" : "AI 日推");
    const dailySubtitle = latestRecord
        ? `${latestRecord.songCount} 首 · 本机生成`
        : modelStatus.setup === "installed"
            ? "点我生成今日歌单"
            : "安装模型后可用";
    const aiCovers = dailySheet.musicList
        .slice(0, 3)
        .map(item => item.artwork);

    const recent = history[0];
    const coverSheets = displaySheets.length
        ? displaySheets
        : sheets.slice(0, 4);

    return (
        <Screen tab="home">
            <Header
                kicker={weekdayOverline()}
                title="Listen Now"
                profile
                showSearch
                onSearch={() => navigate(ROUTE_PATH.SEARCH_PAGE)}
            />

            <Pressable
                accessibilityRole="button"
                accessibilityLabel="搜索唱片、艺人、歌单"
                onPress={() => navigate(ROUTE_PATH.SEARCH_PAGE)}
                style={({ pressed }) => [
                    styles.search,
                    pressed && PRESSED,
                ]}>
                <Icon name="magnifying-glass" size={16} color={C.faint} />
                <Text style={styles.searchPlaceholder}>搜唱片、艺人、歌单</Text>
                <Text style={styles.searchHint}>⌘ K</Text>
            </Pressable>

            <View style={styles.widgetGrid}>
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="打开正在播放"
                    onPress={() => navigate(ROUTE_PATH.MUSIC_DETAIL)}
                    style={({ pressed }) => [
                        styles.nowWidget,
                        pressed && PRESSED,
                    ]}>
                    <Cover
                        uri={music?.artwork}
                        size={430}
                        radius={0}
                        style={styles.nowBg}
                    />
                    <LinearGradient
                        colors={[
                            "rgba(10,7,5,0.92)",
                            "rgba(10,7,5,0.5)",
                            "rgba(10,7,5,0.28)",
                        ]}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 0 }}
                        style={StyleSheet.absoluteFill}
                    />
                    <View style={styles.nowCopy}>
                        <Text style={styles.nowKicker}>NOW PLAYING</Text>
                        <Text numberOfLines={1} style={styles.nowTitle}>
                            {music?.title ?? "还没有播放"}
                        </Text>
                        <Text numberOfLines={1} style={styles.nowArtist}>
                            {music
                                ? [music.artist, music.album]
                                    .filter(Boolean)
                                    .join(" / ")
                                : "从 AI 日推或歌单开始"}
                        </Text>
                    </View>
                    <NowProgress />
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={paused ? "播放" : "暂停"}
                        disabled={!music}
                        onPress={async e => {
                            e.stopPropagation?.();
                            if (!music) {
                                return;
                            }
                            if (paused) {
                                await TrackPlayer.play();
                            } else {
                                await TrackPlayer.pause();
                            }
                        }}
                        style={styles.nowPlay}>
                        <Icon
                            name={paused ? "play" : "pause"}
                            size={15}
                            color={C.accent}
                        />
                    </Pressable>
                </Pressable>

                <View style={styles.widgetRow}>
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="打开 AI 日推"
                        onPress={() => navigate(ROUTE_PATH.AI_DAILY)}
                        style={({ pressed }) => [
                            styles.aiWidget,
                            pressed && PRESSED,
                        ]}>
                        <LinearGradient
                            colors={["#2A1B10", "#0F0B08"]}
                            start={{ x: 1, y: 0 }}
                            end={{ x: 0, y: 1 }}
                            style={StyleSheet.absoluteFill}
                        />
                        <Text style={styles.aiKicker}>
                            {latestRecord
                                ? `AI 日推 · ${latestRecord.songCount} 首`
                                : "AI 日推"}
                        </Text>
                        <Text numberOfLines={1} style={styles.aiTitle}>
                            {dailyTitle}
                        </Text>
                        <Text numberOfLines={1} style={styles.aiSub}>
                            {dailySubtitle}
                        </Text>
                        <View style={styles.aiStack}>
                            {(aiCovers.length
                                ? aiCovers
                                : [ImgAsset.albumDefault, ImgAsset.albumDefault, ImgAsset.albumDefault]
                            ).map((uri, index) => (
                                <Cover
                                    key={index}
                                    uri={uri}
                                    size={40}
                                    radius={7}
                                    style={[
                                        styles.aiStackItem,
                                        index === 0
                                            ? { left: 0, top: 10, opacity: 0.6, transform: [{ rotate: "-8deg" }] }
                                            : index === 1
                                                ? { left: 16, top: 5, opacity: 0.85, transform: [{ rotate: "4deg" }] }
                                                : { left: 32, top: 0 },
                                    ]}
                                />
                            ))}
                        </View>
                    </Pressable>

                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="打开资料库"
                        onPress={() => navigate(ROUTE_PATH.LIBRARY)}
                        style={({ pressed }) => [
                            styles.libWidget,
                            pressed && PRESSED,
                        ]}>
                        <Text style={styles.widgetKicker}>我的歌单</Text>
                        <View style={styles.libGrid}>
                            {(coverSheets.length
                                ? coverSheets
                                : [null, null, null, null]
                            )
                                .slice(0, 4)
                                .map((sheet: any, index) => (
                                    <Cover
                                        key={index}
                                        uri={sheet ? sheetCover(sheet) : undefined}
                                        size={31}
                                        radius={7}
                                    />
                                ))}
                        </View>
                        <Text style={styles.libCount}>
                            {sheets.length} 个货架
                        </Text>
                    </Pressable>
                </View>

                <View style={styles.widgetRow}>
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="打开榜单"
                        onPress={() => navigate(ROUTE_PATH.TOP_LIST)}
                        style={({ pressed }) => [
                            styles.chartWidget,
                            pressed && PRESSED,
                        ]}>
                        <Text style={styles.widgetKicker}>店内榜单</Text>
                        <Text style={styles.widgetTitle}>飙升榜</Text>
                        <Text style={styles.widgetSub}>今日上升最快</Text>
                        <View style={styles.chartBars}>
                            {[40, 70, 52, 90, 100].map((height, index) => (
                                <View
                                    key={index}
                                    style={[
                                        styles.chartBar,
                                        {
                                            height: `${height}%`,
                                            opacity: 0.45 + index * 0.12,
                                        },
                                    ]}
                                />
                            ))}
                        </View>
                    </Pressable>

                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="打开最近播放"
                        onPress={() => navigate(ROUTE_PATH.HISTORY)}
                        style={({ pressed }) => [
                            styles.recentWidget,
                            pressed && PRESSED,
                        ]}>
                        <Text style={styles.widgetKicker}>最近播放</Text>
                        <Text style={styles.widgetTitle}>继续听</Text>
                        <Text numberOfLines={1} style={styles.widgetSub}>
                            {recent
                                ? `${recent.title}`
                                : "还没有播放记录"}
                        </Text>
                        <Cover
                            uri={recent?.artwork}
                            size={44}
                            radius={12}
                            style={styles.recentCover}
                        />
                    </Pressable>
                </View>
            </View>

            <Pressable
                accessibilityRole="button"
                accessibilityLabel="打开网易云每日推荐"
                onPress={() =>
                    navigate(
                        neteaseAccount
                            ? ROUTE_PATH.LOCAL_SHEET_DETAIL
                            : ROUTE_PATH.NETEASE_ACCOUNT,
                        neteaseAccount
                            ? { id: NETEASE_DAILY_SHEET_ID }
                            : undefined,
                    )
                }
                style={({ pressed }) => [
                    styles.neteaseWidget,
                    pressed && PRESSED,
                ]}>
                <View style={styles.neteaseIcon}>
                    <Icon name="user" size={16} color="#FFFFFF" />
                </View>
                <View style={styles.neteaseCopy}>
                    <Text style={styles.widgetKicker}>网易云音乐</Text>
                    <Text numberOfLines={1} style={styles.neteaseTitle}>
                        {neteaseAccount
                            ? `每日推荐 · ${neteaseAccount.nickname}`
                            : "登录网易云账号"}
                    </Text>
                    <Text numberOfLines={1} style={styles.neteaseSub}>
                        {neteaseSubtitle}
                    </Text>
                </View>
                <Icon
                    name="arrow-right-end-on-rectangle"
                    size={14}
                    color={C.faint}
                />
            </Pressable>

            <SectionHead
                title="为你推荐"
                action="全部推荐"
                onAction={() => navigate(ROUTE_PATH.RECOMMEND_SHEETS)}
            />
            <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={styles.shelf}
                contentContainerStyle={styles.shelfContent}>
                {(displaySheets.length ? displaySheets : sheets.slice(0, 4)).map(
                    sheet => (
                        <ShelfCard
                            key={sheet.id}
                            uri={sheetCover(sheet)}
                            title={sheet.title ?? "未命名歌单"}
                            subtitle={
                                sheet.worksNum
                                    ? `${sheet.worksNum} 首`
                                    : sheet.description
                            }
                            onPress={() =>
                                navigate(ROUTE_PATH.LOCAL_SHEET_DETAIL, {
                                    id: sheet.id,
                                })
                            }
                        />
                    ),
                )}
            </ScrollView>

            <SectionHead
                title="在线歌单 · 网易云"
                action="全部"
                onAction={() => navigate(ROUTE_PATH.RECOMMEND_SHEETS)}
            />
            <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={styles.shelf}
                contentContainerStyle={styles.shelfContent}>
                {onlineSheets.slice(0, 8).map(({ pluginHash, item }) => {
                    const sheet = item as any;
                    const playCount = formatPlayCount(sheet.playCount);
                    return (
                        <Pressable
                            key={`online-${item.platform}-${item.id}`}
                            accessibilityRole="button"
                            accessibilityLabel={`在线歌单 ${item.title}`}
                            onPress={() =>
                                navigate(ROUTE_PATH.PLUGIN_SHEET_DETAIL, {
                                    pluginHash,
                                    sheetInfo: item,
                                })
                            }
                            style={({ pressed }) => [
                                styles.onlineCard,
                                pressed && PRESSED,
                            ]}>
                            <View style={styles.onlineArtWrap}>
                                <Cover
                                    uri={sheet.coverImg || sheet.artwork}
                                    size={108}
                                    radius={16}
                                />
                                <View style={styles.onlineBadge}>
                                    <Text style={styles.onlineBadgeText}>
                                        网易云
                                    </Text>
                                </View>
                                {playCount ? (
                                    <View style={styles.onlinePlays}>
                                        <Icon
                                            name="play"
                                            size={8}
                                            color="#FFFFFF"
                                        />
                                        <Text style={styles.onlinePlaysText}>
                                            {playCount}
                                        </Text>
                                    </View>
                                ) : null}
                            </View>
                            <Text numberOfLines={1} style={styles.onlineTitle}>
                                {item.title ?? "在线歌单"}
                            </Text>
                            <Text numberOfLines={1} style={styles.onlineSub}>
                                {item.worksNum
                                    ? `${item.worksNum} 首`
                                    : sheet.creator?.nickname ?? "网易云音乐"}
                            </Text>
                        </Pressable>
                    );
                })}
            </ScrollView>

            <SectionHead
                title="继续听"
                action="全部"
                onAction={() => navigate(ROUTE_PATH.HISTORY)}
            />
            <View style={styles.songList}>
                {(history.length
                    ? history.slice(0, 3)
                    : []
                ).map(item => (
                    <SongRow
                        key={`${item.platform}-${item.id}`}
                        item={item}
                        current={music?.id === item.id}
                        onPress={() =>
                            TrackPlayer.playWithReplacePlayList(
                                item,
                                history,
                            )
                        }
                    />
                ))}
                {!history.length ? (
                    <View style={styles.emptyRow}>
                        <Icon
                            name="musical-note"
                            size={18}
                            color={C.faint}
                        />
                        <Text style={styles.emptyText}>
                            播放几首歌后，这里会出现最近听过的曲目
                        </Text>
                    </View>
                ) : null}
            </View>

            <View style={styles.bottomSpacer} />
        </Screen>
    );
}

const styles = StyleSheet.create({
    search: {
        height: 42,
        borderRadius: 14,
        backgroundColor: C.card,
        borderWidth: 1,
        borderColor: C.line,
        flexDirection: "row",
        alignItems: "center",
        paddingHorizontal: 13,
        gap: 8,
        marginBottom: 14,
    },
    searchPlaceholder: {
        flex: 1,
        color: C.faint,
        fontSize: 11.5,
    },
    searchHint: {
        color: C.faint,
        fontSize: 9,
        fontFamily: "monospace",
    },
    widgetGrid: {
        gap: 10,
    },
    widgetRow: {
        flexDirection: "row",
        gap: 10,
    },
    neteaseWidget: {
        marginTop: 10,
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        padding: 12,
        borderRadius: 22,
        backgroundColor: C.card,
        borderWidth: 1,
        borderColor: C.line,
    },
    neteaseIcon: {
        width: 40,
        height: 40,
        borderRadius: 13,
        backgroundColor: "#C62F2F",
        alignItems: "center",
        justifyContent: "center",
    },
    neteaseCopy: {
        flex: 1,
        minWidth: 0,
    },
    neteaseTitle: {
        marginTop: 5,
        color: C.ink,
        fontSize: 14,
        fontWeight: "700",
        letterSpacing: -0.4,
    },
    neteaseSub: {
        marginTop: 2,
        color: C.faint,
        fontSize: 9.5,
    },
    nowWidget: {
        width: "100%",
        height: 142,
        borderRadius: 22,
        overflow: "hidden",
        backgroundColor: "#17110C",
    },
    nowBg: {
        position: "absolute",
        left: -20,
        top: -140,
        opacity: 0.7,
    },
    nowCopy: {
        position: "absolute",
        left: 14,
        top: 14,
        right: 80,
    },
    nowKicker: {
        color: "rgba(255,255,255,0.62)",
        fontSize: 8,
        fontWeight: "800",
        letterSpacing: 1.4,
    },
    nowTitle: {
        marginTop: 6,
        color: "#FFFFFF",
        fontSize: 19,
        fontWeight: "700",
        letterSpacing: -0.6,
    },
    nowArtist: {
        marginTop: 3,
        color: "rgba(255,255,255,0.62)",
        fontSize: 9.5,
    },
    nowProgress: {
        position: "absolute",
        left: 14,
        right: 72,
        bottom: 15,
        height: 3,
        borderRadius: 2,
        backgroundColor: "rgba(255,255,255,0.18)",
        overflow: "hidden",
    },
    nowProgressFill: {
        height: "100%",
        borderRadius: 2,
        backgroundColor: "#FF7A45",
    },
    nowPlay: {
        position: "absolute",
        right: 13,
        bottom: 11,
        width: 38,
        height: 38,
        borderRadius: 19,
        backgroundColor: "#FFFFFF",
        alignItems: "center",
        justifyContent: "center",
    },
    aiWidget: {
        flex: 1,
        minHeight: 132,
        borderRadius: 22,
        overflow: "hidden",
        padding: 12,
    },
    aiKicker: {
        color: "rgba(255,255,255,0.55)",
        fontSize: 7.5,
        fontWeight: "800",
        letterSpacing: 1.1,
    },
    aiTitle: {
        marginTop: 9,
        color: "#FFFFFF",
        fontSize: 16,
        fontWeight: "700",
        letterSpacing: -0.5,
    },
    aiSub: {
        marginTop: 3,
        color: "rgba(255,255,255,0.55)",
        fontSize: 8.5,
    },
    aiStack: {
        position: "absolute",
        right: 10,
        bottom: 10,
        width: 76,
        height: 54,
    },
    aiStackItem: {
        position: "absolute",
        borderWidth: 1,
        borderColor: "rgba(255,255,255,0.16)",
    },
    libWidget: {
        flex: 1,
        minHeight: 132,
        borderRadius: 22,
        backgroundColor: C.card,
        borderWidth: 1,
        borderColor: C.line,
        padding: 12,
    },
    widgetKicker: {
        color: C.faint,
        fontSize: 7.5,
        fontWeight: "800",
        letterSpacing: 1.1,
    },
    libGrid: {
        width: 70,
        flexDirection: "row",
        flexWrap: "wrap",
        gap: 4,
        marginTop: 10,
    },
    libCount: {
        marginTop: 7,
        color: C.ink,
        fontSize: 10,
        fontWeight: "600",
    },
    chartWidget: {
        flex: 1,
        minHeight: 132,
        borderRadius: 22,
        backgroundColor: C.card,
        borderWidth: 1,
        borderColor: C.line,
        padding: 12,
        overflow: "hidden",
    },
    widgetTitle: {
        marginTop: 9,
        color: C.ink,
        fontSize: 16,
        fontWeight: "700",
        letterSpacing: -0.5,
    },
    widgetSub: {
        marginTop: 3,
        color: C.faint,
        fontSize: 8.5,
    },
    chartBars: {
        position: "absolute",
        left: 12,
        right: 12,
        bottom: 12,
        height: 28,
        flexDirection: "row",
        alignItems: "flex-end",
        gap: 4,
    },
    chartBar: {
        flex: 1,
        borderTopLeftRadius: 3,
        borderTopRightRadius: 3,
        backgroundColor: "#FF7A45",
    },
    recentWidget: {
        flex: 1,
        minHeight: 132,
        borderRadius: 22,
        backgroundColor: C.card,
        borderWidth: 1,
        borderColor: C.line,
        padding: 12,
        overflow: "hidden",
    },
    recentCover: {
        position: "absolute",
        right: 10,
        bottom: 10,
        borderWidth: 1,
        borderColor: C.line,
    },
    shelf: {
        marginHorizontal: -20,
    },
    shelfContent: {
        paddingHorizontal: 20,
    },
    onlineCard: {
        width: 108,
        marginRight: 14,
    },
    onlineArtWrap: {
        width: 108,
        height: 108,
    },
    onlineBadge: {
        position: "absolute",
        left: 6,
        top: 6,
        height: 18,
        paddingHorizontal: 7,
        borderRadius: 9,
        backgroundColor: "rgba(0,0,0,0.55)",
        alignItems: "center",
        justifyContent: "center",
    },
    onlineBadgeText: {
        color: "#FFFFFF",
        fontSize: 7.5,
        fontWeight: "700",
    },
    onlinePlays: {
        position: "absolute",
        right: 6,
        bottom: 6,
        height: 17,
        paddingHorizontal: 6,
        borderRadius: 9,
        backgroundColor: "rgba(0,0,0,0.55)",
        flexDirection: "row",
        alignItems: "center",
        gap: 3,
    },
    onlinePlaysText: {
        color: "#FFFFFF",
        fontSize: 7.5,
        fontWeight: "600",
    },
    onlineTitle: {
        marginTop: 8,
        color: C.ink,
        fontSize: 11.5,
        fontWeight: "600",
    },
    onlineSub: {
        marginTop: 2,
        color: C.faint,
        fontSize: 9.5,
    },
    songList: {
        borderRadius: 18,
        backgroundColor: "rgba(255,255,255,0.72)",
        borderWidth: 1,
        borderColor: "rgba(255,255,255,0.85)",
        paddingHorizontal: 10,
    },
    emptyRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
        paddingVertical: 18,
        paddingHorizontal: 4,
    },
    emptyText: {
        flex: 1,
        color: C.faint,
        fontSize: 10.5,
        lineHeight: 16,
    },
    bottomSpacer: {
        height: 20,
    },
});