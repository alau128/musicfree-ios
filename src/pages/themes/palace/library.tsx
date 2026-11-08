import React, { useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useNavigation } from "@react-navigation/native";
import Icon from "@/components/base/icon";
import LocalMusicSheet from "@/core/localMusicSheet";
import { useSheetsBase } from "@/core/musicSheet";
import { ROUTE_PATH, useNavigate, useParams } from "@/core/router";
import TrackPlayer from "@/core/trackPlayer";
import { useOnlineSheets } from "@/hooks/useOnlineSheets";
import {
    CineCover,
    Marquee,
    P,
    PRESSED,
    Page,
    PaperCard,
    SectionHead,
} from "./components";

type Tab = "all" | "playlists" | "albums" | "local";

const TABS: Array<{ key: Tab; label: string }> = [
    { key: "all", label: "全部" },
    { key: "playlists", label: "歌单" },
    { key: "albums", label: "专辑" },
    { key: "local", label: "本地" },
];

export default function PalaceLibrary() {
    const navigation = useNavigation<any>();
    const navigate = useNavigate();
    const { tab: initialTab } = useParams<"library">() ?? {};
    const sheets = useSheetsBase();
    const localMusic = LocalMusicSheet.useMusicList();
    const online = useOnlineSheets(8);
    const [tab, setTab] = useState<Tab>(() => {
        if (initialTab === "sheets") {
            return "playlists";
        }
        if (initialTab === "albums") {
            return "albums";
        }
        if (initialTab === "local") {
            return "local";
        }
        return "all";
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
        return Array.from(map.values());
    }, [localMusic]);

    const catalogRows =
        tab === "albums"
            ? albums.slice(0, 20).map((album, index) => ({
                code: `A–${`${index + 1}`.padStart(2, "0")}`,
                title: album.title,
                sub: `${album.count} 首 · 专辑`,
                art: album.art,
                onPress: () => navigate(ROUTE_PATH.LOCAL),
            }))
            : tab === "local"
                ? localMusic.slice(0, 20).map((item, index) => ({
                    code: `A–${`${index + 1}`.padStart(2, "0")}`,
                    title: item.title ?? "",
                    sub: `${item.artist ?? ""} · LOCAL`,
                    art: item.artwork,
                    onPress: () =>
                        TrackPlayer.playWithReplacePlayList(
                            item,
                            localMusic,
                        ),
                }))
                : displaySheets.slice(0, 20).map((sheet, index) => ({
                    code: `A–${`${index + 1}`.padStart(2, "0")}`,
                    title: sheet.title ?? "未命名歌单",
                    sub: `${sheet.worksNum ?? 0} 首 · 歌单`,
                    art: sheet.coverImg || sheet.artwork,
                    onPress: () =>
                        navigate(ROUTE_PATH.LOCAL_SHEET_DETAIL, {
                            id: sheet.id,
                        }),
                }));

    return (
        <Page
            ticket
            marquee={
                <Marquee
                    kicker="AL 影院"
                    title="资料库"
                    right={`${localMusic.length} 张唱片`}
                    onBack={() => navigation.goBack()}
                />
            }>
            <View style={styles.head}>
                <View style={styles.headCopy}>
                    <Text style={styles.headKicker}>
                        资料库 · 本机收录
                    </Text>
                    <Text style={styles.headTitle}>我的资料库</Text>
                </View>
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="搜索"
                    onPress={() => navigate(ROUTE_PATH.SEARCH_PAGE)}
                    style={({ pressed }) => [
                        styles.headBtn,
                        pressed && PRESSED,
                    ]}>
                    <Icon
                        name="magnifying-glass"
                        size={15}
                        color={P.brass}
                    />
                </Pressable>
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

            <View style={styles.cabinet}>
                <View style={styles.catalogHead}>
                    <Text style={styles.catalogKicker}>资料库 INDEX</Text>
                    <Text style={styles.catalogMeta}>全部文件</Text>
                </View>

                <View style={styles.drawer}>
                    {catalogRows.slice(0, 4).map((row, index) => (
                        <Pressable
                            key={`${row.code}-${index}`}
                            accessibilityRole="button"
                            accessibilityLabel={row.title}
                            onPress={row.onPress}
                            style={({ pressed }) => [
                                styles.card,
                                pressed && PRESSED,
                            ]}>
                            <Text style={styles.cardCode}>{row.code}</Text>
                            <CineCover uri={row.art} size={42} radius={0} />
                            <View style={styles.cardCopy}>
                                <Text
                                    numberOfLines={1}
                                    style={styles.cardTitle}>
                                    {row.title}
                                </Text>
                                <Text style={styles.cardSub}>{row.sub}</Text>
                            </View>
                            <View style={styles.cardPlay}>
                                <Icon
                                    name="play"
                                    size={10}
                                    color={P.onAmber}
                                />
                            </View>
                        </Pressable>
                    ))}
                    {!catalogRows.length ? (
                        <Text style={styles.empty}>
                        资料库还没有唱片，去搜索或导入一张吧
                        </Text>
                    ) : null}
                </View>

                {[
                    {
                        label: "本地唱片",
                        count: localMusic.length,
                        onPress: () => navigate(ROUTE_PATH.LOCAL),
                    },
                    {
                        label: "已下载",
                        count: null,
                        onPress: () => navigate(ROUTE_PATH.DOWNLOADING),
                    },
                ].map(drawer => (
                    <Pressable
                        key={drawer.label}
                        accessibilityRole="button"
                        accessibilityLabel={drawer.label}
                        onPress={drawer.onPress}
                        style={({ pressed }) => [
                            styles.drawerClosed,
                            pressed && PRESSED,
                        ]}>
                        <Text style={styles.drawerClosedLabel}>
                            {drawer.label}
                        </Text>
                        <Text style={styles.drawerClosedCount}>
                            {drawer.count ?? "›"}
                        </Text>
                    </Pressable>
                ))}
            </View>

            <SectionHead
                title="新到唱片"
                action="全部"
                onAction={() => navigate(ROUTE_PATH.RECOMMEND_SHEETS)}
            />
            <View style={styles.stills}>
                {online.slice(0, 3).map(({ pluginHash, item }) => (
                    <Pressable
                        key={`${item.platform}-${item.id}`}
                        accessibilityRole="button"
                        accessibilityLabel={`新到唱片 ${item.title}`}
                        onPress={() =>
                            navigate(ROUTE_PATH.PLUGIN_SHEET_DETAIL, {
                                pluginHash,
                                sheetInfo: item,
                            })
                        }
                        style={({ pressed }) => [
                            styles.still,
                            pressed && PRESSED,
                        ]}>
                        <CineCover
                            uri={item.coverImg || item.artwork}
                            size={90}
                            radius={0}
                            style={styles.stillArt}
                        />
                        <Text numberOfLines={1} style={styles.stillTitle}>
                            {item.title}
                        </Text>
                        <Text style={styles.stillSub}>
                            {item.worksNum ?? 0} 首
                        </Text>
                    </Pressable>
                ))}
            </View>

            <PaperCard style={styles.note} rotation={-1}>
                <Text style={styles.noteKicker}>放映员手记</Text>
                <Text style={styles.noteText}>
                    按最近入库排序，{localMusic.length} 张唱片全部在本机。
                    需要哪一张，拉出抽屉。
                </Text>
                <Text style={styles.noteSign}>— 资料员 AL</Text>
            </PaperCard>

        </Page>
    );
}

