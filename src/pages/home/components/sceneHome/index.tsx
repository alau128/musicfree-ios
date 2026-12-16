import React, { useMemo } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { useAtomValue } from "jotai";
import FastImage from "@/components/base/fastImage";
import Icon, { IIconName } from "@/components/base/icon";
import ThemeText from "@/components/base/themeText";
import { ImgAsset } from "@/constants/assetsConst";
import { useMusicHistory } from "@/core/musicHistory";
import {
    modelStatusAtom,
    openModelSetup,
} from "@/core/model/modelManager";
import MusicSheet, { useSheetsBase, useStarredSheets } from "@/core/musicSheet";
import { ROUTE_PATH, useNavigate } from "@/core/router";
import Theme from "@/core/theme";
import {
    aiDailyStatusAtom,
    getLatestRecord,
    retry,
} from "@/pages/aiDaily/aiDailyService";
import { confirmRegenerateToday } from "@/pages/aiDaily/regenerate";
import { neteaseAccountAtom } from "@/core/netease/session";
import { isNeteaseSheetId } from "@/core/netease/cloud";
import htmlPx from "@/utils/htmlPx";
import HomePluginSections from "./pluginSections";
import {
    SCENE_COLORS,
    SCENE_PRESS_OPACITY,
    SCENE_RADIUS,
    SCENE_TYPE,
} from "./palette";
import DailyScene from "./scenes";

const WEEK_NAMES = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"];

function isAiDailySheetTitle(title?: string) {
    return !!title?.startsWith("AI日推 ");
}

function formatOverline() {
    const now = new Date();
    const hour = `${now.getHours()}`.padStart(2, "0");
    const minute = `${now.getMinutes()}`.padStart(2, "0");
    return `${WEEK_NAMES[now.getDay()]} · ${hour}:${minute}`;
}

function greeting() {
    const hour = new Date().getHours();
    if (hour < 6) {
        return "夜深了，想听什么？";
    }
    if (hour < 12) {
        return "早上好，想听什么？";
    }
    if (hour < 18) {
        return "下午好，想听什么？";
    }
    return "此刻，想听什么？";
}

interface IRailCardProps {
    title: string;
    subtitle: string;
    badge?: string;
    uri?: string;
    icon?: IIconName;
    artBg?: string;
    onPress: () => void;
}

