import React from "react";
import { Pressable, StyleSheet, View } from "react-native";

import FastImage from "@/components/base/fastImage";
import Icon from "@/components/base/icon";
import ThemeText from "@/components/base/themeText";
import { ImgAsset } from "@/constants/assetsConst";
import { useSheetItem } from "@/core/musicSheet";
import TrackPlayer from "@/core/trackPlayer";
import {
    getRecordByDate,
    IAiDailyRecord,
    IAiDailyStatus,
} from "@/pages/aiDaily/aiDailyService";
import rpx from "@/utils/rpx";
import { confirmRegenerateToday } from "@/pages/aiDaily/regenerate";
import htmlPx from "@/utils/htmlPx";
import {
    SCENE_COLORS,
    SCENE_PRESS_OPACITY,
    SCENE_RADIUS,
    SCENE_TYPE,
} from "./palette";

export function playMusicList(musicList: IMusic.IMusicItem[]) {
    if (!musicList.length) {
        return;
    }
    TrackPlayer.playWithReplacePlayList(musicList[0], musicList).catch(
        () => {},
    );
}

function SceneCard(props: { children: React.ReactNode }) {
    const { children } = props;
    return <View style={styles.card}>{children}</View>;
}

function SceneTag(props: { label: string; color: string }) {
    const { label, color } = props;
    return (
        <View style={[styles.tag, { backgroundColor: `${color}22` }]}>
            <ThemeText
                fontWeight="bold"
                color={color}
                style={styles.tagText}>
                {label}
            </ThemeText>
        </View>
    );
}

function PlayButton(props: { onPress: () => void; color?: string }) {
    const { onPress, color = SCENE_COLORS.lime } = props;
    return (
        <Pressable
            accessibilityRole="button"
            accessibilityLabel="播放"
            onPress={onPress}
            style={({ pressed }) => [
                styles.playButton,
                { backgroundColor: color },
                pressed && styles.pressed,
            ]}>
            <Icon
                name="play"
                size={rpx(30)}
                color={
                    color === SCENE_COLORS.lime
                        ? SCENE_COLORS.limeInk
                        : SCENE_COLORS.bg
                }
            />
        </Pressable>
    );
}

function TrackTile(props: { item: IMusic.IMusicItem }) {
    const { item } = props;
    return (
        <View style={styles.trackTile}>
            <FastImage
                style={styles.trackCover}
                source={item.artwork}
                placeholderSource={ImgAsset.albumDefault}
            />
            <ThemeText
                fontSize="tag"
                fontWeight="semibold"
                color={SCENE_COLORS.text}
                numberOfLines={1}
                style={styles.trackTitle}>
                {item.title || "未知歌曲"}
            </ThemeText>
            <ThemeText
                color={SCENE_COLORS.text3}
                numberOfLines={1}
                style={styles.trackArtist}>
                {item.artist || "未知歌手"}
            </ThemeText>
        </View>
    );
}

function TrackTiles(props: { musicList: IMusic.IMusicItem[] }) {
    const { musicList } = props;
    return (
        <View style={styles.trackTiles}>
            {musicList.slice(0, 3).map(item => (
                <TrackTile
                    key={`${item.platform}@${item.id}`}
                    item={item}
                />
            ))}
        </View>
    );
}

interface ICollectionSceneProps {
    tag: string;
    accent: string;
    title: string;
    description: string;
    musicList: IMusic.IMusicItem[];
    onOpen: () => void;
}

export function CollectionScene(props: ICollectionSceneProps) {
    const { tag, accent, title, description, musicList, onOpen } = props;
    return (
        <SceneCard>
            <View style={styles.cardHead}>
                <SceneTag label={tag} color={accent} />
                <ThemeText color={SCENE_COLORS.text3} style={styles.cardMeta}>
                    {`${musicList.length} 首`}
                </ThemeText>
            </View>
            <ThemeText
                fontSize="appbar"
                fontWeight="semibold"
                style={styles.sceneTitle}
                color={SCENE_COLORS.text}
                numberOfLines={1}>
                {title}
            </ThemeText>
            <ThemeText
                fontSize="description"
                color={SCENE_COLORS.text2}
                numberOfLines={2}
                style={styles.desc}>
                {description}
            </ThemeText>
            <TrackTiles musicList={musicList} />
            <View style={styles.cardActions}>
                <PlayButton onPress={() => playMusicList(musicList)} />
                <ThemeText
                    fontSize="description"
                    color={SCENE_COLORS.text2}
                    style={styles.actionText}>
                    {`播放 ${musicList.length} 首`}
                </ThemeText>
                <Pressable
                    accessibilityRole="button"
                    onPress={onOpen}
                    style={({ pressed }) => [
                        styles.openButton,
                        pressed && styles.pressed,
                    ]}>
                    <ThemeText
                        fontSize="description"
                        fontWeight="medium"
                        color={SCENE_COLORS.text2}>
                        查看全部
                    </ThemeText>
                    <Icon
                        name="playlist"
                        size={rpx(24)}
                        color={SCENE_COLORS.text3}
                    />
                </Pressable>
            </View>
        </SceneCard>
    );
}

