import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useAtomValue } from "jotai";
import { useNavigation } from "@react-navigation/native";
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
import {
    Cover,
    O,
    PRESSED,
    Screen,
    SequenceRow,
    SectionLabel,
} from "./components";

export default function OrbitAiDaily() {
    const navigation = useNavigation<any>();
    const navigate = useNavigate();
    const record = getRecordByDate(todayStr());
    const sheet = useSheetItem(record?.sheetId ?? "__no_daily__");
    const status = useAtomValue(aiDailyStatusAtom);
    const modelStatus = useAtomValue(modelStatusAtom);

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
    const sideB = musicList.slice(4, 12);
    const title = record?.playlistName || (generating ? "生成中…" : "今晚的序列");
    const description =
        record?.description ||
        (generating
            ? "本机 AI 正在今夜的电波里挑选。"
            : "点「开始轨道」，让今晚的序列响起来。");

    return (
        <Screen>
            <View style={styles.top}>
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="返回"
                    onPress={() => navigation.goBack()}
                    style={({ pressed }) => [
                        styles.iconBtn,
                        pressed && PRESSED,
                    ]}>
                    <Icon name="arrow-left" size={15} color={O.text} />
                </Pressable>
                <View style={styles.topCopy}>
                    <Text style={styles.kicker}>AI DAILY · ORBIT</Text>
                    <Text style={styles.topTitle}>今晚的序列</Text>
                </View>
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="设置"
                    onPress={() =>
                        navigate(ROUTE_PATH.SETTING, { type: "root" })
                    }
                    style={({ pressed }) => [
                        styles.iconBtn,
                        pressed && PRESSED,
                    ]}>
                    <Icon name="cog-8-tooth" size={15} color={O.text} />
                </Pressable>
            </View>

            <View style={styles.stage}>
                <View style={[styles.ring, styles.ring1]} />
                <View style={[styles.ring, styles.ring2]} />
                <Cover
                    uri={cover}
                    size={148}
                    radius={74}
                    style={styles.cover}
                />
                <Text style={styles.stageKicker}>
                    AI 日推 · {musicList.length} 首
                    {record?.degraded ? " · 降级" : ""}
                </Text>
                <Text numberOfLines={1} style={styles.stageTitle}>
                    {title}
                </Text>
                <Text numberOfLines={2} style={styles.stageDesc}>
                    {description}
                </Text>
                <View style={styles.actions}>
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="开始轨道"
                        onPress={playAll}
                        style={({ pressed }) => [
                            styles.primary,
                            pressed && PRESSED,
                        ]}>
                        <Icon name="play" size={11} color={O.white} />
                        <Text style={styles.primaryText}>开始轨道</Text>
                    </Pressable>
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="重新生成"
                        onPress={regenerate}
                        style={({ pressed }) => [
                            styles.ghost,
                            pressed && PRESSED,
                        ]}>
                        <Text style={styles.ghostText}>
                            {generating ? "生成中…" : "重新生成"}
                        </Text>
                    </Pressable>
                </View>
                <View style={styles.badges}>
                    <Text style={styles.badge}>本机 AI</Text>
                    <Text style={styles.badge}>0 流量</Text>
                    <Text style={styles.badge}>A/B 面</Text>
                </View>
            </View>

            <View style={styles.sequence}>
                <View style={styles.sequenceHead}>
                    <SectionLabel>SEQUENCE · A 面</SectionLabel>
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="查看队列"
                        onPress={() => navigate(ROUTE_PATH.MUSIC_DETAIL)}
                        style={({ pressed }) => pressed && PRESSED}>
                        <Text style={styles.queueLink}>
                            队列 {musicList.length}
                        </Text>
                    </Pressable>
                </View>
                {sideA.map((item, index) => (
                    <SequenceRow
                        key={`${item.platform}-${item.id}-${index}`}
                        index={`A${index + 1}`}
                        title={item.title}
                        subtitle={[item.artist, item.album]
                            .filter(Boolean)
                            .join(" · ")}
                        artwork={item.artwork}
                        duration={item.duration}
                        active={index === 0}
                        onPress={() =>
                            TrackPlayer.playWithReplacePlayList(
                                item,
                                musicList,
                            )
                        }
                    />
                ))}
                {sideB.length ? (
                    <>
                        <View style={styles.divider}>
                            <Text style={styles.dividerText}>
                                B 面 · {Math.max(0, musicList.length - 4)} 首
                            </Text>
                        </View>
                        {sideB.map((item, index) => (
                            <SequenceRow
                                key={`${item.platform}-${item.id}-b${index}`}
                                index={`B${index + 1}`}
                                title={item.title}
                                subtitle={[item.artist, item.album]
                                    .filter(Boolean)
                                    .join(" · ")}
                                artwork={item.artwork}
                                duration={item.duration}
                                onPress={() =>
                                    TrackPlayer.playWithReplacePlayList(
                                        item,
                                        musicList,
                                    )
                                }
                            />
                        ))}
                    </>
                ) : null}
            </View>

            <Pressable
                accessibilityRole="button"
                accessibilityLabel="进入 AI 聊天"
                onPress={() => navigate(ROUTE_PATH.AI_CHAT)}
                style={({ pressed }) => [
                    styles.chat,
                    pressed && PRESSED,
                ]}>
                <View style={styles.chatCopy}>
                    <SectionLabel>AI 聊天 · 本地模型</SectionLabel>
                    <Text style={styles.chatTitle}>让店员再挑一组</Text>
                    <Text style={styles.chatSub}>“今晚想慢一点。”</Text>
                </View>
                <View style={styles.chatEnterPill}>
                    <Text style={styles.chatEnter}>进入</Text>
                </View>
            </Pressable>
        </Screen>
    );
}

