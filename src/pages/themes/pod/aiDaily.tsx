import React, { useEffect, useMemo, useState } from "react";
import {
    Modal,
    Pressable,
    StyleSheet,
    Text,
    View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAtomValue } from "jotai";
import {
    useFavorite,
    useSheetItem,
} from "@/core/musicSheet";
import MusicSheet from "@/core/musicSheet";
import TrackPlayer, {
    useCurrentMusic,
    useMusicState,
    usePlayList,
} from "@/core/trackPlayer";
import { musicIsPaused } from "@/utils/trackUtils";
import {
    modelStatusAtom,
    openModelSetup,
} from "@/core/model/modelManager";
import {
    aiDailyStatusAtom,
    getRecordByDate,
    todayStr,
    retry,
} from "@/pages/aiDaily/aiDailyService";
import { confirmRegenerateToday } from "@/pages/aiDaily/regenerate";
import Deck from "@/pages/aiDaily/components/deck";
import {
    clearFeedback,
    getFeedbackAction,
    recordFeedback,
} from "@/core/aiProfile";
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
import { useParams } from "@/core/router";
import Toast from "@/utils/toast";
import { P, fmtTime } from "./theme";
import {
    Cover,
    GlassCard,
    IconButton,
    InlineError,
    Key,
    PodPage,
    SectionHead,
    SegTabs,
    SkeletonRows,
    StateBlock,
    TrackRow,
} from "./components";
import { playAllInPodPlayer, playInPodPlayer } from "./deviceState";

function DailyRow({
    item,
    index,
    list,
    fallbackDate,
    currentKey,
}: {
    item: IMusic.IMusicItem;
    index: number;
    list: IMusic.IMusicItem[];
    fallbackDate: string;
    currentKey?: string;
}) {
    const favorite = useFavorite(item);
    const [feedback, setFeedback] = useState(() =>
        getFeedbackAction(item),
    );
    const reason = item.aiDailyReason
        ? item.aiDailyReason.split("·")[0]?.trim()
        : "";
    const tag = reason
        ? { text: reason, tone: reason === "探索" ? ("try" as const) : ("plain" as const) }
        : undefined;
    const keyword: string | undefined = item.aiDailyKeyword;
    const dailyDate: string = item.aiDailyDate ?? fallbackDate;

    const onFavorite = async () => {
        if (favorite) {
            await MusicSheet.removeMusic(MusicSheet.defaultSheet.id, item);
            clearFeedback(item);
            setFeedback(null);
        } else {
            await MusicSheet.addMusic(MusicSheet.defaultSheet.id, item);
            recordFeedback(item, "like", { keyword, dailyDate });
            setFeedback("like");
        }
    };
    const onDislike = () => {
        if (feedback === "dislike") {
            clearFeedback(item);
            setFeedback(null);
        } else {
            recordFeedback(item, "dislike", { keyword, dailyDate });
            setFeedback("dislike");
            Toast.success("不喜欢 · 将减少同类推荐");
        }
    };

    const active =
        !!currentKey && `${item.platform}-${item.id}` === currentKey;

    return (
        <TrackRow
            index={index}
            cover={item.artwork}
            title={item.title ?? ""}
            sub={[item.artist, item.album].filter(Boolean).join(" · ")}
            dur={fmtTime(item.duration)}
            active={active}
            tag={tag?.text}
            tagTone={tag?.tone}
            onPress={() => playInPodPlayer(item, list)}
            right={
                <>
                    <IconButton
                        icon={favorite ? "heart" : "heart-outline"}
                        color={favorite ? P.red : P.ink2}
                        onPress={onFavorite}
                        accessibilityLabel={favorite ? "取消喜欢" : "喜欢"}
                    />
                    <IconButton
                        icon="hand-thumb-up"
                        color={feedback === "dislike" ? P.blueDeep : P.ink2}
                        onPress={onDislike}
                        accessibilityLabel="不喜欢"
                    />
                </>
            }
        />
    );
}

