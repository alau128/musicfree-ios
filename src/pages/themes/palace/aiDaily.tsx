import React, { useState } from "react";
import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAtomValue } from "jotai";
import { useNavigation } from "@react-navigation/native";
import LinearGradient from "react-native-linear-gradient";
import Icon from "@/components/base/icon";
import { ROUTE_PATH, useNavigate } from "@/core/router";
import { useSheetItem } from "@/core/musicSheet";
import TrackPlayer from "@/core/trackPlayer";
import { modelStatusAtom, openModelSetup } from "@/core/model/modelManager";
import {
    aiDailyStatusAtom,
    getRecordByDate,
    todayStr,
    retry,
} from "@/pages/aiDaily/aiDailyService";
import { confirmRegenerateToday } from "@/pages/aiDaily/regenerate";
import Deck from "@/pages/aiDaily/components/deck";
import { useSheetNote } from "@/pages/themes/cupertino/useSheetNote";
import {
    CineCover,
    Marquee,
    P,
    PRESSED,
    Page,
    PaperCard,
    formatDuration,
} from "./components";

export default function PalaceAiDaily() {
    const navigation = useNavigation<any>();
    const navigate = useNavigate();
    const insets = useSafeAreaInsets();
    const [deckVisible, setDeckVisible] = useState(false);
    const record = getRecordByDate(todayStr());
    const sheet = useSheetItem(record?.sheetId ?? "__no_daily__");
    const status = useAtomValue(aiDailyStatusAtom);
    const modelStatus = useAtomValue(modelStatusAtom);
    const { note } = useSheetNote(sheet);

    const musicList = sheet.musicList ?? [];
    const cover = sheet.coverImg || sheet.artwork || musicList[0]?.artwork;
    const generating = status.state === "generating";
    const modelReady = modelStatus.setup === "installed";

    const playAll = () => {
        if (!modelReady) {
            openModelSetup();
            return;
        }
        if (!musicList.length) {
            retry().catch(() => {});
            return;
        }
        TrackPlayer.playWithReplacePlayList(musicList[0], musicList);
    };

    const regenerate = () => {
        if (generating) {
            return;
        }
        if (!modelReady) {
            openModelSetup();
            return;
        }
        if (record) {
            confirmRegenerateToday();
        } else {
            retry().catch(() => {});
        }
    };

    const sideA = musicList.slice(0, 4);
    const sideB = musicList.slice(4, 9);

    return (
        <Page
            ticket
            marquee={
                <Marquee
                    kicker="AL 影院"
                    title="今日片单"
                    right={`AL · ${musicList.length} 首`}
                    onBack={() => navigation.goBack()}
                />
            }>
            <Pressable
                accessibilityRole="button"
                accessibilityLabel="打开日推歌单"
                onPress={() => navigate(ROUTE_PATH.AI_DAILY)}
                style={({ pressed }) => [
                    styles.poster,
                    pressed && PRESSED,
                ]}>
                <CineCover
                    uri={cover}
                    size={400}
                    radius={0}
                    style={styles.posterBg}
                />
                <LinearGradient
                    colors={[
                        "rgba(5,6,8,0.15)",
                        "rgba(5,6,8,0.62)",
                        "rgba(5,6,8,0.94)",
                    ]}
                    style={StyleSheet.absoluteFill}
                />
                <Text style={styles.feature}>
                    正在热映 · 全景声
                </Text>
                <Text numberOfLines={2} style={styles.posterTitle}>
                    {record?.playlistName || "周末精选"}
                </Text>
                <Text style={styles.posterSub}>
                    AI 日推 · {musicList.length} 首
                    {record?.degraded ? " · 降级" : ""}
                </Text>
                <View style={styles.formatRow}>
                    {["4K 激光", "全景声", "1 号厅"].map(item => (
                        <Text key={item} style={styles.formatChip}>
                            {item}
                        </Text>
                    ))}
                </View>
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="入场播放"
                    onPress={playAll}
                    style={({ pressed }) => [
                        styles.playBtn,
                        pressed && PRESSED,
                    ]}>
                    <Icon name="play" size={11} color={P.onAmber} />
                    <Text style={styles.playText}>入场 · 播放</Text>
                </Pressable>
            </Pressable>

            <PaperCard style={styles.programCard} rotation={-0.4}>
                <View style={styles.programHead}>
                    <Text style={styles.programTitle}>今日节目单</Text>
                    <Text style={styles.programSide}>
                        A 面 · 01–{Math.min(15, musicList.length)}
                    </Text>
                </View>
                <View style={styles.program}>
                    {sideA.map((item, index) => (
                        <Pressable
                            key={`${item.platform}-${item.id}-${index}`}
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
                            <Text style={styles.programNo}>
                                A{index + 1}
                            </Text>
                            <Text
                                numberOfLines={1}
                                style={styles.programName}>
                                {item.title}
                            </Text>
                            <Text style={styles.programTime}>
                                {formatDuration(item.duration)}
                            </Text>
                        </Pressable>
                    ))}
                </View>
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="查看播放队列"
                    onPress={() => navigate(ROUTE_PATH.MUSIC_DETAIL)}
                    style={({ pressed }) => [
                        styles.programAll,
                        pressed && PRESSED,
                    ]}>
                    <Text style={styles.programAllText}>
                        看完整节目单
                    </Text>
                </Pressable>
            </PaperCard>

            <Pressable
                accessibilityRole="button"
                accessibilityLabel="打开滑动选歌"
                onPress={() => {
                    if (!musicList.length) {
                        retry().catch(() => {});
                        return;
                    }
                    setDeckVisible(true);
                }}
                style={({ pressed }) => [
                    styles.deckEntry,
                    pressed && PRESSED,
                ]}>
                <View style={styles.deckIcon}>
                    <Icon name="motion-play" size={18} color={P.brass} />
                </View>
                <View style={styles.deckCopy}>
                    <Text style={styles.deckKicker}>试片卡组 · DECK</Text>
                    <Text style={styles.deckTitle}>滑动选歌</Text>
                    <Text style={styles.deckSub}>
                        右滑入队 · 左滑跳过 · 上滑收藏
                    </Text>
                </View>
                <Icon
                    name="play-circle-outline"
                    size={16}
                    color={P.brassDim}
                />
            </Pressable>

            <PaperCard style={styles.clerkNote} rotation={1.1}>
                <View style={styles.coffeeRing} />
                <Text style={styles.clerkKicker}>放映员手记</Text>
                <Text style={styles.clerkText}>{note}</Text>
                <Text style={styles.clerkSign}>— AL 放映员</Text>
            </PaperCard>

            <View style={styles.local}>
                <View>
                    <Text style={styles.localKicker}>本地 AI</Text>
                    <Text style={styles.localTitle}>本机生成 · 0 流量</Text>
                </View>
                <Text style={styles.localSub}>
                    A/B 面 · {musicList.length} 首
                </Text>
            </View>

            <View style={styles.bHead}>
                <Text style={styles.bTitle}>
                    B 面节目 · {sideB.length} 首
                </Text>
                <Text style={styles.bReel}>B 面节目</Text>
            </View>
            <View style={styles.film}>
                <View style={styles.sprockets}>
                    {Array.from({ length: 9 }).map((_, index) => (
                        <View key={`t-${index}`} style={styles.sprocket} />
                    ))}
                </View>
                {sideB.map((item, index) => (
                    <Pressable
                        key={`${item.platform}-${item.id}-b${index}`}
                        accessibilityRole="button"
                        onPress={() =>
                            TrackPlayer.playWithReplacePlayList(
                                item,
                                musicList,
                            )
                        }
                        style={({ pressed }) => [
                            styles.filmRow,
                            pressed && PRESSED,
                        ]}>
                        <Text style={styles.filmNo}>B{index + 1}</Text>
                        <CineCover
                            uri={item.artwork}
                            size={26}
                            radius={1}
                        />
                        <Text
                            numberOfLines={1}
                            style={styles.filmName}>
                            {item.title}
                        </Text>
                        <Text style={styles.filmTime}>
                            {formatDuration(item.duration)}
                        </Text>
                    </Pressable>
                ))}
                <View style={styles.sprockets}>
                    {Array.from({ length: 9 }).map((_, index) => (
                        <View key={`b-${index}`} style={styles.sprocket} />
                    ))}
                </View>
            </View>

            <Pressable
                accessibilityRole="button"
                accessibilityLabel="重新生成日推"
                onPress={regenerate}
                style={({ pressed }) => [
                    styles.regenerate,
                    pressed && PRESSED,
                ]}>
                <Icon name="arrow-path" size={13} color={P.brass} />
                <Text style={styles.regenerateText}>
                    {generating ? "正在重新排片…" : "重新排片"}
                </Text>
            </Pressable>

            {deckVisible ? (
                <Modal
                    visible
                    animationType="slide"
                    statusBarTranslucent
                    onRequestClose={() => setDeckVisible(false)}>
                    <View
                        style={[
                            styles.deckContainer,
                            {
                                paddingTop: insets.top,
                                paddingBottom: insets.bottom,
                            },
                        ]}>
                        <Deck
                            tracks={musicList}
                            onClose={() => setDeckVisible(false)}
                        />
                    </View>
                </Modal>
            ) : null}
        </Page>
    );
}

