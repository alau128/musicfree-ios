import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useNavigation } from "@react-navigation/native";
import { FlashList } from "@shopify/flash-list";
import StatusBar from "@/components/base/statusBar";
import Icon from "@/components/base/icon";
import { showPanel } from "@/components/panels/usePanel";
import { RequestStateCode } from "@/constants/commonConst";
import { useParams } from "@/core/router";
import { useSheetItem } from "@/core/musicSheet";
import {
    isNeteaseDailySheetId,
    isNeteaseSheetId,
} from "@/core/netease/cloud";
import TrackPlayer, { useCurrentMusic } from "@/core/trackPlayer";
import { useSheetNote } from "@/pages/themes/cupertino/useSheetNote";
import usePluginSheetMusicList from "@/pages/pluginSheetDetail/hooks/usePluginSheetMusicList";
import {
    Cover,
    PRESSED,
    R,
    Vinyl,
    formatDuration,
} from "./components";

const SIDE_SIZE = 15;

export default function PaperSheetDetail() {
    const { id = "favorite" } = useParams<"local-sheet-detail">();
    const sheet = useSheetItem(id);
    const { note } = useSheetNote(sheet);

    return (
        <PaperSheetView
            sheet={sheet}
            musicList={sheet.musicList ?? []}
            note={note}
        />
    );
}

export function PaperPluginSheetDetail() {
    const { sheetInfo } = useParams<"plugin-sheet-detail">();
    const [requestState, sheet, musicList, loadSheet] =
        usePluginSheetMusicList(
            (sheetInfo as IMusic.IMusicSheetItem) ?? null,
        );

    return (
        <PaperSheetView
            sheet={sheet}
            musicList={musicList}
            note=""
            requestState={requestState}
            onLoad={loadSheet}
        />
    );
}