function RailCard(props: IRailCardProps) {
    const { title, subtitle, badge, uri, icon, artBg = SCENE_COLORS.raised, onPress } =
        props;

    return (
        <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${title}，${subtitle}`}
            onPress={onPress}
            style={({ pressed }) => [styles.railCard, pressed && styles.pressed]}>
            <View style={[styles.railArt, { backgroundColor: artBg }]}>
                {uri ? (
                    <FastImage
                        style={styles.railArtImage}
                        source={uri}
                        placeholderSource={ImgAsset.albumDefault}
                    />
                ) : (
                    <Icon
                        name={icon ?? "musical-note"}
                        size={htmlPx(24)}
                        color={SCENE_COLORS.onRail}
                    />
                )}
                {badge ? (
                    <View style={styles.railBadge}>
                        <ThemeText
                            color={SCENE_COLORS.text}
                            numberOfLines={1}
                            style={styles.railBadgeText}>
                            {badge}
                        </ThemeText>
                    </View>
                ) : null}
            </View>
            <ThemeText
                fontSize="description"
                fontWeight="semibold"
                color={SCENE_COLORS.text}
                numberOfLines={1}
                style={styles.railTitle}>
                {title}
            </ThemeText>
            <ThemeText
                fontSize="tag"
                color={SCENE_COLORS.text3}
                numberOfLines={1}
                style={styles.railSubtitle}>
                {subtitle}
            </ThemeText>
        </Pressable>
    );
}

export default function SceneHome() {
    Theme.useThemeRevision();
    const navigation = useNavigation<any>();
    const navigate = useNavigate();
    const allSheets = useSheetsBase();
    const starredSheets = useStarredSheets();
    const history = useMusicHistory();
    const dailyStatus = useAtomValue(aiDailyStatusAtom);
    const modelStatus = useAtomValue(modelStatusAtom);
    const neteaseAccount = useAtomValue(neteaseAccountAtom);

    const modelReady = modelStatus.setup === "installed";
    const latestRecord = getLatestRecord();
    const overline = formatOverline();
    const title = greeting();

    const createdSheets = useMemo(
        () =>
            allSheets.filter(
                sheet =>
                    sheet.id !== MusicSheet.defaultSheet.id &&
                    !isAiDailySheetTitle(sheet.title) &&
                    !isNeteaseSheetId(sheet.id),
            ),
        [allSheets],
    );
    const neteaseSheets = useMemo(
        () => allSheets.filter(sheet => isNeteaseSheetId(sheet.id)),
        [allSheets],
    );
    const neteaseDailySheet = useMemo(
        () => neteaseSheets.find(sheet => sheet.neteaseKind === "daily"),
        [neteaseSheets],
    );
    const neteasePlaylistSheets = useMemo(
        () =>
            neteaseSheets
                .filter(sheet => sheet.neteaseKind !== "daily")
                .slice(0, 5),
        [neteaseSheets],
    );
    const neteasePlaylistTotal = neteaseSheets.filter(
        sheet => sheet.neteaseKind !== "daily",
    ).length;

    let dailySubtitle = "点我生成今日歌单";
    let dailyBadge = "AI";
    if (!modelReady) {
        dailySubtitle = "安装模型后可用";
    } else if (dailyStatus.state === "generating") {
        dailySubtitle = "正在生成";
        dailyBadge = "生成中";
    } else if (dailyStatus.state === "done") {
        dailySubtitle = `${dailyStatus.songCount} 首 · 今日已生成`;
        dailyBadge = `${dailyStatus.songCount} 首`;
    } else if (latestRecord) {
        dailySubtitle = `${latestRecord.songCount} 首 · ${latestRecord.date}`;
        dailyBadge = `${latestRecord.songCount} 首`;
    } else if (dailyStatus.state === "failed") {
        dailySubtitle = "生成失败，点我重试";
        dailyBadge = "重试";
    }

    const openDrawer = () => {
        navigation?.openDrawer?.();
    };

    const openDaily = () => {
        if (dailyStatus.state === "done") {
            navigate(ROUTE_PATH.AI_DAILY, { date: dailyStatus.date });
        } else if (latestRecord) {
            navigate(ROUTE_PATH.AI_DAILY, { date: latestRecord.date });
        } else {
            navigate(ROUTE_PATH.AI_DAILY);
        }
    };

    const onDailyPress = () => {
        if (!modelReady) {
            openModelSetup();
            return;
        }
        if (dailyStatus.state === "generating") {
            openDaily();
            return;
        }
        if (dailyStatus.state === "failed") {
            retry().catch(() => {});
            return;
        }
        if (dailyStatus.state === "done" || latestRecord) {
            openDaily();
            return;
        }
        retry().catch(() => {});
    };

    const generateDaily = () => {
        retry().catch(() => {});
    };

    const refreshRecommendations = () => {
        if (!modelReady) {
            openModelSetup();
            return;
        }
        if (dailyStatus.state === "done") {
            confirmRegenerateToday();
            return;
        }
        retry().catch(() => {});
    };

    const openDailyDeck = () => {
        if (!modelReady) {
            openModelSetup();
            return;
        }
        const date =
            dailyStatus.state === "done"
                ? dailyStatus.date
                : latestRecord?.date;
        if (!date) {
            retry().catch(() => {});
            return;
        }
        navigate(ROUTE_PATH.AI_DAILY, { date, openDeck: true });
    };

    return (
        <View style={styles.root}>
            <ScrollView
                style={styles.scroll}
                contentContainerStyle={styles.content}
                showsVerticalScrollIndicator={false}>
                <View style={styles.header}>
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="打开侧边栏"
                        onPress={openDrawer}
                        style={({ pressed }) => [
                            styles.avatar,
                            pressed && styles.pressed,
                        ]}>
                        <ThemeText
                            fontWeight="bold"
                            color={SCENE_COLORS.lime}
                            style={styles.avatarText}>
                            AL
                        </ThemeText>
                        <View style={styles.avatarDot} />
                    </Pressable>
                    <View style={styles.headerText}>
                        <ThemeText
                            color={SCENE_COLORS.text3}
                            numberOfLines={1}
                            style={styles.overline}>
                            {overline}
                        </ThemeText>
                        <ThemeText
                            fontWeight="semibold"
                            color={SCENE_COLORS.text}
                            numberOfLines={1}
                            style={styles.headerTitle}>
                            {title}
                        </ThemeText>
                    </View>
                    <View style={styles.headerActions}>
                        <Pressable
                            accessibilityRole="button"
                            accessibilityLabel="搜索"
                            onPress={() => navigate(ROUTE_PATH.SEARCH_PAGE)}
                            style={({ pressed }) => [
                                styles.searchButton,
                                pressed && styles.pressed,
                            ]}>
                            <Icon
                                name="magnifying-glass"
                                size={htmlPx(17)}
                                color={SCENE_COLORS.text2}
                            />
                        </Pressable>
                    </View>
                </View>

                <View style={styles.sectionHead}>
                    <ThemeText
                        fontWeight="semibold"
                        color={SCENE_COLORS.text}
                        style={styles.sectionTitle}>
                        我的歌单
                    </ThemeText>
                    <Pressable
                        onPress={openDrawer}
                        style={({ pressed }) => [
                            styles.sectionLink,
                            pressed && styles.pressed,
                        ]}>
                        <ThemeText
                            color={SCENE_COLORS.text3}
                            style={styles.sectionLinkText}>
                            全部
                        </ThemeText>
                    </Pressable>
                </View>
                <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.railContent}>
                    <RailCard
                        title="我喜欢的"
                        subtitle={
                            starredSheets.length
                                ? `${starredSheets.length} 个收藏歌单`
                                : "收藏的歌单"
                        }
                        badge={`${starredSheets.length} 个`}
                        icon="heart"
                        artBg={SCENE_COLORS.rail.starred}
                        onPress={openDrawer}
                    />
                    <RailCard
                        title="我创建的"
                        subtitle={
                            createdSheets.length
                                ? `${createdSheets.length} 个自建歌单`
                                : "还没有自建歌单"
                        }
                        badge={`${createdSheets.length} 个`}
                        icon="plus"
                        artBg={SCENE_COLORS.rail.created}
                        onPress={openDrawer}
                    />
                    <RailCard
                        title="最近播放"
                        subtitle={history.length ? "继续上次" : "暂无记录"}
                        badge={history.length ? `${history.length} 首` : "空"}
                        icon="clock-outline"
                        artBg={SCENE_COLORS.rail.history}
                        onPress={() => navigate(ROUTE_PATH.HISTORY)}
                    />
                    <RailCard
                        title="AI 日推"
                        subtitle={dailySubtitle}
                        badge={dailyBadge}
                        icon="musical-note"
                        artBg={SCENE_COLORS.rail.daily}
                        onPress={onDailyPress}
                    />
                    {neteaseDailySheet ? (
                        <>
                            <RailCard
                                key={neteaseDailySheet.id}
                                title="每日推荐"
                                subtitle={`${neteaseDailySheet.worksNum ?? 0} 首 · 今日`}
                                badge={`${neteaseDailySheet.worksNum ?? 0} 首`}
                                uri={
                                    neteaseDailySheet.coverImg ||
                                    neteaseDailySheet.artwork
                                }
                                icon="user"
                                artBg={SCENE_COLORS.rail.netease}
                                onPress={() =>
                                    navigate(ROUTE_PATH.LOCAL_SHEET_DETAIL, {
                                        id: neteaseDailySheet.id,
                                    })
                                }
                            />
                            {neteasePlaylistSheets.map(sheet => (
                                <RailCard
                                    key={sheet.id}
                                    title={sheet.title || "网易云歌单"}
                                    subtitle={`${sheet.worksNum ?? 0} 首 · ${
                                        sheet.subscribed
                                            ? "网易云收藏"
                                            : "网易云歌单"
                                    }`}
                                    badge={`${sheet.worksNum ?? 0} 首`}
                                    uri={sheet.coverImg || sheet.artwork}
                                    icon="user"
                                    artBg={SCENE_COLORS.rail.netease}
                                    onPress={() =>
                                        navigate(
                                            ROUTE_PATH.LOCAL_SHEET_DETAIL,
                                            {
                                                id: sheet.id,
                                            },
                                        )
                                    }
                                />
                            ))}
                            {neteasePlaylistTotal >
                            neteasePlaylistSheets.length ? (
                                    <RailCard
                                        title="更多网易云歌单"
                                        subtitle={`共 ${neteasePlaylistTotal} 个`}
                                        badge="全部"
                                        icon="user"
                                        artBg={SCENE_COLORS.rail.netease}
                                        onPress={openDrawer}
                                    />
                                ) : null}
                        </>
                    ) : (
                        <RailCard
                            title="网易云音乐"
                            subtitle={
                                neteaseAccount
                                    ? "正在同步每日推荐与歌单…"
                                    : "登录同步每日推荐与歌单"
                            }
                            badge={neteaseAccount ? "同步中" : "未登录"}
                            icon="user"
                            artBg={SCENE_COLORS.rail.netease}
                            onPress={() =>
                                navigate(ROUTE_PATH.NETEASE_ACCOUNT)
                            }
                        />
                    )}
                </ScrollView>

                <View style={styles.sectionHead}>
                    <View style={styles.sectionTitleRow}>
                        <ThemeText
                            fontWeight="semibold"
                            color={SCENE_COLORS.text}
                            style={styles.sectionTitle}>
                            此刻推荐
                        </ThemeText>
                        <ThemeText
                            fontSize="tag"
                            color={SCENE_COLORS.text3}
                            style={styles.sectionSub}>
                            按你的收藏与播放
                        </ThemeText>
                    </View>
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="换一换今日推荐"
                        onPress={refreshRecommendations}
                        style={({ pressed }) => [
                            styles.refreshButton,
                            pressed && styles.pressed,
                        ]}>
                        <ThemeText fontSize="tag" color={SCENE_COLORS.text3}>
                            换一换
                        </ThemeText>
                        <Icon
                            name="arrow-path"
                            size={htmlPx(11)}
                            color={SCENE_COLORS.text3}
                        />
                    </Pressable>
                </View>

                <View style={styles.feed}>
                    <DailyScene
                        status={dailyStatus}
                        modelReady={modelReady}
                        latestRecord={latestRecord}
                        onOpenDaily={openDaily}
                        onInstallModel={openModelSetup}
                        onGenerate={generateDaily}
                        onStartDeck={openDailyDeck}
                    />
                    <HomePluginSections />
                </View>

                <ThemeText
                    fontSize="tag"
                    color={SCENE_COLORS.text3}
                    style={styles.footerNote}>
                    搜索在顶部 · 所有原功能在左上角抽屉
                </ThemeText>
            </ScrollView>
        </View>
    );
}

const styles = StyleSheet.create({
    root: {
        flex: 1,
        backgroundColor: SCENE_COLORS.bg,
    },
    scroll: {
        flex: 1,
    },
    content: {
        paddingTop: htmlPx(4),
        paddingBottom: htmlPx(6),
    },
    header: {
        flexDirection: "row",
        alignItems: "center",
        paddingHorizontal: htmlPx(20),
        paddingTop: htmlPx(6),
        paddingBottom: htmlPx(2),
    },
    avatar: {
        width: htmlPx(44),
        height: htmlPx(44),
        borderRadius: htmlPx(22),
        backgroundColor: SCENE_COLORS.raised2,
        borderWidth: 1,
        borderColor: SCENE_COLORS.lineStrong,
        alignItems: "center",
        justifyContent: "center",
    },
    avatarText: {
        fontSize: htmlPx(15),
        lineHeight: htmlPx(18),
    },
    avatarDot: {
        position: "absolute",
        right: htmlPx(1),
        bottom: htmlPx(1),
        width: htmlPx(9),
        height: htmlPx(9),
        borderRadius: htmlPx(4.5),
        backgroundColor: SCENE_COLORS.lime,
        borderWidth: 2,
        borderColor: SCENE_COLORS.bg,
    },
    headerText: {
        flex: 1,
        marginLeft: htmlPx(11),
        marginRight: htmlPx(8),
    },
    overline: {
        fontSize: htmlPx(SCENE_TYPE.caption),
        letterSpacing: 0.2,
        marginBottom: htmlPx(1),
    },
    headerTitle: {
        fontSize: htmlPx(SCENE_TYPE.display),
        lineHeight: htmlPx(26),
        letterSpacing: -0.7,
    },
    headerActions: {
        flexDirection: "row",
        alignItems: "center",
        gap: htmlPx(7),
    },
    searchButton: {
        width: htmlPx(44),
        height: htmlPx(44),
        borderRadius: htmlPx(22),
        backgroundColor: SCENE_COLORS.surface,
        borderWidth: 1,
        borderColor: SCENE_COLORS.line,
        alignItems: "center",
        justifyContent: "center",
    },
    sectionHead: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        paddingHorizontal: htmlPx(20),
        marginTop: htmlPx(20),
        marginBottom: htmlPx(9),
    },
    sectionTitleRow: {
        flexDirection: "row",
        alignItems: "baseline",
    },
    sectionTitle: {
        fontSize: htmlPx(SCENE_TYPE.title),
        letterSpacing: -0.2,
    },
    sectionSub: {
        marginLeft: htmlPx(7),
        fontSize: htmlPx(SCENE_TYPE.small),
    },
    refreshButton: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: htmlPx(3),
        minHeight: htmlPx(44),
        paddingHorizontal: htmlPx(8),
    },
    sectionLink: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        minHeight: htmlPx(44),
        paddingHorizontal: htmlPx(4),
    },
    sectionLinkText: {
        fontSize: htmlPx(SCENE_TYPE.small),
    },
    railContent: {
        paddingHorizontal: htmlPx(20),
        paddingBottom: htmlPx(4),
    },
    railCard: {
        width: htmlPx(84),
        marginRight: htmlPx(9),
    },
    railArt: {
        width: htmlPx(84),
        height: htmlPx(84),
        borderRadius: SCENE_RADIUS.md,
        overflow: "hidden",
        alignItems: "center",
        justifyContent: "center",
        borderWidth: 1,
        borderColor: SCENE_COLORS.line,
    },
    railArtImage: {
        width: "100%",
        height: "100%",
    },
    railBadge: {
        position: "absolute",
        left: htmlPx(5),
        bottom: htmlPx(5),
        maxWidth: htmlPx(78),
        paddingHorizontal: htmlPx(5),
        paddingVertical: htmlPx(2),
        borderRadius: SCENE_RADIUS.full,
        backgroundColor: SCENE_COLORS.scrim,
        borderWidth: 1,
        borderColor: "rgba(255,255,255,0.1)",
    },
    railBadgeText: {
        fontSize: htmlPx(SCENE_TYPE.caption),
        lineHeight: htmlPx(14),
    },
    railTitle: {
        marginTop: htmlPx(6),
        marginBottom: htmlPx(1),
        fontSize: htmlPx(SCENE_TYPE.body),
    },
    railSubtitle: {
        fontSize: htmlPx(SCENE_TYPE.caption),
    },
    pressed: {
        opacity: SCENE_PRESS_OPACITY,
    },
    feed: {
        paddingHorizontal: htmlPx(20),
    },
    footerNote: {
        textAlign: "center",
        marginTop: htmlPx(8),
        fontSize: htmlPx(SCENE_TYPE.caption),
    },
});
