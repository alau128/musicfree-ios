import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useNavigation } from "@react-navigation/native";
import { FlashList } from "@shopify/flash-list";
import StatusBar from "@/components/base/statusBar";
import Icon from "@/components/base/icon";
import { showPanel } from "@/components/panels/usePanel";
import { ROUTE_PATH, useParams } from "@/core/router";
import { useSheetItem } from "@/core/musicSheet";
import {
    isNeteaseDailySheetId,
    isNeteaseSheetId,
} from "@/core/netease/cloud";
import TrackPlayer, { useCurrentMusic } from "@/core/trackPlayer";
import { useSheetNote } from "@/pages/themes/cupertino/useSheetNote";
import {
    CineCover,
    Marquee,
    PaperCard,
    P,
    PRESSED,
    TicketPlayer,
    formatDuration,
} from "./components";

export default function PalaceSheetDetail() {
    const insets = useSafeAreaInsets();
    const navigation = useNavigation<any>();
    const { id = "favorite" } = useParams<"local-sheet-detail">();
    const sheet = useSheetItem(id);
    const current = useCurrentMusic();
    const { note } = useSheetNote(sheet);

    const musicList = sheet.musicList ?? [];
    const cover = sheet.coverImg || sheet.artwork || musicList[0]?.artwork;
    const total = musicList.reduce(
        (acc, item) => acc + (item.duration ?? 0),
        0,
    );
    const isNetease = isNeteaseSheetId(id);
    const isNeteaseDaily = isNeteaseDailySheetId(id);

    const header = (
        <View>
            <Marquee
                kicker="AL 影院"
                title="今日节目单"
                right={`${musicList.length} 首 · 全景声`}
                onBack={() => navigation.goBack()}
            />

            <PaperCard style={styles.playbill} rotation={-1.2}>
                <View style={styles.playbillHead}>
                    <Text style={styles.playbillPresents}>
                        AL 影院呈现
                    </Text>
                    <Text style={styles.playbillHeld}>正在热映</Text>
                </View>
                <View style={styles.playbillMain}>
                    <View style={styles.playbillArt}>
                        <CineCover uri={cover} size={108} radius={0} />
                        <View style={styles.playbillCountChip}>
                            <Text style={styles.playbillCount}>
                                {musicList.length}
                            </Text>
                            <Text style={styles.playbillTracks}>首</Text>
                        </View>
                    </View>
                    <View style={styles.playbillCopy}>
                        <Text style={styles.playbillKicker}>
                            AL片单
                        </Text>
                        <Text
                            numberOfLines={2}
                            adjustsFontSizeToFit
                            minimumFontScale={0.62}
                            style={styles.playbillTitle}>
                            {sheet.title || "未命名歌单"}
                        </Text>
                        <Text style={styles.playbillSub}>
                            {Math.floor(total / 3600)}H{" "}
                            {Math.floor((total % 3600) / 60)}M ·{" "}
                            {isNetease
                                ? isNeteaseDaily
                                    ? "网易云每日推荐"
                                    : "网易云歌单"
                                : sheet.platform || "本机"}
                        </Text>
                        <View style={styles.playbillTags}>
                            {["全景声", "4K 激光", "1 号厅"].map(tag => (
                                <Text key={tag} style={styles.playbillTag}>
                                    {tag}
                                </Text>
                            ))}
                        </View>
                    </View>
                </View>
                <Text style={styles.playbillQuote}>
                    “给夜路留一盏灯。”
                </Text>
                <Text style={styles.playbillSign}>— AL 放映员</Text>
                <View style={styles.playbillActions}>
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="入场播放"
                        onPress={() => {
                            if (musicList.length) {
                                TrackPlayer.playWithReplacePlayList(
                                    musicList[0],
                                    musicList,
                                );
                            }
                        }}
                        style={({ pressed }) => [
                            styles.playbillPlay,
                            pressed && PRESSED,
                        ]}>
                        <Icon name="play" size={11} color={P.onAmber} />
                        <Text style={styles.playbillPlayText}>
                            入场 · 播放
                        </Text>
                    </Pressable>
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="预定"
                        onPress={() =>
                            showPanel("AddToMusicSheet", {
                                musicItem: musicList,
                                newSheetDefaultName: sheet.title,
                            })
                        }
                        style={({ pressed }) => [
                            styles.playbillGhost,
                            pressed && PRESSED,
                        ]}>
                        <Text style={styles.playbillGhostText}>加入片单</Text>
                    </Pressable>
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="下载"
                        onPress={() =>
                            navigation.navigate(ROUTE_PATH.DOWNLOADING)
                        }
                        style={({ pressed }) => [
                            styles.playbillGhost,
                            pressed && PRESSED,
                        ]}>
                        <Text style={styles.playbillGhostText}>下载</Text>
                    </Pressable>
                </View>
            </PaperCard>

            <PaperCard style={styles.castCard}>
                <View style={styles.castHead}>
                    <Text style={styles.castKicker}>出演</Text>
                    <Text style={styles.castMeta}>参演艺人</Text>
                </View>
                <View style={styles.cast}>
                    {musicList.slice(0, 4).map((item, index) => (
                        <CineCover
                            key={`${item.platform}-${item.id}-${index}`}
                            uri={item.artwork}
                            size={34}
                            radius={17}
                            style={styles.castItem}
                        />
                    ))}
                    {musicList.length > 4 ? (
                        <View style={styles.castMore}>
                            <Text style={styles.castMoreText}>
                            +{musicList.length - 4}
                            </Text>
                        </View>
                    ) : null}
                </View>
            </PaperCard>

            <View style={styles.programHead}>
                <Text style={styles.programTitle}>今日节目单</Text>
                <Text style={styles.programSide}>
                    A 面 · 01–{Math.min(24, musicList.length)}
                </Text>
            </View>
        </View>
    );

    return (
        <View style={[styles.root, { paddingTop: insets.top }]}>
            <StatusBar barStyle="light-content" backgroundColor={P.deep} />
            <FlashList
                data={musicList}
                keyExtractor={(item, index) =>
                    `${item.platform}-${item.id}-${index}`
                }
                estimatedItemSize={36}
                ListHeaderComponent={header}
                renderItem={({ item, index }) => {
                    const isB = index >= 24;
                    const active =
                        current?.platform === item.platform &&
                        current?.id === item.id;
                    return (
                        <View>
                            <Pressable
                                accessibilityRole="button"
                                onPress={() =>
                                    TrackPlayer.playWithReplacePlayList(
                                        item,
                                        musicList,
                                    )
                                }
                                style={({ pressed }) => [
                                    styles.programRow,
                                    pressed && PRESSED,
                                ]}>
                                <Text
                                    style={[
                                        styles.programNo,
                                        active && styles.programNoOn,
                                    ]}>
                                    {`${isB ? "B" : "A"}${
                                        isB ? index - 23 : index + 1
                                    }`}
                                </Text>
                                <Text
                                    numberOfLines={1}
                                    style={[
                                        styles.programName,
                                        active && styles.programNameOn,
                                    ]}>
                                    {item.title}
                                </Text>
                                <Text style={styles.programTime}>
                                    {formatDuration(item.duration)}
                                </Text>
                            </Pressable>
                        </View>
                    );
                }}
                ListFooterComponent={
                    <View style={styles.footer}>
                        <PaperCard style={styles.note} rotation={-1}>
                            <Text style={styles.noteKicker}>放映员手记</Text>
                            <Text style={styles.noteText}>{note}</Text>
                            <Text style={styles.noteSign}>— AL 放映员</Text>
                        </PaperCard>

                        <View style={styles.sideBBlock}>
                            <View style={styles.sideBRow}>
                                <Text style={styles.sideBLabel}>B 面节目</Text>
                                <Text style={styles.sideBValue}>
                                    {Math.max(0, musicList.length - 24)}{" "}
                                    首
                                </Text>
                                <Text style={styles.sideBAction}>切换</Text>
                            </View>
                        </View>

                        <View style={styles.ticket}>
                            <Text style={styles.ticketAdmit}>电子票</Text>
                            <View style={styles.ticketMain}>
                                <Text style={styles.ticketTitle}>
                                    {sheet.title || "未命名歌单"} · A 面
                                </Text>
                                <Text style={styles.ticketSub}>
                                    {musicList.length} 首 ·{" "}
                                    {formatDuration(total)} ·{" "}
                                    {isNetease ? "NETEASE" : "LOCAL"}
                                </Text>
                            </View>
                            <Pressable
                                accessibilityRole="button"
                                accessibilityLabel="下载"
                                onPress={() =>
                                    navigation.navigate(
                                        ROUTE_PATH.DOWNLOADING,
                                    )
                                }
                                style={({ pressed }) => [
                                    styles.ticketBtn,
                                    pressed && PRESSED,
                                ]}>
                                <Text style={styles.ticketBtnText}>下载</Text>
                            </Pressable>
                        </View>
                    </View>
                }
                showsVerticalScrollIndicator={false}
                contentContainerStyle={styles.listContent}
                ListEmptyComponent={
                    sheet.$cloudLoading ? (
                        <Text style={styles.emptyText}>
                            正在从网易云同步歌单…
                        </Text>
                    ) : sheet.$cloudError ? (
                        <Pressable
                            accessibilityRole="button"
                            accessibilityLabel="重新从网易云同步歌单"
                            onPress={() => sheet.$cloudReload?.()}
                            style={({ pressed }) => [
                                styles.retryBtn,
                                pressed && PRESSED,
                            ]}>
                            <Text style={styles.retryBtnText}>
                                {`同步失败：${sheet.$cloudError} · 点击重试`}
                            </Text>
                        </Pressable>
                    ) : (
                        <Text style={styles.emptyText}>
                            这个歌单还没有歌曲
                        </Text>
                    )
                }
            />
            <TicketPlayer />
        </View>
    );
}

