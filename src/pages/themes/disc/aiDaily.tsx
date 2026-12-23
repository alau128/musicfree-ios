import React, { useMemo, useState } from "react";
import {
    Modal,
    Pressable,
    StyleSheet,
    Text,
    View,
} from "react-native";
import LinearGradient from "react-native-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useNavigation } from "@react-navigation/native";
import { useAtomValue } from "jotai";
import Icon from "@/components/base/icon";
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
import { D, NARROW_FONT, fmtTime } from "./theme";
import {
    Cover,
    Key,
    Screen,
    SectionHead,
    SegTabs,
    SubTop,
    Tag,
    TrackRow,
} from "./components";

function DailyRow({
    item,
    index,
    list,
    fallbackDate,
}: {
    item: IMusic.IMusicItem;
    index: number;
    list: IMusic.IMusicItem[];
    fallbackDate: string;
}) {
    const favorite = useFavorite(item);
    const [feedback, setFeedback] = useState(() =>
        getFeedbackAction(item),
    );
    const reason = item.aiDailyReason
        ? item.aiDailyReason.split("·")[0]?.trim()
        : "";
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

    return (
        <TrackRow
            index={index}
            cover={item.artwork}
            title={item.title ?? ""}
            sub={[item.artist, item.album].filter(Boolean).join(" · ")}
            dur={fmtTime(item.duration)}
            onPress={() =>
                TrackPlayer.playWithReplacePlayList(item, list)
            }
            right={
                <>
                    {reason ? (
                        <Tag text={reason} tone="plain" />
                    ) : null}
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="收藏"
                        onPress={onFavorite}
                        style={styles.sfav}>
                        <Icon
                            name={favorite ? "heart" : "heart-outline"}
                            size={17}
                            color={favorite ? "#D9540F" : D.ink3}
                        />
                    </Pressable>
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="不喜欢"
                        onPress={onDislike}
                        style={styles.sfav}>
                        <Icon
                            name="hand-thumb-up"
                            size={17}
                            color={
                                feedback === "dislike"
                                    ? "#2C6C86"
                                    : D.ink3
                            }
                        />
                    </Pressable>
                </>
            }
        />
    );
}

