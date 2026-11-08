import React, { useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useNavigation } from "@react-navigation/native";
import LinearGradient from "react-native-linear-gradient";
import Svg, {
    Defs,
    LinearGradient as SvgLinearGradient,
    Path,
    Stop,
} from "react-native-svg";
import StatusBar from "@/components/base/statusBar";
import Icon from "@/components/base/icon";
import { useAtomValue } from "jotai";
import TrackPlayer, {
    useCurrentMusic,
    useMusicState,
    usePlayList,
    useProgress,
} from "@/core/trackPlayer";
import { musicIsPaused } from "@/utils/trackUtils";
import { isModelInstalled, openModelSetup } from "@/core/model/modelManager";
import {
    INFINITE_MOODS,
    getInfiniteMood,
    infiniteActiveAtom,
    infiniteBusyAtom,
    infiniteStatusAtom,
    saveInfiniteAsSheet,
    setInfiniteMood,
    startInfiniteSession,
    stopInfiniteSession,
} from "@/pages/aiDaily/infiniteService";
import {
    C,
    Cover,
    PRESSED,
    RoundButton,
    formatDuration,
} from "./components";

export default function CupertinoInfinite() {
    const insets = useSafeAreaInsets();
    const navigation = useNavigation<any>();
    const active = useAtomValue(infiniteActiveAtom);
    const busy = useAtomValue(infiniteBusyAtom);
    const status = useAtomValue(infiniteStatusAtom);
    const current = useCurrentMusic();
    const musicState = useMusicState();
    const progress = useProgress(1000);
    const playList = usePlayList();
    const [mood, setMood] = useState(getInfiniteMood());
    const modelReady = isModelInstalled();

    const paused = musicIsPaused(musicState);
    const percent =
        progress?.duration && progress.duration > 0
            ? Math.min(100, (100 * progress.position) / progress.duration)
            : 0;

    const currentIndex = useMemo(() => {
        if (!current) {
            return -1;
        }
        return playList.findIndex(
            item =>
                item.platform === current.platform && item.id === current.id,
        );
    }, [current, playList]);

    const upcoming = useMemo(() => {
        if (currentIndex >= 0) {
            return playList.slice(currentIndex + 1, currentIndex + 5);
        }
        return playList.slice(0, 4);
    }, [currentIndex, playList]);

    const reason = current?.aiDailyReason
        ? current.aiDailyReason.split("·")[0]
        : current?.aiDailyKeyword || current?.platform || "无限听";

    const changeMood = (next: string) => {
        setMood(next);
        setInfiniteMood(next);
    };

    const start = () => {
        if (busy) {
            return;
        }
        if (!modelReady) {
            openModelSetup();
            return;
        }
        startInfiniteSession().catch(() => {});
    };

    return (
        <View style={[styles.root, { paddingTop: insets.top + 8 }]}>
            <StatusBar barStyle="dark-content" backgroundColor={C.bg} />
            <ScrollView
                showsVerticalScrollIndicator={false}
                contentContainerStyle={styles.content}>
                <View style={styles.head}>
                    <RoundButton
                        icon="arrow-left"
                        onPress={() => navigation.goBack()}
                    />
                    <View style={styles.headCopy}>
                        <Text style={styles.kicker}>INFINITE · LOCAL AI</Text>
                        <Text style={styles.title}>无限听</Text>
                    </View>
                    {active ? (
                        <View style={styles.liveChip}>
                            <View style={styles.liveDot} />
                            <Text style={styles.liveText}>LIVE</Text>
                        </View>
                    ) : null}
                </View>

                {active ? (
                    <>
                        <View style={styles.nowCard}>
                            <View style={styles.nowTop}>
                                <View style={styles.artWrap}>
                                    <Cover
                                        uri={current?.artwork}
                                        size={104}
                                        radius={24}
                                    />
                                    <View style={styles.artRing} />
                                </View>
                                <View style={styles.nowCopy}>
                                    <Text style={styles.nowKicker}>
                                        NOW PLAYING
                                    </Text>
                                    <Text
                                        numberOfLines={1}
                                        style={styles.nowTitle}>
                                        {current?.title ?? "AI 正在准备"}
                                    </Text>
                                    <Text
                                        numberOfLines={1}
                                        style={styles.nowArtist}>
                                        {current?.artist ?? "续歌中…"}
                                    </Text>
                                    <View style={styles.why}>
                                        <Text style={styles.whyText}>
                                            {reason}
                                        </Text>
                                    </View>
                                </View>
                            </View>

                            <View style={styles.progress}>
                                <View
                                    style={[
                                        styles.progressFill,
                                        { width: `${percent}%` },
                                    ]}
                                />
                            </View>
                            <View style={styles.times}>
                                <Text style={styles.time}>
                                    {formatDuration(progress?.position ?? 0)}
                                </Text>
                                <Text style={styles.time}>
                                    {formatDuration(progress?.duration ?? 0)}
                                </Text>
                            </View>

                            <View style={styles.controls}>
                                <Pressable
                                    accessibilityRole="button"
                                    accessibilityLabel="上一首"
                                    onPress={() =>
                                        TrackPlayer.skipToPrevious()
                                    }
                                    style={({ pressed }) => [
                                        styles.ctrl,
                                        pressed && PRESSED,
                                    ]}>
                                    <Icon
                                        name="skip-left"
                                        size={22}
                                        color={C.muted}
                                    />
                                </Pressable>
                                <Pressable
                                    accessibilityRole="button"
                                    accessibilityLabel={paused ? "播放" : "暂停"}
                                    onPress={async () => {
                                        if (paused) {
                                            await TrackPlayer.play();
                                        } else {
                                            await TrackPlayer.pause();
                                        }
                                    }}
                                    style={({ pressed }) => [
                                        styles.playMain,
                                        pressed && PRESSED,
                                    ]}>
                                    <Icon
                                        name={paused ? "play" : "pause"}
                                        size={22}
                                        color="#FFFFFF"
                                    />
                                </Pressable>
                                <Pressable
                                    accessibilityRole="button"
                                    accessibilityLabel="下一首"
                                    onPress={() => TrackPlayer.skipToNext()}
                                    style={({ pressed }) => [
                                        styles.ctrl,
                                        pressed && PRESSED,
                                    ]}>
                                    <Icon
                                        name="skip-right"
                                        size={22}
                                        color={C.muted}
                                    />
                                </Pressable>
                            </View>

                            <View style={styles.statusLine}>
                                <View style={styles.statusDot} />
                                <Text numberOfLines={1} style={styles.statusText}>
                                    {busy
                                        ? "AI 正在准备下一组…"
                                        : status ||
                                          "剩 5 首时自动补歌 · 本机 AI"}
                                </Text>
                            </View>
                        </View>

                        <View style={styles.mood}>
                            <View style={styles.moodHead}>
                                <Text style={styles.moodTitle}>此刻想听</Text>
                                <Text style={styles.moodKicker}>MOOD</Text>
                            </View>
                            <View style={styles.moodRow}>
                                {INFINITE_MOODS.map(item => (
                                    <Pressable
                                        key={item}
                                        accessibilityRole="button"
                                        accessibilityState={{
                                            selected: mood === item,
                                        }}
                                        onPress={() => changeMood(item)}
                                        style={({ pressed }) => [
                                            styles.moodChip,
                                            mood === item && styles.moodChipOn,
                                            pressed && PRESSED,
                                        ]}>
                                        <Text
                                            style={[
                                                styles.moodText,
                                                mood === item &&
                                                    styles.moodTextOn,
                                            ]}>
                                            {item}
                                        </Text>
                                    </Pressable>
                                ))}
                            </View>
                            <Text style={styles.moodHint}>
                                改心情会在下一批生效
                            </Text>
                        </View>

                        <View style={styles.upHead}>
                            <Text style={styles.upTitle}>接下来</Text>
                            <Text style={styles.upCount}>
                                {playList.length} 首队列
                            </Text>
                        </View>
                        <View style={styles.upCard}>
                            {upcoming.length ? (
                                upcoming.map((item, index) => (
                                    <Pressable
                                        key={`${item.platform}-${item.id}-${index}`}
                                        accessibilityRole="button"
                                        onPress={() =>
                                            TrackPlayer.play(item)
                                        }
                                        style={({ pressed }) => [
                                            styles.upRow,
                                            pressed && PRESSED,
                                        ]}>
                                        <Cover
                                            uri={item.artwork}
                                            size={38}
                                            radius={9}
                                        />
                                        <View style={styles.upCopy}>
                                            <Text
                                                numberOfLines={1}
                                                style={styles.upName}>
                                                {item.title}
                                            </Text>
                                            <Text
                                                numberOfLines={1}
                                                style={styles.upArtist}>
                                                {item.artist}
                                            </Text>
                                        </View>
                                        {item.aiDailyReason ? (
                                            <View style={styles.upWhy}>
                                                <Text
                                                    style={styles.upWhyText}>
                                                    {item.aiDailyReason.split(
                                                        "·",
                                                    )[0]}
                                                </Text>
                                            </View>
                                        ) : null}
                                        <Text style={styles.upDur}>
                                            {formatDuration(item.duration)}
                                        </Text>
                                    </Pressable>
                                ))
                            ) : (
                                <Text style={styles.upEmpty}>
                                    队列还没准备好，稍等一下
                                </Text>
                            )}
                        </View>

                        <View style={styles.actions}>
                            <Pressable
                                accessibilityRole="button"
                                accessibilityLabel="保存为歌单"
                                onPress={() =>
                                    saveInfiniteAsSheet().catch(() => {})
                                }
                                style={({ pressed }) => [
                                    styles.saveBtn,
                                    pressed && PRESSED,
                                ]}>
                                <Text style={styles.saveText}>保存为歌单</Text>
                            </Pressable>
                            <Pressable
                                accessibilityRole="button"
                                accessibilityLabel="结束无限听"
                                onPress={() => stopInfiniteSession()}
                                style={({ pressed }) => [
                                    styles.stopBtn,
                                    pressed && PRESSED,
                                ]}>
                                <Text style={styles.stopText}>
                                    结束无限听
                                </Text>
                            </Pressable>
                        </View>
                    </>
                ) : (
                    <>
                        <View style={styles.idleHero}>
                            <LinearGradient
                                colors={[
                                    "#FFF8EF",
                                    "#F5EDE1",
                                    "#F0E6D7",
                                ]}
                                style={StyleSheet.absoluteFill}
                            />
                            <View style={styles.infMark}>
                                <Svg width={196} height={100} viewBox="0 0 220 110">
                                    <Defs>
                                        <SvgLinearGradient
                                            id="infiniteGrad"
                                            x1="0"
                                            y1="0"
                                            x2="1"
                                            y2="0">
                                            <Stop offset="0" stopColor="#F2A36D" />
                                            <Stop offset="0.5" stopColor="#F26D35" />
                                            <Stop offset="1" stopColor="#B7A6FF" />
                                        </SvgLinearGradient>
                                    </Defs>
                                    <Path
                                        d="M20 62 C20 34, 66 34, 90 62 S160 90, 200 62 C200 34, 154 34, 130 62 S60 90, 20 62 Z"
                                        fill="none"
                                        stroke="url(#infiniteGrad)"
                                        strokeWidth={7}
                                        strokeLinecap="round"
                                    />
                                </Svg>
                                <View style={[styles.spark, styles.sparkA]} />
                                <View style={[styles.spark, styles.sparkB]} />
                            </View>
                            <Text style={styles.idleKicker}>
                                KEEP LISTENING · KEEP FINDING
                            </Text>
                            <Text style={styles.idleTitle}>让 AI 接着放</Text>
                            <Text style={styles.idleDesc}>
                                从你此刻的口味出发，一直续下去。剩 5
                                首时自动补歌，不需要你动手。
                            </Text>
                            <Pressable
                                accessibilityRole="button"
                                accessibilityLabel="开始无限听"
                                onPress={start}
                                disabled={busy}
                                style={({ pressed }) => [
                                    styles.cta,
                                    busy && styles.ctaBusy,
                                    pressed && PRESSED,
                                ]}>
                                <Icon
                                    name="play"
                                    size={15}
                                    color="#FFFFFF"
                                />
                                <Text style={styles.ctaText}>
                                    {busy
                                        ? "正在准备第一组…"
                                        : modelReady
                                            ? "开始无限听"
                                            : "安装本地模型"}
                                </Text>
                            </Pressable>
                            <View style={styles.localLine}>
                                <View style={styles.localDot} />
                                <Text style={styles.localText}>
                                    本机 AI · 0 流量 · 只属于你
                                </Text>
                            </View>
                        </View>

                        <View style={styles.mood}>
                            <View style={styles.moodHead}>
                                <Text style={styles.moodTitle}>此刻想听</Text>
                                <Text style={styles.moodKicker}>MOOD</Text>
                            </View>
                            <View style={styles.moodRow}>
                                {INFINITE_MOODS.map(item => (
                                    <Pressable
                                        key={item}
                                        accessibilityRole="button"
                                        accessibilityState={{
                                            selected: mood === item,
                                        }}
                                        onPress={() => changeMood(item)}
                                        style={({ pressed }) => [
                                            styles.moodChip,
                                            mood === item && styles.moodChipOn,
                                            pressed && PRESSED,
                                        ]}>
                                        <Text
                                            style={[
                                                styles.moodText,
                                                mood === item &&
                                                    styles.moodTextOn,
                                            ]}>
                                            {item}
                                        </Text>
                                    </Pressable>
                                ))}
                            </View>
                        </View>

                        <View style={styles.steps}>
                            {[
                                [
                                    "01",
                                    "按口味持续挑歌",
                                    "收藏、常听与歌单共现加权",
                                ],
                                [
                                    "02",
                                    "真实音源逐首验源",
                                    "只放能播的，不放幻觉歌名",
                                ],
                                [
                                    "03",
                                    "剩 5 首自动续歌",
                                    "队列见底前，AI 已准备好下一批",
                                ],
                            ].map(([num, title, sub]) => (
                                <View key={num} style={styles.step}>
                                    <View style={styles.stepNum}>
                                        <Text style={styles.stepNumText}>
                                            {num}
                                        </Text>
                                    </View>
                                    <View style={styles.stepCopy}>
                                        <Text style={styles.stepTitle}>
                                            {title}
                                        </Text>
                                        <Text style={styles.stepSub}>
                                            {sub}
                                        </Text>
                                    </View>
                                </View>
                            ))}
                        </View>

                        <Text style={styles.foot}>
                            AL RECORDS · INFINITE · 0 TRAFFIC
                        </Text>
                    </>
                )}
            </ScrollView>
        </View>
    );
}

