import React, { useEffect, useMemo } from "react";
import {
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    View,
} from "react-native";
import LinearGradient from "react-native-linear-gradient";
import { useAtom, useAtomValue, useSetAtom } from "jotai";
import { useNavigation } from "@react-navigation/native";
import DeviceInfo from "react-native-device-info";
import Icon from "@/components/base/icon";
import { ROUTE_PATH, useNavigate } from "@/core/router";
import TrackPlayer from "@/core/trackPlayer";
import { addHistory } from "@/pages/searchPage/common/historySearch";
import useSearch from "@/pages/searchPage/hooks/useSearch";
import {
    PageStatus,
    initSearchResults,
    pageStatusAtom,
    queryAtom,
    searchResultsAtom,
} from "@/pages/searchPage/store/atoms";
import { D, NARROW_FONT, fmtTime } from "./theme";
import {
    Key,
    LibRow,
    PRESSED,
    Screen,
    SegTabs,
    SubTop,
    TrackRow,
} from "./components";

const HOT = ["周杰伦", "R&B", "SZA", "night", "晴天"];

type SearchTab = "music" | "album" | "artist";

export default function DiscSearch() {
    const navigation = useNavigation<any>();
    const navigate = useNavigate();
    const search = useSearch();
    const [query, setQuery] = useAtom(queryAtom);
    const pageStatus = useAtomValue(pageStatusAtom);
    const results = useAtomValue(searchResultsAtom);
    const setPageStatus = useSetAtom(pageStatusAtom);
    const setResults = useSetAtom(searchResultsAtom);
    const [tab, setTab] = React.useState<SearchTab>("music");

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

    const onSubmit = async (nextQuery = query) => {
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
    };

    const pickHot = (q: string) => {
        setQuery(q);
        onSubmit(q);
    };

    const loading = pageStatus === PageStatus.SEARCHING;

    return (
        <Screen contentStyle={styles.page} header={
            <SubTop
                backLabel="◀ 碟架"
                onBack={() => navigation.goBack()}
                title="搜索碟"
                sub="SEARCH · 单曲 · 专辑 · 歌手"
                rightTop={DeviceInfo.getVersion()}
                rightEm="SEARCH"
            />
        }>
            <View style={styles.box}>
                <LinearGradient
                    colors={[D.lcdBg0, D.lcdBg1]}
                    style={StyleSheet.absoluteFill}
                />
                <Icon
                    name="magnifying-glass"
                    size={16}
                    color={D.aqua}
                />
                <TextInput
                    value={query}
                    onChangeText={text => {
                        setQuery(text);
                        if (!text) {
                            setPageStatus(PageStatus.EDITING);
                            setResults(initSearchResults);
                        }
                    }}
                    onSubmitEditing={() => onSubmit()}
                    placeholder="搜索歌名、艺人、专辑"
                    placeholderTextColor="rgba(143,232,255,0.42)"
                    returnKeyType="search"
                    selectionColor={D.aqua}
                    style={styles.input}
                />
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="清空搜索"
                    onPress={() => {
                        setQuery("");
                        setPageStatus(PageStatus.EDITING);
                        setResults(initSearchResults);
                    }}
                    style={({ pressed }) => [
                        styles.xbtn,
                        pressed && PRESSED,
                    ]}>
                    <Icon name="x-mark" size={14} color={D.aqua} />
                </Pressable>
            </View>
            <View style={styles.hotrow}>
                {HOT.map(q => (
                    <Pressable
                        key={q}
                        accessibilityRole="button"
                        accessibilityLabel={`搜索 ${q}`}
                        onPress={() => pickHot(q)}
                        style={({ pressed }) => [
                            styles.hot,
                            pressed && PRESSED,
                        ]}>
                        <Text style={styles.hotText}>{q}</Text>
                    </Pressable>
                ))}
                <Key
                    tone="dark"
                    label="搜索"
                    onPress={() => onSubmit()}
                    style={styles.goBtn}
                    textStyle={styles.goText}
                />
            </View>
            <SegTabs
                style={styles.tabs}
                value={tab}
                onChange={key => setTab(key as SearchTab)}
                tabs={[
                    { key: "music", label: `单曲 ${songs.length}` },
                    { key: "album", label: `专辑 ${albums.length}` },
                    { key: "artist", label: `歌手 ${artists.length}` },
                ]}
            />
            <ScrollView
                showsVerticalScrollIndicator={false}
                style={styles.flex1}
                contentContainerStyle={styles.results}>
                {loading ? (
                    <Text style={styles.hint}>正在搜索…</Text>
                ) : null}
                {!loading && tab === "music" ? (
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
                                    TrackPlayer.playWithReplacePlayList(
                                        item,
                                        songs.map(it => it.item),
                                    )
                                }
                            />
                        ))
                    ) : (
                        <Text style={styles.hint}>
                            {query.trim()
                                ? "没有找到相关单曲，换个关键词试试"
                                : "输入歌名、艺人、专辑，或点上方热门词"}
                        </Text>
                    )
                ) : null}
                {!loading && tab === "album" ? (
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
                    ) : (
                        <Text style={styles.hint}>
                            {query.trim()
                                ? "没有找到相关专辑"
                                : "输入专辑名或点上方热门词"}
                        </Text>
                    )
                ) : null}
                {!loading && tab === "artist" ? (
                    artists.length ? (
                        artists.map(({ item, pluginHash }, index) => (
                            <LibRow
                                key={`${item.platform}-${item.id}-${index}`}
                                cover={item.avatar}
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
                    ) : (
                        <Text style={styles.hint}>
                            {query.trim()
                                ? "没有找到相关歌手"
                                : "输入歌手名或点上方热门词"}
                        </Text>
                    )
                ) : null}
            </ScrollView>
        </Screen>
    );
}

const styles = StyleSheet.create({
    page: { paddingBottom: 24 },
    flex1: { flex: 1, minHeight: 0 },
    box: {
        flexDirection: "row",
        alignItems: "center",
        marginHorizontal: 16,
        marginTop: 14,
        height: 46,
        borderRadius: 9,
        paddingHorizontal: 12,
        overflow: "hidden",
        borderWidth: 1,
        borderColor: "rgba(127,230,255,0.3)",
    },
    input: {
        flex: 1,
        minWidth: 0,
        height: "100%",
        marginLeft: 8,
        color: D.lcdBright,
        fontSize: 15,
    },
    xbtn: {
        width: 30,
        height: 30,
        borderRadius: 15,
        alignItems: "center",
        justifyContent: "center",
    },
    hotrow: {
        flexDirection: "row",
        flexWrap: "wrap",
        alignItems: "center",
        paddingHorizontal: 16,
        paddingTop: 10,
        gap: 7,
    },
    hot: {
        paddingHorizontal: 11,
        paddingVertical: 5,
        borderRadius: 999,
        backgroundColor: "rgba(255,255,255,0.45)",
        borderWidth: 1,
        borderColor: "rgba(255,255,255,0.8)",
    },
    hotText: {
        fontSize: 11,
        fontWeight: "600",
        color: D.ink,
    },
    goBtn: {
        height: 28,
        marginLeft: 2,
    },
    goText: {
        fontFamily: NARROW_FONT,
        fontSize: 10,
        fontWeight: "700",
        letterSpacing: 1,
        paddingHorizontal: 10,
    },
    tabs: { marginTop: 12 },
    results: { paddingBottom: 60 },
    hint: {
        textAlign: "center",
        paddingHorizontal: 24,
        paddingVertical: 34,
        fontSize: 12,
        color: D.ink2,
        lineHeight: 20,
    },
});