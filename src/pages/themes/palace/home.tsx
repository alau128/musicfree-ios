import React from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useAtomValue } from "jotai";
import LinearGradient from "react-native-linear-gradient";
import Icon from "@/components/base/icon";
import { useSheetsBase, useSheetItem } from "@/core/musicSheet";
import { ROUTE_PATH, useNavigate } from "@/core/router";
import TrackPlayer from "@/core/trackPlayer";
import {
    aiDailyStatusAtom,
    getLatestRecord,
} from "@/pages/aiDaily/aiDailyService";
import useAiDailyAutoTrigger from "@/pages/aiDaily/useAiDailyAutoTrigger";
import { useInfiniteAutoExtend } from "@/pages/aiDaily/infiniteService";
import { useOnlineSheets } from "@/hooks/useOnlineSheets";
import {
    CineCover,
    Marquee,
    P,
    PRESSED,
    Page,
    Rail,
    SectionHead,
} from "./components";

export default function PalaceHome() {
    useAiDailyAutoTrigger();
    useInfiniteAutoExtend();
    const navigate = useNavigate();
    const sheets = useSheetsBase();
    // 订阅日推状态: 生成完成后首页需要重新读取最新记录
    useAtomValue(aiDailyStatusAtom);
    const latestRecord = getLatestRecord();
    const dailySheet = useSheetItem(latestRecord?.sheetId ?? "__no_daily__");
    const favorite = useSheetItem("favorite");
    const online = useOnlineSheets(8);

    const dailyList = dailySheet.musicList ?? [];
    const dailyCover =
        dailySheet.coverImg ||
        dailySheet.artwork ||
        dailyList[0]?.artwork;
    const displaySheets = sheets.filter(
        sheet =>
            sheet.id !== "favorite" && !sheet.title?.startsWith("AI日推 "),
    );
    const doubleFeature = online.slice(0, 2);
    const featureTitle = latestRecord?.playlistName || "周末精选";
    const featureSub = latestRecord
        ? `AI 日推 · ${dailyList.length} 首`
        : "AI 日推 · 今晚的节目";

    return (
        <Page
            ticket
            scroll={false}
            marquee={
                <Marquee
                    kicker="AL 影院"
                    title="正在热映"
                    right="AL · 本机"
                />
            }>
            <View style={styles.layout}>
                <Rail active="今日" />
                <ScrollView
                    showsVerticalScrollIndicator={false}
                    style={styles.main}
                    contentContainerStyle={styles.mainContent}>
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="打开 AI 日推"
                        onPress={() => navigate(ROUTE_PATH.AI_DAILY)}
                        style={({ pressed }) => [
                            styles.poster,
                            pressed && PRESSED,
                        ]}>
                        <View style={styles.posterFrame}>
                            <CineCover
                                uri={dailyCover}
                                size={300}
                                radius={0}
                                style={styles.posterBg}
                            />
                            <LinearGradient
                                colors={[
                                    "rgba(5,6,8,0.08)",
                                    "rgba(5,6,8,0.44)",
                                    "rgba(5,6,8,0.96)",
                                ]}
                                locations={[0, 0.45, 1]}
                                style={StyleSheet.absoluteFill}
                            />
                            <View style={styles.formatTop}>
                                <View style={styles.formatDot} />
                                <Text style={styles.formatTopText}>
                                    全景声
                                </Text>
                            </View>
                            <View style={styles.featureBadge}>
                                <Text style={styles.feature}>
                                    正在热映
                                </Text>
                            </View>
                            <View style={styles.posterCopy}>
                                <Text
                                    numberOfLines={2}
                                    style={styles.posterTitle}>
                                    {featureTitle}
                                </Text>
                                <Text style={styles.posterSub}>
                                    {featureSub}
                                </Text>
                                <View style={styles.formatRow}>
                                    {[
                                        "4K 激光",
                                        "全景声",
                                        "1 号厅",
                                    ].map(item => (
                                        <Text
                                            key={item}
                                            style={styles.formatChip}>
                                            {item}
                                        </Text>
                                    ))}
                                </View>
                                <View style={styles.posterActions}>
                                    <Pressable
                                        accessibilityRole="button"
                                        accessibilityLabel="入场播放"
                                        onPress={() => {
                                            if (dailyList.length) {
                                                TrackPlayer.playWithReplacePlayList(
                                                    dailyList[0],
                                                    dailyList,
                                                );
                                            } else {
                                                navigate(
                                                    ROUTE_PATH.AI_DAILY,
                                                );
                                            }
                                        }}
                                        style={({ pressed }) => [
                                            styles.playBtn,
                                            pressed && PRESSED,
                                        ]}>
                                        <Icon
                                            name="play"
                                            size={10}
                                            color={P.onAmber}
                                        />
                                        <Text style={styles.playText}>
                                            入场 · 播放{" "}
                                            {dailyList.length} 首
                                        </Text>
                                    </Pressable>
                                    <View style={styles.seatChip}>
                                        <Text style={styles.seatText}>
                                            座位 F-06
                                        </Text>
                                    </View>
                                </View>
                            </View>
                        </View>
                    </Pressable>

                    <View style={styles.showtimes}>
                        <View style={styles.showDot} />
                        <Text style={styles.showtimesLabel}>
                            今日日推
                        </Text>
                        <Text style={[styles.showtime, styles.showtimeOn]}>
                            {dailyList.length} 首
                        </Text>
                        <Text style={styles.showtime}>
                            {latestRecord?.degraded ? "降级" : "本机"}
                        </Text>
                        <Text style={styles.showtime}>0 流量</Text>
                        <Text style={styles.showtimesHall}>
                            AL · 本机
                        </Text>
                    </View>

                    <SectionHead
                        title="首映推荐"
                        action="全部"
                        onAction={() => navigate(ROUTE_PATH.RECOMMEND_SHEETS)}
                    />
                    <View style={styles.stillRow}>
                        {online.slice(0, 3).map(({ pluginHash, item }, index) => (
                            <Pressable
                                key={`${item.platform}-${item.id}`}
                                accessibilityRole="button"
                                accessibilityLabel={`推荐歌单 ${item.title}`}
                                onPress={() =>
                                    navigate(ROUTE_PATH.PLUGIN_SHEET_DETAIL, {
                                        pluginHash,
                                        sheetInfo: item,
                                    })
                                }
                                style={({ pressed }) => [
                                    styles.still,
                                    pressed && PRESSED,
                                ]}>
                                <View style={styles.stillFrame}>
                                    <CineCover
                                        uri={item.coverImg || item.artwork}
                                        size={88}
                                        radius={0}
                                    />
                                    <View style={styles.stillNoTab}>
                                        <Text style={styles.stillNo}>
                                            {`${index + 1}`.padStart(2, "0")}
                                        </Text>
                                    </View>
                                </View>
                                <Text
                                    numberOfLines={1}
                                    style={styles.stillTitle}>
                                    {item.title}
                                </Text>
                                <Text style={styles.stillSub}>
                                    {item.worksNum
                                        ? `${item.worksNum} 首`
                                        : item.platform}
                                </Text>
                            </Pressable>
                        ))}
                    </View>

                    <SectionHead
                        title="我的歌单"
                        action="歌单"
                        onAction={() =>
                            navigate(ROUTE_PATH.LIBRARY, {
                                tab: "sheets",
                            })
                        }
                    />
                    <View style={styles.archive}>
                        {[
                            {
                                title: "我喜欢",
                                sub: `${favorite.musicList?.length ?? 0} 首`,
                                art:
                                    favorite.coverImg ||
                                    favorite.artwork,
                                id: "favorite",
                            },
                            ...displaySheets.slice(0, 2).map(sheet => ({
                                title: sheet.title ?? "未命名歌单",
                                sub: `${sheet.worksNum ?? 0} 首`,
                                art: sheet.coverImg || sheet.artwork,
                                id: sheet.id,
                            })),
                        ]
                            .slice(0, 3)
                            .map((row, index) => (
                                <Pressable
                                    key={`${row.id}-${index}`}
                                    accessibilityRole="button"
                                    accessibilityLabel={row.title}
                                    onPress={() =>
                                        navigate(
                                            ROUTE_PATH.LOCAL_SHEET_DETAIL,
                                            { id: row.id },
                                        )
                                    }
                                    style={({ pressed }) => [
                                        styles.print,
                                        pressed && PRESSED,
                                    ]}>
                                    <View style={styles.printFrame}>
                                        <CineCover
                                            uri={row.art}
                                            size={88}
                                            radius={0}
                                        />
                                    </View>
                                    <Text
                                        numberOfLines={1}
                                        style={styles.archiveTitle}>
                                        {row.title}
                                    </Text>
                                    <Text style={styles.archiveSub}>
                                        {row.sub}
                                    </Text>
                                </Pressable>
                            ))}
                    </View>

                    <SectionHead
                        title="双片连映"
                        action="换一组"
                        onAction={() => navigate(ROUTE_PATH.RECOMMEND_SHEETS)}
                    />
                    <View style={styles.double}>
                        {doubleFeature.map(({ pluginHash, item }, index) => (
                            <Pressable
                                key={`${item.platform}-${item.id}`}
                                accessibilityRole="button"
                                accessibilityLabel={`双片 ${item.title}`}
                                onPress={() =>
                                    navigate(ROUTE_PATH.PLUGIN_SHEET_DETAIL, {
                                        pluginHash,
                                        sheetInfo: item,
                                    })
                                }
                                style={({ pressed }) => [
                                    styles.stub,
                                    pressed && PRESSED,
                                ]}>
                                <View style={styles.stubPerf} />
                                <CineCover
                                    uri={item.coverImg || item.artwork}
                                    size={38}
                                    radius={0}
                                />
                                <View style={styles.stubCopy}>
                                    <Text style={styles.stubKicker}>
                                        双片连映 ·{" "}
                                        {`${index + 1}`.padStart(2, "0")}
                                    </Text>
                                    <Text
                                        numberOfLines={1}
                                        style={styles.stubTitle}>
                                        {item.title}
                                    </Text>
                                    <Text
                                        numberOfLines={1}
                                        style={styles.stubSub}>
                                        {item.artist || "网易云"} ·{" "}
                                        {item.worksNum ?? 0} 首
                                    </Text>
                                </View>
                                <Text style={styles.stubNo}>
                                    {`${index + 1}`.padStart(2, "0")}
                                </Text>
                            </Pressable>
                        ))}
                    </View>

                </ScrollView>
            </View>
        </Page>
    );
}