interface IDailyReadyCardProps {
    record: IAiDailyRecord;
    isToday: boolean;
    onOpen: () => void;
    onGenerate: () => void;
    onStartDeck: () => void;
}

function DailyReadyCard(props: IDailyReadyCardProps) {
    const { record, isToday, onOpen, onGenerate, onStartDeck } = props;
    const sheet = useSheetItem(record.sheetId);
    const musicList = sheet.musicList ?? [];

    return (
        <View style={styles.readyCard}>
            <View style={styles.readyHead}>
                <SceneTag
                    label={isToday ? "AI 日推 · 今天" : "AI 日推 · 上次"}
                    color={SCENE_COLORS.ai}
                />
                <ThemeText
                    color={SCENE_COLORS.text3}
                    style={styles.readyDate}>
                    {musicList.length} 首 · {record.date}
                </ThemeText>
            </View>
            <ThemeText
                fontSize="appbar"
                fontWeight="bold"
                style={styles.readyTitle}
                color={SCENE_COLORS.text}
                numberOfLines={1}>
                {record.playlistName || "AI 日推"}
            </ThemeText>
            <ThemeText
                fontSize="description"
                color={SCENE_COLORS.text2}
                numberOfLines={2}
                style={styles.readyDesc}>
                {record.description ||
                    "根据你的收藏、常听歌手和歌单共现生成"}
            </ThemeText>
            {musicList.length ? (
                <View style={styles.readyTiles}>
                    {musicList.slice(0, 3).map(item => (
                        <FastImage
                            key={`${item.platform}@${item.id}`}
                            style={styles.readyCover}
                            source={item.artwork}
                            placeholderSource={ImgAsset.albumDefault}
                        />
                    ))}
                    {musicList.length > 3 ? (
                        <View style={styles.readyMore}>
                            <ThemeText
                                color={SCENE_COLORS.text3}
                                style={styles.tagText}>
                                {`+${musicList.length - 3}`}
                            </ThemeText>
                        </View>
                    ) : null}
                </View>
            ) : (
                <ThemeText
                    fontSize="description"
                    color={SCENE_COLORS.text3}
                    style={styles.emptyHint}>
                    歌单内容暂时不可用，可以重新生成。
                </ThemeText>
            )}
            <View style={styles.readyActions}>
                {musicList.length ? (
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`播放 ${musicList.length} 首`}
                        onPress={() => playMusicList(musicList)}
                        style={({ pressed }) => [
                            styles.readyPlay,
                            pressed && styles.pressed,
                        ]}>
                        <Icon
                            name="play"
                            size={htmlPx(13)}
                            color={SCENE_COLORS.limeInk}
                        />
                        <ThemeText
                            fontWeight="bold"
                            color={SCENE_COLORS.limeInk}
                            style={styles.readyPlayText}>
                            {`播放 ${musicList.length} 首`}
                        </ThemeText>
                    </Pressable>
                ) : null}
                {musicList.length ? (
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="滑动试听"
                        onPress={onStartDeck}
                        style={({ pressed }) => [
                            styles.readySwipe,
                            pressed && styles.pressed,
                        ]}>
                        <Icon
                            name="circle-stack"
                            size={htmlPx(12)}
                            color={SCENE_COLORS.lime}
                        />
                        <ThemeText
                            fontWeight="semibold"
                            color={SCENE_COLORS.lime}
                            style={styles.readySwipeText}>
                            滑动试听
                        </ThemeText>
                    </Pressable>
                ) : null}
                <View style={styles.readySpacer} />
                {isToday ? (
                    <Pressable
                        onPress={confirmRegenerateToday}
                        style={({ pressed }) => [
                            styles.readyActionText,
                            pressed && styles.pressed,
                        ]}>
                        <ThemeText
                            fontWeight="medium"
                            color={SCENE_COLORS.lime}
                            style={styles.readyActionLabel}>
                            重新生成
                        </ThemeText>
                    </Pressable>
                ) : (
                    <Pressable
                        onPress={onGenerate}
                        style={({ pressed }) => [
                            styles.readyActionText,
                            pressed && styles.pressed,
                        ]}>
                        <ThemeText
                            fontWeight="medium"
                            color={SCENE_COLORS.lime}
                            style={styles.readyActionLabel}>
                            生成今天
                        </ThemeText>
                    </Pressable>
                )}
                <Pressable
                    onPress={onOpen}
                    style={({ pressed }) => [
                        styles.readyActionText,
                        pressed && styles.pressed,
                    ]}>
                    <ThemeText
                        fontWeight="medium"
                        color={SCENE_COLORS.ai}
                        style={styles.readyActionLabel}>
                        查看歌单
                    </ThemeText>
                </Pressable>
            </View>
        </View>
    );
}

