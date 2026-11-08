import React, { useEffect, useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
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
    CineCover,
    Marquee,
    P,
    PRESSED,
    Page,
    PaperCard,
} from "./components";

type Filter = "all" | "music" | "album" | "artist" | "sheet";

const FILTERS: Array<{ key: Filter; label: string }> = [
    { key: "all", label: "全部" },
    { key: "music", label: "歌曲" },
    { key: "album", label: "专辑" },
    { key: "artist", label: "艺人" },
    { key: "sheet", label: "歌单" },
];

interface IResult {
    key: string;
    kind: "SONG" | "ALBUM" | "ARTIST" | "PLAYLIST";
    title: string;
    sub: string;
    art?: string;
    meta?: string;
    onPress: () => void;
}

export default function PalaceSearch() {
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

    const allResults: IResult[] = useMemo(() => {
        const items: IResult[] = [];
        songs.forEach(({ item }) =>
            items.push({
                key: `song-${item.platform}-${item.id}`,
                kind: "SONG",
                title: item.title ?? "",
                sub: `${item.artist ?? ""} · ${item.album ?? ""}`,
                art: item.artwork,
                meta: `歌曲 · ${Math.floor((item.duration ?? 0) / 60)}:${`${
                    (item.duration ?? 0) % 60
                }`.padStart(2, "0")}`,
                onPress: () =>
                    TrackPlayer.playWithReplacePlayList(
                        item,
                        songs.map(it => it.item),
                    ),
            }),
        );
        albums.forEach(({ item }) =>
            items.push({
                key: `album-${item.platform}-${item.id}`,
                kind: "ALBUM",
                title: item.title,
                sub: item.artist ?? "",
                art: item.artwork,
                meta: `专辑 · ${item.worksNum ?? 0} 首`,
                onPress: () =>
                    navigate(ROUTE_PATH.ALBUM_DETAIL, {
                        albumItem: item as any,
                    } as any),
            }),
        );
        artists.forEach(({ item, pluginHash }) =>
            items.push({
                key: `artist-${item.platform}-${item.id}`,
                kind: "ARTIST",
                title: item.name,
                sub: item.platform,
                art: item.avatar,
                meta: `艺人 · ${item.worksNum ?? 0} 首`,
                onPress: () =>
                    navigate(ROUTE_PATH.ARTIST_DETAIL, {
                        artistItem: item as any,
                        pluginHash,
                    }),
            }),
        );
        sheets.forEach(({ item, pluginHash }) =>
            items.push({
                key: `sheet-${item.platform}-${item.id}`,
                kind: "PLAYLIST",
                title: item.title ?? "",
                sub: item.artist ?? item.platform,
                art: item.coverImg || item.artwork,
                meta: `歌单 · ${item.worksNum ?? 0} 首`,
                onPress: () =>
                    navigate(ROUTE_PATH.PLUGIN_SHEET_DETAIL, {
                        pluginHash,
                        sheetInfo: item,
                    }),
            }),
        );
        if (filter === "music") {
            return items.filter(it => it.kind === "SONG");
        }
        if (filter === "album") {
            return items.filter(it => it.kind === "ALBUM");
        }
        if (filter === "artist") {
            return items.filter(it => it.kind === "ARTIST");
        }
        if (filter === "sheet") {
            return items.filter(it => it.kind === "PLAYLIST");
        }
        return items;
    }, [albums, artists, filter, navigate, sheets, songs]);

    const suggestion = sheets[0];

    return (
        <Page
            ticket={false}
            marquee={
                <Marquee
                    kicker="售票台 · AL"
                    title="搜索片库"
                    right={query ? `${allResults.length} 条` : "片库"}
                    onBack={() => navigation.goBack()}
                />
            }>
            <View style={styles.booth}>
                <Text style={styles.boothLabel}>
                    数字售票机 · 售票处
                </Text>
                <Text style={styles.boothOpen}>营业中</Text>
            </View>

            <View style={styles.field}>
                <Icon name="magnifying-glass" size={15} color={P.brassDim} />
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
                    placeholderTextColor={P.text3}
                    returnKeyType="search"
                    style={styles.input}
                    selectionColor={P.brassDim}
                />
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="搜索"
                    onPress={() => onSubmit()}
                    style={({ pressed }) => [
                        styles.issueBtn,
                        pressed && PRESSED,
                    ]}>
                    <Text style={styles.issueText}>搜索</Text>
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
                        </Pressable>
                    );
                })}
            </View>

            {pageStatus === PageStatus.SEARCHING ? (
                <Text style={styles.loading}>正在查询片库…</Text>
            ) : null}

            {pageStatus !== PageStatus.SEARCHING &&
            pageStatus !== PageStatus.RESULT ? (
                    <View style={styles.recent}>
                        <Text style={styles.recentLabel}>最近搜索</Text>
                        <View style={styles.chips}>
                            {history.length ? (
                                history.slice(0, 8).map(item => (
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
                                <Text style={styles.hint}>
                                输入片名、歌手或唱片，售票口会给你找一张
                                </Text>
                            )}
                        </View>
                    </View>
                ) : null}

            {pageStatus === PageStatus.RESULT ? (
                <View style={styles.grid}>
                    {allResults.slice(0, 12).map(item => (
                        <Pressable
                            key={item.key}
                            accessibilityRole="button"
                            onPress={item.onPress}
                            style={({ pressed }) => [
                                styles.result,
                                pressed && PRESSED,
                            ]}>
                            <View style={styles.resultArtWrap}>
                                <CineCover
                                    uri={item.art}
                                    size={150}
                                    radius={0}
                                    style={styles.resultArt}
                                />
                            </View>
                            <Text style={styles.resultMetaBelow}>
                                {item.meta}
                            </Text>
                            <Text
                                numberOfLines={1}
                                style={styles.resultTitle}>
                                {item.title}
                            </Text>
                            <Text numberOfLines={1} style={styles.resultSub}>
                                {item.sub}
                            </Text>
                        </Pressable>
                    ))}
                    {!allResults.length ? (
                        <Text style={styles.empty}>
                            售票口没有找到「{query}」，换一张片名试试
                        </Text>
                    ) : null}
                </View>
            ) : null}

            {suggestion ? (
                <PaperCard style={styles.suggestion} rotation={-1}>
                    <Text style={styles.suggestionLabel}>
                        今晚推荐
                    </Text>
                    <View style={styles.suggestionRow}>
                        <View style={styles.suggestionCopy}>
                            <Text style={styles.suggestionTitle}>
                                {suggestion.item.title}
                            </Text>
                            <Text style={styles.suggestionSub}>
                                {suggestion.item.worksNum ?? 0} tracks ·{" "}
                                {suggestion.item.platform}
                            </Text>
                        </View>
                        <Pressable
                            accessibilityRole="button"
                            accessibilityLabel="查看推荐"
                            onPress={() =>
                                navigate(ROUTE_PATH.PLUGIN_SHEET_DETAIL, {
                                    pluginHash: suggestion.pluginHash,
                                    sheetInfo: suggestion.item,
                                })
                            }
                            style={({ pressed }) => [
                                styles.viewBtn,
                                pressed && PRESSED,
                            ]}>
                            <Text style={styles.viewText}>查看</Text>
                        </Pressable>
                    </View>
                </PaperCard>
            ) : null}

            <PaperCard style={styles.schedule}>
                <View style={styles.scheduleHead}>
                    <Text style={styles.scheduleTitle}>
                        最近检索
                    </Text>
                    <Text style={styles.scheduleOffice}>
                        AL · 本机
                    </Text>
                </View>
                {history.length ? (
                    history.slice(0, 3).map((keyword, index) => (
                        <View
                            key={`${keyword}-${index}`}
                            style={styles.scheduleRow}>
                            <Text style={styles.scheduleTime}>
                                {String(index + 1).padStart(2, "0")}
                            </Text>
                            <Text
                                numberOfLines={1}
                                style={styles.scheduleName}>
                                {keyword}
                            </Text>
                            <Text style={styles.scheduleHall}>本机</Text>
                        </View>
                    ))
                ) : (
                    <View style={styles.scheduleRow}>
                        <Text style={styles.scheduleTime}>--</Text>
                        <Text
                            numberOfLines={1}
                            style={styles.scheduleName}>
                            暂无检索记录
                        </Text>
                        <Text style={styles.scheduleHall}>本机</Text>
                    </View>
                )}
                <View style={styles.scheduleFoot}>
                    <Text style={styles.scheduleFootText}>
                        搜索即用 · 0 流量
                    </Text>
                    <Text style={styles.scheduleFootText}>
                        AL · 本机片库
                    </Text>
                </View>
            </PaperCard>
        </Page>
    );
}

