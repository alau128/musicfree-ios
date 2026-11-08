import React, { useMemo } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Icon from "@/components/base/icon";
import { showPanel } from "@/components/panels/usePanel";
import LocalMusicSheet from "@/core/localMusicSheet";
import { useSheetsBase, useSheetItem } from "@/core/musicSheet";
import { useMusicHistory } from "@/core/musicHistory";
import { ROUTE_PATH, useNavigate } from "@/core/router";
import TrackPlayer from "@/core/trackPlayer";
import {
    C,
    Cover,
    Header,
    PRESSED,
    Screen,
    SectionHead,
    ShelfCard,
    SongRow,
} from "./components";

export default function CupertinoLibrary() {
    const navigate = useNavigate();
    const sheets = useSheetsBase();
    const localMusic = LocalMusicSheet.useMusicList();
    const history = useMusicHistory();
    const favorite = useSheetItem("favorite");

    const albums = useMemo(
        () =>
            new Set(
                localMusic
                    .map(item => item.album)
                    .filter(Boolean),
            ).size,
        [localMusic],
    );

    const displaySheets = sheets
        .filter(
            sheet =>
                sheet.id !== "favorite" &&
                !sheet.title?.startsWith("AI日推 "),
        )
        .slice(0, 6);

    const stats = [
        { value: localMusic.length, label: "歌曲" },
        { value: albums, label: "专辑" },
        { value: sheets.length, label: "歌单" },
        { value: history.length, label: "最近" },
    ];

    return (
        <Screen tab="library">
            <Header
                kicker="资料库 · 已同步 · 本机"
                title="Library"
                profile
                actionIcon="plus"
                onAction={() => showPanel("CreateMusicSheet")}
            />

            <View style={styles.stats}>
                {stats.map(item => (
                    <View key={item.label} style={styles.stat}>
                        <Text style={styles.statValue}>{item.value}</Text>
                        <Text style={styles.statLabel}>{item.label}</Text>
                    </View>
                ))}
            </View>

            <View style={styles.smartGrid}>
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="最近添加"
                    onPress={() => navigate(ROUTE_PATH.LOCAL)}
                    style={({ pressed }) => [
                        styles.smartCard,
                        pressed && PRESSED,
                    ]}>
                    <View style={styles.smartIcon}>
                        <Icon
                            name="clock-outline"
                            size={17}
                            color={C.accent}
                        />
                    </View>
                    <Text style={styles.smartTitle}>最近添加</Text>
                    <Text style={styles.smartSub}>
                        {localMusic.length} 首 · 按入库时间
                    </Text>
                    <View style={styles.stack}>
                        {localMusic.slice(0, 3).map((item, index) => (
                            <Cover
                                key={`${item.platform}-${item.id}`}
                                uri={item.artwork}
                                size={38}
                                radius={8}
                                style={[
                                    styles.stackItem,
                                    {
                                        right: 28 - index * 14,
                                        top: 4 + index * 3,
                                        transform: [
                                            { rotate: `${index * 5 - 5}deg` },
                                        ],
                                    },
                                ]}
                            />
                        ))}
                    </View>
                </Pressable>

                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="我喜欢"
                    onPress={() =>
                        navigate(ROUTE_PATH.LOCAL_SHEET_DETAIL, {
                            id: "favorite",
                        })
                    }
                    style={({ pressed }) => [
                        styles.smartCard,
                        pressed && PRESSED,
                    ]}>
                    <View style={[styles.smartIcon, styles.smartIconWarm]}>
                        <Icon name="heart" size={17} color={C.danger} />
                    </View>
                    <Text style={styles.smartTitle}>我喜欢</Text>
                    <Text style={styles.smartSub}>
                        {favorite.musicList?.length ?? 0} 首 · 本地收藏
                    </Text>
                    <View style={styles.stack}>
                        {(favorite.musicList ?? [])
                            .slice(0, 2)
                            .map((item, index) => (
                                <Cover
                                    key={`${item.platform}-${item.id}`}
                                    uri={item.artwork}
                                    size={38}
                                    radius={8}
                                    style={[
                                        styles.stackItem,
                                        {
                                            right: 20 - index * 14,
                                            top: 5 + index * 4,
                                            transform: [
                                                {
                                                    rotate: `${index * 8 - 4}deg`,
                                                },
                                            ],
                                        },
                                    ]}
                                />
                            ))}
                    </View>
                </Pressable>
            </View>

            <View style={styles.sortRow}>
                <Text style={styles.sortText}>按最近播放排序</Text>
                <Icon name="repeat-song" size={14} color={C.faint} />
            </View>

            <SectionHead
                title="我的歌单"
                action="全部"
                onAction={() => navigate(ROUTE_PATH.HOME)}
            />
            <View style={styles.shelf}>
                {displaySheets.map(sheet => (
                    <ShelfCard
                        key={sheet.id}
                        uri={sheet.coverImg || sheet.artwork}
                        title={sheet.title ?? "未命名歌单"}
                        subtitle={
                            sheet.worksNum
                                ? `${sheet.worksNum} 首`
                                : sheet.description
                        }
                        onPress={() =>
                            navigate(ROUTE_PATH.LOCAL_SHEET_DETAIL, {
                                id: sheet.id,
                            })
                        }
                    />
                ))}
                {!displaySheets.length ? (
                    <Text style={styles.emptyText}>
                        还没有自建歌单，从首页的「为你推荐」开始吧
                    </Text>
                ) : null}
            </View>

            <SectionHead
                title="最近播放"
                action="全部"
                onAction={() => navigate(ROUTE_PATH.HISTORY)}
            />
            <View style={styles.songList}>
                {history.slice(0, 4).map(item => (
                    <SongRow
                        key={`${item.platform}-${item.id}`}
                        item={item}
                        onPress={() =>
                            TrackPlayer.playWithReplacePlayList(
                                item,
                                history,
                            )
                        }
                    />
                ))}
                {!history.length ? (
                    <Text style={styles.emptyRow}>还没有播放记录</Text>
                ) : null}
            </View>

            <View style={styles.storage}>
                <View style={styles.storageHead}>
                    <Text style={styles.storageTitle}>本机存储</Text>
                    <Text style={styles.storageValue}>本地优先</Text>
                </View>
                <View style={styles.storageBar}>
                    <View style={styles.storageFill} />
                </View>
                <View style={styles.storageFoot}>
                    <Text style={styles.storageText}>
                        本地模型 · 歌曲 · 缓存，全部留在本机
                    </Text>
                    <Pressable
                        accessibilityRole="button"
                        onPress={() =>
                            navigate(ROUTE_PATH.SETTING, { type: "basic" })
                        }
                        style={({ pressed }) => pressed && PRESSED}>
                        <Text style={styles.storageAction}>管理</Text>
                    </Pressable>
                </View>
            </View>
        </Screen>
    );
}

