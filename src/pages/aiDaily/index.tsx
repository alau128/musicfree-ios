import FastImage from "@/components/base/fastImage";
import Icon from "@/components/base/icon";
import StatusBar from "@/components/base/statusBar";
import ThemeText from "@/components/base/themeText";
import VerticalSafeAreaView from "@/components/base/verticalSafeAreaView";
import MusicBar from "@/components/musicBar";
import globalStyle from "@/constants/globalStyle";
import { ImgAsset } from "@/constants/assetsConst";
import MusicSheet, {
    useSheetItem,
    useSheetsBase,
} from "@/core/musicSheet";
import { useParams } from "@/core/router";
import Theme from "@/core/theme";
import TrackPlayer, {
    useCurrentMusic,
    useMusicState,
    usePlayList,
} from "@/core/trackPlayer";
import { modelStatusAtom, openModelSetup } from "@/core/model/modelManager";
import {
    SCENE_COLORS,
    SCENE_PRESS_OPACITY,
    SCENE_TYPE,
} from "@/pages/home/components/sceneHome/palette";
import htmlPx from "@/utils/htmlPx";
import { isSameMediaItem } from "@/utils/mediaUtils";
import { musicIsPaused } from "@/utils/trackUtils";
import { useNavigation } from "@react-navigation/native";
import { useAtomValue } from "jotai";
import React, { useEffect, useMemo, useRef, useState } from "react";
import {
    ActivityIndicator,
    FlatList,
    Modal,
    Pressable,
    ScrollView,
    StyleSheet,
    View,
} from "react-native";
import {
    aiDailyStatusAtom,
    getLatestRecord,
    getRecordByDate,
    IAiDailyRecord,
    IAiDailyStatus,
    retry,
    todayStr,
} from "./aiDailyService";
import {
    getInfiniteMood,
    INFINITE_MOODS,
    infiniteActiveAtom,
    infiniteBusyAtom,
    infiniteStatusAtom,
    saveInfiniteAsSheet,
    setInfiniteMood,
    startInfiniteSession,
    stopInfiniteSession,
} from "./infiniteService";
import CupertinoAiDaily from "@/pages/themes/cupertino/aiDaily";
import OrbitAiDaily from "@/pages/themes/orbit/aiDaily";
import PalaceAiDaily from "@/pages/themes/palace/aiDaily";
import PaperAiDaily from "@/pages/themes/paper/aiDaily";
import DiscAiDaily from "@/pages/themes/disc/aiDaily";
import PodAiDaily from "@/pages/themes/pod/aiDaily";
import FolioAiDaily from "@/pages/themes/folio/aiDaily";
import { confirmRegenerateToday } from "./regenerate";
import Deck from "./components/deck";
import SongRow from "./components/songRow";

const STAGE_TEXT: Record<string, string> = {
    "model-init": "正在准备本地 AI 模型",
    thinking: "AI 正在挑选关键词",
    searching: "正在搜索可播歌曲",
    saving: "正在保存歌单",
};

type DailyTab = "daily" | "infinite";

function whyTextOf(item: IMusic.IMusicItem) {
    const reason = item.aiDailyReason
        ? item.aiDailyReason.split("·")[0]?.trim()
        : undefined;
    return { note: reason || item.aiDailyKeyword, noteIsAi: !!reason };
}

/** AI 日推详情页 */
export default function AiDaily() {
    const theme = Theme.useTheme();
    if (theme.id === "cupertino-records") {
        return <CupertinoAiDaily />;
    }
    if (theme.id === "after-hours-orbit") {
        return <OrbitAiDaily />;
    }
    if (theme.id === "picture-palace") {
        return <PalaceAiDaily />;
    }
    if (theme.id === "paper-record-store") {
        return <PaperAiDaily />;
    }
    if (theme.id === "al-disc") {
        return <DiscAiDaily />;
    }
    if (theme.id === "al-pod") {
        return <PodAiDaily />;
    }
    if (theme.id === "al-folio") {
        return <FolioAiDaily />;
    }
    return <MonoAiDaily />;
}