const styles = StyleSheet.create({
    head: {
        flexDirection: "row",
        alignItems: "center",
        paddingTop: 8,
    },
    headCopy: {
        flex: 1,
    },
    headKicker: {
        color: P.brassDim,
        fontSize: 6,
        letterSpacing: 1.1,
        fontWeight: "800",
    },
    headTitle: {
        marginTop: 4,
        color: P.text,
        fontFamily: "sans-serif",
        fontSize: 26,
        fontWeight: "700",
        letterSpacing: -0.6,
    },
    headBtn: {
        width: 34,
        height: 34,
        borderRadius: 17,
        borderWidth: 1,
        borderColor: P.lineStrong,
        backgroundColor: "rgba(199,164,90,0.10)",
        alignItems: "center",
        justifyContent: "center",
    },
    tabs: {
        marginTop: 10,
        height: 28,
        flexDirection: "row",
        gap: 5,
    },
    tab: {
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
        borderWidth: 1,
        borderColor: P.line,
        borderRadius: 14,
        backgroundColor: "rgba(255,255,255,0.025)",
    },
    tabOn: {
        backgroundColor: P.brass,
        borderColor: P.brass,
    },
    tabText: {
        color: P.text2,
        fontSize: 6,
        fontFamily: "monospace",
        letterSpacing: 0.6,
    },
    tabTextOn: {
        color: P.onAmber,
        fontWeight: "800",
    },
    cabinet: {
        marginTop: 10,
        padding: 9,
        borderWidth: 1,
        borderColor: "rgba(255,255,255,0.08)",
        borderRadius: 12,
        backgroundColor: "rgba(255,255,255,0.025)",
    },
    catalogHead: {
        marginBottom: 6,
        paddingHorizontal: 4,
        flexDirection: "row",
        justifyContent: "space-between",
    },
    catalogKicker: {
        color: P.text2,
        fontSize: 6,
        letterSpacing: 1.1,
        fontWeight: "800",
    },
    catalogMeta: {
        color: P.text3,
        fontSize: 5.5,
        fontFamily: "monospace",
    },
    drawer: {
        marginTop: 2,
        padding: 4,
        borderWidth: 1,
        borderColor: "rgba(255,255,255,0.06)",
        backgroundColor: "rgba(255,255,255,0.015)",
        borderRadius: 8,
    },
    drawerPull: {
        height: 6,
        width: 52,
        alignSelf: "center",
        marginBottom: 6,
        borderRadius: 1,
        backgroundColor: P.brass,
    },
    card: {
        minHeight: 46,
        paddingHorizontal: 8,
        marginBottom: 5,
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
        backgroundColor: "rgba(255,255,255,0.03)",
        borderWidth: 1,
        borderColor: "rgba(255,255,255,0.06)",
        borderRadius: 7,
    },
    cardCode: {
        width: 26,
        color: P.brassDim,
        fontFamily: "sans-serif",
        fontSize: 8,
        fontWeight: "700",
    },
    cardCopy: {
        flex: 1,
        minWidth: 0,
    },
    cardTitle: {
        color: P.ink,
        fontFamily: "sans-serif",
        fontSize: 9.5,
        fontWeight: "700",
    },
    cardSub: {
        marginTop: 2,
        color: P.text3,
        fontSize: 7,
    },
    cardPlay: {
        width: 24,
        height: 24,
        borderRadius: 12,
        backgroundColor: P.brass,
        alignItems: "center",
        justifyContent: "center",
    },
    drawerClosed: {
        marginTop: 5,
        height: 38,
        paddingHorizontal: 10,
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
        borderWidth: 1,
        borderColor: "rgba(255,255,255,0.08)",
        backgroundColor: "rgba(255,255,255,0.025)",
        borderRadius: 8,
    },
    drawerClosedLabel: {
        flex: 1,
        color: P.text2,
        fontSize: 8,
    },
    drawerClosedCount: {
        color: P.brass,
        fontSize: 7,
        fontFamily: "monospace",
    },
    drawerPullText: {
        color: P.brass,
        fontSize: 7,
    },
    stills: {
        flexDirection: "row",
        gap: 7,
    },
    still: {
        flex: 1,
        minWidth: 0,
        padding: 6,
        paddingBottom: 9,
        backgroundColor: "rgba(255,255,255,0.035)",
        borderWidth: 1,
        borderColor: "rgba(255,255,255,0.08)",
        borderRadius: 8,
    },
    stillArt: {
        width: "100%",
        height: 86,
        borderRadius: 4,
        overflow: "hidden",
    },
    stillTitle: {
        marginTop: 5,
        color: P.ink,
        fontFamily: "sans-serif",
        fontSize: 8.5,
        fontWeight: "700",
    },
    stillSub: {
        marginTop: 2,
        color: P.text3,
        fontSize: 6.5,
    },
    note: {
        marginTop: 12,
        padding: 10,
    },
    noteKicker: {
        color: P.brassDim,
        fontSize: 6,
        fontWeight: "800",
        letterSpacing: 1.1,
    },
    noteText: {
        marginTop: 5,
        color: P.ink,
        fontFamily: "sans-serif",
        fontSize: 9.5,
        lineHeight: 15,
    },
    noteSign: {
        marginTop: 5,
        color: P.text3,
        fontSize: 7,
        textAlign: "right",
    },
    recent: {
        marginTop: 12,
        padding: 8,
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
        borderWidth: 1,
        borderColor: P.line,
    },
    recentCopy: {
        flex: 1,
        minWidth: 0,
    },
    recentKicker: {
        color: P.brassDim,
        fontSize: 5.5,
        letterSpacing: 1,
    },
    recentTitle: {
        marginTop: 2,
        color: P.text,
        fontSize: 9.5,
        fontWeight: "600",
    },
    empty: {
        color: P.text3,
        fontSize: 8.5,
        paddingVertical: 18,
        textAlign: "center",
    },
});