const STAGE_TEXT: Record<string, string> = {
    "model-init": "正在准备本地 AI 模型",
    thinking: "AI 正在挑选今天的听歌关键词",
    searching: "正在搜索可播放歌曲",
    saving: "正在保存歌单",
};

function DailyGenerating(props: {
    status: Extract<IAiDailyStatus, { state: "generating" }>;
    onOpen: () => void;
}) {
    const { status, onOpen } = props;
    const progress =
        typeof status.progress === "number" ? status.progress : null;

    return (
        <SceneCard>
            <View style={styles.cardHead}>
                <SceneTag label="AI 日推" color={SCENE_COLORS.ai} />
                <ThemeText color={SCENE_COLORS.text3} style={styles.cardMeta}>
                    生成中
                </ThemeText>
            </View>
            <ThemeText
                fontSize="appbar"
                fontWeight="semibold"
                style={styles.sceneTitle}
                color={SCENE_COLORS.text}>
                正在为你准备今天的歌单
            </ThemeText>
            <ThemeText
                fontSize="description"
                color={SCENE_COLORS.text2}
                style={styles.desc}>
                {STAGE_TEXT[status.stage] ?? "正在生成"}
                {status.stage === "searching" && status.detail
                    ? ` ${status.detail}`
                    : ""}
            </ThemeText>
            <View style={styles.progressTrack}>
                <View
                    style={[
                        styles.progressFill,
                        {
                            width:
                                progress == null
                                    ? "35%"
                                    : `${Math.round(
                                        Math.max(0, Math.min(1, progress)) *
                                            100,
                                    )}%`,
                        },
                    ]}
                />
            </View>
            <View style={styles.cardActions}>
                <Pressable
                    onPress={onOpen}
                    style={({ pressed }) => [
                        styles.primaryAction,
                        pressed && styles.pressed,
                    ]}>
                    <ThemeText
                        fontSize="description"
                        fontWeight="bold"
                        color={SCENE_COLORS.limeInk}>
                        查看进度
                    </ThemeText>
                </Pressable>
            </View>
        </SceneCard>
    );
}

function DailyMessageCard(props: {
    tag: string;
    title: string;
    description: string;
    accent: string;
    primaryText: string;
    onPrimary: () => void;
    secondaryText?: string;
    onSecondary?: () => void;
}) {
    const {
        tag,
        title,
        description,
        accent,
        primaryText,
        onPrimary,
        secondaryText,
        onSecondary,
    } = props;

    return (
        <SceneCard>
            <View style={styles.cardHead}>
                <SceneTag label={tag} color={accent} />
            </View>
            <ThemeText
                fontSize="appbar"
                fontWeight="semibold"
                style={styles.sceneTitle}
                color={SCENE_COLORS.text}>
                {title}
            </ThemeText>
            <ThemeText
                fontSize="description"
                color={SCENE_COLORS.text2}
                style={styles.desc}>
                {description}
            </ThemeText>
            <View style={styles.cardActions}>
                <Pressable
                    onPress={onPrimary}
                    style={({ pressed }) => [
                        styles.primaryAction,
                        pressed && styles.pressed,
                    ]}>
                    <ThemeText
                        fontSize="description"
                        fontWeight="bold"
                        color={SCENE_COLORS.limeInk}>
                        {primaryText}
                    </ThemeText>
                </Pressable>
                {secondaryText && onSecondary ? (
                    <Pressable
                        onPress={onSecondary}
                        style={({ pressed }) => [
                            styles.inlineAction,
                            pressed && styles.pressed,
                        ]}>
                        <ThemeText
                            fontSize="description"
                            color={SCENE_COLORS.text2}>
                            {secondaryText}
                        </ThemeText>
                    </Pressable>
                ) : null}
            </View>
        </SceneCard>
    );
}

