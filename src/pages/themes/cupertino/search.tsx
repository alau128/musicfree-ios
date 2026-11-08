import React, { useEffect, useMemo, useState } from "react";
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
    getHistory,
    addHistory,
    removeAllHistory,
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
    C,
    Cover,
    PRESSED,
    Screen,
    SectionHead,
    formatDuration,
} from "./components";

type Filter = "all" | "music" | "sheet" | "artist" | "album";

const FILTERS: Array<{ key: Filter; label: string }> = [
    { key: "all", label: "全部" },
    { key: "music", label: "歌曲" },
    { key: "sheet", label: "歌单" },
    { key: "artist", label: "艺人" },
    { key: "album", label: "专辑" },
];

export default function CupertinoSearch() {
    const navigate = useNavigate();
    const navigation = useNavigation<any>();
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

    const allSongs = useMemo(
        () =>
            Object.entries(results.music).flatMap(([pluginHash, result]) =>
                ((result as any)?.data ?? []).map((item: IMusic.IMusicItem) => ({
                    item,
                    pluginHash,
                })),
            ),
        [results],
    );

    const allSheets = useMemo(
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

    const allArtists = useMemo(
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

    const allAlbums = useMemo(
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

    const goBackEditing = () => {
        setQuery("");
        setPageStatus(PageStatus.EDITING);
        setFilter("all");
    };

    const searching = pageStatus === PageStatus.SEARCHING;
    const hasResults = pageStatus === PageStatus.RESULT;
    const showSongs = filter === "all" || filter === "music";
    const showSheets = filter === "all" || filter === "sheet";
    const showArtists = filter === "all" || filter === "artist";
    const showAlbums = filter === "all" || filter === "album";
    const top = allSongs[0];

    return (
        <Screen tab="search">
            <View style={styles.header}>
                <View style={styles.headerCopy}>
                    <Text style={styles.kicker}>SPOTLIGHT · 搜索</Text>
                    <Text style={styles.title}>Search</Text>
                </View>
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="取消搜索"
                    onPress={() => {
                        if (navigation.canGoBack?.()) {
                            navigation.goBack();
                        } else {
                            navigate(ROUTE_PATH.HOME);
                        }
                    }}
                    style={({ pressed }) => [
                        styles.cancel,
                        pressed && PRESSED,
                    ]}>
                    <Text style={styles.cancelText}>取消</Text>
                </Pressable>
            </View>

            <View style={styles.field}>
                <Icon name="magnifying-glass" size={17} color={C.faint} />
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
                    placeholderTextColor={C.faint}
                    returnKeyType="search"
                    style={styles.input}
                    selectionColor={C.accent}
                />
                {query.length ? (
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="清空"
                        onPress={goBackEditing}
                        hitSlop={8}>
                        <Icon name="x-mark" size={15} color={C.faint} />
                    </Pressable>
                ) : (
                    <Text style={styles.hint}>⌘ K</Text>
                )}
            </View>

            <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={styles.filters}
                contentContainerStyle={styles.filtersContent}>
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
                                active && styles.filterActive,
                                pressed && PRESSED,
                            ]}>
                            <Text
                                style={[
                                    styles.filterText,
                                    active && styles.filterTextActive,
                                ]}>
                                {item.label}
                            </Text>
                        </Pressable>
                    );
                })}
            </ScrollView>

            {searching ? (
                <View style={styles.state}>
                    <Icon name="magnifying-glass" size={22} color={C.faint} />
                    <Text style={styles.stateText}>正在搜索所有音源…</Text>
                </View>
            ) : null}

            {!searching && pageStatus === PageStatus.NO_PLUGIN ? (
                <View style={styles.state}>
                    <Icon name="exclamation-circle" size={22} color={C.faint} />
                    <Text style={styles.stateText}>
                        还没有可搜索的插件，先到设置里安装音源插件
                    </Text>
                </View>
            ) : null}

            {!searching && !hasResults ? (
                <>
                    <SectionHead
                        title="最近搜索"
                        action={history.length ? "清空" : undefined}
                        onAction={() => {
                            removeAllHistory().then(() => setHistory([]));
                        }}
                    />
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
                            <Text style={styles.placeholderText}>
                                搜一首歌、一张唱片，或者一位艺人
                            </Text>
                        )}
                    </View>
                </>
            ) : null}

            {hasResults ? (
                <>
                    {showSongs && top ? (
                        <Pressable
                            accessibilityRole="button"
                            onPress={() =>
                                TrackPlayer.playWithReplacePlayList(
                                    top.item,
                                    allSongs.map(it => it.item),
                                )
                            }
                            style={({ pressed }) => [
                                styles.topResult,
                                pressed && PRESSED,
                            ]}>
                            <Text style={styles.topKicker}>
                                TOP RESULT · 歌曲
                            </Text>
                            <View style={styles.topRow}>
                                <Cover
                                    uri={top.item.artwork}
                                    size={48}
                                    radius={12}
                                />
                                <View style={styles.topCopy}>
                                    <Text
                                        numberOfLines={1}
                                        style={styles.topTitle}>
                                        {top.item.title}
                                    </Text>
                                    <Text
                                        numberOfLines={1}
                                        style={styles.topSub}>
                                        {[top.item.artist, top.item.album]
                                            .filter(Boolean)
                                            .join(" · ")}
                                    </Text>
                                </View>
                                <View style={styles.topPlay}>
                                    <Icon
                                        name="play"
                                        size={14}
                                        color="#FFFFFF"
                                    />
                                </View>
                            </View>
                        </Pressable>
                    ) : null}

                    {showSongs && allSongs.length ? (
                        <>
                            <SectionHead title="歌曲" />
                            <View style={styles.resultCard}>
                                {allSongs.slice(0, 8).map(({ item }) => (
                                    <Pressable
                                        key={`${item.platform}-${item.id}`}
                                        accessibilityRole="button"
                                        onPress={() =>
                                            TrackPlayer.playWithReplacePlayList(
                                                item,
                                                allSongs.map(it => it.item),
                                            )
                                        }
                                        style={({ pressed }) => [
                                            styles.row,
                                            pressed && PRESSED,
                                        ]}>
                                        <Cover
                                            uri={item.artwork}
                                            size={40}
                                            radius={10}
                                        />
                                        <View style={styles.rowCopy}>
                                            <Text
                                                numberOfLines={1}
                                                style={styles.rowTitle}>
                                                {item.title}
                                            </Text>
                                            <Text
                                                numberOfLines={1}
                                                style={styles.rowSub}>
                                                {[item.artist, item.album]
                                                    .filter(Boolean)
                                                    .join(" · ")}
                                            </Text>
                                        </View>
                                        <Text style={styles.rowTime}>
                                            {formatDuration(item.duration)}
                                        </Text>
                                    </Pressable>
                                ))}
                            </View>
                        </>
                    ) : null}

                    {showSheets && allSheets.length ? (
                        <>
                            <SectionHead title="歌单" />
                            <View style={styles.resultCard}>
                                {allSheets.slice(0, 6).map(
                                    ({ item, pluginHash }) => (
                                        <Pressable
                                            key={`${item.platform}-${item.id}`}
                                            accessibilityRole="button"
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
                                                styles.row,
                                                pressed && PRESSED,
                                            ]}>
                                            <Cover
                                                uri={
                                                    item.coverImg ||
                                                    item.artwork
                                                }
                                                size={40}
                                                radius={10}
                                            />
                                            <View style={styles.rowCopy}>
                                                <Text
                                                    numberOfLines={1}
                                                    style={styles.rowTitle}>
                                                    {item.title}
                                                </Text>
                                                <Text
                                                    numberOfLines={1}
                                                    style={styles.rowSub}>
                                                    {item.worksNum
                                                        ? `${item.worksNum} 首`
                                                        : item.artist}
                                                </Text>
                                            </View>
                                            <Icon
                                                name="arrow-right-end-on-rectangle"
                                                size={15}
                                                color={C.faint}
                                            />
                                        </Pressable>
                                    ),
                                )}
                            </View>
                        </>
                    ) : null}

                    {showArtists && allArtists.length ? (
                        <>
                            <SectionHead title="艺人" />
                            <View style={styles.resultCard}>
                                {allArtists.slice(0, 6).map(
                                    ({ item, pluginHash }) => (
                                        <Pressable
                                            key={`artist-${item.platform}-${item.id}`}
                                            accessibilityRole="button"
                                            onPress={() =>
                                                navigate(
                                                    ROUTE_PATH.ARTIST_DETAIL,
                                                    {
                                                        artistItem:
                                                            item as any,
                                                        pluginHash,
                                                    },
                                                )
                                            }
                                            style={({ pressed }) => [
                                                styles.row,
                                                pressed && PRESSED,
                                            ]}>
                                            <Cover
                                                uri={item.avatar}
                                                size={40}
                                                radius={20}
                                            />
                                            <View style={styles.rowCopy}>
                                                <Text
                                                    numberOfLines={1}
                                                    style={styles.rowTitle}>
                                                    {item.name}
                                                </Text>
                                                <Text
                                                    numberOfLines={1}
                                                    style={styles.rowSub}>
                                                    {item.worksNum
                                                        ? `${item.worksNum} 首作品`
                                                        : item.platform}
                                                </Text>
                                            </View>
                                            <Icon
                                                name="arrow-right-end-on-rectangle"
                                                size={15}
                                                color={C.faint}
                                            />
                                        </Pressable>
                                    ),
                                )}
                            </View>
                        </>
                    ) : null}

                    {showAlbums && allAlbums.length ? (
                        <>
                            <SectionHead title="专辑" />
                            <View style={styles.resultCard}>
                                {allAlbums.slice(0, 6).map(
                                    ({ item, pluginHash }) => (
                                        <Pressable
                                            key={`album-${item.platform}-${item.id}`}
                                            accessibilityRole="button"
                                            onPress={() =>
                                                navigate(
                                                    ROUTE_PATH.ALBUM_DETAIL,
                                                    {
                                                        albumItem:
                                                            item as any,
                                                        pluginHash,
                                                    } as any,
                                                )
                                            }
                                            style={({ pressed }) => [
                                                styles.row,
                                                pressed && PRESSED,
                                            ]}>
                                            <Cover
                                                uri={item.artwork}
                                                size={40}
                                                radius={10}
                                            />
                                            <View style={styles.rowCopy}>
                                                <Text
                                                    numberOfLines={1}
                                                    style={styles.rowTitle}>
                                                    {item.title}
                                                </Text>
                                                <Text
                                                    numberOfLines={1}
                                                    style={styles.rowSub}>
                                                    {[item.artist, item.date]
                                                        .filter(Boolean)
                                                        .join(" · ")}
                                                </Text>
                                            </View>
                                            <Icon
                                                name="arrow-right-end-on-rectangle"
                                                size={15}
                                                color={C.faint}
                                            />
                                        </Pressable>
                                    ),
                                )}
                            </View>
                        </>
                    ) : null}

                    {showArtists &&
                    !allArtists.length &&
                    (allSongs.length || allSheets.length) ? (
                            <View style={styles.state}>
                                <Icon
                                    name="magnifying-glass"
                                    size={22}
                                    color={C.faint}
                                />
                                <Text style={styles.stateText}>
                                没有找到匹配的艺人
                                </Text>
                            </View>
                        ) : null}

                    {showAlbums &&
                    !allAlbums.length &&
                    (allSongs.length || allSheets.length) ? (
                            <View style={styles.state}>
                                <Icon
                                    name="magnifying-glass"
                                    size={22}
                                    color={C.faint}
                                />
                                <Text style={styles.stateText}>
                                没有找到匹配的专辑
                                </Text>
                            </View>
                        ) : null}

                    {!allSongs.length &&
                    !allSheets.length &&
                    !allArtists.length &&
                    !allAlbums.length ? (
                            <View style={styles.state}>
                                <Icon
                                    name="magnifying-glass"
                                    size={22}
                                    color={C.faint}
                                />
                                <Text style={styles.stateText}>
                                没有找到「{query}」，换一个词试试
                                </Text>
                            </View>
                        ) : null}
                </>
            ) : null}
        </Screen>
    );
}

