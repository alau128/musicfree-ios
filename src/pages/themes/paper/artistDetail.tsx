import React, { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useNavigation } from "@react-navigation/native";
import { FlashList } from "@shopify/flash-list";
import { useAtomValue, useSetAtom } from "jotai";
import StatusBar from "@/components/base/statusBar";
import Icon from "@/components/base/icon";
import { RequestStateCode } from "@/constants/commonConst";
import { ROUTE_PATH, useParams } from "@/core/router";
import TrackPlayer, { useCurrentMusic } from "@/core/trackPlayer";
import useQueryArtist from "@/pages/artistDetail/hooks/useQuery";
import {
    initQueryResult,
    queryResultAtom,
} from "@/pages/artistDetail/store/atoms";
import {
    Cover,
    PRESSED,
    R,
    TopBar,
    Vinyl,
    formatDuration,
} from "./components";

const SIDE_SIZE = 15;

type ArtistTab = "music" | "album";

function SideHead({ side, text }: { side: string; text: string }) {
    return (
        <View style={styles.sideHead}>
            <Text style={styles.sideNo}>{side}</Text>
            <Text style={styles.sideTitle}>{text}</Text>
        </View>
    );
}

export default function PaperArtistDetail() {
    const { artistItem, pluginHash } = useParams<"artist-detail">();
    const navigation = useNavigation<any>();
    const insets = useSafeAreaInsets();
    const current = useCurrentMusic();
    const queryResult = useAtomValue(queryResultAtom);
    const setQueryResult = useSetAtom(queryResultAtom);
    const queryArtist = useQueryArtist(pluginHash);
    const [tab, setTab] = useState<ArtistTab>("music");

    const musicList = queryResult.music.data ?? [];
    const albumList = queryResult.album.data ?? [];
    const list: any[] = tab === "music" ? musicList : albumList;
    const state = queryResult[tab].state;
    const loading =
        state === RequestStateCode.PENDING_FIRST_PAGE ||
        state === RequestStateCode.PENDING_REST_PAGE;

    useEffect(() => {
        if (!queryResult[tab].state) {
            queryArtist(artistItem, 1, tab);
        }
        // 只在切换页签时拉取；queryArtist 内部已做状态去重
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [tab]);

    useEffect(() => {
        return () => setQueryResult(initQueryResult);
    }, [setQueryResult]);

    const loadMore = () => {
        if (
            state === RequestStateCode.IDLE ||
            state === RequestStateCode.PARTLY_DONE
        ) {
            queryArtist(artistItem, undefined, tab);
        }
    };

    const playAll = () => {
        if (musicList.length) {
            TrackPlayer.playWithReplacePlayList(
                musicList[0],
                musicList,
            );
        }
    };

    const header = (
        <View>
            <TopBar
                kicker="AL RECORDS · ARTIST FILE"
                title="歌手档案"
                right="ARTIST"
                onBack={() => navigation.goBack()}
            />

            <View style={styles.hero}>
                <View style={styles.pullout}>
                    <View style={styles.vinylBehind}>
                        <Vinyl size={92} />
                    </View>
                    <Cover
                        uri={artistItem?.avatar}
                        size={92}
                        radius={1}
                        style={styles.avatar}
                    />
                </View>
                <View style={styles.heroCopy}>
                    <Text style={styles.heroKind}>
                        ARTIST · {artistItem?.platform || "AL RECORDS"}
                    </Text>
                    <Text numberOfLines={2} style={styles.heroName}>
                        {artistItem?.name || "未知歌手"}
                    </Text>
                    <Text style={styles.heroSub}>
                        {artistItem?.worksNum
                            ? `${artistItem.worksNum} 首作品`
                            : "在店档案"}
                        {artistItem?.fans
                            ? ` · ${artistItem.fans} 位听众`
                            : ""}
                    </Text>
                    <View style={styles.tags}>
                        <Text style={styles.tag}>
                            {artistItem?.platform?.toUpperCase() ||
                                "LOCAL"}
                        </Text>
                        <Text style={styles.tag}>ARTIST FILE</Text>
                    </View>
                </View>
            </View>

            {artistItem?.description ? (
                <View style={styles.bio}>
                    <Text style={styles.bioTitle}>档案摘录</Text>
                    <Text numberOfLines={4} style={styles.bioText}>
                        {artistItem.description}
                    </Text>
                </View>
            ) : null}

            <View style={styles.actions}>
                {tab === "music" ? (
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="播放全部"
                        onPress={playAll}
                        style={({ pressed }) => [
                            styles.play,
                            pressed && PRESSED,
                        ]}>
                        <Icon name="play" size={11} color={R.cream} />
                        <Text style={styles.playText}>播放全部</Text>
                    </Pressable>
                ) : null}
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="批量编辑"
                    onPress={() =>
                        navigation.navigate(ROUTE_PATH.MUSIC_LIST_EDITOR, {
                            musicList,
                            musicSheet: {
                                title: artistItem?.name || "歌手作品",
                            },
                        })
                    }
                    style={({ pressed }) => [
                        styles.edit,
                        pressed && PRESSED,
                    ]}>
                    <Text style={styles.editText}>批量编辑</Text>
                </Pressable>
            </View>

            <View style={styles.tabs}>
                {(
                    [
                        { key: "music", label: "单曲", count: musicList.length },
                        { key: "album", label: "专辑", count: albumList.length },
                    ] as const
                ).map(item => {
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
                            <Text
                                style={[
                                    styles.tabCount,
                                    active && styles.tabTextOn,
                                ]}>
                                {item.count}
                            </Text>
                        </Pressable>
                    );
                })}
            </View>

            <SideHead
                side={tab === "music" ? "A" : "档"}
                text={
                    tab === "music"
                        ? `A 面 · 01–${Math.min(
                            SIDE_SIZE,
                            musicList.length,
                        )}`
                        : `专辑档案 · ${albumList.length} 张`
                }
            />
            {loading && !list.length ? (
                <Text style={styles.loading}>正在翻档案…</Text>
            ) : null}
        </View>
    );

    return (
        <View style={[styles.root, { paddingTop: insets.top }]}>
            <StatusBar
                barStyle="dark-content"
                backgroundColor={R.paper}
            />
            <FlashList
                data={list}
                keyExtractor={(item: any, index: number) =>
                    `${item.platform}-${item.id}-${index}`
                }
                estimatedItemSize={40}
                onEndReached={loadMore}
                onEndReachedThreshold={0.4}
                ListHeaderComponent={header}
                renderItem={({ item, index }) => {
                    if (tab === "album") {
                        const album = item as IAlbum.IAlbumItemBase;
                        return (
                            <Pressable
                                accessibilityRole="button"
                                accessibilityLabel={album.title}
                                onPress={() =>
                                    navigation.navigate(
                                        ROUTE_PATH.ALBUM_DETAIL,
                                        { albumItem: album } as any,
                                    )
                                }
                                style={({ pressed }) => [
                                    styles.albumRow,
                                    pressed && PRESSED,
                                ]}>
                                <Cover
                                    uri={album.artwork}
                                    size={42}
                                    radius={1}
                                />
                                <View style={styles.trackCopy}>
                                    <Text
                                        numberOfLines={1}
                                        style={styles.trackTitle}>
                                        {album.title}
                                    </Text>
                                    <Text
                                        numberOfLines={1}
                                        style={styles.trackSub}>
                                        {album.artist || "未知歌手"}
                                        {album.date
                                            ? ` · ${album.date}`
                                            : ""}
                                    </Text>
                                </View>
                                <Text style={styles.chevron}>›</Text>
                            </Pressable>
                        );
                    }
                    const music = item as IMusic.IMusicItem;
                    const sideB = index >= SIDE_SIZE;
                    const active =
                        current?.platform === music.platform &&
                        current?.id === music.id;
                    return (
                        <View>
                            {index === SIDE_SIZE ? (
                                <SideHead
                                    side="B"
                                    text={`B 面 · 还有 ${
                                        musicList.length - SIDE_SIZE
                                    } 首`}
                                />
                            ) : null}
                            <Pressable
                                accessibilityRole="button"
                                accessibilityLabel={music.title}
                                onPress={() =>
                                    TrackPlayer.playWithReplacePlayList(
                                        music,
                                        musicList,
                                    )
                                }
                                style={({ pressed }) => [
                                    styles.track,
                                    pressed && PRESSED,
                                ]}>
                                <Text style={styles.trackNo}>
                                    {sideB ? "B" : "A"}
                                    {sideB
                                        ? index - SIDE_SIZE + 1
                                        : index + 1}
                                </Text>
                                <Cover
                                    uri={music.artwork}
                                    size={28}
                                    radius={1}
                                />
                                <View style={styles.trackCopy}>
                                    <Text
                                        numberOfLines={1}
                                        style={[
                                            styles.trackTitle,
                                            active &&
                                                styles.trackTitleOn,
                                        ]}>
                                        {music.title}
                                    </Text>
                                    <Text
                                        numberOfLines={1}
                                        style={styles.trackSub}>
                                        {music.artist}
                                    </Text>
                                </View>
                                <Text style={styles.trackDur}>
                                    {formatDuration(music.duration)}
                                </Text>
                            </Pressable>
                        </View>
                    );
                }}
                ListEmptyComponent={
                    !loading ? (
                        <View style={styles.empty}>
                            <Text style={styles.emptyTitle}>
                                {tab === "music"
                                    ? "档案里还没有单曲"
                                    : "档案里还没有专辑"}
                            </Text>
                            {state === RequestStateCode.ERROR ? (
                                <Pressable
                                    accessibilityRole="button"
                                    accessibilityLabel="重新翻档案"
                                    onPress={() =>
                                        queryArtist(
                                            artistItem,
                                            1,
                                            tab,
                                        )
                                    }
                                    style={({ pressed }) => [
                                        styles.retry,
                                        pressed && PRESSED,
                                    ]}>
                                    <Text style={styles.retryText}>
                                        重新翻档案
                                    </Text>
                                </Pressable>
                            ) : null}
                        </View>
                    ) : null
                }
                ListFooterComponent={
                    <View style={styles.footer}>
                        {loading && list.length ? (
                            <Text style={styles.loading}>
                                正在翻档案…
                            </Text>
                        ) : null}
                        {state === RequestStateCode.ERROR ? (
                            <Pressable
                                accessibilityRole="button"
                                accessibilityLabel="重新翻档案"
                                onPress={loadMore}
                                style={({ pressed }) => [
                                    styles.retry,
                                    pressed && PRESSED,
                                ]}>
                                <Text style={styles.retryText}>
                                    重新翻档案
                                </Text>
                            </Pressable>
                        ) : null}
                        <View style={styles.note}>
                            <Text style={styles.noteTitle}>店员留话</Text>
                            <Text style={styles.noteText}>
                                这位艺人的档案按 A/B 面归档，点一首就能直接落针。
                            </Text>
                            <Text style={styles.noteSign}>
                                — 店员 AL
                            </Text>
                        </View>
                        <View style={styles.stub}>
                            <Text style={styles.stubAdmit}>
                                ADMIT ONE
                            </Text>
                            <View style={styles.stubCopy}>
                                <Text style={styles.stubTitle}>
                                    {artistItem?.name || "未知歌手"} · FILE
                                </Text>
                                <Text style={styles.stubSub}>
                                    {musicList.length} 首单曲 ·{" "}
                                    {albumList.length} 张专辑 · AL RECORDS
                                </Text>
                            </View>
                        </View>
                        <Pressable
                            accessibilityRole="button"
                            accessibilityLabel="合上档案"
                            onPress={() => navigation.goBack()}
                            style={({ pressed }) => [
                                styles.close,
                                pressed && PRESSED,
                            ]}>
                            <Text style={styles.closeText}>
                                合上档案
                            </Text>
                        </Pressable>
                    </View>
                }
                showsVerticalScrollIndicator={false}
                contentContainerStyle={styles.listContent}
            />
        </View>
    );
}