const styles = StyleSheet.create({
    stats: {
        flexDirection: "row",
        backgroundColor: C.card,
        borderRadius: 20,
        borderWidth: 1,
        borderColor: C.line,
        paddingVertical: 14,
    },
    stat: {
        flex: 1,
        alignItems: "center",
    },
    statValue: {
        color: C.ink,
        fontSize: 18,
        fontWeight: "700",
        letterSpacing: -0.6,
    },
    statLabel: {
        marginTop: 3,
        color: C.faint,
        fontSize: 8.5,
    },
    smartGrid: {
        marginTop: 12,
        flexDirection: "row",
        gap: 10,
    },
    smartCard: {
        flex: 1,
        minHeight: 126,
        borderRadius: 20,
        backgroundColor: C.card,
        borderWidth: 1,
        borderColor: C.line,
        padding: 13,
        overflow: "hidden",
    },
    smartIcon: {
        width: 30,
        height: 30,
        borderRadius: 15,
        backgroundColor: C.accentSoft,
        alignItems: "center",
        justifyContent: "center",
    },
    smartIconWarm: {
        backgroundColor: "rgba(229,72,77,0.10)",
    },
    smartTitle: {
        marginTop: 9,
        color: C.ink,
        fontSize: 12.5,
        fontWeight: "700",
    },
    smartSub: {
        marginTop: 3,
        color: C.faint,
        fontSize: 8.5,
    },
    stack: {
        position: "absolute",
        right: 8,
        bottom: 8,
        width: 64,
        height: 48,
    },
    stackItem: {
        position: "absolute",
        borderWidth: 1,
        borderColor: "rgba(28,28,30,0.08)",
    },
    sortRow: {
        marginTop: 16,
        marginBottom: 2,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
    },
    sortText: {
        color: C.faint,
        fontSize: 8.5,
    },
    shelf: {
        flexDirection: "row",
        flexWrap: "wrap",
        gap: 14,
    },
    songList: {
        borderRadius: 18,
        backgroundColor: "rgba(255,255,255,0.72)",
        borderWidth: 1,
        borderColor: "rgba(255,255,255,0.85)",
        paddingHorizontal: 10,
    },
    storage: {
        marginTop: 18,
        borderRadius: 20,
        backgroundColor: C.card,
        borderWidth: 1,
        borderColor: C.line,
        padding: 14,
    },
    storageHead: {
        flexDirection: "row",
        alignItems: "baseline",
        justifyContent: "space-between",
    },
    storageTitle: {
        color: C.ink,
        fontSize: 12,
        fontWeight: "700",
    },
    storageValue: {
        color: C.faint,
        fontSize: 9,
    },
    storageBar: {
        height: 5,
        borderRadius: 3,
        backgroundColor: C.card2,
        marginTop: 11,
        overflow: "hidden",
    },
    storageFill: {
        width: "32%",
        height: "100%",
        borderRadius: 3,
        backgroundColor: C.accent,
    },
    storageFoot: {
        marginTop: 9,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 12,
    },
    storageText: {
        flex: 1,
        color: C.faint,
        fontSize: 8.5,
    },
    storageAction: {
        color: C.accent,
        fontSize: 9.5,
        fontWeight: "600",
    },
    emptyText: {
        color: C.faint,
        fontSize: 10,
        lineHeight: 16,
        paddingVertical: 8,
    },
    emptyRow: {
        color: C.faint,
        fontSize: 10,
        paddingVertical: 16,
    },
});