interface IDailySceneProps {
    status: IAiDailyStatus;
    modelReady: boolean;
    latestRecord: IAiDailyRecord | null;
    onOpenDaily: () => void;
    onInstallModel: () => void;
    onGenerate: () => void;
    onStartDeck: () => void;
}

export default function DailyScene(props: IDailySceneProps) {
    const {
        status,
        modelReady,
        latestRecord,
        onOpenDaily,
        onInstallModel,
        onGenerate,
        onStartDeck,
    } = props;

    if (!modelReady) {
        return (
            <DailyMessageCard
                tag="AI 日推"
                accent={SCENE_COLORS.ai}
                title="让 AI 记住你的口味"
                description="安装离线模型后，每天会结合收藏、常听歌手和歌单共现，挑出 30 首可播放的歌曲。模型只在本机运行，不需要联网。"
                primaryText="安装离线模型"
                onPrimary={onInstallModel}
                secondaryText="稍后再说"
                onSecondary={onOpenDaily}
            />
        );
    }

    if (status.state === "generating") {
        return <DailyGenerating status={status} onOpen={onOpenDaily} />;
    }

    if (status.state === "failed") {
        return (
            <DailyMessageCard
                tag="AI 日推"
                accent={SCENE_COLORS.danger}
                title="今天的日推没生成成功"
                description={status.message || "可以重试一次，或先听听已有歌单。"}
                primaryText="重试"
                onPrimary={onGenerate}
                secondaryText="查看详情"
                onSecondary={onOpenDaily}
            />
        );
    }

    if (status.state === "done") {
        const record: IAiDailyRecord = getRecordByDate(status.date) ?? {
            date: status.date,
            sheetId: status.sheetId,
            songCount: status.songCount,
            playlistName: status.playlistName,
            description: status.description,
            searches: [],
            degraded: status.degraded,
            ts: Date.now(),
        };
        return (
            <DailyReadyCard
                key={record.sheetId}
                record={record}
                isToday
                onOpen={onOpenDaily}
                onGenerate={onGenerate}
                onStartDeck={onStartDeck}
            />
        );
    }

    if (latestRecord) {
        return (
            <DailyReadyCard
                key={latestRecord.sheetId}
                record={latestRecord}
                isToday={false}
                onOpen={onOpenDaily}
                onGenerate={onGenerate}
                onStartDeck={onStartDeck}
            />
        );
    }

    return (
        <DailyMessageCard
            tag="AI 日推"
            accent={SCENE_COLORS.ai}
            title="今天的日推还没生成"
            description="AI 会结合你的收藏、常听歌手和歌单共现，挑 30 首此刻适合听的歌。生成过程只在本机进行。"
            primaryText="生成今日日推"
            onPrimary={onGenerate}
            secondaryText="查看日推页"
            onSecondary={onOpenDaily}
        />
    );
}