const styles = StyleSheet.create({
    booth: {
        height: 26,
        paddingHorizontal: 9,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        borderWidth: 1,
        borderColor: P.line,
        backgroundColor: P.deep,
        borderRadius: 6,
    },
    boothLabel: {
        color: P.brassDim,
        fontSize: 5.5,
        letterSpacing: 1,
    },
    boothOpen: {
        color: P.brass,
        fontSize: 6,
        fontWeight: "800",
        letterSpacing: 1,
    },
    field: {
        marginTop: 8,
        height: 44,
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
        paddingHorizontal: 12,
        backgroundColor: "rgba(255,255,255,0.035)",
        borderWidth: 1,
        borderColor: "rgba(255,255,255,0.08)",
        borderRadius: 12,
    },
    input: {
        flex: 1,
        color: P.text,
        fontSize: 10,
        padding: 0,
    },
    issueBtn: {
        height: 28,
        paddingHorizontal: 12,
        backgroundColor: P.brass,
        borderRadius: 14,
        alignItems: "center",
        justifyContent: "center",
    },
    issueText: {
        color: P.onAmber,
        fontSize: 8,
        fontWeight: "800",
    },
    filters: {
        marginTop: 10,
        flexDirection: "row",
        gap: 5,
    },
    filter: {
        height: 26,
        paddingHorizontal: 10,
        borderWidth: 1,
        borderColor: P.line,
        borderRadius: 13,
        alignItems: "center",
        justifyContent: "center",
    },
    filterOn: {
        backgroundColor: P.brass,
        borderColor: P.brass,
    },
    filterText: {
        color: P.text2,
        fontSize: 6,
        fontFamily: "monospace",
        letterSpacing: 0.5,
    },
    filterTextOn: {
        color: P.onAmber,
        fontWeight: "800",
    },
    loading: {
        marginTop: 20,
        color: P.brassDim,
        fontSize: 9,
        textAlign: "center",
    },
    recent: {
        marginTop: 16,
    },
    recentLabel: {
        color: P.brassDim,
        fontSize: 6,
        letterSpacing: 1.2,
        fontWeight: "800",
    },
    chips: {
        marginTop: 8,
        flexDirection: "row",
        flexWrap: "wrap",
        gap: 6,
    },
    chip: {
        height: 26,
        paddingHorizontal: 10,
        borderWidth: 1,
        borderColor: P.line,
        alignItems: "center",
        justifyContent: "center",
    },
    chipText: {
        color: P.text2,
        fontSize: 8,
    },
    hint: {
        color: P.text3,
        fontSize: 8.5,
    },
    grid: {
        marginTop: 12,
        flexDirection: "row",
        flexWrap: "wrap",
        justifyContent: "space-between",
        rowGap: 12,
    },
    result: {
        width: "48%",
    },
    resultArtWrap: {
        width: "100%",
        aspectRatio: 1,
    },
    resultArt: {
        width: "100%",
        height: "100%",
    },
    resultMetaBadge: {
        position: "absolute",
        left: 0,
        bottom: 0,
        right: 0,
        paddingHorizontal: 5,
        paddingVertical: 3,
        backgroundColor: "rgba(9,8,6,0.75)",
    },
    resultMeta: {
        color: P.brass,
        fontSize: 5.5,
        fontFamily: "monospace",
        letterSpacing: 0.4,
    },
    resultMetaBelow: {
        marginTop: 5,
        color: P.brass,
        fontSize: 5.5,
        fontFamily: "monospace",
        letterSpacing: 0.4,
    },
    resultTitle: {
        marginTop: 2,
        color: P.text,
        fontFamily: "sans-serif",
        fontSize: 10,
        fontWeight: "600",
    },
    resultSub: {
        marginTop: 2,
        color: P.text3,
        fontSize: 7.5,
    },
    empty: {
        width: "100%",
        color: P.text3,
        fontSize: 9,
        textAlign: "center",
        paddingVertical: 20,
    },
    suggestion: {
        marginTop: 16,
        padding: 10,
    },
    suggestionLabel: {
        color: P.brassDim,
        fontSize: 6,
        letterSpacing: 1.1,
        fontWeight: "800",
    },
    suggestionRow: {
        marginTop: 7,
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
    },
    suggestionCopy: {
        flex: 1,
    },
    suggestionTitle: {
        color: P.ink,
        fontFamily: "sans-serif",
        fontSize: 10,
        fontWeight: "700",
    },
    suggestionSub: {
        marginTop: 2,
        color: P.text3,
        fontSize: 7,
    },
    viewBtn: {
        height: 26,
        paddingHorizontal: 12,
        borderWidth: 1,
        borderColor: P.brassDim,
        alignItems: "center",
        justifyContent: "center",
    },
    viewText: {
        color: P.brassDim,
        fontSize: 7.5,
    },
    schedule: {
        marginTop: 16,
        padding: 0,
    },
    scheduleHead: {
        paddingHorizontal: 10,
        paddingVertical: 8,
        flexDirection: "row",
        justifyContent: "space-between",
        borderBottomWidth: 1,
        borderBottomColor: "rgba(255,255,255,0.06)",
    },
    scheduleTitle: {
        color: P.brassDim,
        fontSize: 5.5,
        letterSpacing: 1,
        fontWeight: "800",
    },
    scheduleOffice: {
        color: P.text3,
        fontSize: 5.5,
        fontFamily: "monospace",
    },
    scheduleRow: {
        height: 36,
        paddingHorizontal: 10,
        flexDirection: "row",
        alignItems: "center",
        gap: 9,
        borderBottomWidth: 1,
        borderBottomColor: "rgba(255,255,255,0.05)",
    },
    scheduleTime: {
        color: P.brassDim,
        fontFamily: "sans-serif",
        fontSize: 12,
        fontWeight: "700",
    },
    scheduleName: {
        flex: 1,
        color: P.ink,
        fontSize: 8.5,
    },
    scheduleHall: {
        color: P.text3,
        fontSize: 6,
    },
    scheduleFoot: {
        paddingHorizontal: 10,
        paddingVertical: 7,
        flexDirection: "row",
        justifyContent: "space-between",
    },
    scheduleFootText: {
        color: P.text3,
        fontSize: 5.5,
        letterSpacing: 0.6,
    },
});