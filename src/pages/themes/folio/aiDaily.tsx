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
import { P, fmtTime, DISPLAY_FONT, MONO_FONT } from "./theme";
import {
    Cover,
    Key,
    Screen,
    SectionHead,
    SegTabs,
    StatusStrip,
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
                    {reason ? <Tag text={reason} tone="plain" /> : null}
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="收藏"
                        onPress={onFavorite}
                        style={styles.sfav}>
                        <Icon
                            name={favorite ? "heart" : "heart-outline"}
                            size={17}
                            color={favorite ? P.red : P.ink3}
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
                                    ? P.blue
                                    : P.ink3
                            }
                        />
                    </Pressable>
                </>
            }
        />
    );
}

export default function FolioAiDaily() {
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
            <Screen contentStyle={styles.page} header={
                <StatusStrip
                    backLabel="← 首页"
                    onBack={() => navigation.goBack()}
                    title="AI 日推"
                    actionLabel={generating ? "生成中…" : "重新生成"}
                    onAction={regenerate}
                />
            }>
                <SegTabs
                    style={styles.tabs}
                    value={tab}
                    onChange={key => setTab(key as "daily" | "inf")}
                    tabs={[
                        { key: "daily", label: "每日 30 首" },
                        { key: "inf", label: "无限听" },
                    ]}
                />

                {tab === "daily" ? (
                    <View>
                        <LinearGradient
                            colors={["#FBF9F3", "#F2EFE7"]}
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
                                            radius={6}
                                            style={[
                                                styles.heroStackImg,
                                                {
                                                    left: i * 14,
                                                    top:
                                                        6 +
                                                        (i === 0
                                                            ? 4
                                                            : i === 1
                                                                ? 0
                                                                : 6),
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
                                        AI 日推 · LOCAL AI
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
                                            "根据常听歌手、歌单共现与近期跳过生成 · 0 流量"}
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
                                    style={styles.heroBtn}
                                    textStyle={styles.heroBtnText}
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
                                    textStyle={styles.heroBtnText}
                                />
                            </View>
                        </LinearGradient>
                        <SectionHead
                            title="今日曲目"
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
                                    ? "AI 正在选歌 · 稍候…"
                                    : "今日日推还没生成，点右上角「重新生成」或上方按钮开始。"}
                            </Text>
                        )}
                    </View>
                ) : (
                    <View>
                        <LinearGradient
                            colors={["#FBF9F3", "#F2EFE7"]}
                            start={{ x: 0, y: 0 }}
                            end={{ x: 1, y: 1 }}
                            style={styles.hero}>
                            <View style={styles.infHead}>
                                <Cover uri={infCover} size={92} radius={8} />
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
                                    textStyle={styles.heroBtnText}
                                />
                                <Key
                                    tone="pearl"
                                    label="换一组"
                                    onPress={restartInfinite}
                                    disabled={busy}
                                    style={styles.heroBtn}
                                    textStyle={styles.heroBtnText}
                                />
                                <Key
                                    tone="pearl"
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
                                    tone="pearl"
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
        borderRadius: 0,
        padding: 14,
        borderWidth: 1.5,
        borderColor: P.ink,
        borderBottomWidth: 5,
        backgroundColor: P.card,
    },
    heroTop: { flexDirection: "row", alignItems: "center" },
    heroStack: { width: 96, height: 84, marginRight: 14 },
    heroStackImg: { position: "absolute" },
    heroTxt: { flex: 1, minWidth: 0 },
    heroK: {
        fontFamily: MONO_FONT,
        fontSize: 8.5,
        fontWeight: "700",
        letterSpacing: 1.4,
        color: P.red,
    },
    heroTitle: {
        fontFamily: DISPLAY_FONT,
        fontSize: 22,
        fontWeight: "800",
        color: P.ink,
        marginTop: 3,
    },
    heroSub: {
        fontFamily: MONO_FONT,
        fontSize: 9.5,
        color: P.ink2,
        marginTop: 3,
        lineHeight: 15,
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
    heroBtn: { flex: 1, height: 42 },
    heroBtnText: {
        fontSize: 12,
        fontWeight: "700",
        letterSpacing: 0.3,
    },
    endBtn: { height: 42, paddingHorizontal: 16 },
    infNote: {
        flex: 1,
        textAlign: "right",
        fontSize: 10,
        color: P.ink2,
    },
    infHead: { flexDirection: "row", alignItems: "center" },
    infTxt: { flex: 1, minWidth: 0, marginLeft: 14 },
    moodRow: {
        flexDirection: "row",
        flexWrap: "wrap",
        gap: 7,
        marginTop: 11,
    },
    mood: {
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 0,
        backgroundColor: P.card,
        borderWidth: 1.5,
        borderColor: P.ink,
    },
    moodOn: {
        backgroundColor: P.ink,
        borderColor: P.ink,
    },
    moodText: {
        fontSize: 10.5,
        fontWeight: "700",
        color: P.ink,
    },
    moodTextOn: { color: P.acid },
    sfav: {
        width: 32,
        height: 32,
        borderRadius: 0,
        alignItems: "center",
        justifyContent: "center",
        marginLeft: 2,
    },
    empty: {
        paddingHorizontal: 24,
        paddingVertical: 30,
        textAlign: "center",
        fontSize: 12.5,
        color: P.ink2,
        lineHeight: 20,
    },
    deckModal: {
        flex: 1,
        backgroundColor: P.paper,
    },
});