export default function PodAiDaily() {
    const insets = useSafeAreaInsets();
    const params = useParams<"ai-daily">();
    const [tab, setTab] = useState<"daily" | "inf">(
        params?.tab === "inf" ? "inf" : "daily",
    );
    const [deckOpen, setDeckOpen] = useState(false);
    const [mood, setMood] = useState(getInfiniteMood());

    useEffect(() => {
        if (params?.tab === "inf") {
            setTab("inf");
        } else if (params?.tab === "daily") {
            setTab("daily");
        }
    }, [params?.tab]);

    const record = getRecordByDate(todayStr());
    const sheet = useSheetItem(record?.sheetId ?? "__no_daily__");
    const status = useAtomValue(aiDailyStatusAtom);
    const modelStatus = useAtomValue(modelStatusAtom);
    const musicList = sheet.musicList ?? [];
    const cover =
        sheet.coverImg || sheet.artwork || musicList[0]?.artwork;
    const generating = status.state === "generating";
    const modelReady = modelStatus.setup === "installed";

    const active = useAtomValue(infiniteActiveAtom);
    const busy = useAtomValue(infiniteBusyAtom);
    const infStatus = useAtomValue(infiniteStatusAtom);
    const current = useCurrentMusic();
    const musicState = useMusicState();
    const playList = usePlayList();
    const paused = musicIsPaused(musicState);
    const currentKey = current
        ? `${current.platform}-${current.id}`
        : undefined;

    const upcoming = useMemo(() => {
        const idx = current
            ? playList.findIndex(
                it =>
                    it.platform === current.platform &&
                      it.id === current.id,
            )
            : -1;
        if (idx >= 0) {
            return playList.slice(idx + 1, idx + 7);
        }
        return playList.slice(0, 6);
    }, [current, playList]);

    const playAll = () => {
        if (!modelReady) {
            openModelSetup();
            return;
        }
        if (!musicList.length) {
            retry().catch(() => {});
            return;
        }
        playAllInPodPlayer(musicList);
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
        if (busy) {
            return;
        }
        if (!modelReady) {
            openModelSetup();
            return;
        }
        if (!active) {
            startInfiniteSession().catch(() => {});
            return;
        }
        if (paused) {
            TrackPlayer.play().catch(() => {});
        } else {
            TrackPlayer.pause().catch(() => {});
        }
    };

    const restartInfinite = () => {
        if (busy) {
            return;
        }
        if (!modelReady) {
            openModelSetup();
            return;
        }
        startInfiniteSession().catch(() => {});
    };

    const endInfinite = () => {
        stopInfiniteSession();
        TrackPlayer.pause().catch(() => {});
        Toast.success("已结束无限听");
    };

    const infCover = current?.artwork || cover;
    const infTitle = active ? current?.title || "AI 正在准备" : "无限听";
    const infSub = active
        ? current
            ? [current.artist, current.album].filter(Boolean).join(" · ")
            : infStatus || "AI 正在准备第一组…"
        : "AI 连续放送 · 本地模型 · 0 流量";

    return (
        <>
            <PodPage
                title="AI 日推"
                right={tab === "inf" ? "无限听" : undefined}
                actionLabel={
                    tab === "daily"
                        ? generating
                            ? "生成中…"
                            : "重新生成"
                        : undefined
                }
                onAction={tab === "daily" ? regenerate : undefined}
                actionTone="pearl"
                subheader={
                    <SegTabs
                        style={styles.tabs}
                        value={tab}
                        onChange={key => setTab(key as "daily" | "inf")}
                        tabs={[
                            { key: "daily", label: "每日 30 首" },
                            { key: "inf", label: "无限听" },
                        ]}
                    />
                }>
                {tab === "daily" ? (
                    <View>
                        <GlassCard style={styles.hero}>
                            <View style={styles.heroTop}>
                                <View style={styles.heroStack}>
                                    {[0, 1, 2].map(i => (
                                        <Cover
                                            key={i}
                                            uri={
                                                musicList[i]?.artwork ??
                                                cover
                                            }
                                            size={64}
                                            radius={8}
                                            style={[
                                                styles.heroStackImg,
                                                {
                                                    left: i * 14,
                                                    top:
                                                        (i === 1
                                                            ? 6
                                                            : i === 0
                                                                ? 10
                                                                : 12),
                                                    zIndex: i,
                                                    transform: [
                                                        {
                                                            rotate:
                                                                i === 0
                                                                    ? "-7deg"
                                                                    : i === 1
                                                                        ? "-1deg"
                                                                        : "6deg",
                                                        },
                                                    ],
                                                    opacity:
                                                        i === 1 ? 1 : 0.88,
                                                },
                                            ]}
                                        />
                                    ))}
                                </View>
                                <View style={styles.heroTxt}>
                                    <Text
                                        numberOfLines={1}
                                        style={styles.heroK}>
                                        AI 日推 · 本地模型 · 0 流量
                                    </Text>
                                    <Text
                                        numberOfLines={1}
                                        style={styles.heroTitle}>
                                        {musicList.length
                                            ? `今日 ${musicList.length} 首`
                                            : generating
                                                ? "正在生成今日日推…"
                                                : "今日日推还没生成"}
                                    </Text>
                                    <Text
                                        numberOfLines={2}
                                        style={styles.heroSub}>
                                        {record?.description ||
                                            "据常听歌手、歌单共现与近期跳过生成 · 0 流量"}
                                    </Text>
                                </View>
                            </View>
                            <View style={styles.heroBtns}>
                                <Key
                                    tone="blue"
                                    icon="play"
                                    label={
                                        musicList.length
                                            ? "播放全部"
                                            : generating
                                                ? "生成中…"
                                                : "生成今日日推"
                                    }
                                    onPress={playAll}
                                    disabled={generating && !musicList.length}
                                    style={styles.heroBtn}
                                />
                                <Key
                                    tone="pearl"
                                    icon="playlist"
                                    label="试听卡组"
                                    onPress={() => {
                                        if (musicList.length) {
                                            setDeckOpen(true);
                                        } else {
                                            Toast.warn("暂无曲目可试听");
                                        }
                                    }}
                                    style={styles.heroBtn}
                                />
                            </View>
                        </GlassCard>

                        <SectionHead
                            title="今日曲目"
                            en={`${musicList.length} 首`}
                        />
                        {generating && !musicList.length ? (
                            <>
                                <Text style={styles.busyNote}>
                                    AI 正在选歌 · 稍候…
                                </Text>
                                <SkeletonRows count={3} />
                            </>
                        ) : null}
                        {status.state === "failed" && !musicList.length ? (
                            <InlineError
                                text="没能生成今日日推。检查模型或稍后重试。"
                                actionLabel="重试"
                                onAction={() => retry().catch(() => {})}
                            />
                        ) : null}
                        {musicList.length ? (
                            musicList.slice(0, 20).map((item, index) => (
                                <DailyRow
                                    key={`${item.platform}-${item.id}-${index}`}
                                    item={item}
                                    index={index}
                                    list={musicList}
                                    fallbackDate={record?.date ?? todayStr()}
                                    currentKey={currentKey}
                                />
                            ))
                        ) : !generating && status.state !== "failed" ? (
                            <StateBlock
                                icon="motion-play"
                                title="今日日推还没生成"
                                desc="点上方主键生成今日日推 · 本地模型 0 流量"
                                style={styles.stateGap}
                            />
                        ) : null}
                    </View>
                ) : (
                    <View>
                        <GlassCard style={styles.hero}>
                            <View style={styles.heroTop}>
                                <Cover
                                    uri={infCover}
                                    size={92}
                                    radius={12}
                                />
                                <View style={styles.infTxt}>
                                    <Text
                                        numberOfLines={1}
                                        style={styles.heroK}>
                                        无限听 · 连续放送
                                    </Text>
                                    <Text
                                        numberOfLines={1}
                                        style={styles.heroTitle}>
                                        {infTitle}
                                    </Text>
                                    <Text
                                        numberOfLines={1}
                                        style={styles.heroSub}>
                                        {infSub}
                                    </Text>
                                </View>
                            </View>
                            <View style={styles.moodRow}>
                                {INFINITE_MOODS.map(item => {
                                    const on = mood === item;
                                    return (
                                        <Pressable
                                            key={item}
                                            accessibilityRole="button"
                                            accessibilityState={{
                                                selected: on,
                                            }}
                                            onPress={() => {
                                                setMood(item);
                                                setInfiniteMood(item);
                                                Toast.success(
                                                    `心情 · ${item}`,
                                                );
                                            }}
                                            style={[
                                                styles.mood,
                                                on && styles.moodOn,
                                            ]}>
                                            <Text
                                                style={[
                                                    styles.moodText,
                                                    on && styles.moodTextOn,
                                                ]}>
                                                {item}
                                            </Text>
                                        </Pressable>
                                    );
                                })}
                            </View>
                            <View style={styles.heroBtns}>
                                <Key
                                    tone="blue"
                                    icon={
                                        active && !paused
                                            ? "pause"
                                            : "play"
                                    }
                                    label={
                                        busy
                                            ? "准备中…"
                                            : active
                                                ? paused
                                                    ? "继续放送"
                                                    : "暂停放送"
                                                : "开始放送"
                                    }
                                    onPress={toggleInfinite}
                                    disabled={busy}
                                    style={styles.heroBtn}
                                />
                                <Key
                                    tone="pearl"
                                    label="换一组"
                                    onPress={restartInfinite}
                                    disabled={busy}
                                    style={styles.heroBtnCompact}
                                />
                                <Key
                                    tone="pearl"
                                    label="保存歌单"
                                    onPress={() => {
                                        saveInfiniteAsSheet().catch(
                                            () => {},
                                        );
                                    }}
                                    style={styles.heroBtnCompact}
                                />
                            </View>
                            <View style={styles.heroBtns2}>
                                <Key
                                    tone="pearl"
                                    size="sm"
                                    label="结束"
                                    onPress={endInfinite}
                                    style={styles.endBtn}
                                />
                                <Text style={styles.infNote}>
                                    剩 5 首自动续批 · 0 流量
                                </Text>
                            </View>
                        </GlassCard>
                        <SectionHead title="接下来" en="来自当前队列" />
                        {upcoming.length ? (
                            upcoming.map((item, index) => (
                                <TrackRow
                                    key={`${item.platform}-${item.id}-${index}`}
                                    cover={item.artwork}
                                    title={item.title ?? ""}
                                    sub={[item.artist, item.album]
                                        .filter(Boolean)
                                        .join(" · ")}
                                    dur={fmtTime(item.duration)}
                                    active={
                                        !!current &&
                                        current.platform ===
                                            item.platform &&
                                        current.id === item.id
                                    }
                                    onPress={() =>
                                        TrackPlayer.playWithReplacePlayList(
                                            item,
                                            playList,
                                        )
                                    }
                                />
                            ))
                        ) : (
                            <Text style={styles.emptyNote}>
                                点「开始放送」，本地 AI 会按此刻心情连续放歌。
                            </Text>
                        )}
                    </View>
                )}
            </PodPage>

            <Modal
                visible={deckOpen}
                animationType="slide"
                onRequestClose={() => setDeckOpen(false)}>
                <View
                    style={[
                        styles.deckModal,
                        { paddingTop: insets.top },
                    ]}>
                    <Deck
                        tracks={musicList}
                        onClose={() => setDeckOpen(false)}
                    />
                </View>
            </Modal>
        </>
    );
}


