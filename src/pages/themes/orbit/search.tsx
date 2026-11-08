import React, { useEffect, useMemo, useState } from "react";
import {
    Pressable,
    StyleSheet,
    Text,
    TextInput,
    View,
} from "react-native";
import { useAtom, useAtomValue, useSetAtom } from "jotai";
import { useNavigation } from "@react-navigation/native";
import Icon from "@/components/base/icon";
import { useMusicHistory } from "@/core/musicHistory";
import { ROUTE_PATH, useNavigate } from "@/core/router";
import TrackPlayer, { usePlayList } from "@/core/trackPlayer";
import { useOnlineSheets } from "@/hooks/useOnlineSheets";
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
import { Cover, O, PRESSED, Screen, SectionLabel } from "./components";

type Filter = "all" | "music" | "sheet" | "artist";

const FILTERS: Array<{ key: Filter; label: string }> = [
    { key: "all", label: "全部" },
    { key: "music", label: "歌曲" },
    { key: "sheet", label: "歌单" },
    { key: "artist", label: "艺人" },
];

interface IGridItem {
    key: string;
    kind: "SONG" | "PLAYLIST" | "ARTIST" | "ALBUM";
    title: string;
    sub: string;
    art?: string;
    onPress: () => void;
    onLongPress?: () => void;
}

function FieldCard({ item }: { item: IGridItem }) {
    return (
        <Pressable
            accessibilityRole="button"
            onPress={item.onPress}
            onLongPress={item.onLongPress}
            delayLongPress={320}
            style={({ pressed }) => [styles.card, pressed && PRESSED]}>
            <View style={styles.cardArtWrap}>
                <Cover
                    uri={item.art}
                    size={140}
                    radius={10}
                    style={styles.cardArt}
                />
            </View>
            <Text style={styles.kindLabel}>{item.kind}</Text>
            <Text numberOfLines={1} style={styles.cardTitle}>
                {item.title}
            </Text>
            <Text numberOfLines={1} style={styles.cardSub}>
                {item.sub}
            </Text>
        </Pressable>
    );
}

