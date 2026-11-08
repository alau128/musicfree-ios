import React, { useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import FastImage from "@/components/base/fastImage";
import Icon from "@/components/base/icon";
import ThemeText from "@/components/base/themeText";
import { ImgAsset } from "@/constants/assetsConst";
import pluginManager, { usePlugins } from "@/core/pluginManager";
import { ROUTE_PATH, useNavigate } from "@/core/router";
import htmlPx from "@/utils/htmlPx";
import {
    SCENE_COLORS,
    SCENE_PRESS_OPACITY,
    SCENE_RADIUS,
    SCENE_TYPE,
} from "./palette";

interface IHomePluginItem {
    pluginHash: string;
    item: IMusic.IMusicSheetItemBase;
}

interface IHomePluginData {
    charts: IHomePluginItem[];
    playlists: IHomePluginItem[];
}

const CACHE_TTL = 5 * 60 * 1000;
let cache: { ts: number; data: IHomePluginData } | null = null;

async function loadCharts(): Promise<IHomePluginItem[]> {
    const plugins = pluginManager.getSortedPluginsWithAbility("getTopLists");
    for (const plugin of plugins) {
        try {
            const groups = await plugin.methods.getTopLists?.();
            const items = (groups ?? [])
                .flatMap(group => group.data ?? [])
                .filter(item => item?.id)
                .slice(0, 3);
            if (items.length) {
                return items.map(item => ({
                    pluginHash: plugin.hash,
                    item,
                }));
            }
        } catch {}
    }
    return [];
}

async function loadPlaylists(): Promise<IHomePluginItem[]> {
    const plugins = pluginManager.getSortedPluginsWithAbility(
        "getRecommendSheetsByTag",
    );
    for (const plugin of plugins) {
        try {
            const result = await plugin.methods.getRecommendSheetsByTag?.(
                { id: "", title: "默认" },
                1,
            );
            const items = (result?.data ?? [])
                .filter(item => item?.id)
                .slice(0, 3);
            if (items.length) {
                return items.map(item => ({
                    pluginHash: plugin.hash,
                    item,
                }));
            }
        } catch {}
    }
    return [];
}

function useHomePluginData() {
    const plugins = usePlugins();
    const [data, setData] = useState<IHomePluginData>(
        cache?.data ?? { charts: [], playlists: [] },
    );

    useEffect(() => {
        let mounted = true;
        if (!plugins.length) {
            return;
        }
        if (cache && Date.now() - cache.ts < CACHE_TTL) {
            setData(cache.data);
            return;
        }
        Promise.all([loadCharts(), loadPlaylists()]).then(
            ([charts, playlists]) => {
                if (!mounted) {
                    return;
                }
                const next = { charts, playlists };
                cache = { ts: Date.now(), data: next };
                setData(next);
            },
        );
        return () => {
            mounted = false;
        };
    }, [plugins]);

    return data;
}

function formatPlayCount(value?: number) {
    if (!value) {
        return "";
    }
    if (value >= 100000000) {
        return `${(value / 100000000).toFixed(1)} 亿`;
    }
    if (value >= 10000) {
        return `${(value / 10000).toFixed(1)} 万`;
    }
    return `${value}`;
}

function SectionHead(props: { title: string; onAll: () => void }) {
    const { title, onAll } = props;
    return (
        <View style={styles.sectionHead}>
            <ThemeText
                fontWeight="semibold"
                color={SCENE_COLORS.text}
                style={styles.sectionTitle}>
                {title}
            </ThemeText>
            <Pressable
                accessibilityRole="button"
                accessibilityLabel={`查看全部${title}`}
                onPress={onAll}
                style={({ pressed }) => [
                    styles.sectionLink,
                    pressed && styles.pressed,
                ]}>
                <ThemeText
                    color={SCENE_COLORS.text3}
                    style={styles.sectionLinkText}>
                    全部
                </ThemeText>
                <Icon
                    name="arrow-long-left"
                    size={htmlPx(11)}
                    color={SCENE_COLORS.text3}
                    style={styles.linkArrow}
                />
            </Pressable>
        </View>
    );
}

export default function HomePluginSections() {
    const { charts, playlists } = useHomePluginData();
    const navigate = useNavigate();

    if (!charts.length && !playlists.length) {
        return null;
    }

    return (
        <>
            {charts.length ? (
                <View style={styles.block}>
                    <SectionHead
                        title="排行榜"
                        onAll={() => navigate(ROUTE_PATH.TOP_LIST)}
                    />
                    <ScrollView
                        horizontal
                        showsHorizontalScrollIndicator={false}
                        contentContainerStyle={styles.scrollContent}>
                        {charts.map(({ pluginHash, item }, index) => {
                            const top1 =
                                (item as any).topSong ??
                                (item as any).firstSong;
                            const top1Text = top1
                                ? [
                                    top1?.title ?? top1?.name,
                                    top1?.artist ?? top1?.singer,
                                ]
                                    .filter(Boolean)
                                    .join(" · ")
                                : "";
                            return (
                                <Pressable
                                    key={`chart-${item.platform}@${item.id}`}
                                    accessibilityRole="button"
                                    accessibilityLabel={`排行榜 ${item.title}`}
                                    onPress={() =>
                                        navigate(ROUTE_PATH.TOP_LIST_DETAIL, {
                                            pluginHash,
                                            topList: item,
                                        })
                                    }
                                    style={({ pressed }) => [
                                        styles.chartCard,
                                        pressed && styles.pressed,
                                    ]}>
                                    <View style={styles.chartArtWrap}>
                                        <FastImage
                                            style={styles.chartArt}
                                            source={item.artwork}
                                            placeholderSource={
                                                ImgAsset.albumDefault
                                            }
                                        />
                                        <ThemeText
                                            fontWeight="bold"
                                            color={SCENE_COLORS.lime}
                                            style={styles.chartRank}>
                                            {`0${index + 1}`}
                                        </ThemeText>
                                        {formatPlayCount(
                                            (item as any).playCount,
                                        ) ? (
                                                <View style={styles.playsBadge}>
                                                    <Icon
                                                        name="play"
                                                        size={htmlPx(8)}
                                                        color={SCENE_COLORS.onRail}
                                                    />
                                                    <ThemeText
                                                        color={SCENE_COLORS.onRail}
                                                        style={styles.playsText}>
                                                        {formatPlayCount(
                                                            (item as any).playCount,
                                                        )}
                                                    </ThemeText>
                                                </View>
                                            ) : null}
                                    </View>
                                    <ThemeText
                                        fontWeight="semibold"
                                        color={SCENE_COLORS.text}
                                        numberOfLines={1}
                                        style={styles.cardTitle}>
                                        {item.title}
                                    </ThemeText>
                                    <ThemeText
                                        color={SCENE_COLORS.text3}
                                        numberOfLines={1}
                                        style={styles.cardSub}>
                                        {item.description ||
                                        `${item.worksNum ?? 0} 首`}
                                    </ThemeText>
                                    {top1Text ? (
                                        <ThemeText
                                            color={SCENE_COLORS.text2}
                                            numberOfLines={1}
                                            style={styles.cardTop1}>
                                            {top1Text}
                                        </ThemeText>
                                    ) : null}
                                </Pressable>
                            );
                        })}
                    </ScrollView>
                </View>
            ) : null}

            {playlists.length ? (
                <View style={styles.block}>
                    <SectionHead
                        title="推荐歌单"
                        onAll={() => navigate(ROUTE_PATH.RECOMMEND_SHEETS)}
                    />
                    <ScrollView
                        horizontal
                        showsHorizontalScrollIndicator={false}
                        contentContainerStyle={styles.scrollContent}>
                        {playlists.map(({ pluginHash, item }) => (
                            <Pressable
                                key={`playlist-${item.platform}@${item.id}`}
                                accessibilityRole="button"
                                accessibilityLabel={`歌单 ${item.title}`}
                                onPress={() =>
                                    navigate(
                                        ROUTE_PATH.PLUGIN_SHEET_DETAIL,
                                        {
                                            pluginHash,
                                            sheetInfo: item,
                                        },
                                    )
                                }
                                style={({ pressed }) => [
                                    styles.playlistCard,
                                    pressed && styles.pressed,
                                ]}>
                                <View style={styles.playlistArtWrap}>
                                    <FastImage
                                        style={styles.playlistArt}
                                        source={item.artwork}
                                        placeholderSource={
                                            ImgAsset.albumDefault
                                        }
                                    />
                                    {formatPlayCount(
                                        (item as any).playCount,
                                    ) ? (
                                            <View style={styles.playsBadge}>
                                                <ThemeText
                                                    color={SCENE_COLORS.onRail}
                                                    style={styles.playsText}>
                                                    {formatPlayCount(
                                                        (item as any).playCount,
                                                    )}
                                                </ThemeText>
                                            </View>
                                        ) : null}
                                </View>
                                <ThemeText
                                    fontWeight="semibold"
                                    color={SCENE_COLORS.text}
                                    numberOfLines={1}
                                    style={styles.cardTitle}>
                                    {item.title}
                                </ThemeText>
                                <ThemeText
                                    color={SCENE_COLORS.text3}
                                    numberOfLines={1}
                                    style={styles.cardSub}>
                                    {`${item.worksNum ?? 0} 首 · ${
                                        item.platform ?? ""
                                    }`}
                                </ThemeText>
                            </Pressable>
                        ))}
                    </ScrollView>
                </View>
            ) : null}
        </>
    );
}

const styles = StyleSheet.create({
    block: {
        marginTop: htmlPx(20),
    },
    sectionHead: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        marginBottom: htmlPx(9),
    },
    sectionTitle: {
        fontSize: htmlPx(SCENE_TYPE.title),
        letterSpacing: -0.2,
    },
    sectionLink: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: htmlPx(3),
        minHeight: htmlPx(44),
        paddingHorizontal: htmlPx(4),
    },
    sectionLinkText: {
        fontSize: htmlPx(SCENE_TYPE.small),
    },
    linkArrow: {
        transform: [{ rotate: "180deg" }],
    },
    scrollContent: {
        paddingRight: htmlPx(9),
    },
    chartCard: {
        width: htmlPx(100),
        marginRight: htmlPx(9),
    },
    chartArtWrap: {
        width: htmlPx(100),
        height: htmlPx(100),
        borderRadius: SCENE_RADIUS.md,
        overflow: "hidden",
        borderWidth: StyleSheet.hairlineWidth,
        borderColor: SCENE_COLORS.line,
    },
    chartArt: {
        width: "100%",
        height: "100%",
    },
    chartRank: {
        position: "absolute",
        left: htmlPx(7),
        top: htmlPx(6),
        fontSize: htmlPx(15),
        fontWeight: "800",
        letterSpacing: -htmlPx(0.9),
    },
    playsBadge: {
        position: "absolute",
        right: htmlPx(6),
        bottom: htmlPx(6),
        flexDirection: "row",
        alignItems: "center",
        gap: htmlPx(3),
        paddingHorizontal: htmlPx(4),
        paddingVertical: htmlPx(2),
        borderRadius: SCENE_RADIUS.full,
        backgroundColor: SCENE_COLORS.scrim,
        borderWidth: StyleSheet.hairlineWidth,
        borderColor: SCENE_COLORS.line,
    },
    playsText: {
        fontSize: htmlPx(SCENE_TYPE.caption),
        lineHeight: htmlPx(14),
    },
    playlistCard: {
        width: htmlPx(118),
        marginRight: htmlPx(9),
    },
    playlistArtWrap: {
        width: htmlPx(118),
        height: htmlPx(118),
        borderRadius: SCENE_RADIUS.md,
        overflow: "hidden",
        borderWidth: StyleSheet.hairlineWidth,
        borderColor: SCENE_COLORS.line,
    },
    playlistArt: {
        width: "100%",
        height: "100%",
    },
    cardTitle: {
        marginTop: htmlPx(6),
        marginBottom: htmlPx(1),
        fontSize: htmlPx(SCENE_TYPE.body),
    },
    cardSub: {
        fontSize: htmlPx(SCENE_TYPE.caption),
    },
    cardTop1: {
        marginTop: htmlPx(5),
        fontSize: htmlPx(SCENE_TYPE.caption),
    },
    pressed: {
        opacity: SCENE_PRESS_OPACITY,
    },
});