const styles = StyleSheet.create({
    readyCard: {
        borderRadius: SCENE_RADIUS.md,
        borderWidth: 1,
        borderColor: SCENE_COLORS.line,
        backgroundColor: SCENE_COLORS.surface,
        padding: htmlPx(14),
        marginBottom: htmlPx(12),
    },
    readyHead: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        marginBottom: htmlPx(9),
    },
    readyDate: {
        fontSize: htmlPx(SCENE_TYPE.caption),
    },
    readyTitle: {
        fontSize: htmlPx(20),
        letterSpacing: -0.5,
        lineHeight: htmlPx(24),
    },
    readyDesc: {
        fontSize: htmlPx(SCENE_TYPE.body),
        marginTop: htmlPx(4),
        lineHeight: htmlPx(16),
    },
    readyTiles: {
        flexDirection: "row",
        gap: htmlPx(6),
        marginTop: htmlPx(11),
    },
    readyCover: {
        width: htmlPx(48),
        height: htmlPx(48),
        borderRadius: SCENE_RADIUS.sm,
        borderWidth: StyleSheet.hairlineWidth,
        borderColor: SCENE_COLORS.line,
    },
    readyMore: {
        width: htmlPx(48),
        height: htmlPx(48),
        borderRadius: SCENE_RADIUS.sm,
        borderWidth: 1,
        borderStyle: "dashed",
        borderColor: SCENE_COLORS.lineStrong,
        alignItems: "center",
        justifyContent: "center",
    },
    readyActions: {
        flexDirection: "row",
        alignItems: "center",
        marginTop: htmlPx(12),
    },
    readyPlay: {
        flexDirection: "row",
        alignItems: "center",
        gap: htmlPx(6),
        height: htmlPx(44),
        paddingHorizontal: htmlPx(13),
        borderRadius: SCENE_RADIUS.full,
        backgroundColor: SCENE_COLORS.lime,
        marginRight: htmlPx(4),
    },
    readyPlayText: {
        fontSize: htmlPx(SCENE_TYPE.body),
    },
    readySwipe: {
        flexDirection: "row",
        alignItems: "center",
        gap: htmlPx(4),
        height: htmlPx(44),
        paddingHorizontal: htmlPx(10),
        borderRadius: SCENE_RADIUS.full,
        borderWidth: 1,
        borderColor: SCENE_COLORS.limeLine,
        backgroundColor: SCENE_COLORS.limeSubtle,
    },
    readySwipeText: {
        fontSize: htmlPx(SCENE_TYPE.caption),
    },
    readySpacer: {
        flex: 1,
    },
    readyActionText: {
        justifyContent: "center",
        minHeight: htmlPx(44),
        paddingLeft: htmlPx(8),
    },
    readyActionLabel: {
        fontSize: htmlPx(SCENE_TYPE.small),
    },
    card: {
        borderRadius: SCENE_RADIUS.md,
        borderWidth: 1,
        borderColor: SCENE_COLORS.line,
        backgroundColor: SCENE_COLORS.surface,
        padding: rpx(30),
        marginBottom: rpx(24),
        overflow: "hidden",
    },
    sceneTitle: {
        letterSpacing: -0.5,
        lineHeight: rpx(48),
    },
    cardHead: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        marginBottom: rpx(16),
    },
    cardMeta: {
        fontSize: htmlPx(SCENE_TYPE.caption),
    },
    tag: {
        paddingHorizontal: rpx(12),
        paddingVertical: rpx(6),
        borderRadius: SCENE_RADIUS.full,
    },
    tagText: {
        fontSize: htmlPx(SCENE_TYPE.caption),
    },
    desc: {
        fontSize: htmlPx(SCENE_TYPE.small),
        lineHeight: rpx(34),
        marginTop: rpx(6),
        marginBottom: rpx(4),
    },
    trackTiles: {
        flexDirection: "row",
        gap: rpx(14),
        marginTop: rpx(18),
        marginBottom: rpx(8),
    },
    trackTile: {
        width: rpx(150),
    },
    trackCover: {
        width: rpx(150),
        height: rpx(150),
        borderRadius: SCENE_RADIUS.sm,
        backgroundColor: SCENE_COLORS.raised,
    },
    trackTitle: {
        marginTop: rpx(9),
        fontSize: htmlPx(SCENE_TYPE.small),
    },
    trackArtist: {
        marginTop: rpx(3),
        fontSize: htmlPx(SCENE_TYPE.caption),
    },
    cardActions: {
        flexDirection: "row",
        alignItems: "center",
        marginTop: rpx(12),
    },
    playButton: {
        width: rpx(66),
        height: rpx(66),
        borderRadius: SCENE_RADIUS.full,
        alignItems: "center",
        justifyContent: "center",
        marginRight: rpx(14),
    },
    actionText: {
        flex: 1,
        fontSize: htmlPx(SCENE_TYPE.small),
    },
    openButton: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: rpx(6),
        minHeight: htmlPx(44),
    },
    inlineAction: {
        justifyContent: "center",
        minHeight: htmlPx(44),
        paddingHorizontal: rpx(14),
    },
    primaryAction: {
        backgroundColor: SCENE_COLORS.lime,
        justifyContent: "center",
        minHeight: htmlPx(44),
        paddingHorizontal: rpx(26),
        paddingVertical: rpx(16),
        borderRadius: SCENE_RADIUS.full,
    },
    pressed: {
        opacity: SCENE_PRESS_OPACITY,
    },
    emptyHint: {
        paddingVertical: rpx(24),
    },
    progressTrack: {
        height: rpx(8),
        borderRadius: rpx(4),
        backgroundColor: SCENE_COLORS.raised2,
        overflow: "hidden",
        marginBottom: rpx(18),
    },
    progressFill: {
        height: "100%",
        borderRadius: rpx(4),
        backgroundColor: SCENE_COLORS.ai,
    },
});
