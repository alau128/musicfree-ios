import React, { useEffect, useMemo, useRef, useState } from "react";
import {
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    View,
} from "react-native";
import { useAtom, useAtomValue, useSetAtom } from "jotai";
import { useNavigation } from "@react-navigation/native";
import Icon from "@/components/base/icon";
import { ROUTE_PATH, useNavigate } from "@/core/router";
import TrackPlayer from "@/core/trackPlayer";
import {
    addHistory,
    getHistory,
} from "@/pages/searchPage/common/historySearch";
import useSearch from "@/pages/searchPage/hooks/useSearch";
import {
    PageStatus,
    initSearchResults,
    pageStatusAtom,
    queryAtom,
    searchResultsAtom,
} from "@/pages/searchPage/store/atoms";
import {
    Cover,
    PRESSED,
    R,
    Screen,
    Vinyl,
} from "./components";

type Filter = "all" | "music" | "sheet" | "artist" | "album";

const FILTERS: Array<{ key: Filter; label: string }> = [
    { key: "all", label: "全部" },
    { key: "music", label: "歌曲" },
    { key: "sheet", label: "歌单" },
    { key: "artist", label: "歌手" },
    { key: "album", label: "专辑" },
];

interface ISleeve {
    key: string;
    kind: "歌曲" | "歌单" | "歌手" | "专辑";
    title: string;
    sub: string;
    art?: string;
    tab: string;
    playable?: IMusic.IMusicItem;
    onPress: () => void;
}