const styles = StyleSheet.create({
    root: {
        flex: 1,
        backgroundColor: C.bg,
    },
    content: {
        paddingHorizontal: 20,
        paddingBottom: 38,
    },
    head: {
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        marginTop: 8,
        marginBottom: 18,
    },
    headCopy: {
        flex: 1,
        minWidth: 0,
    },
    kicker: {
        color: C.accent,
        fontFamily: "monospace",
        fontSize: 7.5,
        fontWeight: "700",
        letterSpacing: 1.4,
    },
    title: {
        marginTop: 3,
        color: C.ink,
        fontSize: 31,
        lineHeight: 34,
        fontWeight: "700",
        letterSpacing: -1.3,
    },
    liveChip: {
        height: 25,
        paddingHorizontal: 10,
        borderRadius: 13,
        backgroundColor: C.accentSoft,
        flexDirection: "row",
        alignItems: "center",
        gap: 5,
    },
    liveDot: {
        width: 5,
        height: 5,
        borderRadius: 3,
        backgroundColor: C.accent,
    },
    liveText: {
        color: C.accent,
        fontFamily: "monospace",
        fontSize: 7,
        fontWeight: "700",
        letterSpacing: 0.8,
    },

    idleHero: {
        borderRadius: 26,
        overflow: "hidden",
        borderWidth: 1,
        borderColor: "rgba(242,109,53,0.12)",
        paddingHorizontal: 20,
        paddingTop: 22,
        paddingBottom: 20,
        alignItems: "center",
    },
    infMark: {
        height: 150,
        alignItems: "center",
        justifyContent: "center",
    },
    spark: {
        position: "absolute",
        width: 9,
        height: 9,
        borderRadius: 5,
        backgroundColor: C.accent,
        shadowColor: C.accent,
        shadowOpacity: 0.7,
        shadowRadius: 9,
    },
    sparkA: {
        left: 64,
        top: 63,
    },
    sparkB: {
        right: 68,
        bottom: 48,
        width: 6,
        height: 6,
        borderRadius: 3,
        backgroundColor: "#C7A45A",
        shadowColor: "#C7A45A",
    },
    idleKicker: {
        color: C.accent,
        fontFamily: "monospace",
        fontSize: 8,
        fontWeight: "700",
        letterSpacing: 1.7,
        textAlign: "center",
    },
    idleTitle: {
        marginTop: 8,
        color: C.ink,
        fontSize: 27,
        lineHeight: 31,
        fontWeight: "700",
        letterSpacing: -1.1,
        textAlign: "center",
    },
    idleDesc: {
        marginTop: 10,
        maxWidth: 280,
        color: C.muted,
        fontSize: 11,
        lineHeight: 17,
        textAlign: "center",
    },
    cta: {
        marginTop: 20,
        width: "100%",
        height: 48,
        borderRadius: 24,
        backgroundColor: C.accent,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 8,
        shadowColor: C.accent,
        shadowOpacity: 0.26,
        shadowRadius: 13,
        shadowOffset: { width: 0, height: 6 },
        elevation: 5,
    },
    ctaBusy: {
        opacity: 0.72,
    },
    ctaText: {
        color: "#FFFFFF",
        fontSize: 13,
        fontWeight: "700",
    },
    localLine: {
        marginTop: 13,
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
    },
    localDot: {
        width: 5,
        height: 5,
        borderRadius: 3,
        backgroundColor: C.green,
    },
    localText: {
        color: C.faint,
        fontFamily: "monospace",
        fontSize: 7.5,
        letterSpacing: 0.6,
    },

    nowCard: {
        borderRadius: 24,
        backgroundColor: C.card,
        borderWidth: 1,
        borderColor: C.line,
        padding: 16,
        shadowColor: "#3A2A1A",
        shadowOpacity: 0.07,
        shadowRadius: 15,
        shadowOffset: { width: 0, height: 7 },
        elevation: 3,
    },
    nowTop: {
        flexDirection: "row",
        alignItems: "center",
        gap: 14,
    },
    artWrap: {
        width: 104,
        height: 104,
        flexShrink: 0,
    },
    artRing: {
        position: "absolute",
        inset: -7,
        borderRadius: 31,
        borderWidth: 1,
        borderStyle: "dashed",
        borderColor: "rgba(242,109,53,0.32)",
    },
    nowCopy: {
        flex: 1,
        minWidth: 0,
    },
    nowKicker: {
        color: C.accent,
        fontFamily: "monospace",
        fontSize: 7,
        fontWeight: "700",
        letterSpacing: 1.2,
    },
    nowTitle: {
        marginTop: 6,
        color: C.ink,
        fontSize: 18,
        fontWeight: "700",
        letterSpacing: -0.5,
    },
    nowArtist: {
        marginTop: 3,
        color: C.faint,
        fontSize: 9.5,
    },
    why: {
        alignSelf: "flex-start",
        marginTop: 7,
        paddingHorizontal: 7,
        paddingVertical: 3,
        borderRadius: 7,
        backgroundColor: C.accentSoft,
    },
    whyText: {
        color: C.accent,
        fontSize: 8,
        fontWeight: "600",
    },
    progress: {
        marginTop: 15,
        height: 3,
        borderRadius: 2,
        backgroundColor: C.card2,
        overflow: "hidden",
    },
    progressFill: {
        height: "100%",
        borderRadius: 2,
        backgroundColor: C.accent,
    },
    times: {
        marginTop: 6,
        flexDirection: "row",
        justifyContent: "space-between",
    },
    time: {
        color: C.faint,
        fontFamily: "monospace",
        fontSize: 7,
    },
    controls: {
        marginTop: 10,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 40,
    },
    ctrl: {
        width: 42,
        height: 42,
        borderRadius: 21,
        alignItems: "center",
        justifyContent: "center",
    },
    playMain: {
        width: 56,
        height: 56,
        borderRadius: 28,
        backgroundColor: C.accent,
        alignItems: "center",
        justifyContent: "center",
        shadowColor: C.accent,
        shadowOpacity: 0.28,
        shadowRadius: 10,
        shadowOffset: { width: 0, height: 5 },
        elevation: 4,
    },
    statusLine: {
        marginTop: 12,
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
    },
    statusDot: {
        width: 5,
        height: 5,
        borderRadius: 3,
        backgroundColor: C.accent,
    },
    statusText: {
        flex: 1,
        color: C.faint,
        fontFamily: "monospace",
        fontSize: 7,
        letterSpacing: 0.4,
    },

    mood: {
        marginTop: 18,
    },
    moodHead: {
        flexDirection: "row",
        alignItems: "baseline",
        justifyContent: "space-between",
        marginBottom: 9,
    },
    moodTitle: {
        color: C.ink,
        fontSize: 13,
        fontWeight: "700",
        letterSpacing: -0.3,
    },
    moodKicker: {
        color: C.faint,
        fontFamily: "monospace",
        fontSize: 7,
        letterSpacing: 0.8,
    },
    moodRow: {
        flexDirection: "row",
        flexWrap: "wrap",
        gap: 7,
    },
    moodChip: {
        height: 30,
        paddingHorizontal: 13,
        borderRadius: 15,
        borderWidth: 1,
        borderColor: C.line,
        backgroundColor: C.card,
        alignItems: "center",
        justifyContent: "center",
    },
    moodChipOn: {
        backgroundColor: C.ink,
        borderColor: C.ink,
    },
    moodText: {
        color: C.muted,
        fontSize: 10.5,
    },
    moodTextOn: {
        color: "#FFFFFF",
        fontWeight: "600",
    },
    moodHint: {
        marginTop: 7,
        color: C.faint,
        fontSize: 8.5,
    },

    upHead: {
        marginTop: 18,
        marginBottom: 9,
        flexDirection: "row",
        alignItems: "baseline",
        justifyContent: "space-between",
    },
    upTitle: {
        color: C.ink,
        fontSize: 16,
        fontWeight: "700",
        letterSpacing: -0.5,
    },
    upCount: {
        color: C.faint,
        fontSize: 8.5,
    },
    upCard: {
        borderRadius: 20,
        backgroundColor: "rgba(255,255,255,0.72)",
        borderWidth: 1,
        borderColor: "rgba(255,255,255,0.9)",
        overflow: "hidden",
    },
    upRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
        paddingHorizontal: 12,
        paddingVertical: 8,
        borderBottomWidth: 1,
        borderBottomColor: C.line,
    },
    upCopy: {
        flex: 1,
        minWidth: 0,
    },
    upName: {
        color: C.ink,
        fontSize: 10.5,
        fontWeight: "600",
    },
    upArtist: {
        marginTop: 2,
        color: C.faint,
        fontSize: 8.5,
    },
    upWhy: {
        paddingHorizontal: 6,
        paddingVertical: 3,
        borderRadius: 6,
        backgroundColor: C.accentSoft,
    },
    upWhyText: {
        color: C.accent,
        fontSize: 8,
    },
    upDur: {
        color: C.faint,
        fontFamily: "monospace",
        fontSize: 8,
    },
    upEmpty: {
        color: C.faint,
        fontSize: 10,
        paddingVertical: 18,
        textAlign: "center",
    },
    actions: {
        marginTop: 15,
        flexDirection: "row",
        gap: 9,
    },
    saveBtn: {
        flex: 1,
        height: 42,
        borderRadius: 21,
        backgroundColor: C.card,
        borderWidth: 1,
        borderColor: C.line,
        alignItems: "center",
        justifyContent: "center",
    },
    saveText: {
        color: C.ink,
        fontSize: 11,
        fontWeight: "600",
    },
    stopBtn: {
        height: 42,
        paddingHorizontal: 16,
        borderRadius: 21,
        alignItems: "center",
        justifyContent: "center",
    },
    stopText: {
        color: C.faint,
        fontSize: 11,
        fontWeight: "600",
    },

    steps: {
        marginTop: 14,
        borderRadius: 20,
        backgroundColor: "rgba(255,255,255,0.68)",
        borderWidth: 1,
        borderColor: C.line,
        paddingHorizontal: 14,
        paddingVertical: 4,
    },
    step: {
        flexDirection: "row",
        alignItems: "center",
        gap: 11,
        paddingVertical: 8,
        borderBottomWidth: 1,
        borderBottomColor: C.line,
    },
    stepNum: {
        width: 22,
        height: 22,
        borderRadius: 11,
        backgroundColor: C.accentSoft,
        alignItems: "center",
        justifyContent: "center",
    },
    stepNumText: {
        color: C.accent,
        fontFamily: "monospace",
        fontSize: 8,
        fontWeight: "700",
    },
    stepCopy: {
        flex: 1,
    },
    stepTitle: {
        color: C.ink,
        fontSize: 10.5,
        fontWeight: "600",
    },
    stepSub: {
        marginTop: 2,
        color: C.faint,
        fontSize: 9,
    },
    foot: {
        marginTop: 18,
        textAlign: "center",
        color: C.faint,
        fontFamily: "monospace",
        fontSize: 7,
        letterSpacing: 1,
    },
});