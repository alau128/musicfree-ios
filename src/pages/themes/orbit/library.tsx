import React, { useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import DeviceInfo from "react-native-device-info";
import { useNavigation } from "@react-navigation/native";
import Icon from "@/components/base/icon";
import LocalMusicSheet from "@/core/localMusicSheet";
import { getActiveModel, isModelInstalled } from "@/core/model/modelManager";
import { formatModelBytes } from "@/core/model/modelCatalog";
import { useMusicHistory } from "@/core/musicHistory";
import { useSheetsBase } from "@/core/musicSheet";
import { ROUTE_PATH, useNavigate, useParams } from "@/core/router";
import TrackPlayer from "@/core/trackPlayer";
import {
    Cover,
    O,
    PRESSED,
    Screen,
    SectionLabel,
} from "./components";

type Tab = "recent" | "sheets" | "albums" | "download";

const TABS: Array<{ key: Tab; label: string }> = [
    { key: "recent", label: "最近" },
    { key: "sheets", label: "歌单" },
    { key: "albums", label: "专辑" },
    { key: "download", label: "下载" },
];

export default function OrbitLibrary() {
    const navigation = useNavigation<any>();
    const navigate = useNavigate();
    const { tab: initialTab } = useParams<"library">() ?? {};
    const sheets = useSheetsBase();
    const history = useMusicHistory();
    const localMusic = LocalMusicSheet.useMusicList();
    const activeModel = getActiveModel();
    const modelInstalled = isModelInstalled();
    const totalMemory = DeviceInfo.getTotalMemorySync();
    const storagePercent =
        modelInstalled && totalMemory > 0
            ? Math.min(100, (activeModel.sizeBytes / totalMemory) * 100)
            : 0;
    const storageSegments = modelInstalled
        ? Math.max(1, Math.round((storagePercent / 100) * 8))
        : 0;
    const [tab, setTab] = useState<Tab>(() => {
        if (initialTab === "sheets") {
            return "sheets";
        }
        if (initialTab === "albums") {
            return "albums";
        }
        if (initialTab === "download") {
            return "download";
        }
        return "recent";
    });

    const displaySheets = sheets.filter(
        sheet =>
            sheet.id !== "favorite" &&
            !sheet.title?.startsWith("AI日推 "),
    );
    const albums = useMemo(() => {
        const map = new Map<
            string,
            { title: string; artist: string; art?: string; count: number }
        >();
        localMusic.forEach(item => {
            const key = item.album || "未知专辑";
            const prev = map.get(key);
            if (prev) {
                prev.count += 1;
            } else {
                map.set(key, {
                    title: key,
                    artist: item.artist ?? "",
                    art: item.artwork,
                    count: 1,
                });
            }
        });
        return Array.from(map.values()).slice(0, 30);
    }, [localMusic]);

    const mapSheets = displaySheets.slice(0, 4);
    const list =
        tab === "recent"
            ? history.slice(0, 20).map(item => ({
                key: `h-${item.platform}-${item.id}`,
                title: item.title ?? "",
                sub: [item.artist, item.album].filter(Boolean).join(" · "),
                art: item.artwork,
                duration: item.duration,
                onPress: () =>
                    TrackPlayer.playWithReplacePlayList(item, history),
            }))
            : tab === "sheets"
                ? displaySheets.slice(0, 30).map((sheet, index) => ({
                    key: `s-${sheet.id}`,
                    title: sheet.title ?? "未命名歌单",
                    sub: `ORBIT ${`${index + 1}`.padStart(2, "0")} · ${sheet.worksNum ?? 0} 首`,
                    art: sheet.coverImg || sheet.artwork,
                    duration: undefined,
                    onPress: () =>
                        navigate(ROUTE_PATH.LOCAL_SHEET_DETAIL, {
                            id: sheet.id,
                        }),
                }))
                : tab === "albums"
                    ? albums.map((album, index) => ({
                        key: `a-${album.title}-${index}`,
                        title: album.title,
                        sub: `${album.artist} · ${album.count} 首`,
                        art: album.art,
                        duration: undefined,
                        onPress: () =>
                            navigate(ROUTE_PATH.LOCAL),
                    }))
                    : localMusic.slice(0, 30).map(item => ({
                        key: `d-${item.platform}-${item.id}`,
                        title: item.title ?? "",
                        sub: item.artist ?? "",
                        art: item.artwork,
                        duration: item.duration,
                        onPress: () =>
                            TrackPlayer.playWithReplacePlayList(
                                item,
                                localMusic,
                            ),
                    }));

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
                    <Text style={styles.kicker}>
                        ARCHIVE · {localMusic.length} FILES
                    </Text>
                    <Text style={styles.topTitle}>资料库</Text>
                </View>
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="搜索"
                    onPress={() => navigate(ROUTE_PATH.SEARCH_PAGE)}
                    style={({ pressed }) => [
                        styles.iconBtn,
                        pressed && PRESSED,
                    ]}>
                    <Icon
                        name="magnifying-glass"
                        size={14}
                        color={O.text}
                    />
                </Pressable>
            </View>

            <View style={styles.stats}>
                <Text style={styles.stat}>{albums.length} ALBUMS</Text>
                <Text style={styles.stat}>{displaySheets.length} ORBITS</Text>
                <Text style={styles.stat}>0 TRAFFIC</Text>
                <Text style={styles.statLocal}>LOCAL</Text>
            </View>

            <View style={styles.map}>
                {Array.from({ length: 7 }).map((_, row) =>
                    Array.from({ length: 11 }).map((__, col) => (
                        <View
                            key={`dot-${row}-${col}`}
                            style={[
                                styles.mapDot,
                                {
                                    left: `${8 + col * 8}%`,
                                    top: `${10 + row * 12}%`,
                                },
                            ]}
                        />
                    )),
                )}
                <View style={styles.mapGlow} />
                <View style={styles.mapRing1} />
                <View style={styles.mapRing2} />
                <View style={styles.mapCore}>
                    <Text style={styles.coreKicker}>ARCHIVE</Text>
                    <Text style={styles.coreValue}>{localMusic.length}</Text>
                </View>
                {mapSheets.map((sheet, index) => {
                    const pos = [
                        { left: 18, top: 24 },
                        { right: 16, top: 20 },
                        { left: 28, bottom: 26 },
                        { right: 24, bottom: 20 },
                    ][index];
                    return (
                        <Pressable
                            key={sheet.id}
                            accessibilityRole="button"
                            accessibilityLabel={`歌单 ${sheet.title}`}
                            onPress={() =>
                                navigate(ROUTE_PATH.LOCAL_SHEET_DETAIL, {
                                    id: sheet.id,
                                })
                            }
                            style={({ pressed }) => [
                                styles.mapNode,
                                pos,
                                pressed && PRESSED,
                            ]}>
                            <View style={styles.mapNodeGlow} />
                            <Cover
                                uri={sheet.coverImg || sheet.artwork}
                                size={46}
                                radius={23}
                                style={styles.mapNodeCover}
                            />
                            <Text
                                numberOfLines={1}
                                style={styles.mapNodeTitle}>
                                {sheet.title ?? "未命名"}
                            </Text>
                            <View style={styles.mapNodeBadge}>
                                <Text style={styles.mapNodeBadgeText}>
                                    {sheet.worksNum ?? 0}
                                </Text>
                            </View>
                        </Pressable>
                    );
                })}
            </View>

            <View style={styles.tabs}>
                {TABS.map(item => {
                    const active = tab === item.key;
                    return (
                        <Pressable
                            key={item.key}
                            accessibilityRole="button"
                            accessibilityState={{ selected: active }}
                            onPress={() => setTab(item.key)}
                            style={({ pressed }) => [
                                styles.tab,
                                active && styles.tabOn,
                                pressed && PRESSED,
                            ]}>
                            <Text
                                style={[
                                    styles.tabText,
                                    active && styles.tabTextOn,
                                ]}>
                                {item.label}
                            </Text>
                        </Pressable>
                    );
                })}
            </View>

            <View style={styles.sortRow}>
                <SectionLabel>GRAVITY · 最近引力</SectionLabel>
            </View>

            <View style={styles.list}>
                {list.map((row, index) => (
                    <Pressable
                        key={row.key}
                        accessibilityRole="button"
                        accessibilityLabel={row.title}
                        onPress={row.onPress}
                        style={({ pressed }) => [
                            styles.row,
                            pressed && PRESSED,
                        ]}>
                        <Cover uri={row.art} size={42} radius={10} />
                        <View style={styles.rowCopy}>
                            <SectionLabel>
                                ORBIT {`${index + 1}`.padStart(2, "0")}
                            </SectionLabel>
                            <Text
                                numberOfLines={1}
                                style={styles.rowTitle}>
                                {row.title}
                            </Text>
                            <Text numberOfLines={1} style={styles.rowSub}>
                                {row.sub}
                            </Text>
                        </View>
                        <View style={styles.rowPlay}>
                            <Icon name="play" size={11} color={O.accent2} />
                        </View>
                    </Pressable>
                ))}
                {!list.length ? (
                    <Text style={styles.empty}>
                        这里还没有记录，去轨道上挑一张唱片吧
                    </Text>
                ) : null}
            </View>

            {history.length ? (
                <View style={styles.recentShelf}>
                    <SectionLabel>RECENTLY PLAYED</SectionLabel>
                    <View style={styles.recentCovers}>
                        {history.slice(0, 4).map(item => (
                            <Pressable
                                key={`recent-${item.platform}-${item.id}`}
                                accessibilityRole="button"
                                accessibilityLabel={item.title}
                                onPress={() =>
                                    TrackPlayer.playWithReplacePlayList(
                                        item,
                                        history,
                                    )
                                }
                                style={({ pressed }) =>
                                    pressed && PRESSED
                                }>
                                <Cover
                                    uri={item.artwork}
                                    size={27}
                                    radius={6}
                                />
                            </Pressable>
                        ))}
                    </View>
                </View>
            ) : null}

            <Pressable
                accessibilityRole="button"
                accessibilityLabel="打开 AI 日推"
                onPress={() => navigate(ROUTE_PATH.AI_DAILY)}
                style={({ pressed }) => [
                    styles.aiCard,
                    pressed && PRESSED,
                ]}>
                <Text style={styles.aiVertical}>AI</Text>
                <View style={styles.aiCopy}>
                    <SectionLabel>AI · LOCAL MODEL</SectionLabel>
                    <Text style={styles.aiTitle}>不知道听什么？</Text>
                    <Text style={styles.aiSub}>
                        让店员根据今晚的引力再挑一组。
                    </Text>
                </View>
                <View style={styles.aiEnterPill}>
                    <Text style={styles.aiEnter}>进入</Text>
                </View>
            </Pressable>

            <View style={styles.storage}>
                <View style={styles.storageHead}>
                    <SectionLabel>LOCAL MODEL</SectionLabel>
                    <Text style={styles.storageValue}>
                        {modelInstalled
                            ? `${formatModelBytes(activeModel.sizeBytes)} / ${formatModelBytes(totalMemory)}`
                            : "未安装"}
                    </Text>
                </View>
                <View style={styles.storageBar}>
                    {Array.from({ length: 8 }).map((_, index) => (
                        <View
                            key={`seg-${index}`}
                            style={[
                                styles.storageSeg,
                                index < storageSegments &&
                                    styles.storageSegOn,
                            ]}
                        />
                    ))}
                </View>
            </View>

            <View style={styles.foot}>
                <Text style={styles.footText}>已同步 · 本机</Text>
                <Text style={styles.footText}>
                    {modelInstalled
                        ? formatModelBytes(activeModel.sizeBytes)
                        : "未安装"}
                </Text>
                <Text style={styles.footText}>0 流量</Text>
            </View>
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
    },
    stats: {
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        paddingVertical: 8,
    },
    stat: {
        color: O.text2,
        fontSize: 6.5,
        fontWeight: "700",
        letterSpacing: 0.6,
        borderWidth: 1,
        borderColor: O.line,
        borderRadius: 999,
        paddingHorizontal: 8,
        paddingVertical: 4,
        backgroundColor: O.panel,
        overflow: "hidden",
    },
    statLocal: {
        marginLeft: "auto",
        color: O.accent2,
        fontSize: 6.5,
        fontWeight: "800",
        letterSpacing: 1,
        borderWidth: 1,
        borderColor: "rgba(255,138,132,0.3)",
        borderRadius: 999,
        paddingHorizontal: 8,
        paddingVertical: 4,
        overflow: "hidden",
    },
    map: {
        height: 230,
        marginTop: 8,
        position: "relative",
        borderRadius: 22,
        borderWidth: 1,
        borderColor: O.line,
        backgroundColor: "rgba(255,255,255,0.025)",
        overflow: "hidden",
    },
    mapDot: {
        position: "absolute",
        width: 1.5,
        height: 1.5,
        borderRadius: 0.75,
        backgroundColor: "rgba(255,255,255,0.12)",
    },
    mapGlow: {
        position: "absolute",
        left: "50%",
        top: "50%",
        width: 160,
        height: 160,
        marginLeft: -80,
        marginTop: -80,
        borderRadius: 80,
        backgroundColor: "rgba(255,69,58,0.07)",
    },
    mapRing1: {
        position: "absolute",
        left: "50%",
        top: "50%",
        width: 140,
        height: 140,
        marginLeft: -70,
        marginTop: -70,
        borderRadius: 70,
        borderWidth: 1,
        borderColor: "rgba(255,90,95,0.20)",
    },
    mapRing2: {
        position: "absolute",
        left: "50%",
        top: "50%",
        width: 212,
        height: 212,
        marginLeft: -106,
        marginTop: -106,
        borderRadius: 106,
        borderWidth: 1,
        borderColor: "rgba(191,90,242,0.14)",
    },
    mapCore: {
        position: "absolute",
        left: "50%",
        top: "50%",
        width: 84,
        height: 84,
        marginLeft: -42,
        marginTop: -42,
        borderRadius: 42,
        borderWidth: 1,
        borderColor: "rgba(255,90,95,0.32)",
        backgroundColor: "rgba(24,22,30,0.82)",
        alignItems: "center",
        justifyContent: "center",
        shadowColor: O.accent,
        shadowOffset: { width: 0, height: 0 },
        shadowOpacity: 0.35,
        shadowRadius: 14,
        elevation: 6,
    },
    coreKicker: {
        color: O.accent2,
        fontSize: 5.5,
        fontWeight: "800",
        letterSpacing: 1,
    },
    coreValue: {
        marginTop: 2,
        color: O.text,
        fontSize: 22,
        fontWeight: "700",
        letterSpacing: -1,
    },
    mapNode: {
        position: "absolute",
        width: 64,
        alignItems: "center",
    },
    mapNodeGlow: {
        position: "absolute",
        top: 0,
        width: 46,
        height: 46,
        borderRadius: 23,
        backgroundColor: "rgba(255,69,58,0.16)",
    },
    mapNodeCover: {
        borderWidth: 1,
        borderColor: "rgba(255,138,132,0.35)",
    },
    mapNodeTitle: {
        marginTop: 4,
        color: O.text,
        fontSize: 5.5,
        textAlign: "center",
        maxWidth: 64,
    },
    mapNodeBadge: {
        position: "absolute",
        right: 2,
        top: -3,
        minWidth: 16,
        height: 14,
        paddingHorizontal: 4,
        borderRadius: 7,
        backgroundColor: O.accent,
        alignItems: "center",
        justifyContent: "center",
    },
    mapNodeBadgeText: {
        color: O.white,
        fontSize: 6,
        fontWeight: "800",
    },
    tabs: {
        flexDirection: "row",
        height: 28,
        gap: 6,
        marginTop: 6,
    },
    tab: {
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
        borderRadius: 8,
        borderWidth: 1,
        borderColor: O.line,
        backgroundColor: O.glass,
    },
    tabOn: {
        backgroundColor: O.accent,
        borderColor: O.accent,
    },
    tabText: {
        color: O.text3,
        fontSize: 8,
        fontWeight: "600",
    },
    tabTextOn: {
        color: O.white,
    },
    sortRow: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        paddingVertical: 10,
    },
    list: {
        gap: 6,
    },
    row: {
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
        padding: 8,
        borderRadius: 14,
        borderWidth: 1,
        borderColor: O.line,
        backgroundColor: O.panel,
    },
    rowCopy: {
        flex: 1,
        minWidth: 0,
    },
    rowTitle: {
        marginTop: 2,
        color: O.text,
        fontSize: 9.5,
        fontWeight: "600",
    },
    rowSub: {
        marginTop: 1,
        color: O.text3,
        fontSize: 7.5,
    },
    rowPlay: {
        width: 30,
        height: 30,
        borderRadius: 15,
        borderWidth: 1,
        borderColor: "rgba(255,138,132,0.24)",
        backgroundColor: "rgba(255,69,58,0.12)",
        alignItems: "center",
        justifyContent: "center",
    },
    empty: {
        color: O.text3,
        fontSize: 9,
        paddingVertical: 22,
        textAlign: "center",
    },
    recentShelf: {
        marginTop: 11,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
    },
    recentCovers: {
        flexDirection: "row",
        gap: 6,
    },
    aiCard: {
        marginTop: 10,
        flexDirection: "row",
        alignItems: "center",
        gap: 9,
        padding: 10,
        borderRadius: 14,
        borderWidth: 1,
        borderStyle: "dashed",
        borderColor: "rgba(255,138,132,0.22)",
        backgroundColor: "rgba(255,138,132,0.03)",
    },
    aiVertical: {
        width: 14,
        color: O.accent2,
        fontSize: 6,
        fontWeight: "800",
        letterSpacing: 1.4,
        transform: [{ rotate: "-90deg" }],
    },
    aiCopy: {
        flex: 1,
        minWidth: 0,
    },
    aiTitle: {
        marginTop: 3,
        color: O.text,
        fontSize: 10.5,
        fontWeight: "700",
    },
    aiSub: {
        marginTop: 2,
        color: O.text3,
        fontSize: 8,
    },
    aiEnterPill: {
        height: 25,
        paddingHorizontal: 10,
        borderRadius: 999,
        borderWidth: 1,
        borderColor: "rgba(255,138,132,0.4)",
        alignItems: "center",
        justifyContent: "center",
    },
    aiEnter: {
        color: O.accent2,
        fontSize: 8,
        fontWeight: "600",
    },
    storage: {
        marginTop: 10,
        padding: 10,
        borderRadius: 14,
        borderWidth: 1,
        borderColor: O.line,
        backgroundColor: O.panel,
    },
    storageHead: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
    },
    storageValue: {
        color: O.text2,
        fontSize: 7.5,
    },
    storageBar: {
        flexDirection: "row",
        gap: 4,
        marginTop: 7,
    },
    storageSeg: {
        flex: 1,
        height: 5,
        borderRadius: 1,
        backgroundColor: "rgba(255,255,255,0.08)",
    },
    storageSegOn: {
        backgroundColor: O.accent,
    },
    foot: {
        marginTop: 12,
        flexDirection: "row",
        justifyContent: "center",
        gap: 6,
        paddingBottom: 6,
    },
    footText: {
        color: O.text3,
        fontSize: 6.5,
        letterSpacing: 0.6,
        borderWidth: 1,
        borderColor: O.line,
        borderRadius: 999,
        paddingHorizontal: 7,
        paddingVertical: 3,
        overflow: "hidden",
    },
});