export default function PaperSearch() {
    const navigation = useNavigation<any>();
    const navigate = useNavigate();
    const search = useSearch();
    const [query, setQuery] = useAtom(queryAtom);
    const pageStatus = useAtomValue(pageStatusAtom);
    const results = useAtomValue(searchResultsAtom);
    const setPageStatus = useSetAtom(pageStatusAtom);
    const setResults = useSetAtom(searchResultsAtom);
    const [filter, setFilter] = useState<Filter>("all");
    const [history, setHistory] = useState<string[]>([]);
    const [crateWidth, setCrateWidth] = useState(0);
    const [cratePage, setCratePage] = useState(0);
    const crateRef = useRef<ScrollView>(null);

    useEffect(() => {
        getHistory().then(setHistory);
        return () => {
            setPageStatus(PageStatus.EDITING);
            setQuery("");
        };
    }, [setPageStatus, setQuery]);

    const songs = useMemo(
        () =>
            Object.entries(results.music).flatMap(([pluginHash, result]) =>
                ((result as any)?.data ?? []).map(
                    (item: IMusic.IMusicItem) => ({ item, pluginHash }),
                ),
            ),
        [results],
    );
    const sheets = useMemo(
        () =>
            Object.entries(results.sheet).flatMap(([pluginHash, result]) =>
                ((result as any)?.data ?? []).map(
                    (item: IMusic.IMusicSheetItemBase) => ({
                        item,
                        pluginHash,
                    }),
                ),
            ),
        [results],
    );
    const artists = useMemo(
        () =>
            Object.entries(results.artist).flatMap(([pluginHash, result]) =>
                ((result as any)?.data ?? []).map(
                    (item: IArtist.IArtistItemBase) => ({
                        item,
                        pluginHash,
                    }),
                ),
            ),
        [results],
    );
    const albums = useMemo(
        () =>
            Object.entries(results.album).flatMap(([pluginHash, result]) =>
                ((result as any)?.data ?? []).map(
                    (item: IAlbum.IAlbumItemBase) => ({
                        item,
                        pluginHash,
                    }),
                ),
            ),
        [results],
    );

    const onSubmit = async (nextQuery = query) => {
        const q = nextQuery.trim();
        if (!q) {
            return;
        }
        setResults(initSearchResults);
        setPageStatus(PageStatus.SEARCHING);
        await Promise.all([
            search(q, 1, "music"),
            search(q, 1, "sheet"),
            search(q, 1, "artist"),
            search(q, 1, "album"),
        ]);
        await addHistory(q);
        getHistory().then(setHistory);
    };

    const sleeves: ISleeve[] = useMemo(() => {
        const items: ISleeve[] = [];
        songs.forEach(({ item }) =>
            items.push({
                key: `song-${item.platform}-${item.id}`,
                kind: "歌曲",
                title: item.title ?? "",
                sub: [item.artist, item.album]
                    .filter(Boolean)
                    .join(" · "),
                art: item.artwork,
                tab: (item.artist ?? "SONG").toUpperCase().slice(0, 7),
                playable: item,
                onPress: () =>
                    TrackPlayer.playWithReplacePlayList(
                        item,
                        songs.map(it => it.item),
                    ),
            }),
        );
        sheets.forEach(({ item, pluginHash }) =>
            items.push({
                key: `sheet-${item.platform}-${item.id}`,
                kind: "歌单",
                title: item.title ?? "",
                sub: `${item.worksNum ?? 0} 首 · ${item.platform}`,
                art: item.coverImg || item.artwork,
                tab: "NIGHT",
                onPress: () =>
                    navigate(ROUTE_PATH.PLUGIN_SHEET_DETAIL, {
                        pluginHash,
                        sheetInfo: item,
                    }),
            }),
        );
        artists.forEach(({ item, pluginHash }) =>
            items.push({
                key: `artist-${item.platform}-${item.id}`,
                kind: "歌手",
                title: item.name,
                sub: `${item.worksNum ?? 0} 首 · ${item.platform}`,
                art: item.avatar,
                tab: item.name.slice(0, 7).toUpperCase(),
                onPress: () =>
                    navigate(ROUTE_PATH.ARTIST_DETAIL, {
                        artistItem: item as any,
                        pluginHash,
                    }),
            }),
        );
        albums.forEach(({ item }) =>
            items.push({
                key: `album-${item.platform}-${item.id}`,
                kind: "专辑",
                title: item.title,
                sub: `${item.artist ?? ""} · ${item.worksNum ?? 0} 首`,
                art: item.artwork,
                tab: item.title.slice(0, 7).toUpperCase(),
                onPress: () =>
                    navigate(ROUTE_PATH.ALBUM_DETAIL, {
                        albumItem: item as any,
                    } as any),
            }),
        );
        if (filter === "music") {
            return items.filter(it => it.kind === "歌曲");
        }
        if (filter === "sheet") {
            return items.filter(it => it.kind === "歌单");
        }
        if (filter === "artist") {
            return items.filter(it => it.kind === "歌手");
        }
        if (filter === "album") {
            return items.filter(it => it.kind === "专辑");
        }
        return items;
    }, [albums, artists, filter, navigate, sheets, songs]);

    const counts = useMemo(
        () => ({
            all: songs.length + sheets.length + artists.length + albums.length,
            music: songs.length,
            sheet: sheets.length,
            artist: artists.length,
            album: albums.length,
        }),
        [albums.length, artists.length, sheets.length, songs.length],
    );

    const cratePages = useMemo(() => {
        if (!sleeves.length) {
            return [] as ISleeve[][];
        }
        const pages: ISleeve[][] = [];
        for (let i = 0; i < sleeves.length; i += 8) {
            pages.push(sleeves.slice(i, i + 8));
        }
        return pages;
    }, [sleeves]);

    useEffect(() => {
        setCratePage(0);
        crateRef.current?.scrollTo({ x: 0, animated: false });
    }, [sleeves.length, filter]);

    const goCrate = (delta: number) => {
        if (!crateWidth || !cratePages.length) {
            return;
        }
        const next = Math.max(
            0,
            Math.min(cratePages.length - 1, cratePage + delta),
        );
        setCratePage(next);
        crateRef.current?.scrollTo({
            x: next * crateWidth,
            animated: true,
        });
    };

    return (
        <Screen contentStyle={{ paddingBottom: 96 }}>
            <View style={styles.top}>
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="返回"
                    onPress={() => navigation.goBack()}
                    style={({ pressed }) => [
                        styles.round,
                        pressed && PRESSED,
                    ]}>
                    <Icon name="arrow-left" size={14} color={R.ink} />
                </Pressable>
                <View style={styles.topCopy}>
                    <Text style={styles.topKicker}>
                        AL RECORDS · CRATE 01
                    </Text>
                    <Text style={styles.topTitle}>找唱片</Text>
                </View>
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="筛选"
                    onPress={() => setFilter("all")}
                    style={({ pressed }) => [
                        styles.round,
                        pressed && PRESSED,
                    ]}>
                    <Icon name="arrow-path" size={14} color={R.ink} />
                </Pressable>
            </View>

            <View style={styles.searchRow}>
                <View style={styles.field}>
                    <Icon
                        name="magnifying-glass"
                        size={14}
                        color={R.text3}
                    />
                    <TextInput
                        value={query}
                        onChangeText={text => {
                            setQuery(text);
                            if (!text) {
                                setPageStatus(PageStatus.EDITING);
                            }
                        }}
                        onSubmitEditing={() => onSubmit()}
                        placeholder="搜唱片、艺人、歌单"
                        placeholderTextColor={R.text3}
                        returnKeyType="search"
                        style={styles.input}
                        selectionColor={R.orange}
                    />
                </View>
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="翻箱"
                    onPress={() => onSubmit()}
                    style={({ pressed }) => [
                        styles.goBtn,
                        pressed && PRESSED,
                    ]}>
                    <Text style={styles.goText}>翻箱</Text>
                </Pressable>
            </View>

            <View style={styles.filters}>
                {FILTERS.map(item => {
                    const active = filter === item.key;
                    return (
                        <Pressable
                            key={item.key}
                            accessibilityRole="button"
                            accessibilityState={{ selected: active }}
                            onPress={() => setFilter(item.key)}
                            style={({ pressed }) => [
                                styles.filter,
                                active && styles.filterOn,
                                pressed && PRESSED,
                            ]}>
                            <Text
                                style={[
                                    styles.filterText,
                                    active && styles.filterTextOn,
                                ]}>
                                {item.label}
                            </Text>
                            <Text
                                style={[
                                    styles.filterCount,
                                    active && styles.filterTextOn,
                                ]}>
                                {counts[item.key]}
                            </Text>
                        </Pressable>
                    );
                })}
            </View>

            <View style={styles.crateMeta}>
                <Text style={styles.crateCount}>
                    {sleeves.length} 张在架
                </Text>
                <Text style={styles.crateHint}>← 左右拖动翻箱</Text>
            </View>

            <View style={styles.crate}>
                <View style={styles.crateLip}>
                    <Text numberOfLines={1} style={styles.crateLipText}>
                        AL RECORDS · CRATE 01 · 只收实体感
                    </Text>
                    <View style={styles.cratePager}>
                        <Pressable
                            accessibilityRole="button"
                            accessibilityLabel="向前翻箱"
                            hitSlop={8}
                            onPress={() => goCrate(-1)}
                            style={({ pressed }) => [
                                styles.crateArrow,
                                pressed && PRESSED,
                            ]}>
                            <Text style={styles.crateArrowText}>‹</Text>
                        </Pressable>
                        <Text style={styles.cratePageText}>
                            {cratePages.length
                                ? `${cratePage + 1}/${cratePages.length}`
                                : "0/0"}
                        </Text>
                        <Pressable
                            accessibilityRole="button"
                            accessibilityLabel="向后翻箱"
                            hitSlop={8}
                            onPress={() => goCrate(1)}
                            style={({ pressed }) => [
                                styles.crateArrow,
                                pressed && PRESSED,
                            ]}>
                            <Text style={styles.crateArrowText}>›</Text>
                        </Pressable>
                    </View>
                </View>
                {pageStatus === PageStatus.SEARCHING ? (
                    <Text style={styles.loading}>正在翻箱…</Text>
                ) : (
                    <View
                        style={styles.crateViewport}
                        onLayout={event =>
                            setCrateWidth(
                                event.nativeEvent.layout.width,
                            )
                        }>
                        {sleeves.length ? (
                            crateWidth ? (
                                <ScrollView
                                    ref={crateRef}
                                    horizontal
                                    pagingEnabled
                                    showsHorizontalScrollIndicator={false}
                                    onMomentumScrollEnd={event => {
                                        const x =
                                            event.nativeEvent
                                                .contentOffset.x;
                                        setCratePage(
                                            Math.max(
                                                0,
                                                Math.min(
                                                    cratePages.length -
                                                        1,
                                                    Math.round(
                                                        x / crateWidth,
                                                    ),
                                                ),
                                            ),
                                        );
                                    }}>
                                    {cratePages.map(
                                        (pageItems, pageIndex) => (
                                            <View
                                                key={pageIndex}
                                                style={[
                                                    styles.crateInner,
                                                    {
                                                        width: crateWidth,
                                                    },
                                                ]}>
                                                {pageItems.map(
                                                    sleeve => (
                                                        <Pressable
                                                            key={sleeve.key}
                                                            accessibilityRole="button"
                                                            accessibilityLabel={
                                                                sleeve.title
                                                            }
                                                            onPress={
                                                                sleeve.onPress
                                                            }
                                                            style={({
                                                                pressed,
                                                            }) => [
                                                                styles.sleeve,
                                                                pressed &&
                                                                    PRESSED,
                                                            ]}>
                                                            <Text
                                                                style={
                                                                    styles.sleeveTab
                                                                }>
                                                                {sleeve.tab}
                                                            </Text>
                                                            <View
                                                                style={
                                                                    styles.sleeveArt
                                                                }>
                                                                <View
                                                                    style={
                                                                        styles.vinylPeek
                                                                    }>
                                                                    <Vinyl
                                                                        size={
                                                                            82
                                                                        }
                                                                    />
                                                                </View>
                                                                <Cover
                                                                    uri={
                                                                        sleeve.art
                                                                    }
                                                                    size={112}
                                                                    radius={1}
                                                                    style={
                                                                        styles.sleeveCover
                                                                    }
                                                                />
                                                            </View>
                                                            <View
                                                                style={
                                                                    styles.sleeveLabel
                                                                }>
                                                                <Text
                                                                    numberOfLines={1}
                                                                    style={
                                                                        styles.sleeveTitle
                                                                    }>
                                                                    {
                                                                        sleeve.title
                                                                    }
                                                                </Text>
                                                                <Text
                                                                    numberOfLines={1}
                                                                    style={
                                                                        styles.sleeveSub
                                                                    }>
                                                                    {
                                                                        sleeve.sub
                                                                    }
                                                                </Text>
                                                            </View>
                                                        </Pressable>
                                                    ),
                                                )}
                                            </View>
                                        ),
                                    )}
                                </ScrollView>
                            ) : null
                        ) : (
                            <View style={styles.empty}>
                                <Text style={styles.emptyTitle}>
                                    这箱没有这张
                                </Text>
                                <Text style={styles.emptySub}>
                                    换个词，或清空搜索再翻一遍。
                                </Text>
                            </View>
                        )}
                    </View>
                )}
            </View>

            <Text style={styles.storeHint}>
                按住箱子左右拖 · 点一张抽出来
            </Text>

            <View style={styles.note}>
                <Text style={styles.noteTitle}>店员留话</Text>
                <Text style={styles.noteText}>
                    今晚这箱偏慢：SZA 和 Blonde 在左边，公路歌单和 Frank
                    在右边。
                </Text>
            </View>

            <View style={styles.recent}>
                <Text style={styles.recentLabel}>最近翻过</Text>
                <View style={styles.chips}>
                    {history.length ? (
                        history.slice(0, 6).map(item => (
                            <Pressable
                                key={item}
                                accessibilityRole="button"
                                onPress={() => {
                                    setQuery(item);
                                    onSubmit(item);
                                }}
                                style={({ pressed }) => [
                                    styles.chip,
                                    pressed && PRESSED,
                                ]}>
                                <Text style={styles.chipText}>{item}</Text>
                            </Pressable>
                        ))
                    ) : (
                        <Text style={styles.recentEmpty}>
                            箱子里还没有记录
                        </Text>
                    )}
                </View>
            </View>
        </Screen>
    );
}