export default function DiscAiDaily() {
    const navigation = useNavigation<any>();
    const insets = useSafeAreaInsets();
    const params = useParams<"ai-daily">();
    const [tab, setTab] = useState<"daily" | "inf">(
        params?.tab === "inf" ? "inf" : "daily",
    );
    const [deckOpen, setDeckOpen] = useState(false);
    const [mood, setMood] = useState(getInfiniteMood());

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
        Toast.success("已结束整晚放送");
    };

    const infCover = current?.artwork || cover;
    const infTitle = active
        ? current?.title || "AI 正在准备"
        : "整晚放送";
    const infSub = active
        ? current
            ? [current.artist, current.album].filter(Boolean).join(" · ")
            : infStatus || "AI 正在准备第一组…"
        : "无限听 · AI 连续放送 · 0 流量";

    return (
        <>
            <Screen contentStyle={styles.page} header={
                <SubTop
                    backLabel="◀ 碟架"
                    onBack={() => navigation.goBack()}
                    title="AI 选碟"
                    tag="AI 日推"
                    sub={`本地模型 · 0 流量 · 今日 ${musicList.length} 首`}
                    actionLabel={generating ? "生成中…" : "重新生成"}
                    onAction={regenerate}
                />
            }>
                <SegTabs
                    tabs={[
                        { key: "daily", label: "每日 30 首" },
                        { key: "inf", label: "整晚放送" },
                    ]}
                    value={tab}
                    onChange={key => setTab(key as "daily" | "inf")}
                    style={styles.tabs}
                />

                {tab === "daily" ? (
                    <View>
                        <LinearGradient
                            colors={["#22353F", "#0C171D"]}
                            start={{ x: 0, y: 0 }}
                            end={{ x: 1, y: 1 }}
                            style={styles.hero}>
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
                                            style={[
                                                styles.heroStackImg,
                                                {
                                                    left: i * 14,
                                                    top: 6 + (i === 0 ? 4 : i === 1 ? 0 : 6),
                                                    zIndex: i,
                                                    transform: [
                                                        {
                                                            rotate:
                                                                i === 0
                                                                    ? "-6deg"
                                                                    : i === 1
                                                                        ? "-1deg"
                                                                        : "5deg",
                                                        },
                                                    ],
                                                    opacity:
                                                        i === 2 ? 1 : 0.86,
                                                },
                                            ]}
                                        />
                                    ))}
                                </View>
                                <View style={styles.heroTxt}>
                                    <Text style={styles.heroK}>
                                        AI 选碟 · TODAY'S PICK
                                    </Text>
                                    <Text
                                        numberOfLines={1}
                                        style={styles.heroTitle}>
                                        {record?.playlistName ||
                                            (generating
                                                ? "正在生成今日日推…"
                                                : "今日日推还没生成")}
                                    </Text>
                                    <Text
                                        numberOfLines={2}
                                        style={styles.heroSub}>
                                        {record?.description ||
                                            "点「重新生成」，让本地模型按你的收藏与播放挑一组。"}
                                    </Text>
                                </View>
                            </View>
                            <View style={styles.heroBtns}>
                                <Key
                                    tone="aqua"
                                    icon="play"
                                    label={
                                        musicList.length
                                            ? "播放全部"
                                            : generating
                                                ? "生成中…"
                                                : "生成今日日推"
                                    }
                                    onPress={playAll}
                                    style={styles.heroBtn}
                                    textStyle={styles.heroBtnText}
                                />
                                <Key
                                    tone="dark"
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
                                    textStyle={styles.heroBtnText}
                                />
                            </View>
                        </LinearGradient>
                        <SectionHead
                            title="今日碟单"
                            en={`${musicList.length} TRACKS`}
                        />
                        {musicList.length ? (
                            musicList.slice(0, 20).map((item, index) => (
                                <DailyRow
                                    key={`${item.platform}-${item.id}-${index}`}
                                    item={item}
                                    index={index}
                                    list={musicList}
                                    fallbackDate={record?.date ?? todayStr()}
                                />
                            ))
                        ) : (
                            <Text style={styles.empty}>
                                {generating
                                    ? "AI 正在选碟 · 稍候…"
                                    : "今日日推还没生成，点右上角「重新生成」或上方按钮开始。"}
                            </Text>
                        )}
                    </View>
                ) : (
                    <View>
                        <LinearGradient
                            colors={["#22353F", "#0C171D"]}
                            start={{ x: 0, y: 0 }}
                            end={{ x: 1, y: 1 }}
                            style={styles.hero}>
                            <View style={styles.infHead}>
                                <Cover uri={infCover} size={92} radius={4} />
                                <View style={styles.infTxt}>
                                    <Text style={styles.heroK}>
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
                                    tone="aqua"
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
                                    textStyle={styles.heroBtnText}
                                />
                                <Key
                                    tone="dark"
                                    label="换一组"
                                    onPress={restartInfinite}
                                    disabled={busy}
                                    style={styles.heroBtn}
                                    textStyle={styles.heroBtnText}
                                />
                                <Key
                                    tone="dark"
                                    label="保存歌单"
                                    onPress={() => {
                                        saveInfiniteAsSheet().catch(
                                            () => {},
                                        );
                                    }}
                                    style={styles.heroBtn}
                                    textStyle={styles.heroBtnText}
                                />
                            </View>
                            <View style={styles.heroBtns2}>
                                <Key
                                    tone="dark"
                                    label="结束"
                                    onPress={endInfinite}
                                    style={styles.endBtn}
                                    textStyle={styles.heroBtnText}
                                />
                                <Text style={styles.infNote}>
                                    剩 5 首自动续批 · 0 流量
                                </Text>
                            </View>
                        </LinearGradient>
                        <SectionHead
                            title="接下来"
                            en="UP NEXT · 无限听"
                        />
                        {upcoming.length ? (
                            upcoming.map((item, index) => (
                                <TrackRow
                                    key={`${item.platform}-${item.id}-${index}`}
                                    index={index}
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
                            <Text style={styles.empty}>
                                点「开始放送」，本地 AI 会按此刻心情连续放歌。
                            </Text>
                        )}
                    </View>
                )}
            </Screen>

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
    page: { paddingBottom: 24 },
    tabs: { marginTop: 12 },
    hero: {
        marginHorizontal: 16,
        marginTop: 12,
        borderRadius: 11,
        padding: 14,
    },
    heroTop: {
        flexDirection: "row",
        alignItems: "center",
    },
    heroStack: {
        width: 96,
        height: 84,
        marginRight: 14,
    },
    heroStackImg: {
        position: "absolute",
    },
    heroTxt: { flex: 1, minWidth: 0 },
    heroK: {
        fontFamily: NARROW_FONT,
        fontSize: 8.5,
        fontWeight: "700",
        letterSpacing: 1.5,
        color: D.aqua,
    },
    heroTitle: {
        fontSize: 21,
        fontWeight: "700",
        color: "#F4F8FA",
        marginTop: 3,
    },
    heroSub: {
        fontSize: 10.5,
        color: "rgba(223,231,234,0.6)",
        marginTop: 3,
        lineHeight: 16,
    },
    heroBtns: {
        flexDirection: "row",
        marginTop: 12,
        gap: 8,
    },
    heroBtns2: {
        flexDirection: "row",
        alignItems: "center",
        marginTop: 8,
        gap: 8,
    },
    heroBtn: {
        flex: 1,
        height: 42,
    },
    heroBtnText: {
        fontSize: 12,
        fontWeight: "700",
        letterSpacing: 0.4,
    },
    endBtn: {
        height: 42,
        paddingHorizontal: 16,
    },
    infNote: {
        flex: 1,
        textAlign: "right",
        fontSize: 10,
        color: "rgba(223,231,234,0.5)",
    },
    infHead: {
        flexDirection: "row",
        alignItems: "center",
    },
    infTxt: {
        flex: 1,
        minWidth: 0,
        marginLeft: 14,
    },
    moodRow: {
        flexDirection: "row",
        flexWrap: "wrap",
        gap: 7,
        marginTop: 11,
    },
    mood: {
        paddingHorizontal: 10,
        paddingVertical: 5,
        borderRadius: 999,
        backgroundColor: "rgba(255,255,255,0.08)",
        borderWidth: 1,
        borderColor: "rgba(255,255,255,0.12)",
    },
    moodOn: {
        backgroundColor: "#7FE0F5",
        borderColor: "#7FE0F5",
    },
    moodText: {
        fontSize: 10.5,
        fontWeight: "600",
        color: "rgba(223,231,234,0.72)",
    },
    moodTextOn: { color: "#06202A" },
    sfav: {
        width: 32,
        height: 32,
        borderRadius: 16,
        alignItems: "center",
        justifyContent: "center",
        marginLeft: 2,
    },
    empty: {
        paddingHorizontal: 24,
        paddingVertical: 30,
        textAlign: "center",
        fontSize: 12.5,
        color: D.ink2,
        lineHeight: 20,
    },
    deckModal: {
        flex: 1,
        backgroundColor: "#0A1014",
    },
});