const styles = StyleSheet.create({
    layout: {
        flex: 1,
        flexDirection: "row",
    },
    main: {
        flex: 1,
    },
    mainContent: {
        paddingHorizontal: 12,
        paddingBottom: 96,
    },
    poster: {
        height: 218,
    },
    posterFrame: {
        flex: 1,
        padding: 14,
        justifyContent: "flex-end",
        overflow: "hidden",
        borderWidth: 1,
        borderColor: "rgba(232,180,100,0.32)",
        backgroundColor: P.panel,
        borderRadius: 2,
        shadowColor: P.brass,
        shadowOffset: { width: 0, height: 10 },
        shadowOpacity: 0.13,
        shadowRadius: 26,
        elevation: 8,
    },
    innerFrame: {
        position: "absolute",
        left: 4,
        right: 4,
        top: 4,
        bottom: 4,
        borderWidth: 1,
        borderColor: "rgba(232,180,100,0.24)",
        zIndex: 3,
    },
    posterBg: {
        position: "absolute",
        left: "50%",
        marginLeft: -150,
        top: -42,
        opacity: 0.9,
    },
    rivetTL: {
        position: "absolute",
        left: 8,
        top: 8,
        width: 5,
        height: 5,
        borderRadius: 3,
        backgroundColor: P.text3,
        zIndex: 4,
    },
    rivetTR: {
        position: "absolute",
        right: 8,
        top: 8,
        width: 5,
        height: 5,
        borderRadius: 3,
        backgroundColor: P.text3,
        zIndex: 4,
    },
    rivetBL: {
        position: "absolute",
        left: 8,
        bottom: 8,
        width: 5,
        height: 5,
        borderRadius: 3,
        backgroundColor: P.text3,
        zIndex: 4,
    },
    rivetBR: {
        position: "absolute",
        right: 8,
        bottom: 8,
        width: 5,
        height: 5,
        borderRadius: 3,
        backgroundColor: P.text3,
        zIndex: 4,
    },
    featureBadge: {
        position: "absolute",
        left: 12,
        top: 12,
        paddingHorizontal: 7,
        paddingVertical: 3,
        backgroundColor: "rgba(5,6,8,0.55)",
        borderWidth: 1,
        borderColor: "rgba(232,180,100,0.4)",
        zIndex: 4,
    },
    feature: {
        color: P.brass,
        fontSize: 5.5,
        fontWeight: "800",
        letterSpacing: 1.4,
    },
    formatTop: {
        position: "absolute",
        right: 12,
        top: 12,
        flexDirection: "row",
        alignItems: "center",
        gap: 4,
        paddingHorizontal: 7,
        paddingVertical: 4,
        backgroundColor: "rgba(5,6,8,0.55)",
        borderWidth: 1,
        borderColor: "rgba(232,180,100,0.3)",
        zIndex: 4,
    },
    formatDot: {
        width: 4,
        height: 4,
        borderRadius: 2,
        backgroundColor: P.brass,
    },
    formatTopText: {
        color: P.text2,
        fontSize: 5,
        letterSpacing: 0.8,
        fontWeight: "700",
    },
    formatRow: {
        flexDirection: "row",
        gap: 5,
        marginTop: 9,
    },
    formatChip: {
        color: "#D9C7A4",
        fontSize: 5,
        letterSpacing: 0.8,
        borderWidth: 1,
        borderColor: "rgba(232,180,100,0.26)",
        paddingHorizontal: 5,
        paddingVertical: 2,
        fontWeight: "600",
    },
    seatChip: {
        height: 28,
        paddingHorizontal: 10,
        borderRadius: 14,
        borderWidth: 1,
        borderColor: "rgba(232,180,100,0.26)",
        alignItems: "center",
        justifyContent: "center",
    },
    seatText: {
        color: P.text2,
        fontSize: 7.5,
        fontWeight: "600",
    },
    admitStamp: {
        position: "absolute",
        right: 14,
        bottom: 16,
        paddingHorizontal: 7,
        paddingVertical: 4,
        borderWidth: 1.5,
        borderColor: "rgba(232,180,100,0.30)",
        transform: [{ rotate: "-8deg" }],
        zIndex: 6,
    },
    admitText: {
        color: P.brass,
        fontFamily: "monospace",
        fontSize: 5.5,
        fontWeight: "800",
        letterSpacing: 0.8,
    },
    posterCopy: {
        zIndex: 5,
    },
    posterTitle: {
        marginTop: 2,
        color: P.text,
        fontFamily: "sans-serif",
        fontSize: 30,
        fontWeight: "700",
        letterSpacing: -0.8,
    },
    posterSub: {
        marginTop: 3,
        color: P.text2,
        fontSize: 8,
    },
    posterActions: {
        marginTop: 9,
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
    },
    playBtn: {
        height: 28,
        alignSelf: "flex-start",
        paddingHorizontal: 12,
        backgroundColor: P.brass,
        borderWidth: 1,
        borderColor: P.brassDim,
        borderRadius: 14,
        flexDirection: "row",
        alignItems: "center",
        gap: 5,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 3 },
        shadowOpacity: 0.35,
        shadowRadius: 0,
        elevation: 3,
    },
    playText: {
        color: P.onAmber,
        fontSize: 8,
        fontWeight: "800",
    },
    ticketChip: {
        position: "absolute",
        right: 12,
        top: 12,
        paddingHorizontal: 7,
        paddingVertical: 4,
        backgroundColor: P.panel3,
        borderWidth: 1,
        borderColor: P.paperHi,
        transform: [{ rotate: "2deg" }],
        zIndex: 6,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 3 },
        shadowOpacity: 0.55,
        shadowRadius: 6,
        elevation: 4,
    },
    ticketNo: {
        color: P.ink,
        fontSize: 6,
        fontFamily: "monospace",
        letterSpacing: 0.8,
    },
    showtimes: {
        marginTop: 8,
        height: 38,
        paddingHorizontal: 9,
        flexDirection: "row",
        alignItems: "center",
        gap: 9,
        borderWidth: 1,
        borderColor: P.lineStrong,
        backgroundColor: "rgba(255,255,255,0.03)",
    },
    showDot: {
        width: 5,
        height: 5,
        borderRadius: 3,
        backgroundColor: P.brass,
        shadowColor: P.brass,
        shadowOffset: { width: 0, height: 0 },
        shadowOpacity: 0.8,
        shadowRadius: 5,
        elevation: 3,
    },
    showtimesLabel: {
        color: P.brassDim,
        fontSize: 5.5,
        letterSpacing: 1,
        fontWeight: "800",
    },
    showtime: {
        color: P.text2,
        fontFamily: "monospace",
        fontSize: 8.5,
        fontWeight: "700",
        height: 22,
        lineHeight: 20,
        paddingHorizontal: 7,
        borderWidth: 1,
        borderColor: "rgba(255,255,255,0.10)",
        borderRadius: 4,
    },
    showtimeOn: {
        backgroundColor: P.brass,
        borderColor: P.brass,
        color: P.onAmber,
    },
    showtimesHall: {
        marginLeft: "auto",
        color: P.text3,
        fontSize: 5.5,
        letterSpacing: 0.6,
    },
    stillRow: {
        flexDirection: "row",
        gap: 8,
    },
    still: {
        flex: 1,
        minWidth: 0,
    },
    stillFrame: {
        width: 88,
        height: 88,
        borderWidth: 1,
        borderColor: "rgba(232,180,100,0.24)",
        borderRadius: 6,
        overflow: "hidden",
        backgroundColor: P.panel,
    },
    stillNoTab: {
        position: "absolute",
        left: 0,
        top: 0,
        paddingHorizontal: 4,
        paddingVertical: 1,
        backgroundColor: P.brass,
    },
    stillNo: {
        color: P.onAmber,
        fontSize: 6,
        fontFamily: "monospace",
        fontWeight: "800",
    },
    stillTitle: {
        marginTop: 5,
        color: P.text,
        fontFamily: "sans-serif",
        fontSize: 9.5,
        fontWeight: "700",
    },
    stillSub: {
        marginTop: 2,
        color: P.text2,
        fontSize: 7,
    },
    archive: {
        flexDirection: "row",
        gap: 8,
    },
    print: {
        flex: 1,
        minWidth: 0,
        padding: 6,
        paddingBottom: 10,
        backgroundColor: "rgba(255,255,255,0.035)",
        borderWidth: 1,
        borderColor: "rgba(255,255,255,0.08)",
        borderRadius: 8,
    },
    printTilt: {
        transform: [{ rotate: "1.2deg" }],
    },
    printFrame: {
        width: 88,
        height: 88,
        borderWidth: 1,
        borderColor: "rgba(255,255,255,0.06)",
        borderRadius: 4,
        overflow: "hidden",
    },
    archiveTitle: {
        marginTop: 5,
        color: P.ink,
        fontFamily: "sans-serif",
        fontSize: 9,
        fontWeight: "700",
    },
    archiveSub: {
        marginTop: 1,
        color: P.text3,
        fontSize: 7,
    },
    double: {
        gap: 8,
    },
    stub: {
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
        padding: 9,
        backgroundColor: "rgba(255,255,255,0.035)",
        borderWidth: 1,
        borderColor: "rgba(255,255,255,0.08)",
        borderRadius: 8,
    },
    stubTilt: {
        transform: [{ rotate: "0.6deg" }],
    },
    stubPerf: {
        position: "absolute",
        left: 56,
        top: 5,
        bottom: 5,
        borderLeftWidth: 1,
        borderStyle: "dashed",
        borderColor: "rgba(255,255,255,0.10)",
    },
    stubCopy: {
        flex: 1,
        minWidth: 0,
    },
    stubKicker: {
        color: P.brassDim,
        fontSize: 5.5,
        fontWeight: "800",
        letterSpacing: 1,
    },
    stubTitle: {
        marginTop: 2,
        color: P.text,
        fontFamily: "sans-serif",
        fontSize: 11,
        fontWeight: "700",
    },
    stubSub: {
        marginTop: 1,
        color: P.text3,
        fontSize: 7,
    },
    stubNo: {
        color: P.brassDim,
        fontFamily: "sans-serif",
        fontSize: 18,
        fontWeight: "700",
    },
});