const styles = StyleSheet.create({
    emptyText: {
        color: P.text3,
        fontSize: 12,
        textAlign: "center",
        paddingVertical: 28,
    },
    retryBtn: {
        alignSelf: "center",
        marginVertical: 22,
        paddingHorizontal: 16,
        paddingVertical: 10,
        borderWidth: 1,
        borderColor: P.brassDim,
        backgroundColor: P.panel2,
    },
    retryBtnText: {
        color: P.brass,
        fontSize: 11,
        fontWeight: "600",
        textAlign: "center",
    },
    root: {
        flex: 1,
        backgroundColor: P.bg,
    },
    listContent: {
        paddingHorizontal: 16,
        paddingBottom: 96,
    },
    playbill: {
        marginTop: 10,
        padding: 12,
    },
    playbillHead: {
        flexDirection: "row",
        justifyContent: "space-between",
    },
    playbillPresents: {
        color: P.brassDim,
        fontSize: 6,
        fontWeight: "800",
        letterSpacing: 1.3,
    },
    playbillHeld: {
        color: P.brassDim,
        fontSize: 6,
        fontFamily: "monospace",
        letterSpacing: 1,
    },
    playbillMain: {
        marginTop: 10,
        flexDirection: "row",
        gap: 12,
        alignItems: "center",
    },
    playbillArt: {
        width: 118,
        height: 118,
        padding: 4,
        backgroundColor: P.panel,
        borderWidth: 1,
        borderColor: "rgba(232,180,100,0.24)",
        borderRadius: 6,
        overflow: "hidden",
    },
    playbillCountChip: {
        position: "absolute",
        left: 7,
        bottom: 7,
        zIndex: 2,
    },
    playbillCount: {
        color: "#FFFFFF",
        fontFamily: "sans-serif",
        fontSize: 26,
        fontWeight: "600",
        lineHeight: 27,
        textShadowColor: "rgba(0,0,0,0.55)",
        textShadowOffset: { width: 0, height: 1 },
        textShadowRadius: 3,
    },
    playbillTracks: {
        marginTop: -2,
        color: "rgba(255,255,255,0.62)",
        fontFamily: "monospace",
        fontSize: 4.5,
        letterSpacing: 1.2,
        fontWeight: "700",
        textShadowColor: "rgba(0,0,0,0.5)",
        textShadowOffset: { width: 0, height: 1 },
        textShadowRadius: 2,
    },
    playbillCopy: {
        flex: 1,
        minWidth: 0,
        justifyContent: "center",
    },
    playbillKicker: {
        color: P.brassDim,
        fontSize: 5.5,
        letterSpacing: 1,
    },
    playbillTitle: {
        marginTop: 5,
        color: P.ink,
        fontFamily: "sans-serif",
        fontSize: 26,
        fontWeight: "700",
        letterSpacing: -0.6,
    },
    playbillSub: {
        marginTop: 4,
        color: P.text3,
        fontSize: 8,
    },
    playbillTags: {
        marginTop: 8,
        flexDirection: "row",
        flexWrap: "wrap",
        gap: 4,
    },
    playbillTag: {
        paddingHorizontal: 5,
        paddingVertical: 2,
        borderWidth: 1,
        borderColor: "rgba(255,255,255,0.06)",
        color: P.text3,
        fontSize: 5.5,
    },
    playbillQuote: {
        marginTop: 10,
        color: P.ink,
        fontFamily: "sans-serif",
        fontSize: 10,
        lineHeight: 15,
    },
    playbillSign: {
        marginTop: 3,
        color: P.text3,
        fontSize: 6.5,
        textAlign: "right",
    },
    playbillActions: {
        marginTop: 10,
        flexDirection: "row",
        gap: 6,
    },
    playbillPlay: {
        flex: 1,
        height: 32,
        backgroundColor: P.brass,
        borderWidth: 1,
        borderColor: P.brassDim,
        borderRadius: 16,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 5,
    },
    playbillPlayText: {
        color: P.onAmber,
        fontSize: 8,
        fontWeight: "800",
    },
    playbillGhost: {
        height: 32,
        paddingHorizontal: 12,
        borderWidth: 1,
        borderColor: "rgba(255,255,255,0.10)",
        alignItems: "center",
        justifyContent: "center",
    },
    playbillGhostText: {
        color: P.brassDim,
        fontSize: 7.5,
    },
    castCard: {
        marginTop: 12,
        padding: 10,
    },
    castHead: {
        flexDirection: "row",
        justifyContent: "space-between",
    },
    castKicker: {
        color: P.brassDim,
        fontSize: 6,
        letterSpacing: 1.2,
        fontWeight: "800",
    },
    castMeta: {
        color: P.text3,
        fontSize: 5.5,
        fontFamily: "monospace",
    },
    cast: {
        marginTop: 6,
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
    },
    castItem: {
        borderWidth: 1,
        borderColor: "rgba(255,255,255,0.06)",
    },
    castMore: {
        width: 34,
        height: 34,
        borderRadius: 17,
        borderWidth: 1,
        borderStyle: "dashed",
        borderColor: "rgba(255,255,255,0.10)",
        alignItems: "center",
        justifyContent: "center",
    },
    castMoreText: {
        color: P.text3,
        fontSize: 8,
    },
    programHead: {
        marginTop: 12,
        paddingHorizontal: 10,
        paddingVertical: 8,
        flexDirection: "row",
        alignItems: "baseline",
        justifyContent: "space-between",
        backgroundColor: P.paperMain,
        borderWidth: 1,
        borderBottomWidth: 0,
        borderColor: "rgba(255,255,255,0.08)",
    },
    programTitle: {
        color: P.ink,
        fontFamily: "sans-serif",
        fontSize: 14,
        fontWeight: "700",
    },
    programSide: {
        color: P.brassDim,
        fontSize: 6,
        letterSpacing: 0.8,
    },
    programRow: {
        minHeight: 34,
        paddingHorizontal: 10,
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
        borderBottomWidth: 1,
        borderBottomColor: "rgba(255,255,255,0.05)",
        borderLeftWidth: 1,
        borderRightWidth: 1,
        borderLeftColor: "rgba(255,255,255,0.08)",
        borderRightColor: "rgba(255,255,255,0.08)",
        backgroundColor: P.paperMain,
    },
    programNo: {
        width: 20,
        color: P.brassDim,
        fontFamily: "sans-serif",
        fontSize: 9,
        fontWeight: "700",
    },
    programNoOn: {
        color: P.brass,
    },
    programName: {
        flex: 1,
        color: P.ink,
        fontSize: 9.5,
    },
    programNameOn: {
        color: P.brass,
        fontWeight: "700",
    },
    programTime: {
        color: P.text3,
        fontSize: 7,
    },
    sideB: {
        paddingVertical: 8,
        paddingHorizontal: 10,
        borderTopWidth: 1,
        borderBottomWidth: 1,
        borderLeftWidth: 1,
        borderRightWidth: 1,
        borderColor: "rgba(255,255,255,0.08)",
        backgroundColor: P.paperHi,
    },
    sideBText: {
        color: P.brassDim,
        fontSize: 6.5,
        letterSpacing: 1,
        fontWeight: "800",
    },
    footer: {
        marginTop: 12,
    },
    note: {
        marginTop: 10,
        padding: 10,
    },
    noteKicker: {
        color: P.brassDim,
        fontSize: 6,
        fontWeight: "800",
        letterSpacing: 1.1,
    },
    noteText: {
        marginTop: 5,
        color: P.ink,
        fontFamily: "sans-serif",
        fontSize: 9.5,
        lineHeight: 15,
    },
    noteSign: {
        marginTop: 5,
        color: P.text3,
        fontSize: 7,
        textAlign: "right",
    },
    sideBBlock: {
        marginTop: 10,
        borderWidth: 1,
        borderStyle: "dashed",
        borderColor: "rgba(255,255,255,0.10)",
        backgroundColor: P.paperHi,
    },
    sideBRow: {
        height: 40,
        paddingHorizontal: 9,
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
    },
    sideBLabel: {
        color: P.brassDim,
        fontSize: 7,
        fontWeight: "800",
        letterSpacing: 1,
    },
    sideBValue: {
        flex: 1,
        color: P.text3,
        fontSize: 7.5,
    },
    sideBAction: {
        color: P.brassDim,
        fontSize: 7,
    },
    ticket: {
        marginTop: 10,
        padding: 10,
        borderWidth: 1,
        borderColor: "rgba(255,255,255,0.08)",
        backgroundColor: "rgba(255,255,255,0.035)",
        borderRadius: 8,
        flexDirection: "row",
        alignItems: "center",
        gap: 9,
    },
    ticketAdmit: {
        color: P.brassDim,
        fontSize: 5.5,
        fontWeight: "800",
        letterSpacing: 1,
        width: 24,
        lineHeight: 8,
        textAlign: "center",
    },
    ticketMain: {
        flex: 1,
        minWidth: 0,
    },
    ticketTitle: {
        color: P.ink,
        fontFamily: "sans-serif",
        fontSize: 9,
        fontWeight: "700",
    },
    ticketSub: {
        marginTop: 2,
        color: P.text3,
        fontSize: 6.5,
    },
    ticketBtn: {
        height: 26,
        paddingHorizontal: 10,
        borderWidth: 1,
        borderColor: P.brassDim,
        alignItems: "center",
        justifyContent: "center",
    },
    ticketBtnText: {
        color: P.brassDim,
        fontSize: 7,
    },
});