function MonoAiDaily() {
    const params = useParams<"ai-daily">();
    const status = useAtomValue(aiDailyStatusAtom);
    const modelStatus = useAtomValue(modelStatusAtom);
    const navigation = useNavigation<any>();
    const [tab, setTab] = useState<DailyTab>("daily");
    const [deckVisible, setDeckVisible] = useState(false);
    const [deckTracks, setDeckTracks] = useState<IMusic.IMusicItem[]>([]);

    const targetDate =
        params?.date ??
        (status.state === "done" ? status.date : getLatestRecord()?.date) ??
        todayStr();
    const record = getRecordByDate(targetDate);
    const deckOpenedRef = useRef(false);

    useEffect(() => {
        if (!params?.openDeck || deckOpenedRef.current || !record) {
            return;
        }
        const list = MusicSheet.getSortedMusicListBySheetId(
            record.sheetId,
        ).musicList;
        if (!list.length) {
            return;
        }
        setTab("daily");
        setDeckTracks(list);
        setDeckVisible(true);
        deckOpenedRef.current = true;
    }, [params?.openDeck, record]);

    const openDeck = (tracks: IMusic.IMusicItem[]) => {
        if (!tracks.length) {
            return;
        }
        setDeckTracks(tracks);
        setDeckVisible(true);
    };

    return (
        <VerticalSafeAreaView
            style={[globalStyle.fwflex1, styles.page]}>
            <StatusBar backgroundColor={SCENE_COLORS.bg} />
            <View style={styles.topBar}>
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="返回"
                    onPress={() => navigation.goBack()}
                    style={({ pressed }) => [
                        styles.glassBtn,
                        pressed ? styles.pressed : null,
                    ]}>
                    <Icon
                        name="arrow-left"
                        size={htmlPx(18)}
                        color={SCENE_COLORS.text}
                    />
                </Pressable>
                <View style={styles.topTitle}>
                    <ThemeText color={SCENE_COLORS.text3} style={styles.topEyebrow}>
                        AI DAILY
                    </ThemeText>
                    <ThemeText
                        color={SCENE_COLORS.text}
                        fontWeight="semibold"
                        style={styles.topName}>
                        AI 日推
                    </ThemeText>
                </View>
                <View style={styles.glassBtnSpacer} />
            </View>
            {modelStatus.setup !== "installed" ? (
                <View style={globalStyle.fullCenter}>
                    <ThemeText
                        color={SCENE_COLORS.text2}
                        style={styles.placeholderText}>
                        {modelStatus.setup === "downloading" ||
                        modelStatus.setup === "verifying"
                            ? "正在准备离线模型…"
                            : "需先安装离线模型"}
                    </ThemeText>
                    <Pressable
                        style={({ pressed }) => [
                            styles.retryButton,
                            pressed ? styles.pressed : null,
                        ]}
                        onPress={openModelSetup}>
                        <ThemeText
                            color={SCENE_COLORS.limeInk}
                            fontWeight="semibold"
                            style={styles.retryButtonText}>
                            去安装
                        </ThemeText>
                    </Pressable>
                </View>
            ) : (
                <>
                    <View style={styles.tabs}>
                        {(
                            [
                                ["daily", "每日 30 首"],
                                ["infinite", "懂你的无限听"],
                            ] as const
                        ).map(([key, label]) => {
                            const active = tab === key;
                            return (
                                <Pressable
                                    key={key}
                                    accessibilityRole="tab"
                                    accessibilityState={{ selected: active }}
                                    onPress={() => setTab(key)}
                                    style={({ pressed }) => [
                                        styles.tab,
                                        active ? styles.tabActive : null,
                                        pressed ? styles.pressed : null,
                                    ]}>
                                    {key === "infinite" ? (
                                        <Icon
                                            name="motion-play"
                                            size={htmlPx(12)}
                                            color={
                                                active
                                                    ? SCENE_COLORS.lime
                                                    : SCENE_COLORS.text3
                                            }
                                        />
                                    ) : null}
                                    <ThemeText
                                        color={
                                            active
                                                ? SCENE_COLORS.lime
                                                : SCENE_COLORS.text3
                                        }
                                        style={styles.tabText}>
                                        {label}
                                    </ThemeText>
                                </Pressable>
                            );
                        })}
                    </View>
                    {tab === "daily" ? (
                        record ? (
                            <AiDailyContent
                                key={record.sheetId}
                                record={record}
                                onStartDeck={openDeck}
                            />
                        ) : (
                            <AiDailyPlaceholder status={status} />
                        )
                    ) : (
                        <InfinitePane />
                    )}
                </>
            )}
            <MusicBar scene />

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
                    <View style={styles.deckContainer}>
                        <Deck
                            tracks={deckTracks}
                            onClose={() => setDeckVisible(false)}
                        />
                    </View>
                </Modal>
            ) : (
                <></>
            )}
        </VerticalSafeAreaView>
    );
}

