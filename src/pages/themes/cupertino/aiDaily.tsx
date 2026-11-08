import React, { useEffect, useMemo, useRef, useState } from "react";
import { Modal, Pressable, StatusBar, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAtomValue } from "jotai";
import LinearGradient from "react-native-linear-gradient";
import FastImage from "@/components/base/fastImage";
import { ImgAsset } from "@/constants/assetsConst";
import Icon from "@/components/base/icon";
import { ROUTE_PATH, useNavigate, useParams } from "@/core/router";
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
import {
    infiniteActiveAtom,
    infiniteBusyAtom,
    infiniteStatusAtom,
} from "@/pages/aiDaily/infiniteService";
import { C, Header, PRESSED, Screen, SectionHead, SongRow } from "./components";

const TASTE = [
    { label: "R&B", value: 76, text: "42%" },
    { label: "华语", value: 54, text: "26%" },
    { label: "电子", value: 36, text: "18%" },
    { label: "其他", value: 22, text: "14%" },
];

export default function CupertinoAiDaily() {
    const navigate = useNavigate();
    const insets = useSafeAreaInsets();
    const params = useParams<"ai-daily">();
    const record = getRecordByDate(todayStr());
    const sheet = useSheetItem(record?.sheetId ?? "__no_daily__");
    const status = useAtomValue(aiDailyStatusAtom);
    const modelStatus = useAtomValue(modelStatusAtom);
    const infiniteActive = useAtomValue(infiniteActiveAtom);
    const infiniteBusy = useAtomValue(infiniteBusyAtom);
    const infiniteStatus = useAtomValue(infiniteStatusAtom);
    const [deckVisible, setDeckVisible] = useState(false);
    const [deckTracks, setDeckTracks] = useState<IMusic.IMusicItem[]>([]);
    const deckOpenedRef = useRef(false);

    const musicList = useMemo(
        () => sheet.musicList ?? [],
        [sheet.musicList],
    );
    const cover =
        sheet.coverImg ||
        sheet.artwork ||
        musicList[0]?.artwork;
    const generating = status.state === "generating";
    const failed = status.state === "failed";
    const modelReady = modelStatus.setup === "installed";

    useEffect(() => {
        if (
            params?.openDeck &&
            record &&
            musicList.length &&
            !deckOpenedRef.current
        ) {
            deckOpenedRef.current = true;
            setDeckTracks(musicList);
            setDeckVisible(true);
        }
    }, [params?.openDeck, record, musicList]);

    const openDeck = () => {
        if (!musicList.length) {
            return;
        }
        setDeckTracks(musicList);
        setDeckVisible(true);
    };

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

    const toggleInfinite = () => {
        if (generating) {
            return;
        }
        navigate(ROUTE_PATH.INFINITE);
    };

    return (
        <>
            <Screen tab="ai">
                <Header
                    kicker="AI 日推 · 本机生成"
                    title="For You"
                    profile
                    actionIcon="motion-play"
                    onAction={() => navigate(ROUTE_PATH.AI_CHAT)}
                />

                <View style={styles.hero}>
                    <FastImage
                        source={cover}
                        placeholderSource={ImgAsset.albumDefault}
                        style={styles.heroCover}
                    />
                    <LinearGradient
                        colors={[
                            "rgba(16,10,7,0.25)",
                            "rgba(16,10,7,0.75)",
                            "rgba(16,10,7,0.96)",
                        ]}
                        start={{ x: 0.5, y: 0 }}
                        end={{ x: 0.5, y: 1 }}
                        style={StyleSheet.absoluteFill}
                    />
                    <Text style={styles.heroKicker}>
                        AI 日推 · {record?.songCount ?? musicList.length} 首
                        {record?.degraded ? " · 降级结果" : ""}
                    </Text>
                    <Text numberOfLines={1} style={styles.heroTitle}>
                        {record?.playlistName || "今晚的精选"}
                    </Text>
                    <Text numberOfLines={2} style={styles.heroDesc}>
                        {record?.description ||
                        (generating
                            ? "正在根据你的口味生成今晚的歌单…"
                            : failed
                                ? "生成失败了，点重新生成再试一次。"
                                : "从收藏、常听与歌单共现里，为你挑一组今晚的声音。")}
                    </Text>
                    <View style={styles.heroActions}>
                        <Pressable
                            accessibilityRole="button"
                            accessibilityLabel="播放全部"
                            onPress={playAll}
                            style={({ pressed }) => [
                                styles.heroPlay,
                                pressed && PRESSED,
                            ]}>
                            <Icon name="play" size={13} color={C.ink} />
                            <Text style={styles.heroPlayText}>
                                {generating ? "生成中…" : "播放全部"}
                            </Text>
                        </Pressable>
                        <Pressable
                            accessibilityRole="button"
                            accessibilityLabel="重新生成"
                            accessibilityState={{ disabled: generating }}
                            disabled={generating}
                            onPress={regenerate}
                            style={({ pressed }) => [
                                styles.heroGhost,
                                generating && styles.heroGhostDisabled,
                                pressed && PRESSED,
                            ]}>
                            <Text style={styles.heroGhostText}>
                                {generating ? "正在生成" : "重新生成"}
                            </Text>
                        </Pressable>
                    </View>
                    <View style={styles.heroLocal}>
                        <View style={styles.heroLocalDot} />
                        <Text style={styles.heroLocalText}>本机 AI · 0 流量</Text>
                    </View>
                </View>

                <SectionHead
                    title={`今晚的 ${record?.songCount ?? musicList.length} 首`}
                    action="播放全部"
                    onAction={playAll}
                />
                <View style={styles.songList}>
                    {musicList.slice(0, 6).map(item => (
                        <SongRow
                            key={`${item.platform}-${item.id}`}
                            item={item}
                            reason={
                                item.aiDailyReason
                                    ? item.aiDailyReason.split("·")[0]
                                    : undefined
                            }
                            onPress={() =>
                                TrackPlayer.playWithReplacePlayList(
                                    item,
                                    musicList,
                                )
                            }
                        />
                    ))}
                    {!musicList.length ? (
                        <Pressable
                            accessibilityRole="button"
                            onPress={regenerate}
                            style={({ pressed }) => [
                                styles.empty,
                                pressed && PRESSED,
                            ]}>
                            <Icon
                                name="motion-play"
                                size={20}
                                color={C.accent}
                            />
                            <Text style={styles.emptyTitle}>
                                {generating ? "正在生成本地日推" : "生成今天的 AI 日推"}
                            </Text>
                            <Text style={styles.emptySub}>
                                {modelReady
                                    ? "本机模型挑选关键词，真实音源搜索可播歌曲"
                                    : "需要先安装本地模型"}
                            </Text>
                        </Pressable>
                    ) : null}
                </View>

                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="打开试听卡组"
                    onPress={openDeck}
                    style={({ pressed }) => [
                        styles.deckEntry,
                        pressed && PRESSED,
                    ]}>
                    <View style={styles.deckArt}>
                        <View style={styles.deckCardBack} />
                        <View style={styles.deckCardMid} />
                        <View style={styles.deckCardFront}>
                            <Icon name="motion-play" size={18} color="#FFFFFF" />
                        </View>
                    </View>
                    <View style={styles.deckCopy}>
                        <Text style={styles.deckKicker}>试听卡组</Text>
                        <Text style={styles.deckTitle}>滑动选歌</Text>
                        <Text style={styles.deckSub}>
                        右滑入队 · 左滑跳过 · 上滑收藏
                        </Text>
                    </View>
                    <Icon
                        name="arrow-right-end-on-rectangle"
                        size={16}
                        color={C.faint}
                    />
                </Pressable>

                <View style={styles.infiniteCard}>
                    <View style={styles.infiniteCopy}>
                        <Text style={styles.infiniteKicker}>懂你的无限听</Text>
                        <Text style={styles.infiniteTitle}>
                            {infiniteActive ? "正在续歌" : "让 AI 接着放"}
                        </Text>
                        <Text numberOfLines={1} style={styles.infiniteSub}>
                            {infiniteStatus || "根据当前口味持续补歌 · 本机 AI"}
                        </Text>
                    </View>
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={
                            infiniteActive ? "查看无限听" : "进入无限听"
                        }
                        onPress={toggleInfinite}
                        style={({ pressed }) => [
                            styles.infiniteBtn,
                            infiniteActive && styles.infiniteBtnActive,
                            pressed && PRESSED,
                        ]}>
                        <Text
                            style={[
                                styles.infiniteBtnText,
                                infiniteActive && styles.infiniteBtnTextActive,
                            ]}>
                            {infiniteBusy ? "…" : "进入"}
                        </Text>
                    </Pressable>
                </View>

                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="进入 AI 聊天"
                    onPress={() => navigate(ROUTE_PATH.AI_CHAT)}
                    style={({ pressed }) => [
                        styles.chatCard,
                        pressed && PRESSED,
                    ]}>
                    <View style={styles.chatIcon}>
                        <Icon
                            name="chat-bubble-oval-left-ellipsis"
                            size={18}
                            color={C.accent}
                        />
                    </View>
                    <View style={styles.chatCopy}>
                        <Text style={styles.chatKicker}>AI 聊天 / 本地模型</Text>
                        <Text style={styles.chatTitle}>和店员聊聊</Text>
                        <Text style={styles.chatSub}>“今晚想听慢一点。”</Text>
                    </View>
                    <View style={styles.chatArrow}>
                        <Icon
                            name="arrow-right-end-on-rectangle"
                            size={16}
                            color={C.faint}
                        />
                    </View>
                </Pressable>

                <View style={styles.taste}>
                    <Text style={styles.tasteKicker}>本周口味</Text>
                    <View style={styles.tasteBars}>
                        {TASTE.map((item, index) => (
                            <View key={item.label} style={styles.tasteCol}>
                                <View
                                    style={[
                                        styles.tasteBar,
                                        {
                                            height: `${item.value}%`,
                                            opacity: 0.45 + index * 0.12,
                                        },
                                    ]}
                                />
                            </View>
                        ))}
                    </View>
                    <Text style={styles.tasteText}>
                    R&B 42% · 华语 26% · 电子 18% · 其他 14%
                    </Text>
                </View>
            </Screen>
            {deckVisible ? (
                <Modal
                    visible
                    animationType="slide"
                    statusBarTranslucent
                    onRequestClose={() => setDeckVisible(false)}>
                    <StatusBar
                        barStyle="light-content"
                        backgroundColor="transparent"
                    />
                    <View
                        style={[
                            styles.deckContainer,
                            {
                                paddingTop: insets.top,
                                paddingBottom: insets.bottom,
                            },
                        ]}>
                        <Deck
                            tracks={deckTracks}
                            onClose={() => setDeckVisible(false)}
                        />
                    </View>
                </Modal>
            ) : null}
        </>
    );
}