function PaperSheetView({
    sheet,
    musicList,
    note,
    requestState,
    onLoad,
}: {
    sheet: IMusic.IMusicSheetItem | null;
    musicList: IMusic.IMusicItem[];
    note: string;
    requestState?: RequestStateCode;
    onLoad?: () => void;
}) {
    const insets = useSafeAreaInsets();
    const navigation = useNavigation<any>();
    const current = useCurrentMusic();

    const cover =
        sheet?.coverImg || sheet?.artwork || musicList[0]?.artwork;
    const isNetease = isNeteaseSheetId(sheet?.id);
    const isNeteaseDaily = isNeteaseDailySheetId(sheet?.id);
    const loading =
        requestState === RequestStateCode.PENDING_FIRST_PAGE ||
        requestState === RequestStateCode.PENDING_REST_PAGE;
    const cloudLoading = !!sheet?.$cloudLoading;
    const cloudError = String(sheet?.$cloudError || "");
    const cloudStale = !!sheet?.$cloudStale;
    const total = musicList.reduce(
        (acc, item) => acc + (item.duration ?? 0),
        0,
    );

    const header = (
        <View>
            <View style={styles.top}>
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="合上唱片"
                    onPress={() => navigation.goBack()}
                    style={({ pressed }) => [
                        styles.round,
                        pressed && PRESSED,
                    ]}>
                    <Icon name="arrow-left" size={14} color={R.ink} />
                </Pressable>
                <View style={styles.topCopy}>
                    <Text style={styles.topKicker}>
                        AL RECORDS · PULLED OUT
                    </Text>
                    <Text style={styles.topTitle}>唱片详情</Text>
                </View>
                <Text style={styles.topRight}>
                    {isNetease ? "WY" : "AL"}-
                    {`${sheet?.id ?? ""}`.slice(-3).toUpperCase()}
                </Text>
            </View>

            <View style={styles.record}>
                <View style={styles.pullout}>
                    <View style={styles.vinylBehind}>
                        <Vinyl size={150} />
                    </View>
                    <Cover
                        uri={cover}
                        size={150}
                        radius={1}
                        style={styles.cover}
                    />
                </View>
                <View style={styles.recordMeta}>
                    <Text style={styles.recordKind}>
                        歌单 ·{" "}
                        {isNetease
                            ? isNeteaseDaily
                                ? "网易云每日推荐"
                                : "网易云歌单"
                            : sheet?.platform || "本机"}{" "}
                        · 33⅓ RPM
                    </Text>
                    <Text numberOfLines={2} style={styles.recordTitle}>
                        {sheet?.title || "未命名歌单"}
                    </Text>
                    <Text style={styles.recordArtist}>
                        {musicList.length} 首 · {formatDuration(total)}
                    </Text>
                    <View style={styles.tags}>
                        <Text style={styles.tag}>SIDE A/B</Text>
                        <Text style={styles.tag}>12 INCH</Text>
                        <Text style={styles.tag}>
                            {isNetease ? "NETEASE" : "LOCAL"}
                        </Text>
                    </View>
                </View>
            </View>

            <View style={styles.actions}>
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="播放这张"
                    onPress={() => {
                        if (musicList.length) {
                            TrackPlayer.playWithReplacePlayList(
                                musicList[0],
                                musicList,
                            );
                        }
                    }}
                    style={({ pressed }) => [
                        styles.play,
                        pressed && PRESSED,
                    ]}>
                    <Icon name="play" size={11} color={R.cream} />
                    <Text style={styles.playText}>播放这张</Text>
                </Pressable>
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="加入歌单"
                    onPress={() =>
                        showPanel("AddToMusicSheet", {
                            musicItem: musicList,
                            newSheetDefaultName: sheet?.title,
                        })
                    }
                    style={({ pressed }) => [
                        styles.add,
                        pressed && PRESSED,
                    ]}>
                    <Text style={styles.addText}>加入歌单</Text>
                </Pressable>
            </View>

            <View style={styles.sideHeader}>
                <Text style={styles.sideNo}>A</Text>
                <Text style={styles.sideTitle}>
                    A 面 · 01–{Math.min(SIDE_SIZE, musicList.length)}
                </Text>
            </View>
            {!musicList.length && (loading || cloudLoading || cloudError) ? (
                loading || cloudLoading ? (
                    <Text style={styles.loadingText}>正在翻箱…</Text>
                ) : (
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="重新从网易云同步歌单"
                        onPress={() => sheet?.$cloudReload?.()}
                        style={({ pressed }) => [
                            styles.retry,
                            pressed && PRESSED,
                        ]}>
                        <Text style={styles.retryText}>
                            {`同步失败：${cloudError} · 点击重试`}
                        </Text>
                    </Pressable>
                )
            ) : null}
            {cloudStale && cloudError ? (
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="刷新网易云歌单缓存"
                    onPress={() => sheet?.$cloudReload?.()}
                    style={({ pressed }) => pressed && PRESSED}>
                    <Text style={styles.loadingText}>
                        {`离线缓存 · 点此刷新（${cloudError}）`}
                    </Text>
                </Pressable>
            ) : null}
        </View>
    );

    return (
        <View style={[styles.root, { paddingTop: insets.top }]}>
            <StatusBar barStyle="dark-content" backgroundColor={R.paper} />
            <FlashList
                data={musicList}
                keyExtractor={(item, index) =>
                    `${item.platform}-${item.id}-${index}`
                }
                estimatedItemSize={34}
                onEndReached={() => onLoad?.()}
                onEndReachedThreshold={0.4}
                ListHeaderComponent={header}
                renderItem={({ item, index }) => {
                    const sideB = index >= SIDE_SIZE;
                    const active =
                        current?.platform === item.platform &&
                        current?.id === item.id;
                    return (
                        <View>
                            {index === SIDE_SIZE ? (
                                <View style={styles.sideHeader}>
                                    <Text style={styles.sideNo}>B</Text>
                                    <Text style={styles.sideTitle}>
                                        B 面 · 还有{" "}
                                        {musicList.length - SIDE_SIZE} 首
                                    </Text>
                                </View>
                            ) : null}
                            <Pressable
                                accessibilityRole="button"
                                onPress={() =>
                                    TrackPlayer.playWithReplacePlayList(
                                        item,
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
                                    uri={item.artwork}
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
                                        {item.title}
                                    </Text>
                                    <Text
                                        numberOfLines={1}
                                        style={styles.trackSub}>
                                        {item.artist}
                                    </Text>
                                </View>
                                <Text style={styles.trackDur}>
                                    {formatDuration(item.duration)}
                                </Text>
                            </Pressable>
                        </View>
                    );
                }}
                ListFooterComponent={
                    <View style={styles.footer}>
                        {note ? (
                            <View style={styles.note}>
                                <Text style={styles.noteTitle}>
                                    店员留话
                                </Text>
                                <Text style={styles.noteText}>{note}</Text>
                                <Text style={styles.noteSign}>
                                    — 店员 AL
                                </Text>
                            </View>
                        ) : null}
                        {loading && musicList.length ? (
                            <Text style={styles.loadingText}>
                                正在翻箱…
                            </Text>
                        ) : null}
                        {requestState === RequestStateCode.ERROR ? (
                            <Pressable
                                accessibilityRole="button"
                                accessibilityLabel="重新翻箱"
                                onPress={() => onLoad?.()}
                                style={({ pressed }) => [
                                    styles.retry,
                                    pressed && PRESSED,
                                ]}>
                                <Text style={styles.retryText}>
                                    重新翻箱
                                </Text>
                            </Pressable>
                        ) : null}
                        <View style={styles.stub}>
                            <Text style={styles.stubAdmit}>ADMIT ONE</Text>
                            <View style={styles.stubCopy}>
                                <Text style={styles.stubTitle}>
                                    {sheet?.title || "未命名歌单"} · SIDE A
                                </Text>
                                <Text style={styles.stubSub}>
                                    {musicList.length} 首 ·{" "}
                                    {formatDuration(total)} ·{" "}
                                    {isNetease
                                        ? "NETEASE"
                                        : sheet?.platform?.toUpperCase() ||
                                          "LOCAL"}
                                </Text>
                            </View>
                        </View>
                        <Pressable
                            accessibilityRole="button"
                            accessibilityLabel="合上唱片"
                            onPress={() => navigation.goBack()}
                            style={({ pressed }) => [
                                styles.close,
                                pressed && PRESSED,
                            ]}>
                            <Text style={styles.closeText}>合上唱片</Text>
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
    top: {
        minHeight: 46,
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
        borderBottomWidth: 1,
        borderBottomColor: R.lineStrong,
        marginBottom: 10,
    },
    round: {
        width: 30,
        height: 30,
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
    topRight: {
        color: R.text3,
        fontSize: 6,
        fontFamily: "monospace",
    },
    record: {
        flexDirection: "row",
        gap: 12,
        padding: 10,
        borderWidth: 1,
        borderColor: R.lineStrong,
        backgroundColor: R.raised,
    },
    pullout: {
        width: 100,
        height: 100,
        position: "relative",
    },
    vinylBehind: {
        position: "absolute",
        left: 16,
        top: -8,
        opacity: 0.9,
    },
    cover: {
        position: "absolute",
        left: 0,
        top: 0,
        width: 100,
        height: 100,
    },
    recordMeta: { flex: 1, minWidth: 0, justifyContent: "center" },
    recordKind: {
        color: R.orange,
        fontSize: 5.5,
        fontWeight: "800",
        letterSpacing: 0.8,
    },
    recordTitle: {
        marginTop: 5,
        color: R.ink,
        fontFamily: "NotoSerifSC",
        fontSize: 18,
        fontWeight: "700",
        letterSpacing: -0.4,
    },
    recordArtist: {
        marginTop: 3,
        color: R.text2,
        fontSize: 7.5,
    },
    tags: {
        marginTop: 7,
        flexDirection: "row",
        flexWrap: "wrap",
        gap: 4,
    },
    tag: {
        paddingHorizontal: 5,
        paddingVertical: 2,
        borderWidth: 1,
        borderColor: R.line,
        color: R.text3,
        fontSize: 5.5,
    },
    actions: {
        marginTop: 9,
        flexDirection: "row",
        gap: 6,
    },
    play: {
        flex: 1,
        height: 34,
        backgroundColor: R.orange,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 5,
    },
    playText: {
        color: R.cream,
        fontSize: 8,
        fontWeight: "700",
    },
    add: {
        height: 34,
        paddingHorizontal: 13,
        borderWidth: 1,
        borderColor: R.lineStrong,
        backgroundColor: R.surface,
        alignItems: "center",
        justifyContent: "center",
    },
    addText: {
        color: R.ink,
        fontSize: 8,
    },
    sideHeader: {
        marginTop: 12,
        marginBottom: 4,
        flexDirection: "row",
        alignItems: "center",
        gap: 7,
        paddingBottom: 4,
        borderBottomWidth: 2,
        borderBottomColor: R.orange,
    },
    sideNo: {
        width: 20,
        height: 20,
        backgroundColor: R.orange,
        color: R.cream,
        fontFamily: "NotoSerifSC",
        fontSize: 11,
        fontWeight: "700",
        textAlign: "center",
        lineHeight: 20,
        overflow: "hidden",
    },
    sideTitle: {
        color: R.ink,
        fontSize: 8,
        fontWeight: "700",
        letterSpacing: 0.6,
    },
    track: {
        minHeight: 40,
        paddingHorizontal: 2,
        flexDirection: "row",
        alignItems: "center",
        gap: 7,
        borderBottomWidth: StyleSheet.hairlineWidth,
        borderBottomColor: R.line,
    },
    trackNo: {
        width: 20,
        color: R.orange,
        fontSize: 6.5,
        fontFamily: "monospace",
    },
    trackCopy: { flex: 1, minWidth: 0 },
    trackTitle: {
        color: R.ink,
        fontSize: 9,
        fontWeight: "600",
    },
    trackTitleOn: { color: R.orange },
    trackSub: {
        marginTop: 1,
        color: R.text3,
        fontSize: 6.5,
    },
    trackDur: {
        color: R.text3,
        fontSize: 6.5,
        fontFamily: "monospace",
    },
    footer: { marginTop: 14 },
    loadingText: {
        paddingVertical: 10,
        color: R.text3,
        fontSize: 8,
        textAlign: "center",
        letterSpacing: 0.6,
    },
    retry: {
        marginBottom: 10,
        paddingVertical: 9,
        borderWidth: 1,
        borderColor: R.lineStrong,
        backgroundColor: R.raised,
        alignItems: "center",
    },
    retryText: {
        color: R.orange,
        fontSize: 8,
        fontWeight: "700",
        letterSpacing: 0.6,
    },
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
        fontSize: 6.5,
        textAlign: "right",
    },
    stub: {
        marginTop: 9,
        padding: 9,
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
        borderWidth: 1,
        borderColor: R.line,
        backgroundColor: R.paper,
    },
    stubAdmit: {
        color: R.orange,
        fontSize: 5.5,
        fontWeight: "800",
        letterSpacing: 1,
        transform: [{ rotate: "-90deg" }],
        width: 34,
        textAlign: "center",
    },
    stubCopy: { flex: 1, minWidth: 0 },
    stubTitle: {
        color: R.ink,
        fontSize: 8.5,
        fontWeight: "600",
    },
    stubSub: {
        marginTop: 2,
        color: R.text3,
        fontSize: 6,
    },
    close: {
        marginTop: 10,
        height: 30,
        borderWidth: 1,
        borderColor: R.lineStrong,
        alignItems: "center",
        justifyContent: "center",
    },
    closeText: {
        color: R.text2,
        fontSize: 7.5,
    },
});