function AiDailyContent(props: {
    record: IAiDailyRecord;
    onStartDeck: (tracks: IMusic.IMusicItem[]) => void;
}) {
    const { record, onStartDeck } = props;
    const sheet = useSheetItem(record.sheetId);
    const sheetsBase = useSheetsBase();
    const exists = sheetsBase.some(it => it.id === record.sheetId);

    if (!exists) {
        return <CenterState text="歌单已被删除" withRetry />;
    }

    const musicList = sheet.musicList ?? [];
    const stackCovers = musicList.slice(0, 3);
    const isToday = record.date === todayStr();
    const countText = `${musicList.length} 首`;

    const playAll = () => {
        if (musicList.length) {
            TrackPlayer.playWithReplacePlayList(musicList[0], musicList);
        }
    };

    return (
        <FlatList
            style={globalStyle.flex1}
            data={musicList}
            keyExtractor={it => `${it.platform}@${it.id}`}
            contentContainerStyle={styles.listContent}
            renderItem={({ item, index }) => (
                <SongRow
                    item={item}
                    index={index}
                    musicList={musicList}
                    fallbackDate={record.date}
                />
            )}
            ListHeaderComponent={
                <View>
                    <View style={styles.hero}>
                        <View style={styles.heroRow}>
                            <View style={[styles.tag, styles.tagLime]}>
                                <ThemeText
                                    color={SCENE_COLORS.lime}
                                    style={styles.tagText}>
                                    {isToday
                                        ? `今日 · ${countText}`
                                        : countText}
                                </ThemeText>
                            </View>
                            <ThemeText
                                color={SCENE_COLORS.text3}
                                style={styles.heroDate}>
                                {record.date} · 本机生成
                            </ThemeText>
                        </View>
                        <ThemeText
                            color={SCENE_COLORS.text}
                            numberOfLines={2}
                            style={styles.heroTitle}>
                            {record.playlistName}
                        </ThemeText>
                        {record.description ? (
                            <ThemeText
                                color={SCENE_COLORS.text2}
                                style={styles.heroDesc}>
                                {record.description}
                            </ThemeText>
                        ) : null}
                        {record.degraded ? (
                            <ThemeText
                                color={SCENE_COLORS.text3}
                                style={styles.heroDesc}>
                                本次部分关键词未搜到足够歌曲
                            </ThemeText>
                        ) : null}
                        <View style={styles.heroActions}>
                            <Pressable
                                accessibilityRole="button"
                                accessibilityLabel="播放全部"
                                onPress={playAll}
                                style={({ pressed }) => [
                                    styles.playPill,
                                    pressed ? styles.pressed : null,
                                ]}>
                                <Icon
                                    name="play"
                                    size={htmlPx(13)}
                                    color={SCENE_COLORS.limeInk}
                                />
                                <ThemeText
                                    color={SCENE_COLORS.limeInk}
                                    style={styles.playPillText}>
                                    播放全部
                                </ThemeText>
                            </Pressable>
                            <View style={styles.flexSpacer} />
                            <Pressable
                                accessibilityRole="button"
                                accessibilityLabel="重新生成今日日推"
                                onPress={confirmRegenerateToday}
                                style={({ pressed }) => [
                                    styles.textAction,
                                    pressed ? styles.pressed : null,
                                ]}>
                                <ThemeText
                                    color={SCENE_COLORS.lime}
                                    style={styles.textActionText}>
                                    重新生成
                                </ThemeText>
                            </Pressable>
                        </View>
                    </View>

                    {musicList.length ? (
                        <View style={styles.deckEntry}>
                            <View style={styles.stackMini}>
                                {stackCovers
                                    .slice()
                                    .reverse()
                                    .map((item, index) => (
                                        <FastImage
                                            key={`${item.platform}@${item.id}`}
                                            style={[
                                                styles.stackCover,
                                                stackCoverPos[index],
                                            ]}
                                            source={item.artwork}
                                            placeholderSource={
                                                ImgAsset.albumDefault
                                            }
                                        />
                                    ))}
                            </View>
                            <View style={styles.entryText}>
                                <View style={styles.entryTagRow}>
                                    <Icon
                                        name="motion-play"
                                        size={htmlPx(12)}
                                        color={SCENE_COLORS.ai}
                                    />
                                    <ThemeText
                                        color={SCENE_COLORS.ai}
                                        style={styles.entryTagText}>
                                        试听卡组
                                    </ThemeText>
                                </View>
                                <ThemeText
                                    color={SCENE_COLORS.text}
                                    fontWeight="semibold"
                                    numberOfLines={1}
                                    style={styles.entryTitle}>
                                    滑动试听今天的歌
                                </ThemeText>
                                <ThemeText
                                    color={SCENE_COLORS.text3}
                                    numberOfLines={1}
                                    style={styles.entryDesc}>
                                    出现自动试听 30 秒 · 右滑入队 · 左滑跳过 · 上滑收藏
                                </ThemeText>
                            </View>
                            <Pressable
                                accessibilityRole="button"
                                accessibilityLabel="开始卡片试听"
                                onPress={() => onStartDeck(musicList)}
                                style={({ pressed }) => [
                                    styles.playPill,
                                    styles.deckStartPill,
                                    pressed ? styles.pressed : null,
                                ]}>
                                <ThemeText
                                    color={SCENE_COLORS.limeInk}
                                    style={styles.playPillText}>
                                    开始挑歌
                                </ThemeText>
                            </Pressable>
                        </View>
                    ) : null}

                    <View style={styles.sectionHead}>
                        <View style={styles.sectionTitleRow}>
                            <ThemeText
                                color={SCENE_COLORS.text}
                                fontWeight="semibold"
                                style={styles.sectionTitle}>
                                今日歌单
                            </ThemeText>
                            <ThemeText
                                color={SCENE_COLORS.text3}
                                style={styles.sectionSub}>
                                {countText}
                            </ThemeText>
                        </View>
                        <Pressable
                            accessibilityRole="button"
                            accessibilityLabel="播放全部"
                            onPress={playAll}
                            style={({ pressed }) => [
                                styles.sectionPlayAll,
                                pressed ? styles.pressed : null,
                            ]}>
                            <Icon
                                name="play"
                                size={htmlPx(11)}
                                color={SCENE_COLORS.text3}
                            />
                            <ThemeText
                                color={SCENE_COLORS.text3}
                                style={styles.sectionPlayAllText}>
                                播放全部
                            </ThemeText>
                        </Pressable>
                    </View>
                </View>
            }
            ListEmptyComponent={
                <View style={styles.empty}>
                    <ThemeText color={SCENE_COLORS.text2}>
                        歌单里暂时没有歌曲
                    </ThemeText>
                </View>
            }
        />
    );
}