const styles = StyleSheet.create({
    top: {
        minHeight: 46,
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
    },
    round: {
        width: 32,
        height: 32,
        borderWidth: 1,
        borderColor: R.lineStrong,
        backgroundColor: R.surface,
        alignItems: "center",
        justifyContent: "center",
    },
    topCopy: { flex: 1, alignItems: "center" },
    topKicker: {
        color: R.orange,
        fontSize: 5.5,
        fontWeight: "800",
        letterSpacing: 1,
    },
    topTitle: {
        marginTop: 2,
        color: R.ink,
        fontFamily: "NotoSerifSC",
        fontSize: 15,
        fontWeight: "700",
    },
    searchRow: {
        flexDirection: "row",
        gap: 6,
        marginTop: 8,
    },
    field: {
        flex: 1,
        height: 40,
        flexDirection: "row",
        alignItems: "center",
        gap: 7,
        paddingHorizontal: 9,
        borderWidth: 1,
        borderColor: R.lineStrong,
        backgroundColor: R.surface,
    },
    input: {
        flex: 1,
        color: R.ink,
        fontSize: 9.5,
        padding: 0,
    },
    goBtn: {
        width: 52,
        height: 40,
        backgroundColor: R.orange,
        alignItems: "center",
        justifyContent: "center",
    },
    goText: {
        color: R.cream,
        fontSize: 8,
        fontWeight: "800",
    },
    filters: {
        marginTop: 8,
        flexDirection: "row",
        gap: 4,
    },
    filter: {
        flex: 1,
        height: 28,
        borderWidth: 1,
        borderColor: R.line,
        backgroundColor: R.surface,
        alignItems: "center",
        justifyContent: "center",
    },
    filterOn: {
        backgroundColor: R.ink,
        borderColor: R.ink,
    },
    filterText: {
        color: R.text2,
        fontSize: 6.5,
    },
    filterCount: {
        color: R.text3,
        fontSize: 5.5,
        fontFamily: "monospace",
    },
    filterTextOn: {
        color: R.cream,
    },
    crateMeta: {
        marginTop: 10,
        flexDirection: "row",
        justifyContent: "space-between",
    },
    crateCount: {
        color: R.ink,
        fontSize: 8,
        fontWeight: "600",
    },
    crateHint: {
        color: R.text3,
        fontSize: 6.5,
    },
    crate: {
        marginTop: 6,
        borderWidth: 2,
        borderColor: R.woodDark,
        backgroundColor: R.wood,
        padding: 6,
    },
    crateLip: {
        height: 20,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 6,
        paddingHorizontal: 6,
        backgroundColor: R.woodDark,
    },
    crateLipText: {
        flexShrink: 1,
        color: R.metalLight,
        fontSize: 5.5,
        letterSpacing: 0.9,
        fontWeight: "700",
    },
    cratePager: {
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
    },
    crateArrow: {
        width: 18,
        height: 20,
        alignItems: "center",
        justifyContent: "center",
    },
    crateArrowText: {
        color: R.metalLight,
        fontSize: 13,
        lineHeight: 16,
    },
    cratePageText: {
        color: R.metalLight,
        fontSize: 6,
        fontFamily: "monospace",
        letterSpacing: 0.5,
    },
    crateViewport: {
        overflow: "hidden",
    },
    loading: {
        color: R.cream,
        fontSize: 9,
        textAlign: "center",
        paddingVertical: 26,
    },
    crateInner: {
        flexDirection: "row",
        flexWrap: "wrap",
        justifyContent: "space-between",
        rowGap: 10,
        paddingTop: 8,
        paddingBottom: 4,
    },
    sleeve: {
        width: "48%",
        paddingTop: 12,
    },
    sleeveTab: {
        position: "absolute",
        left: 0,
        top: 0,
        color: R.metalLight,
        fontSize: 5.5,
        fontFamily: "monospace",
        letterSpacing: 0.6,
    },
    sleeveArt: {
        width: "100%",
        aspectRatio: 1,
        justifyContent: "flex-end",
        alignItems: "flex-end",
    },
    vinylPeek: {
        position: "absolute",
        right: -10,
        top: 0,
    },
    sleeveCover: {
        width: "100%",
        height: "100%",
    },
    sleeveLabel: {
        padding: 5,
        backgroundColor: R.raised,
        borderWidth: 1,
        borderTopWidth: 0,
        borderColor: R.line,
    },
    sleeveTitle: {
        color: R.ink,
        fontSize: 8.5,
        fontWeight: "600",
    },
    sleeveSub: {
        marginTop: 1,
        color: R.text3,
        fontSize: 6,
    },
    empty: {
        width: "100%",
        paddingVertical: 26,
        alignItems: "center",
    },
    emptyTitle: {
        color: R.cream,
        fontFamily: "NotoSerifSC",
        fontSize: 13,
        fontWeight: "700",
    },
    emptySub: {
        marginTop: 4,
        color: "rgba(255,246,231,0.6)",
        fontSize: 7.5,
    },
    storeHint: {
        marginTop: 6,
        color: R.text3,
        fontSize: 6.5,
        textAlign: "center",
    },
    note: {
        marginTop: 10,
        padding: 10,
        borderWidth: 1,
        borderColor: R.lineStrong,
        backgroundColor: R.raised,
    },
    noteTitle: {
        color: R.orange,
        fontSize: 6,
        fontWeight: "800",
        letterSpacing: 1,
    },
    noteText: {
        marginTop: 4,
        color: R.text2,
        fontFamily: "NotoSerifSC",
        fontSize: 9,
        lineHeight: 14,
    },
    recent: {
        marginTop: 10,
    },
    recentLabel: {
        color: R.text3,
        fontSize: 6,
        letterSpacing: 1,
    },
    chips: {
        marginTop: 6,
        flexDirection: "row",
        flexWrap: "wrap",
        gap: 5,
    },
    chip: {
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderWidth: 1,
        borderColor: R.line,
        backgroundColor: R.surface,
    },
    chipText: {
        color: R.text2,
        fontSize: 7.5,
    },
    recentEmpty: {
        color: R.text3,
        fontSize: 7.5,
    },
});