const styles = StyleSheet.create({
    root: { flex: 1, backgroundColor: R.paper },
    listContent: { paddingHorizontal: 18, paddingBottom: 80 },
    hero: {
        flexDirection: "row",
        gap: 12,
        padding: 10,
        borderWidth: 1,
        borderColor: R.lineStrong,
        backgroundColor: R.raised,
    },
    pullout: { width: 92, height: 92, position: "relative" },
    vinylBehind: {
        position: "absolute",
        left: 14,
        top: -6,
        opacity: 0.9,
    },
    avatar: {
        position: "absolute",
        left: 0,
        top: 0,
        width: 92,
        height: 92,
    },
    heroCopy: { flex: 1, minWidth: 0, justifyContent: "center" },
    heroKind: {
        color: R.orange,
        fontSize: 6,
        fontWeight: "800",
        letterSpacing: 0.8,
    },
    heroName: {
        marginTop: 4,
        color: R.ink,
        fontFamily: "NotoSerifSC",
        fontSize: 19,
        fontWeight: "700",
        letterSpacing: -0.3,
    },
    heroSub: {
        marginTop: 4,
        color: R.text2,
        fontSize: 7.5,
    },
    tags: { marginTop: 6, flexDirection: "row", gap: 4 },
    tag: {
        paddingHorizontal: 5,
        paddingVertical: 2,
        borderWidth: 1,
        borderColor: R.line,
        color: R.text3,
        fontSize: 5.5,
        letterSpacing: 0.4,
    },
    bio: {
        marginTop: 8,
        padding: 9,
        borderWidth: 1,
        borderColor: R.line,
        backgroundColor: R.surface,
    },
    bioTitle: {
        color: R.orange,
        fontSize: 6,
        fontWeight: "800",
        letterSpacing: 1,
    },
    bioText: {
        marginTop: 4,
        color: R.text2,
        fontFamily: "NotoSerifSC",
        fontSize: 9,
        lineHeight: 14,
    },
    actions: {
        marginTop: 8,
        flexDirection: "row",
        gap: 8,
    },
    play: {
        flex: 1,
        minHeight: 30,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 6,
        backgroundColor: R.orange,
    },
    playText: {
        color: R.cream,
        fontFamily: "NotoSerifSC",
        fontSize: 9,
        fontWeight: "700",
    },
    edit: {
        flex: 1,
        minHeight: 30,
        alignItems: "center",
        justifyContent: "center",
        borderWidth: 1,
        borderColor: R.lineStrong,
        backgroundColor: R.surface,
    },
    editText: {
        color: R.ink,
        fontFamily: "NotoSerifSC",
        fontSize: 9,
        fontWeight: "700",
    },
    tabs: {
        marginTop: 10,
        flexDirection: "row",
        gap: 6,
    },
    tab: {
        flex: 1,
        height: 30,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 5,
        borderWidth: 1,
        borderColor: R.line,
        backgroundColor: R.surface,
    },
    tabOn: {
        backgroundColor: R.ink,
        borderColor: R.ink,
    },
    tabText: {
        color: R.text2,
        fontSize: 8.5,
        fontWeight: "600",
    },
    tabCount: {
        color: R.text3,
        fontSize: 6.5,
        fontFamily: "monospace",
    },
    tabTextOn: { color: R.cream },
    sideHead: {
        marginTop: 14,
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
        borderBottomWidth: 1,
        borderBottomColor: R.lineStrong,
        paddingBottom: 4,
    },
    sideNo: {
        color: R.orange,
        fontFamily: "NotoSerifSC",
        fontSize: 15,
        fontWeight: "700",
    },
    sideTitle: {
        color: R.text2,
        fontSize: 7.5,
        fontWeight: "600",
    },
    track: {
        minHeight: 34,
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
        borderBottomWidth: StyleSheet.hairlineWidth,
        borderBottomColor: R.line,
    },
    albumRow: {
        minHeight: 52,
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
        borderBottomWidth: StyleSheet.hairlineWidth,
        borderBottomColor: R.line,
    },
    trackNo: {
        width: 24,
        color: R.text3,
        fontSize: 6.5,
        fontFamily: "monospace",
    },
    trackCopy: { flex: 1, minWidth: 0 },
    trackTitle: { color: R.ink, fontSize: 9 },
    trackTitleOn: { color: R.orange },
    trackSub: { marginTop: 1, color: R.text3, fontSize: 7 },
    trackDur: {
        color: R.text3,
        fontSize: 7,
        fontFamily: "monospace",
    },
    chevron: { color: R.text3, fontSize: 16 },
    loading: {
        paddingVertical: 10,
        color: R.text3,
        fontSize: 8,
        textAlign: "center",
        letterSpacing: 0.6,
    },
    empty: { paddingVertical: 30, alignItems: "center" },
    emptyTitle: {
        color: R.text3,
        fontFamily: "NotoSerifSC",
        fontSize: 12,
    },
    retry: {
        marginTop: 10,
        paddingVertical: 9,
        paddingHorizontal: 16,
        borderWidth: 1,
        borderColor: R.lineStrong,
        backgroundColor: R.raised,
    },
    retryText: {
        color: R.orange,
        fontSize: 8,
        fontWeight: "700",
        letterSpacing: 0.6,
    },
    footer: { marginTop: 14 },
    note: {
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
    noteSign: {
        marginTop: 4,
        color: R.text3,
        fontSize: 7,
        textAlign: "right",
    },
    stub: {
        marginTop: 10,
        flexDirection: "row",
        borderWidth: 1,
        borderStyle: "dashed",
        borderColor: R.lineStrong,
        backgroundColor: R.surface,
    },
    stubAdmit: {
        width: 34,
        color: R.orange,
        fontSize: 5.5,
        fontWeight: "800",
        textAlign: "center",
        textAlignVertical: "center",
        borderRightWidth: 1,
        borderRightColor: R.lineStrong,
    },
    stubCopy: { flex: 1, padding: 8 },
    stubTitle: { color: R.ink, fontSize: 8, fontWeight: "700" },
    stubSub: { marginTop: 2, color: R.text3, fontSize: 6.5 },
    close: {
        marginTop: 10,
        alignSelf: "center",
        paddingHorizontal: 20,
        paddingVertical: 9,
        borderWidth: 1,
        borderColor: R.lineStrong,
        backgroundColor: R.raised,
    },
    closeText: {
        color: R.ink,
        fontFamily: "NotoSerifSC",
        fontSize: 9,
        fontWeight: "700",
    },
});