const styles = StyleSheet.create({
    poster: {
        height: 206,
        padding: 14,
        justifyContent: "flex-end",
        overflow: "hidden",
        borderWidth: 1,
        borderColor: "rgba(232,180,100,0.32)",
        borderRadius: 2,
    },
    posterBg: {
        position: "absolute",
        left: 0,
        top: -80,
        opacity: 0.85,
    },
    feature: {
        position: "absolute",
        left: 12,
        top: 12,
        paddingHorizontal: 7,
        paddingVertical: 3,
        backgroundColor: "rgba(5,6,8,0.55)",
        borderWidth: 1,
        borderColor: "rgba(232,180,100,0.4)",
        color: P.brass,
        fontSize: 5.5,
        fontWeight: "800",
        letterSpacing: 1.4,
        zIndex: 4,
    },
    formatRow: {
        flexDirection: "row",
        gap: 5,
        marginTop: 8,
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
    admitStamp: {
        position: "absolute",
        right: 14,
        bottom: 16,
        paddingHorizontal: 7,
        paddingVertical: 4,
        borderWidth: 1.5,
        borderColor: "rgba(232,180,100,0.30)",
        transform: [{ rotate: "-8deg" }],
        zIndex: 4,
    },
    admitText: {
        color: P.brass,
        fontFamily: "monospace",
        fontSize: 5.5,
        fontWeight: "800",
        letterSpacing: 0.8,
    },
    posterTitle: {
        marginTop: 6,
        color: P.text,
        fontFamily: "sans-serif",
        fontSize: 27,
        fontWeight: "700",
        letterSpacing: -0.8,
    },
    posterSub: {
        marginTop: 3,
        color: P.text2,
        fontSize: 8,
    },
    playBtn: {
        marginTop: 10,
        height: 32,
        alignSelf: "flex-start",
        paddingHorizontal: 13,
        backgroundColor: P.brass,
        flexDirection: "row",
        alignItems: "center",
        gap: 5,
    },
    playText: {
        color: P.onAmber,
        fontSize: 8.5,
        fontWeight: "800",
    },
    programCard: {
        marginTop: 14,
        padding: 10,
    },
    programHead: {
        flexDirection: "row",
        alignItems: "baseline",
        justifyContent: "space-between",
    },
    programTitle: {
        color: P.ink,
        fontFamily: "sans-serif",
        fontSize: 15,
        fontWeight: "700",
        letterSpacing: 0.3,
    },
    programSide: {
        color: P.brassDim,
        fontSize: 6,
        letterSpacing: 1,
    },
    program: {
        marginTop: 6,
    },
    programRow: {
        minHeight: 34,
        paddingHorizontal: 2,
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
        borderBottomWidth: 1,
        borderBottomColor: "rgba(255,255,255,0.05)",
    },
    programNo: {
        width: 20,
        color: P.brassDim,
        fontFamily: "sans-serif",
        fontSize: 9,
        fontWeight: "700",
    },
    programName: {
        flex: 1,
        color: P.ink,
        fontSize: 10,
        fontWeight: "600",
    },
    programTime: {
        color: P.text3,
        fontSize: 7.5,
        fontVariant: ["tabular-nums"],
    },
    programAll: {
        height: 30,
        alignItems: "center",
        justifyContent: "center",
        borderTopWidth: 1,
        borderTopColor: "rgba(255,255,255,0.06)",
        marginTop: 2,
    },
    programAllText: {
        color: P.brassDim,
        fontSize: 7.5,
        letterSpacing: 0.6,
        fontWeight: "700",
    },
    clerkNote: {
        marginTop: 12,
        padding: 12,
        overflow: "hidden",
    },
    coffeeRing: {
        position: "absolute",
        right: 14,
        top: 12,
        width: 34,
        height: 34,
        borderRadius: 17,
        borderWidth: 5,
        borderColor: "rgba(255,255,255,0.08)",
    },
    clerkKicker: {
        color: P.brassDim,
        fontSize: 6,
        fontWeight: "800",
        letterSpacing: 1.1,
    },
    clerkText: {
        marginTop: 5,
        color: P.ink,
        fontFamily: "sans-serif",
        fontSize: 9.5,
        lineHeight: 15,
    },
    clerkSign: {
        marginTop: 5,
        color: P.text3,
        fontSize: 7,
        textAlign: "right",
    },
    local: {
        marginTop: 10,
        paddingHorizontal: 10,
        paddingVertical: 9,
        borderWidth: 1,
        borderColor: P.line,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
    },
    localKicker: {
        color: P.brassDim,
        fontSize: 5.5,
        letterSpacing: 1,
    },
    localTitle: {
        marginTop: 3,
        color: P.text,
        fontSize: 9.5,
        fontWeight: "600",
    },
    localSub: {
        color: P.text3,
        fontSize: 7,
    },
    bHead: {
        marginTop: 14,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
    },
    bTitle: {
        color: P.accent,
        fontSize: 7,
        fontWeight: "800",
        letterSpacing: 1,
    },
    bReel: {
        color: P.brassDim,
        fontSize: 6,
        fontFamily: "monospace",
    },
    film: {
        marginTop: 6,
        paddingVertical: 6,
        backgroundColor: P.bg,
        borderWidth: 1,
        borderColor: P.panel2,
    },
    sprockets: {
        flexDirection: "row",
        justifyContent: "space-around",
        paddingVertical: 3,
    },
    sprocket: {
        width: 6,
        height: 4,
        borderRadius: 1,
        backgroundColor: P.panel2,
    },
    filmRow: {
        minHeight: 34,
        paddingHorizontal: 8,
        flexDirection: "row",
        alignItems: "center",
        gap: 7,
        borderBottomWidth: StyleSheet.hairlineWidth,
        borderBottomColor: "rgba(232,180,100,0.08)",
    },
    filmNo: {
        width: 18,
        color: P.accent,
        fontFamily: "sans-serif",
        fontSize: 8,
        fontWeight: "700",
    },
    filmName: {
        flex: 1,
        color: P.text,
        fontSize: 9,
        fontWeight: "600",
    },
    filmTime: {
        color: P.text3,
        fontSize: 7,
        fontVariant: ["tabular-nums"],
    },
    regenerate: {
        marginTop: 12,
        height: 36,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 6,
        borderWidth: 1,
        borderColor: P.lineStrong,
    },
    regenerateText: {
        color: P.brass,
        fontSize: 8,
        letterSpacing: 0.8,
    },
    deckEntry: {
        marginTop: 12,
        padding: 12,
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        borderWidth: 1,
        borderColor: "rgba(232,180,100,0.28)",
        backgroundColor: "rgba(232,180,100,0.04)",
    },
    deckIcon: {
        width: 38,
        height: 38,
        alignItems: "center",
        justifyContent: "center",
        borderWidth: 1,
        borderColor: "rgba(232,180,100,0.32)",
    },
    deckCopy: {
        flex: 1,
    },
    deckKicker: {
        color: P.brassDim,
        fontSize: 5.5,
        fontWeight: "800",
        letterSpacing: 1.2,
    },
    deckTitle: {
        marginTop: 3,
        color: P.text,
        fontFamily: "sans-serif",
        fontSize: 13,
        fontWeight: "700",
        letterSpacing: 0.4,
    },
    deckSub: {
        marginTop: 3,
        color: P.text3,
        fontSize: 7.5,
    },
    deckContainer: {
        flex: 1,
        backgroundColor: P.bg,
    },
});