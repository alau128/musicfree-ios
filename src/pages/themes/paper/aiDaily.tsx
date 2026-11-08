import React, { useState } from "react";
import {
    Modal,
    Pressable,
    StyleSheet,
    Text,
    View,
} from "react-native";
import { useAtomValue } from "jotai";
import { useNavigation } from "@react-navigation/native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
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
import {
    Cover,
    PRESSED,
    R,
    Screen,
    SectionRule,
    formatDuration,
} from "./components";

export default function PaperAiDaily() {
    const navigation = useNavigation<any>();
    const insets = useSafeAreaInsets();
    const navigate = useNavigate();
    const record = getRecordByDate(todayStr());
    const sheet = useSheetItem(record?.sheetId ?? "__no_daily__");
    const status = useAtomValue(aiDailyStatusAtom);
    const modelStatus = useAtomValue(modelStatusAtom);
    const [deckVisible, setDeckVisible] = useState(false);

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

    return (
        <>
            <Screen contentStyle={{ paddingBottom: 96 }}>
                <View style={styles.top}>
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="返回"
                        onPress={() => navigation.goBack()}
                        style={({ pressed }) => [
                            styles.round,
                            pressed && PRESSED,
                        ]}>
                        <Icon name="arrow-left" size={14} color={R.ink} />
                    </Pressable>
                    <View style={styles.topCopy}>
                        <Text style={styles.topKicker}>AI Daily</Text>
                        <Text style={styles.topTitle}>AI 日推</Text>
                    </View>
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="重新生成"
                        onPress={regenerate}
                        style={({ pressed }) => [
                            styles.round,
                            pressed && PRESSED,
                        ]}>
                        <Icon name="arrow-path" size={14} color={R.ink} />
                    </Pressable>
                </View>

                <View style={styles.tabs}>
                    <View style={[styles.tab, styles.tabOn]}>
                        <Text style={styles.tabTextOn}>今日日推</Text>
                    </View>
                </View>

                <View style={styles.hero}>
                    <View style={styles.heroHead}>
                        <Text style={styles.heroTag}>
                            今日 · {musicList.length} 首
                            {record?.degraded ? " · 降级结果" : ""}
                        </Text>
                        <Text style={styles.heroMeta}>
                            {record?.date ?? todayStr()} · 本机生成
                        </Text>
                    </View>
                    <Text numberOfLines={1} style={styles.heroTitle}>
                        {record?.playlistName || "今日日推还没生成"}
                    </Text>
                    <Text numberOfLines={2} style={styles.heroDesc}>
                        {record?.description ||
                            "今日日推还没有生成。点「生成今日日推」，店员 AL 会按你的收藏与播放挑一组。"}
                    </Text>
                    <View style={styles.heroActions}>
                        <Pressable
                            accessibilityRole="button"
                            accessibilityLabel={
                                musicList.length ? "播放全部" : "生成今日日推"
                            }
                            disabled={generating}
                            onPress={playAll}
                            style={({ pressed }) => [
                                styles.playPill,
                                generating && styles.playPillDisabled,
                                pressed && PRESSED,
                            ]}>
                            <Icon name="play" size={10} color={R.cream} />
                            <Text style={styles.playText}>
                                {musicList.length
                                    ? "播放全部"
                                    : generating
                                        ? "生成中…"
                                        : "生成今日日推"}
                            </Text>
                        </Pressable>
                        <Pressable
                            accessibilityRole="button"
                            accessibilityLabel="重新生成"
                            onPress={regenerate}
                            style={({ pressed }) => [
                                styles.textAction,
                                pressed && PRESSED,
                            ]}>
                            <Text style={styles.textActionText}>
                                {generating ? "生成中…" : "重新生成"}
                            </Text>
                        </Pressable>
                    </View>
                </View>

                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="打开试听卡组"
                    onPress={() => setDeckVisible(true)}
                    style={({ pressed }) => [
                        styles.deck,
                        pressed && PRESSED,
                    ]}>
                    <View style={styles.deckStack}>
                        {[0, 1, 2].map(index => (
                            <Cover
                                key={index}
                                uri={musicList[index]?.artwork ?? cover}
                                size={38}
                                radius={2}
                                style={[
                                    styles.deckCover,
                                    {
                                        left: index * 10,
                                        top: index * 3,
                                        transform: [
                                            { rotate: `${index * 5 - 5}deg` },
                                        ],
                                    },
                                ]}
                            />
                        ))}
                    </View>
                    <View style={styles.deckCopy}>
                        <Text style={styles.deckTag}>试听卡组</Text>
                        <Text style={styles.deckTitle}>
                            滑动试听今天的歌
                        </Text>
                        <Text style={styles.deckSub}>
                            卡片出现自动试听 30 秒 · 右滑入队 · 左滑跳过 ·
                            上滑收藏
                        </Text>
                    </View>
                    <Text style={styles.deckStart}>开始挑歌</Text>
                </Pressable>

                <SectionRule
                    no="A"
                    title="A 面 · 今日歌单"
                    en={`${musicList.length} 首 · A/B 两面`}
                    action={musicList.length ? "播放全部" : undefined}
                    onAction={playAll}
                />
                <View style={styles.list}>
                    {musicList.slice(0, 15).map((item, index) => (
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
                                styles.songRow,
                                pressed && PRESSED,
                            ]}>
                            <Text style={styles.songIdx}>
                                A{index + 1}
                            </Text>
                            <Cover
                                uri={item.artwork}
                                size={32}
                                radius={2}
                            />
                            <View style={styles.songCopy}>
                                <Text
                                    numberOfLines={1}
                                    style={styles.songTitle}>
                                    {item.title}
                                </Text>
                                <Text
                                    numberOfLines={1}
                                    style={styles.songSub}>
                                    {[item.artist, item.album]
                                        .filter(Boolean)
                                        .join(" · ")}
                                </Text>
                            </View>
                            {item.aiDailyReason ? (
                                <Text style={styles.why}>
                                    {item.aiDailyReason.split("·")[0]}
                                </Text>
                            ) : null}
                            <Text style={styles.songDur}>
                                {formatDuration(item.duration)}
                            </Text>
                        </Pressable>
                    ))}
                </View>
                <View style={styles.sideFlip}>
                    <Text style={styles.sideB}>B</Text>
                    <View style={styles.sideCopy}>
                        <Text style={styles.sideTitle}>
                            B 面 · 还有{" "}
                            {Math.max(0, musicList.length - 15)} 首
                        </Text>
                        <Text style={styles.sideSub}>
                            前 15 首归 A 面 · 点这里翻面
                        </Text>
                    </View>
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="翻面"
                        onPress={() => navigate(ROUTE_PATH.AI_DAILY)}
                        style={({ pressed }) => [
                            styles.sideBtn,
                            pressed && PRESSED,
                        ]}>
                        <Text style={styles.sideBtnText}>翻面</Text>
                    </Pressable>
                </View>

            </Screen>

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
                        tracks={musicList}
                        onClose={() => setDeckVisible(false)}
                    />
                </View>
            </Modal>
        </>
    );
}