function InfinitePane() {
    const active = useAtomValue(infiniteActiveAtom);
    const busy = useAtomValue(infiniteBusyAtom);
    const statusText = useAtomValue(infiniteStatusAtom);
    const current = useCurrentMusic();
    const playList = usePlayList();
    const musicState = useMusicState();
    const [mood, setMood] = useState(getInfiniteMood());

    const currentIndex = useMemo(() => {
        if (!current) {
            return -1;
        }
        return playList.findIndex(item => isSameMediaItem(item, current));
    }, [current, playList]);
    const upcoming = useMemo(
        () =>
            currentIndex >= 0
                ? playList.slice(currentIndex + 1, currentIndex + 6)
                : [],
        [currentIndex, playList],
    );
    const remaining =
        currentIndex >= 0 ? playList.length - currentIndex - 1 : 0;
    const paused = musicIsPaused(musicState);
    const playedCount = currentIndex >= 0 ? currentIndex + 1 : 0;
    const currentWhy = current ? whyTextOf(current) : { note: undefined, noteIsAi: false };

    const togglePlay = async () => {
        if (paused) {
            await TrackPlayer.play();
        } else {
            await TrackPlayer.pause();
        }
    };

    return (
        <ScrollView
            style={globalStyle.flex1}
            contentContainerStyle={styles.infiniteContent}>
            <View style={styles.infHero}>
                <View style={styles.infHead}>
                    <View style={[styles.tag, styles.tagAi]}>
                        <Icon
                            name="motion-play"
                            size={htmlPx(9)}
                            color={SCENE_COLORS.ai}
                        />
                        <ThemeText color={SCENE_COLORS.ai} style={styles.tagText}>
                            AI · 无限听
                        </ThemeText>
                    </View>
                    {active ? (
                        <View style={styles.liveRow}>
                            <View style={styles.liveDot} />
                            <ThemeText
                                color={SCENE_COLORS.ai}
                                style={styles.liveText}>
                                AI 持续续歌中
                            </ThemeText>
                        </View>
                    ) : null}
                </View>

                {active ? (
                    current ? (
                        <>
                            <View style={styles.heroTrack}>
                                <FastImage
                                    style={styles.heroCover}
                                    source={current.artwork}
                                    placeholderSource={ImgAsset.albumDefault}
                                />
                                <View style={styles.heroMeta}>
                                    <ThemeText
                                        color={SCENE_COLORS.text}
                                        numberOfLines={1}
                                        style={styles.heroTrackTitle}>
                                        {current.title}
                                    </ThemeText>
                                    <ThemeText
                                        color={SCENE_COLORS.text2}
                                        numberOfLines={1}
                                        style={styles.heroTrackArtist}>
                                        {current.artist}
                                    </ThemeText>
                                    {currentWhy.note ? (
                                        <View
                                            style={[
                                                styles.why,
                                                currentWhy.noteIsAi
                                                    ? styles.whyAi
                                                    : null,
                                                styles.heroWhy,
                                            ]}>
                                            <ThemeText
                                                color={
                                                    currentWhy.noteIsAi
                                                        ? SCENE_COLORS.ai
                                                        : SCENE_COLORS.text3
                                                }
                                                numberOfLines={1}
                                                style={styles.whyText}>
                                                {currentWhy.note}
                                            </ThemeText>
                                        </View>
                                    ) : null}
                                </View>
                            </View>
                            <View style={styles.heroPlay}>
                                <Pressable
                                    accessibilityRole="button"
                                    accessibilityLabel={
                                        paused ? "继续播放" : "暂停"
                                    }
                                    onPress={togglePlay}
                                    style={({ pressed }) => [
                                        styles.playMain,
                                        pressed ? styles.pressed : null,
                                    ]}>
                                    <Icon
                                        name={paused ? "play" : "pause"}
                                        size={htmlPx(20)}
                                        color={SCENE_COLORS.limeInk}
                                    />
                                </Pressable>
                                <View style={styles.heroPlayText}>
                                    <ThemeText
                                        color={SCENE_COLORS.text}
                                        style={styles.heroPlayTitle}>
                                        {busy ? "AI 正在续歌…" : "无限播放中"}
                                    </ThemeText>
                                    <ThemeText
                                        color={SCENE_COLORS.text3}
                                        style={styles.heroPlaySub}>
                                        {`已听 ${playedCount} 首 · 本组共 ${playList.length} 首 · 不重复`}
                                    </ThemeText>
                                </View>
                                <Pressable
                                    accessibilityRole="button"
                                    accessibilityLabel="换一组"
                                    disabled={busy}
                                    onPress={() => {
                                        startInfiniteSession().catch(() => {});
                                    }}
                                    style={({ pressed }) => [
                                        styles.iconBtn,
                                        pressed ? styles.pressed : null,
                                    ]}>
                                    <Icon
                                        name="arrow-path"
                                        size={htmlPx(15)}
                                        color={SCENE_COLORS.text2}
                                    />
                                </Pressable>
                                <Pressable
                                    accessibilityRole="button"
                                    accessibilityLabel="保存歌单"
                                    onPress={() => {
                                        saveInfiniteAsSheet().catch(() => {});
                                    }}
                                    style={({ pressed }) => [
                                        styles.iconBtn,
                                        pressed ? styles.pressed : null,
                                    ]}>
                                    <Icon
                                        name="plus"
                                        size={htmlPx(15)}
                                        color={SCENE_COLORS.text2}
                                    />
                                </Pressable>
                            </View>
                        </>
                    ) : (
                        <View
                            style={[
                                styles.infiniteStart,
                                styles.infiniteStartActive,
                            ]}>
                            <ActivityIndicator
                                size="small"
                                color={SCENE_COLORS.limeInk}
                            />
                            <ThemeText
                                color={SCENE_COLORS.limeInk}
                                style={styles.infiniteStartText}>
                                AI 正在准备…
                            </ThemeText>
                        </View>
                    )
                ) : (
                    <>
                        <ThemeText
                            color={SCENE_COLORS.text}
                            style={styles.infiniteTitle}>
                            懂你的无限听
                        </ThemeText>
                        <ThemeText
                            color={SCENE_COLORS.text2}
                            style={styles.infiniteDesc}>
                            不是一份固定歌单。AI 顺着你的口味一直铺，剩 5 首时自动补下一批，不重复。
                        </ThemeText>
                        <Pressable
                            accessibilityRole="button"
                            accessibilityLabel="开始无限听"
                            disabled={busy}
                            onPress={() => {
                                startInfiniteSession().catch(() => {});
                            }}
                            style={({ pressed }) => [
                                styles.infiniteStart,
                                pressed ? styles.pressed : null,
                            ]}>
                            {busy ? (
                                <ActivityIndicator
                                    size="small"
                                    color={SCENE_COLORS.limeInk}
                                />
                            ) : (
                                <Icon
                                    name="play"
                                    size={htmlPx(13)}
                                    color={SCENE_COLORS.limeInk}
                                />
                            )}
                            <ThemeText
                                color={SCENE_COLORS.limeInk}
                                style={styles.infiniteStartText}>
                                {busy ? "AI 正在准备…" : "开始无限听"}
                            </ThemeText>
                        </Pressable>
                        {statusText ? (
                            <ThemeText
                                color={SCENE_COLORS.text3}
                                style={styles.infiniteStatus}>
                                {statusText}
                            </ThemeText>
                        ) : null}
                    </>
                )}

                {active ? (
                    <View style={styles.infiniteEndRow}>
                        <Pressable
                            accessibilityRole="button"
                            accessibilityLabel="保存歌单"
                            onPress={() => {
                                saveInfiniteAsSheet().catch(() => {});
                            }}
                            style={({ pressed }) => [
                                styles.textAction,
                                pressed ? styles.pressed : null,
                            ]}>
                            <ThemeText
                                color={SCENE_COLORS.text2}
                                style={styles.textActionText}>
                                保存歌单
                            </ThemeText>
                        </Pressable>
                        <View style={styles.flexSpacer} />
                        <Pressable
                            accessibilityRole="button"
                            accessibilityLabel="结束无限听"
                            onPress={stopInfiniteSession}
                            style={({ pressed }) => [
                                styles.textAction,
                                pressed ? styles.pressed : null,
                            ]}>
                            <ThemeText
                                color={SCENE_COLORS.text2}
                                style={styles.textActionText}>
                                结束
                            </ThemeText>
                        </Pressable>
                    </View>
                ) : null}
            </View>

            <View style={styles.moodRow}>
                {INFINITE_MOODS.map(item => {
                    const selected = mood === item;
                    return (
                        <Pressable
                            key={item}
                            onPress={() => {
                                setMood(item);
                                setInfiniteMood(item);
                            }}
                            style={({ pressed }) => [
                                styles.moodChip,
                                selected ? styles.moodChipActive : null,
                                pressed ? styles.pressed : null,
                            ]}>
                            <ThemeText
                                color={
                                    selected
                                        ? SCENE_COLORS.lime
                                        : SCENE_COLORS.text2
                                }
                                style={styles.moodChipText}>
                                {item === "此刻" ? "此刻 · 默认" : item}
                            </ThemeText>
                        </Pressable>
                    );
                })}
            </View>

            {active ? (
                <>
                    <View style={styles.infSection}>
                        <ThemeText
                            color={SCENE_COLORS.text}
                            fontWeight="semibold"
                            style={styles.infSectionTitle}>
                            接下来
                        </ThemeText>
                        <ThemeText
                            color={SCENE_COLORS.text3}
                            style={styles.infSectionSub}>
                            {`剩余 ${remaining} 首 · AI 自动补歌`}
                        </ThemeText>
                    </View>
                    {upcoming.length ? (
                        upcoming.map(item => {
                            const { note, noteIsAi } = whyTextOf(item);
                            return (
                                <View
                                    key={`${item.platform}@${item.id}`}
                                    style={styles.infRow}>
                                    <FastImage
                                        style={styles.infCover}
                                        source={item.artwork}
                                        placeholderSource={
                                            ImgAsset.albumDefault
                                        }
                                    />
                                    <View style={styles.infMeta}>
                                        <ThemeText
                                            color={SCENE_COLORS.text}
                                            numberOfLines={1}
                                            style={styles.infRowTitle}>
                                            {item.title}
                                        </ThemeText>
                                        <ThemeText
                                            color={SCENE_COLORS.text3}
                                            numberOfLines={1}
                                            style={styles.infRowArtist}>
                                            {item.artist}
                                        </ThemeText>
                                    </View>
                                    {note ? (
                                        <View
                                            style={[
                                                styles.why,
                                                noteIsAi
                                                    ? styles.whyAi
                                                    : null,
                                            ]}>
                                            <ThemeText
                                                color={
                                                    noteIsAi
                                                        ? SCENE_COLORS.ai
                                                        : SCENE_COLORS.text3
                                                }
                                                numberOfLines={1}
                                                style={styles.whyText}>
                                                {note}
                                            </ThemeText>
                                        </View>
                                    ) : null}
                                </View>
                            );
                        })
                    ) : (
                        <ThemeText
                            color={SCENE_COLORS.text2}
                            style={styles.infiniteEmpty}>
                            {busy
                                ? "AI 正在续歌…"
                                : "队列里暂时没有后续歌曲"}
                        </ThemeText>
                    )}
                    {busy ? (
                        <View style={[styles.infRow, styles.infLoadingRow]}>
                            <ActivityIndicator
                                size="small"
                                color={SCENE_COLORS.ai}
                            />
                            <ThemeText
                                color={SCENE_COLORS.text3}
                                style={styles.infLoadingText}>
                                AI 正在按你的口味继续挑歌
                            </ThemeText>
                        </View>
                    ) : null}
                </>
            ) : (
                <View style={styles.infiniteTips}>
                    <ThemeText
                        color={SCENE_COLORS.text3}
                        style={styles.infiniteTipLine}>
                        · 一批 30 首，剩 5 首自动续，不写重复的歌
                    </ThemeText>
                    <ThemeText
                        color={SCENE_COLORS.text3}
                        style={styles.infiniteTipLine}>
                        · 本机 AI 生成，只有搜歌和音频走网络
                    </ThemeText>
                    <ThemeText
                        color={SCENE_COLORS.text3}
                        style={styles.infiniteTipLine}>
                        · 切页、锁屏都会继续播放和续歌
                    </ThemeText>
                </View>
            )}
        </ScrollView>
    );
}