const styles = StyleSheet.create({
    tabs: { marginTop: 12 },
    hero: {
        marginHorizontal: 20,
        marginTop: 12,
        padding: 14,
    },
    heroTop: { flexDirection: "row", alignItems: "center" },
    heroStack: { width: 92, height: 78, marginRight: 14 },
    heroStackImg: { position: "absolute" },
    heroTxt: { flex: 1, minWidth: 0 },
    heroK: {
        fontSize: 10,
        fontWeight: "700",
        letterSpacing: 0.8,
        color: P.blueDeep,
    },
    heroTitle: {
        fontSize: 21,
        fontWeight: "700",
        lineHeight: 25,
        color: P.ink,
        marginTop: 4,
    },
    heroSub: {
        fontSize: 11.5,
        fontWeight: "500",
        color: P.ink2,
        marginTop: 4,
        lineHeight: 17,
    },
    heroBtns: {
        flexDirection: "row",
        marginTop: 14,
        gap: 10,
    },
    heroBtn: { flex: 1, height: 44 },
    heroBtnCompact: { flex: 1, height: 44, paddingHorizontal: 2 },
    heroBtns2: {
        flexDirection: "row",
        alignItems: "center",
        marginTop: 10,
        gap: 10,
    },
    endBtn: { paddingHorizontal: 12 },
    infNote: {
        flex: 1,
        textAlign: "right",
        fontSize: 11.5,
        fontWeight: "500",
        color: P.ink2,
    },
    infTxt: { flex: 1, minWidth: 0, marginLeft: 14 },
    moodRow: {
        flexDirection: "row",
        flexWrap: "wrap",
        gap: 8,
        marginTop: 12,
    },
    mood: {
        height: 32,
        paddingHorizontal: 12,
        borderRadius: 999,
        backgroundColor: "rgba(255,255,255,0.72)",
        borderWidth: 1,
        borderColor: "rgba(86,78,64,0.12)",
        alignItems: "center",
        justifyContent: "center",
    },
    moodOn: {
        backgroundColor: P.blue,
        borderColor: P.blue,
    },
    moodText: {
        fontSize: 12,
        fontWeight: "600",
        color: P.ink2,
    },
    moodTextOn: { color: "#FFFFFF" },
    busyNote: {
        paddingHorizontal: 20,
        paddingBottom: 4,
        fontSize: 11.5,
        fontWeight: "500",
        color: P.ink2,
    },
    stateGap: { marginTop: 4 },
    emptyNote: {
        paddingHorizontal: 20,
        paddingBottom: 4,
        fontSize: 12.5,
        fontWeight: "500",
        color: P.ink2,
        lineHeight: 20,
    },
    deckModal: {
        flex: 1,
        backgroundColor: "#F4F2EE",
    },
});