const styles = StyleSheet.create({
    top: {
        minHeight: 46,
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
    },
    round: {
        width: 32,
        height: 32,
        borderWidth: 1,
        borderColor: R.lineStrong,
        backgroundColor: R.surface,
        alignItems: "center",
        justifyContent: "center",
    },
    topCopy: { flex: 1, alignItems: "center" },
    topKicker: {
        color: R.orange,
        fontSize: 8,
        fontWeight: "800",
        letterSpacing: 1.4,
    },
    topTitle: {
        marginTop: 2,
        color: R.ink,
        fontFamily: "NotoSerifSC",
        fontSize: 16,
        fontWeight: "700",
    },
    tabs: {
        marginTop: 6,
        height: 36,
        flexDirection: "row",
        borderWidth: 1,
        borderColor: "rgba(23,18,12,0.3)",
        borderRadius: 4,
        padding: 3,
        gap: 3,
    },
    tab: {
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
        borderRadius: 2,
    },
    tabOn: {
        backgroundColor: "#1B1610",
    },
    tabText: {
        color: R.text3,
        fontSize: 10,
    },
    tabTextOn: {
        color: "#F8F2E4",
        fontSize: 10,
        fontWeight: "700",
    },
    hero: {
        marginTop: 10,
        padding: 17,
        borderWidth: 1,
        borderColor: "#1B1610",
        borderRadius: 4,
        backgroundColor: "#1B1610",
        shadowColor: R.ink,
        shadowOffset: { width: 6, height: 6 },
        shadowOpacity: 0.16,
        shadowRadius: 0,
        elevation: 3,
    },
    heroHead: {
        flexDirection: "row",
        justifyContent: "space-between",
    },
    heroTag: {
        color: "#F0B08C",
        fontSize: 9,
        fontWeight: "600",
        paddingHorizontal: 6,
        paddingVertical: 2,
        borderWidth: 1,
        borderColor: "rgba(240,176,140,0.5)",
        borderRadius: 2,
        overflow: "hidden",
    },
    heroMeta: {
        color: "rgba(246,238,221,0.55)",
        fontSize: 9.5,
    },
    heroTitle: {
        marginTop: 12,
        color: "#FBF4E6",
        fontFamily: "NotoSerifSC",
        fontSize: 30,
        fontWeight: "600",
        letterSpacing: -0.6,
    },
    heroDesc: {
        marginTop: 6,
        color: "rgba(246,238,221,0.72)",
        fontSize: 11,
        lineHeight: 18,
    },
    heroActions: {
        marginTop: 10,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
    },
    playPill: {
        height: 32,
        paddingHorizontal: 13,
        backgroundColor: R.orange,
        flexDirection: "row",
        alignItems: "center",
        gap: 5,
        borderRadius: 2,
    },
    playPillDisabled: {
        opacity: 0.5,
    },
    playText: {
        color: R.cream,
        fontSize: 10.5,
        fontWeight: "800",
    },
    textAction: {
        paddingHorizontal: 6,
        paddingVertical: 4,
    },
    textActionText: {
        color: "#EBA079",
        fontSize: 10,
        fontWeight: "600",
    },
    deck: {
        marginTop: 10,
        padding: 14,
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
        borderRadius: 4,
        backgroundColor: R.orange,
        shadowColor: R.ink,
        shadowOffset: { width: 6, height: 6 },
        shadowOpacity: 0.16,
        shadowRadius: 0,
        elevation: 3,
    },
    deckStack: {
        width: 58,
        height: 46,
        position: "relative",
    },
    deckCover: {
        position: "absolute",
        borderWidth: 1,
        borderColor: "#F8F2E4",
        borderRadius: 2,
    },
    deckCopy: { flex: 1, minWidth: 0 },
    deckTag: {
        alignSelf: "flex-start",
        color: "#FFF4E3",
        fontSize: 8,
        fontWeight: "600",
        borderWidth: 1,
        borderColor: "rgba(255,244,227,0.55)",
        paddingHorizontal: 5,
        paddingVertical: 1,
        borderRadius: 2,
        overflow: "hidden",
    },
    deckTitle: {
        marginTop: 8,
        color: "#FFF8EC",
        fontFamily: "NotoSerifSC",
        fontSize: 15.5,
        fontWeight: "600",
    },
    deckSub: {
        marginTop: 3,
        color: "rgba(255,244,227,0.72)",
        fontSize: 9,
    },
    deckStart: {
        height: 30,
        paddingHorizontal: 11,
        borderRadius: 2,
        backgroundColor: "#F8F2E4",
        color: "#1B1610",
        fontSize: 9.5,
        fontWeight: "700",
        lineHeight: 30,
        overflow: "hidden",
    },
    list: {
        marginTop: 2,
    },
    songRow: {
        minHeight: 52,
        paddingHorizontal: 4,
        flexDirection: "row",
        alignItems: "center",
        gap: 9,
        borderBottomWidth: StyleSheet.hairlineWidth,
        borderBottomColor: R.line,
    },
    songIdx: {
        width: 20,
        color: R.orange,
        fontSize: 10,
        fontFamily: "NotoSerifSC",
        fontWeight: "700",
    },
    songCopy: { flex: 1, minWidth: 0 },
    songTitle: {
        color: R.ink,
        fontSize: 11,
        fontWeight: "600",
    },
    songSub: {
        marginTop: 1,
        color: R.text3,
        fontSize: 9.5,
    },
    why: {
        color: R.text3,
        fontSize: 8,
        paddingHorizontal: 4,
        paddingVertical: 2,
        borderWidth: 1,
        borderColor: R.lineStrong,
        borderRadius: 2,
    },
    songDur: {
        color: R.text3,
        fontSize: 9,
        fontFamily: "monospace",
    },
    sideFlip: {
        marginTop: 10,
        padding: 10,
        paddingHorizontal: 12,
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
        borderWidth: 1,
        borderStyle: "dashed",
        borderColor: "rgba(23,18,12,0.3)",
        borderRadius: 2,
        backgroundColor: "rgba(194,74,43,0.04)",
    },
    sideB: {
        width: 30,
        height: 30,
        borderRadius: 15,
        backgroundColor: "#1B1610",
        color: R.paper,
        fontFamily: "NotoSerifSC",
        fontSize: 15,
        textAlign: "center",
        lineHeight: 30,
        overflow: "hidden",
    },
    sideCopy: { flex: 1 },
    sideTitle: {
        color: R.ink,
        fontSize: 10,
        fontWeight: "700",
    },
    sideSub: {
        marginTop: 2,
        color: R.text3,
        fontSize: 8.5,
    },
    sideBtn: {
        height: 24,
        paddingHorizontal: 9,
        borderWidth: 1,
        borderColor: "rgba(23,18,12,0.3)",
        borderRadius: 2,
        alignItems: "center",
        justifyContent: "center",
    },
    sideBtnText: {
        color: R.orange,
        fontSize: 9,
        fontWeight: "700",
    },
    deckModal: {
        flex: 1,
        backgroundColor: "rgba(9,8,6,0.92)",
    },
});