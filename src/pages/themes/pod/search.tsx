import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    View,
} from "react-native";
import { useAtom, useAtomValue, useSetAtom } from "jotai";
import Icon from "@/components/base/icon";
import { RequestStateCode } from "@/constants/commonConst";
import { ROUTE_PATH, useNavigate } from "@/core/router";
import { addHistory, getHistory } from "@/pages/searchPage/common/historySearch";
import useSearch from "@/pages/searchPage/hooks/useSearch";
import {
    PageStatus,
    initSearchResults,
    pageStatusAtom,
    queryAtom,
    searchResultsAtom,
} from "@/pages/searchPage/store/atoms";
import { P, fmtTime } from "./theme";
import {
    InlineError,
    LibRow,
    PodPage,
    PRESSED,
    SegTabs,
    SkeletonRows,
    StateBlock,
    TrackRow,
} from "./components";
import { playInPodPlayer, podSearchRequestAtom } from "./deviceState";

const SUGGEST = ["周杰伦", "R&B", "SZA", "night", "晴天"];

type SearchTab = "music" | "album" | "artist";

export default function PodSearch() {
    const navigate = useNavigate();
    const search = useSearch();
    const [query, setQuery] = useAtom(queryAtom);
    const pageStatus = useAtomValue(pageStatusAtom);
    const results = useAtomValue(searchResultsAtom);
    const setPageStatus = useSetAtom(pageStatusAtom);
    const setResults = useSetAtom(searchResultsAtom);
    const [tab, setTab] = React.useState<SearchTab>("music");
    const [history, setHistory] = useState<string[]>([]);

    useEffect(() => {
        getHistory()
            .then(list => {
                if (Array.isArray(list)) {
                    setHistory(list.filter(Boolean).slice(0, 5));
                }
            })
            .catch(() => {});
    }, []);

    useEffect(() => {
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
    const albums = useMemo(
        () =>
            Object.entries(results.album).flatMap(([pluginHash, result]) =>
                ((result as any)?.data ?? []).map(
                    (item: IAlbum.IAlbumItemBase) => ({ item, pluginHash }),
                ),
            ),
        [results],
    );
    const artists = useMemo(
        () =>
            Object.entries(results.artist).flatMap(([pluginHash, result]) =>
                ((result as any)?.data ?? []).map(
                    (item: IArtist.IArtistItemBase) => ({ item, pluginHash }),
                ),
            ),
        [results],
    );

    const loading = pageStatus === PageStatus.SEARCHING;

    const hasError = useMemo(() => {
        const bucket = results[tab] as Record<string, any>;
        const entries = Object.values(bucket);
        return (
            entries.length > 0 &&
            entries.every(r => r?.state === RequestStateCode.ERROR)
        );
    }, [results, tab]);

    const onSubmit = useCallback(
        async (nextQuery = query) => {
            const q = nextQuery.trim();
            if (!q) {
                return;
            }
            setResults(initSearchResults);
            setPageStatus(PageStatus.SEARCHING);
            await Promise.all([
                search(q, 1, "music"),
                search(q, 1, "album"),
                search(q, 1, "artist"),
            ]);
            await addHistory(q);
            getHistory()
                .then(list => {
                    if (Array.isArray(list)) {
                        setHistory(list.filter(Boolean).slice(0, 5));
                    }
                })
                .catch(() => {});
        },
        [query, search, setPageStatus, setResults],
    );

    /* 播放器 MENU 的「歌手 / 专辑」入口：挂载时消费请求，填词并自动搜索 */
    const searchReq = useAtomValue(podSearchRequestAtom);
    const setSearchReq = useSetAtom(podSearchRequestAtom);
    const consumedReq = useRef<number | null>(null);
    useEffect(() => {
        if (!searchReq || consumedReq.current === searchReq.nonce) {
            return;
        }
        consumedReq.current = searchReq.nonce;
        setSearchReq(null);
        const q = searchReq.query.trim();
        if (!q) {
            return;
        }
        if (searchReq.tab) {
            setTab(searchReq.tab);
        }
        setQuery(q);
        onSubmit(q).catch(() => {});
    }, [searchReq, onSubmit, setQuery, setSearchReq]);

    const pickTry = (q: string) => {
        setQuery(q);
        onSubmit(q).catch(() => {});
    };

    const clearQuery = () => {
        setQuery("");
        setPageStatus(PageStatus.EDITING);
        setResults(initSearchResults);
    };

    const chips = history.length ? history : SUGGEST;
    const hasQuery = !!query.trim();

    return (
        <PodPage title="搜索" right="SEARCH" scroll={false}>
            <View style={styles.searchbox}>
                <Icon name="magnifying-glass" size={17} color={P.blue} />
                <TextInput
                    value={query}
                    onChangeText={text => {
                        setQuery(text);
                        if (!text) {
                            setPageStatus(PageStatus.EDITING);
                            setResults(initSearchResults);
                        }
                    }}
                    onSubmitEditing={() => onSubmit().catch(() => {})}
                    placeholder="搜索歌名、艺人、专辑"
                    placeholderTextColor="#6D747F"
                    returnKeyType="search"
                    selectionColor={P.blue}
                    underlineColorAndroid="transparent"
                    importantForAutofill="no"
                    style={styles.input}
                />
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="清空搜索"
                    onPress={clearQuery}
                    style={({ pressed }) => [
                        styles.sclear,
                        pressed && PRESSED,
                    ]}>
                    <Icon name="x-mark" size={15} color={P.ink2} />
                </Pressable>
            </View>
            <View style={styles.tryrow}>
                <Text style={styles.trylab}>
                    {history.length ? "最近" : "试试"}
                </Text>
                <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.tryScroll}
                    keyboardShouldPersistTaps="handled">
                    {chips.map(q => (
                        <Pressable
                            key={q}
                            accessibilityRole="button"
                            accessibilityLabel={`搜索 ${q}`}
                            onPress={() => pickTry(q)}
                            style={({ pressed }) => [
                                styles.chip,
                                pressed && PRESSED,
                            ]}>
                            <Text style={styles.chipText}>{q}</Text>
                        </Pressable>
                    ))}
                </ScrollView>
            </View>
            <SegTabs
                style={styles.tabs}
                value={tab}
                onChange={key => setTab(key as SearchTab)}
                tabs={[
                    {
                        key: "music",
                        label: loading ? "单曲 …" : `单曲 ${songs.length}`,
                    },
                    {
                        key: "album",
                        label: loading ? "专辑 …" : `专辑 ${albums.length}`,
                    },
                    {
                        key: "artist",
                        label: loading ? "歌手 …" : `歌手 ${artists.length}`,
                    },
                ]}
            />
            <ScrollView
                showsVerticalScrollIndicator={false}
                style={styles.flex1}
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={styles.results}>
                {loading ? (
                    <>
                        <Text style={styles.loadingNote}>正在搜索…</Text>
                        <SkeletonRows count={3} />
                    </>
                ) : null}
                {!loading && hasQuery && hasError ? (
                    <InlineError
                        text="搜索失败。检查网络后重试。"
                        actionLabel="重试"
                        onAction={() => onSubmit().catch(() => {})}
                    />
                ) : null}
                {!loading && !hasError && tab === "music" ? (
                    songs.length ? (
                        songs.map(({ item }, index) => (
                            <TrackRow
                                key={`${item.platform}-${item.id}-${index}`}
                                cover={item.artwork}
                                title={item.title ?? ""}
                                sub={[item.artist, item.album]
                                    .filter(Boolean)
                                    .join(" · ")}
                                dur={fmtTime(item.duration)}
                                onPress={() =>
                                    playInPodPlayer(
                                        item,
                                        songs.map(it => it.item),
                                    )
                                }
                            />
                        ))
                    ) : hasQuery ? (
                        <StateBlock
                            icon="magnifying-glass"
                            title="没有找到相关单曲"
                            desc="换个关键词试试，或清空搜索重新开始。"
                            actionLabel="清空关键词"
                            onAction={clearQuery}
                            style={styles.emptyBlock}
                        />
                    ) : (
                        <StateBlock
                            icon="magnifying-glass"
                            title="搜点什么？"
                            desc="输入歌名、艺人、专辑，或点上方「试试」"
                            style={styles.emptyBlock}
                        />
                    )
                ) : null}
                {!loading && !hasError && tab === "album" ? (
                    albums.length ? (
                        albums.map(({ item }, index) => (
                            <LibRow
                                key={`${item.platform}-${item.id}-${index}`}
                                cover={item.artwork}
                                title={item.title ?? "未知专辑"}
                                sub={`${item.artist ?? ""} · ${
                                    item.worksNum ?? 0
                                } 首`}
                                onPress={() =>
                                    navigate(ROUTE_PATH.ALBUM_DETAIL, {
                                        albumItem: item as any,
                                    } as any)
                                }
                            />
                        ))
                    ) : hasQuery ? (
                        <StateBlock
                            icon="album-outline"
                            title="没有找到相关专辑"
                            desc="换个关键词试试，或清空搜索重新开始。"
                            actionLabel="清空关键词"
                            onAction={clearQuery}
                            style={styles.emptyBlock}
                        />
                    ) : null
                ) : null}
                {!loading && !hasError && tab === "artist" ? (
                    artists.length ? (
                        artists.map(({ item, pluginHash }, index) => (
                            <LibRow
                                key={`${item.platform}-${item.id}-${index}`}
                                cover={item.avatar}
                                coverRadius={22}
                                title={item.name ?? "未知歌手"}
                                sub={`${item.worksNum ?? 0} 首 · ${
                                    item.platform ?? ""
                                }`}
                                onPress={() =>
                                    navigate(ROUTE_PATH.ARTIST_DETAIL, {
                                        artistItem: item as any,
                                        pluginHash,
                                    })
                                }
                            />
                        ))
                    ) : hasQuery ? (
                        <StateBlock
                            icon="t-shirt-outline"
                            title="没有找到相关歌手"
                            desc="换个关键词试试，或清空搜索重新开始。"
                            actionLabel="清空关键词"
                            onAction={clearQuery}
                            style={styles.emptyBlock}
                        />
                    ) : null
                ) : null}
            </ScrollView>
        </PodPage>
    );
}

const styles = StyleSheet.create({
    flex1: { flex: 1, minHeight: 0 },
    searchbox: {
        marginHorizontal: 20,
        marginTop: 14,
        height: 48,
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
        paddingLeft: 14,
        paddingRight: 8,
        borderRadius: 14,
        backgroundColor: "rgba(255,255,255,0.82)",
        borderWidth: 1,
        borderColor: "rgba(86,78,64,0.13)",
    },
    input: {
        flex: 1,
        minWidth: 0,
        height: 46,
        fontSize: 15,
        fontWeight: "500",
        color: P.ink,
        padding: 0,
        margin: 0,
        backgroundColor: "transparent",
    },
    sclear: {
        width: 40,
        height: 40,
        borderRadius: 20,
        alignItems: "center",
        justifyContent: "center",
    },
    tryrow: {
        flexDirection: "row",
        alignItems: "center",
        paddingTop: 12,
        paddingLeft: 20,
    },
    trylab: {
        fontSize: 11,
        fontWeight: "700",
        color: P.ink2,
        marginRight: 8,
    },
    tryScroll: {
        gap: 8,
        paddingRight: 20,
    },
    chip: {
        height: 32,
        paddingHorizontal: 12,
        borderRadius: 999,
        backgroundColor: "rgba(255,255,255,0.72)",
        borderWidth: 1,
        borderColor: "rgba(86,78,64,0.12)",
        alignItems: "center",
        justifyContent: "center",
    },
    chipText: {
        fontSize: 12,
        fontWeight: "600",
        color: P.ink2,
    },
    tabs: { marginTop: 12 },
    results: { paddingBottom: 20 },
    loadingNote: {
        paddingHorizontal: 20,
        paddingTop: 14,
        paddingBottom: 2,
        fontSize: 11.5,
        fontWeight: "500",
        color: P.ink2,
    },
    emptyBlock: { marginTop: 16 },
});