export default function OrbitSearch() {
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
    const playList = usePlayList();
    const musicHistory = useMusicHistory();
    const online = useOnlineSheets(4);

    const discoveryItems: IGridItem[] = useMemo(() => {
        const items: IGridItem[] = [];
        const seen = new Set<string>();
        const push = (item: IGridItem) => {
            const sig = `${item.title}|${item.sub}`;
            if (items.length >= 4 || !item.title || seen.has(sig)) {
                return;
            }
            seen.add(sig);
            items.push(item);
        };
        playList.slice(0, 2).forEach(item => {
            push({
                key: `field-song-${item.platform}-${item.id}`,
                kind: "SONG",
                title: item.title ?? "",
                sub: [item.artist, item.album].filter(Boolean).join(" · "),
                art: item.artwork,
                onPress: () =>
                    TrackPlayer.playWithReplacePlayList(item, [item]),
                onLongPress: () => TrackPlayer.addNext(item),
            });
        });
        online.forEach(({ pluginHash, item }) => {
            push({
                key: `field-sheet-${item.platform}-${item.id}`,
                kind: "PLAYLIST",
                title: item.title ?? "",
                sub: item.worksNum ? `${item.worksNum} 首` : item.platform,
                art: item.coverImg || item.artwork,
                onPress: () =>
                    navigate(ROUTE_PATH.PLUGIN_SHEET_DETAIL, {
                        pluginHash,
                        sheetInfo: item,
                    }),
            });
        });
        musicHistory.forEach(item => {
            push({
                key: `field-history-${item.platform}-${item.id}`,
                kind: "SONG",
                title: item.title ?? "",
                sub: [item.artist, item.album].filter(Boolean).join(" · "),
                art: item.artwork,
                onPress: () =>
                    TrackPlayer.playWithReplacePlayList(item, [item]),
                onLongPress: () => TrackPlayer.addNext(item),
            });
        });
        return items;
    }, [musicHistory, navigate, online, playList]);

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

    const allItems: IGridItem[] = useMemo(() => {
        const items: IGridItem[] = [];
        songs.forEach(({ item }) => {
            items.push({
                key: `song-${item.platform}-${item.id}`,
                kind: "SONG",
                title: item.title ?? "",
                sub: [item.artist, item.album].filter(Boolean).join(" · "),
                art: item.artwork,
                onPress: () =>
                    TrackPlayer.playWithReplacePlayList(
                        item,
                        songs.map(it => it.item),
                    ),
                onLongPress: () => TrackPlayer.addNext(item),
            });
        });
        sheets.forEach(({ item, pluginHash }) => {
            items.push({
                key: `sheet-${item.platform}-${item.id}`,
                kind: "PLAYLIST",
                title: item.title ?? "",
                sub: item.worksNum ? `${item.worksNum} 首` : item.artist ?? "",
                art: item.coverImg || item.artwork,
                onPress: () =>
                    navigate(ROUTE_PATH.PLUGIN_SHEET_DETAIL, {
                        pluginHash,
                        sheetInfo: item,
                    }),
            });
        });
        artists.forEach(({ item, pluginHash }) => {
            items.push({
                key: `artist-${item.platform}-${item.id}`,
                kind: "ARTIST",
                title: item.name,
                sub: item.worksNum ? `${item.worksNum} 首作品` : item.platform,
                art: item.avatar,
                onPress: () =>
                    navigate(ROUTE_PATH.ARTIST_DETAIL, {
                        artistItem: item as any,
                        pluginHash,
                    }),
            });
        });
        albums.forEach(({ item }) => {
            items.push({
                key: `album-${item.platform}-${item.id}`,
                kind: "ALBUM",
                title: item.title,
                sub: [item.artist, item.date].filter(Boolean).join(" · "),
                art: item.artwork,
                onPress: () =>
                    navigate(ROUTE_PATH.ALBUM_DETAIL, {
                        albumItem: item as any,
                    } as any),
            });
        });
        if (filter === "music") {
            return items.filter(it => it.kind === "SONG");
        }
        if (filter === "sheet") {
            return items.filter(it => it.kind === "PLAYLIST");
        }
        if (filter === "artist") {
            return items.filter(it => it.kind === "ARTIST");
        }
        return items;
    }, [albums, artists, filter, navigate, sheets, songs]);

    const searching = pageStatus === PageStatus.SEARCHING;
    const hasResults = pageStatus === PageStatus.RESULT;

    return (
        <Screen>
            <View style={styles.top}>
                <View style={styles.topCopy}>
                    <Text style={styles.kicker}>SEARCH THE FIELD</Text>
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
                    style={({ pressed }) => pressed && PRESSED}>
                    <Text style={styles.cancel}>取消</Text>
                </Pressable>
            </View>

            <View style={styles.field}>
                <Icon name="magnifying-glass" size={16} color={O.accent2} />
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
                    placeholderTextColor={O.text3}
                    returnKeyType="search"
                    style={styles.input}
                    selectionColor={O.accent}
                />
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="搜索"
                    onPress={() => onSubmit()}
                    style={({ pressed }) => [
                        styles.searchBtn,
                        pressed && PRESSED,
                    ]}>
                    <Text style={styles.searchBtnText}>搜索</Text>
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

            {searching ? (
                <View style={styles.state}>
                    <Icon name="magnifying-glass" size={22} color={O.text3} />
                    <Text style={styles.stateText}>正在扫描场域…</Text>
                </View>
            ) : null}

            {!searching && !hasResults ? (
                <>
                    {discoveryItems.length ? (
                        <View style={styles.grid}>
                            {discoveryItems.map(item => (
                                <FieldCard key={item.key} item={item} />
                            ))}
                        </View>
                    ) : (
                        <View style={styles.state}>
                            <Icon
                                name="magnifying-glass"
                                size={22}
                                color={O.text3}
                            />
                            <Text style={styles.stateText}>
                                输入一位艺人、一张唱片，进入今晚的轨道
                            </Text>
                        </View>
                    )}
                    <Text style={styles.fieldHint}>
                        点一张进入轨道 · 长按加入队列
                    </Text>
                    <View style={styles.recentBlock}>
                        <SectionLabel>RECENT FIELD</SectionLabel>
                        <View style={styles.recentChips}>
                            {history.length ? (
                                history.slice(0, 4).map(item => (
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
                                        <Text style={styles.chipText}>
                                            {item}
                                        </Text>
                                    </Pressable>
                                ))
                            ) : (
                                <Text style={styles.hintText}>暂无记录</Text>
                            )}
                        </View>
                    </View>
                </>
            ) : null}

            {hasResults ? (
                <>
                    <View style={styles.resultHead}>
                        <SectionLabel>
                            {allItems.length} 个信号
                        </SectionLabel>
                        <Text style={styles.resultHint}>
                            点一张进入轨道 · 长按加入队列
                        </Text>
                    </View>
                    <View style={styles.grid}>
                        {allItems.slice(0, 12).map(item => (
                            <FieldCard key={item.key} item={item} />
                        ))}
                    </View>
                    {!allItems.length ? (
                        <View style={styles.state}>
                            <Icon
                                name="magnifying-glass"
                                size={22}
                                color={O.text3}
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
    top: {
        flexDirection: "row",
        alignItems: "center",
        paddingTop: 4,
        paddingBottom: 8,
    },
    topCopy: {
        flex: 1,
    },
    kicker: {
        color: O.accent2,
        fontSize: 6.5,
        fontWeight: "800",
        letterSpacing: 1.5,
    },
    title: {
        marginTop: 4,
        color: O.text,
        fontSize: 20,
        fontWeight: "700",
        letterSpacing: -0.6,
    },
    cancel: {
        color: O.text2,
        fontSize: 8,
        fontWeight: "600",
    },
    field: {
        height: 46,
        borderRadius: 15,
        borderWidth: 1,
        borderColor: O.lineStrong,
        backgroundColor: O.panelStrong,
        flexDirection: "row",
        alignItems: "center",
        paddingLeft: 14,
        paddingRight: 7,
        gap: 8,
    },
    input: {
        flex: 1,
        color: O.text,
        fontSize: 10.5,
        padding: 0,
    },
    searchBtn: {
        height: 28,
        paddingHorizontal: 12,
        borderRadius: 14,
        backgroundColor: O.accent,
        alignItems: "center",
        justifyContent: "center",
    },
    searchBtnText: {
        color: O.white,
        fontSize: 9,
        fontWeight: "700",
    },
    filters: {
        marginTop: 10,
        flexDirection: "row",
        gap: 6,
    },
    filter: {
        height: 27,
        paddingHorizontal: 12,
        borderRadius: 14,
        borderWidth: 1,
        borderColor: O.line,
        backgroundColor: O.panel,
        alignItems: "center",
        justifyContent: "center",
    },
    filterOn: {
        backgroundColor: O.accent,
        borderColor: O.accent,
    },
    filterText: {
        color: O.text3,
        fontSize: 8.5,
        fontWeight: "600",
    },
    filterTextOn: {
        color: O.white,
    },
    fieldHint: {
        marginTop: 10,
        textAlign: "center",
        color: O.text3,
        fontSize: 7,
    },
    recentBlock: {
        marginTop: 12,
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
    },
    recentChips: {
        flex: 1,
        flexDirection: "row",
        flexWrap: "wrap",
        justifyContent: "flex-end",
        gap: 5,
    },
    chip: {
        height: 28,
        paddingHorizontal: 11,
        borderRadius: 14,
        borderWidth: 1,
        borderColor: O.line,
        backgroundColor: O.panel,
        alignItems: "center",
        justifyContent: "center",
    },
    chipText: {
        color: O.text2,
        fontSize: 9,
    },
    hintText: {
        color: O.text3,
        fontSize: 9,
    },
    resultHead: {
        marginTop: 16,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
    },
    resultHint: {
        color: O.text3,
        fontSize: 7,
    },
    grid: {
        marginTop: 10,
        flexDirection: "row",
        flexWrap: "wrap",
        justifyContent: "space-between",
        rowGap: 12,
    },
    card: {
        width: "48%",
        padding: 8,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: O.line,
        backgroundColor: "rgba(255,255,255,0.035)",
    },
    cardArtWrap: {
        width: "100%",
        aspectRatio: 1,
        maxHeight: 176,
    },
    cardArt: {
        width: "100%",
        height: "100%",
    },
    kindLabel: {
        marginTop: 6,
        color: O.accent2,
        fontSize: 6,
        fontWeight: "800",
        letterSpacing: 0.8,
    },
    cardTitle: {
        marginTop: 2,
        color: O.text,
        fontSize: 10.5,
        fontWeight: "600",
    },
    cardSub: {
        marginTop: 2,
        color: O.text3,
        fontSize: 8,
    },
    state: {
        alignItems: "center",
        paddingVertical: 44,
        gap: 9,
    },
    stateText: {
        color: O.text3,
        fontSize: 9.5,
        textAlign: "center",
    },
});