function AiDailyPlaceholder(props: { status: IAiDailyStatus }) {
    const { status } = props;
    const generating = status.state === "generating";
    let text = "还没有日推记录";
    if (generating) {
        text = STAGE_TEXT[status.stage];
        if (status.stage === "model-init" && status.progress != null) {
            text += ` ${Math.round(status.progress * 100)}%`;
        }
        if (status.stage === "searching" && status.detail) {
            text += ` ${status.detail}`;
        }
    } else if (status.state === "failed") {
        text = status.message;
    }

    return <CenterState text={text} withRetry={!generating} />;
}

function CenterState(props: { text?: string; withRetry: boolean }) {
    const { text, withRetry } = props;

    return (
        <View style={globalStyle.fullCenter}>
            {text ? (
                <ThemeText color={SCENE_COLORS.text2} style={styles.placeholderText}>
                    {text}
                </ThemeText>
            ) : null}
            {withRetry ? (
                <Pressable
                    style={({ pressed }) => [
                        styles.retryButton,
                        pressed ? styles.pressed : null,
                    ]}
                    onPress={() => {
                        retry().catch(() => {});
                    }}>
                    <ThemeText
                        color={SCENE_COLORS.limeInk}
                        fontWeight="semibold"
                        style={styles.retryButtonText}>
                        生成今日日推
                    </ThemeText>
                </Pressable>
            ) : null}
        </View>
    );
}