const styles = StyleSheet.create({
    hero: {
        borderRadius: 24,
        overflow: "hidden",
        backgroundColor: "#17110C",
        padding: 16,
        minHeight: 220,
        justifyContent: "flex-end",
    },
    heroCover: {
        ...StyleSheet.absoluteFillObject,
        opacity: 0.4,
    },
    heroKicker: {
        color: "rgba(255,255,255,0.6)",
        fontSize: 8,
        fontWeight: "700",
        letterSpacing: 1.3,
    },
    heroTitle: {
        marginTop: 9,
        color: "#FFFFFF",
        fontSize: 24,
        fontWeight: "700",
        letterSpacing: -0.9,
    },
    heroDesc: {
        marginTop: 7,
        color: "rgba(255,255,255,0.62)",
        fontSize: 10.5,
        lineHeight: 16,
    },
    heroActions: {
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
        marginTop: 15,
    },
    heroPlay: {
        height: 38,
        paddingHorizontal: 16,
        borderRadius: 19,
        backgroundColor: "#FFFFFF",
        flexDirection: "row",
        alignItems: "center",
        gap: 7,
    },
    heroPlayText: {
        color: C.ink,
        fontSize: 11.5,
        fontWeight: "700",
    },
    heroGhost: {
        height: 38,
        paddingHorizontal: 15,
        borderRadius: 19,
        borderWidth: 1,
        borderColor: "rgba(255,255,255,0.22)",
        alignItems: "center",
        justifyContent: "center",
    },
    heroGhostDisabled: {
        opacity: 0.55,
    },
    heroGhostText: {
        color: "rgba(255,255,255,0.82)",
        fontSize: 11,
        fontWeight: "600",
    },
    heroLocal: {
        position: "absolute",
        right: 14,
        top: 14,
        flexDirection: "row",
        alignItems: "center",
        gap: 5,
    },
    heroLocalDot: {
        width: 5,
        height: 5,
        borderRadius: 3,
        backgroundColor: C.green,
    },
    heroLocalText: {
        color: "rgba(255,255,255,0.55)",
        fontSize: 8,
    },
    songList: {
        borderRadius: 18,
        backgroundColor: "rgba(255,255,255,0.72)",
        borderWidth: 1,
        borderColor: "rgba(255,255,255,0.85)",
        paddingHorizontal: 10,
    },
    empty: {
        alignItems: "center",
        paddingVertical: 26,
        gap: 6,
    },
    emptyTitle: {
        color: C.ink,
        fontSize: 12,
        fontWeight: "600",
    },
    emptySub: {
        color: C.faint,
        fontSize: 9.5,
        textAlign: "center",
        paddingHorizontal: 20,
    },
    deckEntry: {
        marginTop: 18,
        borderRadius: 20,
        backgroundColor: C.card,
        borderWidth: 1,
        borderColor: C.line,
        padding: 12,
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
    },
    deckArt: {
        width: 52,
        height: 52,
        alignItems: "center",
        justifyContent: "center",
    },
    deckCardBack: {
        position: "absolute",
        left: 4,
        top: 5,
        width: 34,
        height: 44,
        borderRadius: 8,
        backgroundColor: "#F1D4C3",
        transform: [{ rotate: "-12deg" }],
    },
    deckCardMid: {
        position: "absolute",
        left: 9,
        top: 3,
        width: 34,
        height: 44,
        borderRadius: 8,
        backgroundColor: "#F6E0D1",
        transform: [{ rotate: "7deg" }],
    },
    deckCardFront: {
        width: 34,
        height: 44,
        borderRadius: 8,
        backgroundColor: C.accent,
        alignItems: "center",
        justifyContent: "center",
        shadowColor: C.accent,
        shadowOpacity: 0.25,
        shadowRadius: 8,
        shadowOffset: { width: 0, height: 4 },
        elevation: 3,
    },
    deckCopy: {
        flex: 1,
        minWidth: 0,
    },
    deckKicker: {
        color: C.accent,
        fontSize: 7.5,
        fontWeight: "800",
        letterSpacing: 1.1,
    },
    deckTitle: {
        marginTop: 4,
        color: C.ink,
        fontSize: 13.5,
        fontWeight: "700",
    },
    deckSub: {
        marginTop: 3,
        color: C.faint,
        fontSize: 9,
    },
    infiniteCard: {
        marginTop: 12,
        borderRadius: 20,
        backgroundColor: "rgba(255,255,255,0.62)",
        borderWidth: 1,
        borderColor: C.line,
        padding: 14,
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
    },
    infiniteCopy: {
        flex: 1,
        minWidth: 0,
    },
    infiniteKicker: {
        color: C.accent,
        fontSize: 7.5,
        fontWeight: "800",
        letterSpacing: 1.1,
    },
    infiniteTitle: {
        marginTop: 4,
        color: C.ink,
        fontSize: 13.5,
        fontWeight: "700",
    },
    infiniteSub: {
        marginTop: 3,
        color: C.faint,
        fontSize: 9,
    },
    infiniteBtn: {
        height: 34,
        paddingHorizontal: 16,
        borderRadius: 17,
        backgroundColor: C.ink,
        alignItems: "center",
        justifyContent: "center",
    },
    infiniteBtnActive: {
        backgroundColor: C.accentSoft,
    },
    infiniteBtnText: {
        color: "#FFFFFF",
        fontSize: 10.5,
        fontWeight: "700",
    },
    infiniteBtnTextActive: {
        color: C.accent,
    },
    deckContainer: {
        flex: 1,
        backgroundColor: C.bg,
    },
    chatCard: {
        marginTop: 18,
        borderRadius: 20,
        backgroundColor: C.card,
        borderWidth: 1,
        borderColor: C.line,
        padding: 14,
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
    },
    chatIcon: {
        width: 40,
        height: 40,
        borderRadius: 20,
        backgroundColor: C.accentSoft,
        alignItems: "center",
        justifyContent: "center",
    },
    chatCopy: {
        flex: 1,
        minWidth: 0,
    },
    chatKicker: {
        color: C.faint,
        fontSize: 7.5,
        fontWeight: "700",
        letterSpacing: 1,
    },
    chatTitle: {
        marginTop: 3,
        color: C.ink,
        fontSize: 14,
        fontWeight: "700",
    },
    chatSub: {
        marginTop: 2,
        color: C.faint,
        fontSize: 10,
    },
    chatArrow: {
        width: 28,
        height: 28,
        alignItems: "center",
        justifyContent: "center",
    },
    taste: {
        marginTop: 18,
        borderRadius: 20,
        backgroundColor: C.card,
        borderWidth: 1,
        borderColor: C.line,
        padding: 14,
    },
    tasteKicker: {
        color: C.faint,
        fontSize: 8,
        fontWeight: "700",
        letterSpacing: 1.1,
    },
    tasteBars: {
        height: 48,
        marginTop: 10,
        flexDirection: "row",
        alignItems: "flex-end",
        gap: 10,
    },
    tasteCol: {
        flex: 1,
        height: "100%",
        justifyContent: "flex-end",
    },
    tasteBar: {
        width: "100%",
        borderTopLeftRadius: 6,
        borderTopRightRadius: 6,
        backgroundColor: C.accent,
    },
    tasteText: {
        marginTop: 10,
        color: C.faint,
        fontSize: 9.5,
    },
});