const styles = StyleSheet.create({
    top: {
        flexDirection: "row",
        alignItems: "center",
        paddingTop: 3,
        paddingBottom: 6,
    },
    iconBtn: {
        width: 32,
        height: 32,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: O.lineStrong,
        backgroundColor: O.glass,
        alignItems: "center",
        justifyContent: "center",
    },
    topCopy: {
        flex: 1,
        alignItems: "center",
    },
    kicker: {
        color: O.accent2,
        fontSize: 6.5,
        fontWeight: "800",
        letterSpacing: 1.3,
    },
    topTitle: {
        marginTop: 3,
        color: O.text2,
        fontSize: 10,
        fontWeight: "600",
    },
    stage: {
        position: "relative",
        alignItems: "center",
        paddingTop: 12,
        paddingBottom: 4,
        minHeight: 310,
    },
    ring: {
        position: "absolute",
        left: "50%",
        top: 0,
        borderRadius: 999,
        borderWidth: 1,
    },
    ring1: {
        width: 230,
        height: 230,
        marginLeft: -115,
        marginTop: -26,
        borderColor: "rgba(255,90,95,0.22)",
    },
    ring2: {
        width: 292,
        height: 292,
        marginLeft: -146,
        marginTop: -57,
        borderColor: "rgba(191,90,242,0.15)",
    },
    cover: {
        marginTop: 8,
        borderWidth: 1,
        borderColor: "rgba(255,255,255,0.16)",
        shadowColor: O.accent,
        shadowOffset: { width: 0, height: 14 },
        shadowOpacity: 0.2,
        shadowRadius: 24,
        elevation: 8,
    },
    coverPlay: {
        position: "absolute",
        top: 40 + 54,
        width: 40,
        height: 40,
        borderRadius: 20,
        backgroundColor: "rgba(8,8,12,0.55)",
        borderWidth: 1,
        borderColor: "rgba(255,255,255,0.25)",
        alignItems: "center",
        justifyContent: "center",
    },
    stageKicker: {
        marginTop: 11,
        color: O.accent2,
        fontSize: 6.5,
        fontWeight: "800",
        letterSpacing: 1.3,
    },
    stageTitle: {
        marginTop: 5,
        color: O.text,
        fontSize: 24,
        fontWeight: "700",
        letterSpacing: -1,
    },
    stageDesc: {
        marginTop: 3,
        maxWidth: 260,
        color: O.text2,
        fontSize: 9,
        lineHeight: 14,
        textAlign: "center",
    },
    actions: {
        marginTop: 11,
        flexDirection: "row",
        gap: 7,
    },
    primary: {
        height: 32,
        paddingHorizontal: 14,
        borderRadius: 999,
        backgroundColor: O.accent,
        flexDirection: "row",
        alignItems: "center",
        gap: 4,
    },
    primaryText: {
        color: O.white,
        fontSize: 9,
        fontWeight: "700",
    },
    ghost: {
        height: 32,
        paddingHorizontal: 11,
        borderRadius: 999,
        borderWidth: 1,
        borderColor: "rgba(255,255,255,0.20)",
        backgroundColor: O.glass,
        alignItems: "center",
        justifyContent: "center",
    },
    ghostText: {
        color: O.text,
        fontSize: 9,
    },
    badges: {
        marginTop: 10,
        flexDirection: "row",
        gap: 5,
    },
    badge: {
        paddingHorizontal: 7,
        paddingVertical: 3,
        borderRadius: 999,
        borderWidth: 1,
        borderColor: "rgba(255,255,255,0.09)",
        color: O.text3,
        fontSize: 6,
    },
    sequence: {
        marginTop: 8,
        paddingHorizontal: 10,
        paddingTop: 9,
        paddingBottom: 6,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: "rgba(255,255,255,0.09)",
        backgroundColor: "rgba(255,255,255,0.035)",
    },
    sequenceHead: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        paddingBottom: 3,
    },
    queueLink: {
        color: O.accent2,
        fontSize: 7.5,
    },
    divider: {
        marginTop: 8,
        paddingTop: 7,
        borderTopWidth: 1,
        borderTopColor: "rgba(255,255,255,0.10)",
    },
    dividerText: {
        color: O.accent2,
        fontSize: 6.5,
        letterSpacing: 1.2,
        fontWeight: "800",
    },
    chat: {
        marginTop: 10,
        flexDirection: "row",
        alignItems: "center",
        gap: 9,
        padding: 10,
        borderRadius: 16,
        borderWidth: 1,
        borderStyle: "dashed",
        borderColor: "rgba(255,138,132,0.22)",
        backgroundColor: "rgba(255,138,132,0.03)",
    },
    chatCopy: {
        flex: 1,
        minWidth: 0,
    },
    chatTitle: {
        marginTop: 3,
        color: O.text,
        fontSize: 10.5,
        fontWeight: "700",
    },
    chatSub: {
        marginTop: 2,
        color: O.text3,
        fontSize: 8,
    },
    chatEnterPill: {
        height: 25,
        paddingHorizontal: 10,
        borderRadius: 999,
        borderWidth: 1,
        borderColor: "rgba(255,138,132,0.4)",
        alignItems: "center",
        justifyContent: "center",
    },
    chatEnter: {
        color: O.accent2,
        fontSize: 8,
        fontWeight: "600",
    },
});