const stackCoverPos = [
    {
        left: htmlPx(11),
        top: 0,
        transform: [{ rotate: "0deg" }],
        opacity: 1,
    },
    {
        left: htmlPx(6),
        top: htmlPx(4),
        transform: [{ rotate: "4deg" }],
        opacity: 0.8,
    },
    {
        left: 0,
        top: htmlPx(8),
        transform: [{ rotate: "-9deg" }],
        opacity: 0.55,
    },
];

const styles = StyleSheet.create({
    page: {
        backgroundColor: SCENE_COLORS.bg,
    },
    topBar: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        paddingHorizontal: htmlPx(20),
        paddingTop: htmlPx(6),
        paddingBottom: htmlPx(10),
    },
    glassBtn: {
        width: htmlPx(44),
        height: htmlPx(44),
        borderRadius: htmlPx(22),
        borderWidth: 1,
        borderColor: SCENE_COLORS.lineStrong,
        backgroundColor: SCENE_COLORS.surface,
        alignItems: "center",
        justifyContent: "center",
    },
    glassBtnSpacer: {
        width: htmlPx(44),
        height: htmlPx(44),
    },
    topTitle: {
        alignItems: "center",
    },
    topEyebrow: {
        fontSize: htmlPx(SCENE_TYPE.caption),
        letterSpacing: htmlPx(1.5),
    },
    topName: {
        marginTop: htmlPx(3),
        fontSize: htmlPx(13),
    },
    tabs: {
        flexDirection: "row",
        gap: htmlPx(4),
        marginHorizontal: htmlPx(20),
        marginBottom: htmlPx(12),
        padding: htmlPx(4),
        borderRadius: htmlPx(48),
        borderWidth: 1,
        borderColor: SCENE_COLORS.line,
        backgroundColor: SCENE_COLORS.surface,
    },
    tab: {
        flex: 1,
        height: htmlPx(44),
        borderRadius: htmlPx(48),
        borderWidth: 1,
        borderColor: "transparent",
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: htmlPx(5),
    },
    tabActive: {
        backgroundColor: SCENE_COLORS.limeTag,
        borderColor: SCENE_COLORS.limeLine,
    },
    tabText: {
        fontSize: htmlPx(SCENE_TYPE.caption),
        fontWeight: "600",
    },
    listContent: {
        paddingHorizontal: htmlPx(20),
        paddingBottom: htmlPx(24),
    },
    hero: {
        borderRadius: htmlPx(24),
        borderWidth: 1,
        borderColor: SCENE_COLORS.line,
        backgroundColor: SCENE_COLORS.surface,
        padding: htmlPx(15),
        overflow: "hidden",
    },
    heroRow: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: htmlPx(8),
    },
    tag: {
        flexDirection: "row",
        alignItems: "center",
        gap: htmlPx(4),
        paddingHorizontal: htmlPx(7),
        paddingVertical: htmlPx(3),
        borderRadius: htmlPx(7),
        borderWidth: 1,
        borderColor: SCENE_COLORS.line,
    },
    tagAi: {
        borderColor: SCENE_COLORS.aiLine,
        backgroundColor: SCENE_COLORS.aiSubtle,
    },
    tagLime: {
        borderColor: SCENE_COLORS.limeLine,
        backgroundColor: SCENE_COLORS.limeTag,
    },
    tagText: {
        fontSize: htmlPx(SCENE_TYPE.caption),
        fontWeight: "600",
        letterSpacing: htmlPx(0.17),
    },
    heroDate: {
        fontSize: htmlPx(SCENE_TYPE.caption),
        flexShrink: 1,
    },
    heroTitle: {
        marginTop: htmlPx(10),
        fontSize: htmlPx(24),
        fontWeight: "600",
        letterSpacing: -htmlPx(0.84),
    },
    heroDesc: {
        marginTop: htmlPx(4),
        fontSize: htmlPx(SCENE_TYPE.caption),
        lineHeight: htmlPx(17.5),
    },
    heroActions: {
        flexDirection: "row",
        alignItems: "center",
        gap: htmlPx(3),
        marginTop: htmlPx(12),
    },
    playPill: {
        flexDirection: "row",
        alignItems: "center",
        gap: htmlPx(6),
        height: htmlPx(44),
        paddingHorizontal: htmlPx(13),
        borderRadius: htmlPx(44),
        backgroundColor: SCENE_COLORS.lime,
    },
    playPillText: {
        fontSize: htmlPx(SCENE_TYPE.caption),
        fontWeight: "700",
    },
    flexSpacer: {
        flex: 1,
    },
    textAction: {
        minHeight: htmlPx(44),
        paddingHorizontal: htmlPx(9),
        justifyContent: "center",
    },
    textActionText: {
        fontSize: htmlPx(SCENE_TYPE.caption),
        fontWeight: "600",
    },
    deckEntry: {
        flexDirection: "row",
        alignItems: "center",
        gap: htmlPx(11),
        marginTop: htmlPx(12),
        borderRadius: htmlPx(22),
        padding: htmlPx(14),
        borderWidth: 1,
        borderColor: SCENE_COLORS.limeLine,
        backgroundColor: SCENE_COLORS.surface,
        overflow: "hidden",
    },
    stackMini: {
        width: htmlPx(56),
        height: htmlPx(54),
        flexShrink: 0,
    },
    stackCover: {
        position: "absolute",
        width: htmlPx(44),
        height: htmlPx(44),
        borderRadius: htmlPx(11),
        borderWidth: 1,
        borderColor: SCENE_COLORS.lineStrong,
    },
    entryText: {
        flex: 1,
        minWidth: 0,
    },
    entryTagRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: htmlPx(4),
    },
    entryTagText: {
        fontSize: htmlPx(SCENE_TYPE.caption),
        fontWeight: "600",
    },
    entryTitle: {
        marginTop: htmlPx(6),
        fontSize: htmlPx(13),
        letterSpacing: -htmlPx(0.26),
    },
    entryDesc: {
        marginTop: htmlPx(4),
        fontSize: htmlPx(SCENE_TYPE.caption),
        lineHeight: htmlPx(14),
    },
    deckStartPill: {
        height: htmlPx(44),
        flexShrink: 0,
    },
    sectionHead: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        marginTop: htmlPx(20),
        marginBottom: htmlPx(9),
    },
    sectionTitleRow: {
        flexDirection: "row",
        alignItems: "baseline",
    },
    sectionTitle: {
        fontSize: htmlPx(14),
        letterSpacing: -htmlPx(0.28),
    },
    sectionSub: {
        marginLeft: htmlPx(7),
        fontSize: htmlPx(SCENE_TYPE.caption),
    },
    sectionPlayAll: {
        flexDirection: "row",
        alignItems: "center",
        gap: htmlPx(3),
        minHeight: htmlPx(44),
        paddingHorizontal: htmlPx(4),
    },
    sectionPlayAllText: {
        fontSize: htmlPx(SCENE_TYPE.caption),
    },
    why: {
        paddingHorizontal: htmlPx(5),
        paddingVertical: htmlPx(2),
        borderRadius: htmlPx(5),
        borderWidth: 1,
        borderColor: SCENE_COLORS.line,
        flexShrink: 0,
    },
    whyAi: {
        borderColor: SCENE_COLORS.aiLine,
    },
    whyText: {
        fontSize: htmlPx(SCENE_TYPE.caption),
    },
    empty: {
        alignItems: "center",
        paddingVertical: htmlPx(80),
    },
    placeholderText: {
        textAlign: "center",
        paddingHorizontal: htmlPx(48),
        fontSize: htmlPx(14),
    },
    retryButton: {
        marginTop: htmlPx(32),
        paddingHorizontal: htmlPx(40),
        paddingVertical: htmlPx(14),
        borderRadius: htmlPx(44),
        backgroundColor: SCENE_COLORS.lime,
    },
    retryButtonText: {
        fontSize: htmlPx(13),
    },
    deckContainer: {
        flex: 1,
        backgroundColor: SCENE_COLORS.bg,
    },
    infiniteContent: {
        padding: htmlPx(20),
        paddingBottom: htmlPx(40),
    },
    infHero: {
        borderRadius: htmlPx(24),
        borderWidth: 1,
        borderColor: SCENE_COLORS.aiLine,
        backgroundColor: SCENE_COLORS.surface,
        padding: htmlPx(14),
        overflow: "hidden",
    },
    infHead: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
    },
    liveRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: htmlPx(4),
    },
    liveDot: {
        width: htmlPx(5),
        height: htmlPx(5),
        borderRadius: htmlPx(2.5),
        backgroundColor: SCENE_COLORS.ai,
    },
    liveText: {
        fontSize: htmlPx(SCENE_TYPE.caption),
        fontWeight: "600",
    },
    heroTrack: {
        flexDirection: "row",
        alignItems: "center",
        gap: htmlPx(12),
        marginTop: htmlPx(12),
    },
    heroCover: {
        width: htmlPx(86),
        height: htmlPx(86),
        borderRadius: htmlPx(18),
    },
    heroMeta: {
        flex: 1,
        minWidth: 0,
    },
    heroTrackTitle: {
        fontSize: htmlPx(18),
        fontWeight: "600",
        letterSpacing: -htmlPx(0.54),
    },
    heroTrackArtist: {
        marginTop: htmlPx(4),
        fontSize: htmlPx(SCENE_TYPE.caption),
    },
    heroWhy: {
        alignSelf: "flex-start",
        marginTop: htmlPx(7),
    },
    heroPlay: {
        flexDirection: "row",
        alignItems: "center",
        gap: htmlPx(8),
        marginTop: htmlPx(13),
    },
    playMain: {
        width: htmlPx(52),
        height: htmlPx(52),
        borderRadius: htmlPx(26),
        backgroundColor: SCENE_COLORS.lime,
        alignItems: "center",
        justifyContent: "center",
        flexShrink: 0,
    },
    heroPlayText: {
        flex: 1,
        minWidth: 0,
    },
    heroPlayTitle: {
        fontSize: htmlPx(SCENE_TYPE.caption),
        fontWeight: "600",
    },
    heroPlaySub: {
        marginTop: htmlPx(3),
        fontSize: htmlPx(SCENE_TYPE.caption),
    },
    iconBtn: {
        width: htmlPx(44),
        height: htmlPx(44),
        borderRadius: htmlPx(12),
        borderWidth: 1,
        borderColor: SCENE_COLORS.line,
        alignItems: "center",
        justifyContent: "center",
        flexShrink: 0,
    },
    infiniteTitle: {
        marginTop: htmlPx(12),
        fontSize: htmlPx(24),
        fontWeight: "600",
        letterSpacing: -htmlPx(0.84),
    },
    infiniteDesc: {
        marginTop: htmlPx(6),
        fontSize: htmlPx(SCENE_TYPE.caption),
        lineHeight: htmlPx(17.5),
    },
    infiniteStart: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: htmlPx(8),
        height: htmlPx(48),
        borderRadius: htmlPx(48),
        backgroundColor: SCENE_COLORS.lime,
        marginTop: htmlPx(14),
    },
    infiniteStartActive: {
        marginTop: htmlPx(12),
    },
    infiniteStartText: {
        fontSize: htmlPx(SCENE_TYPE.caption),
        fontWeight: "700",
    },
    infiniteStatus: {
        marginTop: htmlPx(10),
        fontSize: htmlPx(SCENE_TYPE.caption),
    },
    infiniteEndRow: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        marginTop: htmlPx(12),
    },
    moodRow: {
        flexDirection: "row",
        flexWrap: "wrap",
        gap: htmlPx(6),
        marginTop: htmlPx(10),
    },
    moodChip: {
        height: htmlPx(44),
        paddingHorizontal: htmlPx(12),
        borderRadius: htmlPx(44),
        borderWidth: 1,
        borderColor: SCENE_COLORS.line,
        alignItems: "center",
        justifyContent: "center",
    },
    moodChipActive: {
        borderColor: SCENE_COLORS.limeLine,
        backgroundColor: SCENE_COLORS.limeTag,
    },
    moodChipText: {
        fontSize: htmlPx(SCENE_TYPE.caption),
        fontWeight: "600",
    },
    infSection: {
        flexDirection: "row",
        alignItems: "baseline",
        justifyContent: "space-between",
        marginTop: htmlPx(24),
        marginBottom: htmlPx(10),
    },
    infSectionTitle: {
        fontSize: htmlPx(14),
        letterSpacing: -htmlPx(0.28),
    },
    infSectionSub: {
        fontSize: htmlPx(SCENE_TYPE.caption),
    },
    infRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: htmlPx(8),
        paddingVertical: htmlPx(6),
        paddingHorizontal: htmlPx(7),
        borderRadius: htmlPx(12),
        borderWidth: 1,
        borderColor: SCENE_COLORS.line,
        backgroundColor: SCENE_COLORS.surface,
        marginBottom: htmlPx(7),
    },
    infCover: {
        width: htmlPx(34),
        height: htmlPx(34),
        borderRadius: htmlPx(9),
    },
    infMeta: {
        flex: 1,
        minWidth: 0,
    },
    infRowTitle: {
        fontSize: htmlPx(SCENE_TYPE.caption),
        fontWeight: "600",
    },
    infRowArtist: {
        marginTop: htmlPx(2),
        fontSize: htmlPx(SCENE_TYPE.caption),
    },
    infLoadingRow: {
        borderColor: SCENE_COLORS.aiLine,
        borderStyle: "dashed",
    },
    infLoadingText: {
        fontSize: htmlPx(SCENE_TYPE.caption),
    },
    infiniteEmpty: {
        textAlign: "center",
        marginVertical: htmlPx(24),
        fontSize: htmlPx(SCENE_TYPE.caption),
    },
    infiniteTips: {
        marginTop: htmlPx(22),
        paddingHorizontal: htmlPx(4),
    },
    infiniteTipLine: {
        lineHeight: htmlPx(19),
        fontSize: htmlPx(SCENE_TYPE.caption),
    },
    pressed: {
        opacity: SCENE_PRESS_OPACITY,
    },
});