const styles = StyleSheet.create({
    header: {
        flexDirection: "row",
        alignItems: "center",
        marginTop: 8,
        marginBottom: 18,
    },
    headerCopy: {
        flex: 1,
    },
    kicker: {
        color: C.accent,
        fontSize: 8.5,
        fontWeight: "700",
        letterSpacing: 1.4,
    },
    title: {
        marginTop: 3,
        color: C.ink,
        fontSize: 32,
        lineHeight: 36,
        fontWeight: "700",
        letterSpacing: -1.4,
    },
    cancel: {
        height: 32,
        paddingHorizontal: 14,
        borderRadius: 16,
        backgroundColor: C.card,
        borderWidth: 1,
        borderColor: C.line,
        alignItems: "center",
        justifyContent: "center",
    },
    cancelText: {
        color: C.ink,
        fontSize: 11,
        fontWeight: "600",
    },
    field: {
        height: 46,
        borderRadius: 15,
        backgroundColor: C.card,
        borderWidth: 1,
        borderColor: C.line,
        paddingHorizontal: 13,
        flexDirection: "row",
        alignItems: "center",
        gap: 9,
    },
    input: {
        flex: 1,
        color: C.ink,
        fontSize: 13,
        padding: 0,
    },
    hint: {
        color: C.faint,
        fontSize: 9,
        fontFamily: "monospace",
    },
    filters: {
        marginTop: 12,
        marginHorizontal: -20,
    },
    filtersContent: {
        paddingHorizontal: 20,
        gap: 8,
    },
    filter: {
        height: 30,
        paddingHorizontal: 14,
        borderRadius: 15,
        backgroundColor: C.card,
        borderWidth: 1,
        borderColor: C.line,
        alignItems: "center",
        justifyContent: "center",
    },
    filterActive: {
        backgroundColor: C.ink,
        borderColor: C.ink,
    },
    filterText: {
        color: C.faint,
        fontSize: 10.5,
        fontWeight: "600",
    },
    filterTextActive: {
        color: "#FFFFFF",
    },
    state: {
        alignItems: "center",
        paddingVertical: 42,
        gap: 9,
    },
    stateText: {
        color: C.faint,
        fontSize: 10.5,
        textAlign: "center",
        paddingHorizontal: 30,
    },
    chips: {
        flexDirection: "row",
        flexWrap: "wrap",
        gap: 8,
    },
    chip: {
        height: 30,
        paddingHorizontal: 12,
        borderRadius: 15,
        backgroundColor: C.card,
        borderWidth: 1,
        borderColor: C.line,
        alignItems: "center",
        justifyContent: "center",
    },
    chipText: {
        color: C.ink,
        fontSize: 10.5,
    },
    placeholderText: {
        color: C.faint,
        fontSize: 10.5,
    },
    topResult: {
        marginTop: 20,
        borderRadius: 20,
        backgroundColor: C.card,
        borderWidth: 1,
        borderColor: C.line,
        padding: 14,
    },
    topKicker: {
        color: C.accent,
        fontSize: 7.5,
        fontWeight: "800",
        letterSpacing: 1.2,
    },
    topRow: {
        marginTop: 10,
        flexDirection: "row",
        alignItems: "center",
        gap: 11,
    },
    topCopy: {
        flex: 1,
        minWidth: 0,
    },
    topTitle: {
        color: C.ink,
        fontSize: 13.5,
        fontWeight: "700",
    },
    topSub: {
        marginTop: 3,
        color: C.faint,
        fontSize: 10,
    },
    topPlay: {
        width: 34,
        height: 34,
        borderRadius: 17,
        backgroundColor: C.accent,
        alignItems: "center",
        justifyContent: "center",
    },
    resultCard: {
        borderRadius: 18,
        backgroundColor: "rgba(255,255,255,0.72)",
        borderWidth: 1,
        borderColor: "rgba(255,255,255,0.85)",
        paddingHorizontal: 10,
    },
    row: {
        flexDirection: "row",
        alignItems: "center",
        minHeight: 56,
        paddingVertical: 6,
        gap: 11,
    },
    rowCopy: {
        flex: 1,
        minWidth: 0,
    },
    rowTitle: {
        color: C.ink,
        fontSize: 12,
        fontWeight: "600",
    },
    rowSub: {
        marginTop: 3,
        color: C.faint,
        fontSize: 9.5,
    },
    rowTime: {
        color: C.faint,
        fontSize: 9.5,
        fontVariant: ["tabular-nums"],
    },
});