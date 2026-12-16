import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useNavigation } from "@react-navigation/native";
import { FlashList } from "@shopify/flash-list";
import StatusBar from "@/components/base/statusBar";
import Icon from "@/components/base/icon";
import { showPanel } from "@/components/panels/usePanel";
import { ROUTE_PATH, useParams } from "@/core/router";
import { useSheetItem } from "@/core/musicSheet";
import {
    isNeteaseDailySheetId,
    isNeteaseSheetId,
} from "@/core/netease/cloud";
import TrackPlayer, {
    useCurrentMusic,
} from "@/core/trackPlayer";
import { MusicRepeatMode } from "@/constants/repeatModeConst";
import {
    Cover,
    O,
    OrbitAtmosphere,
    PRESSED,
    SectionLabel,
    SequenceRow,
    formatDuration,
} from "./components";

export default function OrbitSheetDetail() {
    const insets = useSafeAreaInsets();
    const navigation = useNavigation<any>();
    const { id = "favorite" } = useParams<"local-sheet-detail">();
    const sheet = useSheetItem(id);
    const current = useCurrentMusic();

    const musicList = sheet.musicList ?? [];
    const cover = sheet.coverImg || sheet.artwork || musicList[0]?.artwork;
    const isNetease = isNeteaseSheetId(id);
    const isNeteaseDaily = isNeteaseDailySheetId(id);

    const playAll = () => {
        if (!musicList.length) {
            return;
        }
        let first = musicList[0];
        if (TrackPlayer.repeatMode === MusicRepeatMode.SHUFFLE) {
            first = musicList[Math.floor(Math.random() * musicList.length)];
        }
        TrackPlayer.playWithReplacePlayList(first, musicList);
    };

    const header = (
        <View>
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
                        PLAYLIST · {musicList.length} TRACKS
                    </Text>
                    <Text numberOfLines={1} style={styles.topTitle}>
                        {sheet.title || "同频序列"}
                    </Text>
                </View>
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="更多"
                    onPress={() =>
                        showPanel("AddToMusicSheet", {
                            musicItem: musicList,
                            newSheetDefaultName: sheet.title,
                        })
                    }
                    style={({ pressed }) => [
                        styles.iconBtn,
                        pressed && PRESSED,
                    ]}>
                    <Icon
                        name="ellipsis-vertical"
                        size={15}
                        color={O.text}
                    />
                </Pressable>
            </View>

            <View style={styles.stage}>
                <View style={styles.ring1} />
                <View style={styles.ring2} />
                <Cover
                    uri={cover}
                    size={152}
                    radius={28}
                    style={styles.cover}
                />
                <Text style={styles.lock}>FIELD LOCK · {musicList.length}</Text>
                <Text style={styles.signal}>SIGNAL 96%</Text>
            </View>

            <View style={styles.meta}>
                <Text numberOfLines={1} style={styles.title}>
                    {sheet.title || "未命名歌单"}
                </Text>
                <Text numberOfLines={1} style={styles.sub}>
                    {[isNetease
                        ? isNeteaseDaily
                            ? "网易云每日推荐"
                            : "网易云歌单"
                        : sheet.platform || "本机", `${formatDuration(
                        musicList.reduce(
                            (acc, item) => acc + (item.duration ?? 0),
                            0,
                        ),
                    )}`, "空间音频"]
                        .filter(Boolean)
                        .join(" · ")}
                </Text>
                <View style={styles.tags}>
                    <Text style={styles.tag}>
                        {isNetease ? "NETEASE" : "NIGHT DRIVE"}
                    </Text>
                    <Text style={styles.tag}>
                        {isNetease ? "CLOUD" : "LOCAL"}
                    </Text>
                    <Text style={styles.tag}>7.1.4</Text>
                </View>
            </View>

            <View style={styles.actions}>
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="进入轨道"
                    onPress={playAll}
                    style={({ pressed }) => [
                        styles.primary,
                        pressed && PRESSED,
                    ]}>
                    <Icon name="play" size={11} color={O.white} />
                    <Text style={styles.primaryText}>进入轨道</Text>
                </Pressable>
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="随机播放"
                    onPress={() => {
                        if (!musicList.length) {
                            return;
                        }
                        const first =
                            musicList[
                                Math.floor(Math.random() * musicList.length)
                            ];
                        TrackPlayer.playWithReplacePlayList(
                            first,
                            musicList,
                        );
                    }}
                    style={({ pressed }) => [
                        styles.ghost,
                        pressed && PRESSED,
                    ]}>
                    <Icon name="shuffle" size={16} color={O.text} />
                </Pressable>
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="下载"
                    onPress={() => navigation.navigate(ROUTE_PATH.DOWNLOADING)}
                    style={({ pressed }) => [
                        styles.ghost,
                        pressed && PRESSED,
                    ]}>
                    <Icon name="arrow-down-tray" size={16} color={O.text} />
                </Pressable>
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="添加歌曲"
                    onPress={() =>
                        showPanel("AddToMusicSheet", {
                            musicItem: musicList,
                            newSheetDefaultName: sheet.title,
                        })
                    }
                    style={({ pressed }) => [
                        styles.ghost,
                        pressed && PRESSED,
                    ]}>
                    <Icon name="plus" size={16} color={O.text} />
                </Pressable>
            </View>

            <View style={styles.sequenceHead}>
                <SectionLabel>SEQUENCE · A 面</SectionLabel>
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="播放队列"
                    onPress={() => navigation.navigate(ROUTE_PATH.MUSIC_DETAIL)}
                    style={({ pressed }) => pressed && PRESSED}>
                    <Text style={styles.queueLink}>
                        队列 {musicList.length}
                    </Text>
                </Pressable>
            </View>
        </View>
    );

    return (
        <View style={[styles.root, { paddingTop: insets.top + 4 }]}>
            <StatusBar barStyle="light-content" backgroundColor={O.bg} />
            <OrbitAtmosphere />
            <FlashList
                data={musicList}
                keyExtractor={(item, index) =>
                    `${item.platform}-${item.id}-${index}`
                }
                estimatedItemSize={44}
                ListHeaderComponent={header}
                renderItem={({ item, index }) => {
                    const isB = index >= 4;
                    const active =
                        current?.platform === item.platform &&
                        current?.id === item.id;
                    return (
                        <View style={styles.trackWrap}>
                            {index === 4 ? (
                                <View style={styles.divider}>
                                    <Text style={styles.dividerText}>
                                        SIDE B · {musicList.length - 4} 首
                                    </Text>
                                </View>
                            ) : null}
                            <SequenceRow
                                index={`${isB ? "B" : "A"}${
                                    isB ? index - 3 : index + 1
                                }`}
                                title={item.title ?? ""}
                                subtitle={[
                                    item.artist,
                                    item.album,
                                    active ? "同频 96%" : undefined,
                                ]
                                    .filter(Boolean)
                                    .join(" · ")}
                                artwork={item.artwork}
                                duration={item.duration}
                                active={active}
                                onPress={() =>
                                    TrackPlayer.playWithReplacePlayList(
                                        item,
                                        musicList,
                                    )
                                }
                            />
                        </View>
                    );
                }}
                ListFooterComponent={
                    <View style={styles.footer}>
                        <Pressable
                            accessibilityRole="button"
                            accessibilityLabel="和店员聊聊这张"
                            onPress={() => navigation.navigate(ROUTE_PATH.AI_CHAT)}
                            style={({ pressed }) => [
                                styles.chat,
                                pressed && PRESSED,
                            ]}>
                            <View style={styles.chatIcon}>
                                <Icon
                                    name="chat-bubble-oval-left-ellipsis"
                                    size={16}
                                    color={O.ai}
                                />
                            </View>
                            <View style={styles.chatCopy}>
                                <SectionLabel>AI CHAT · LOCAL MODEL</SectionLabel>
                                <Text style={styles.chatTitle}>
                                    和店员聊聊这张
                                </Text>
                                <Text style={styles.chatSub}>
                                    “今晚想慢一点。”
                                </Text>
                            </View>
                            <Text style={styles.chatEnter}>进入</Text>
                        </Pressable>
                        <View style={styles.foot}>
                            <Text style={styles.footText}>
                                本机模型 · 0 流量
                            </Text>
                            <Text style={styles.footText}>本地优先</Text>
                        </View>
                    </View>
                }
                showsVerticalScrollIndicator={false}
                contentContainerStyle={styles.listContent}
                ListEmptyComponent={
                    sheet.$cloudLoading ? (
                        <Text style={styles.emptyText}>
                            正在从网易云同步歌单…
                        </Text>
                    ) : sheet.$cloudError ? (
                        <Pressable
                            accessibilityRole="button"
                            accessibilityLabel="重新从网易云同步歌单"
                            onPress={() => sheet.$cloudReload?.()}
                            style={({ pressed }) => [
                                styles.retryBtn,
                                pressed && PRESSED,
                            ]}>
                            <Text style={styles.retryBtnText}>
                                {`同步失败：${sheet.$cloudError} · 点击重试`}
                            </Text>
                        </Pressable>
                    ) : (
                        <Text style={styles.emptyText}>
                            这个歌单还没有歌曲
                        </Text>
                    )
                }
            />
        </View>
    );
}

const styles = StyleSheet.create({
    emptyText: {
        color: O.text3,
        fontSize: 12,
        textAlign: "center",
        paddingVertical: 28,
    },
    retryBtn: {
        alignSelf: "center",
        marginVertical: 22,
        paddingHorizontal: 16,
        paddingVertical: 10,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: O.lineStrong,
        backgroundColor: O.glass,
    },
    retryBtnText: {
        color: O.accent2,
        fontSize: 11,
        fontWeight: "600",
        textAlign: "center",
    },
    root: {
        flex: 1,
        backgroundColor: O.bg,
    },
    listContent: {
        paddingHorizontal: 16,
        paddingBottom: 24,
    },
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
    stage: {
        height: 236,
        alignItems: "center",
        justifyContent: "center",
    },
    ring1: {
        position: "absolute",
        width: 206,
        height: 206,
        borderRadius: 103,
        borderWidth: 1,
        borderColor: "rgba(255,90,95,0.22)",
    },
    ring2: {
        position: "absolute",
        width: 272,
        height: 272,
        borderRadius: 136,
        borderWidth: 1,
        borderColor: "rgba(191,90,242,0.14)",
    },
    cover: {
        borderWidth: 1,
        borderColor: "rgba(255,255,255,0.16)",
        shadowColor: O.accent,
        shadowOffset: { width: 0, height: 12 },
        shadowOpacity: 0.18,
        shadowRadius: 24,
        elevation: 8,
    },
    lock: {
        position: "absolute",
        left: 16,
        top: 18,
        color: O.accent2,
        fontSize: 5.5,
        fontWeight: "800",
        letterSpacing: 1.2,
    },
    signal: {
        position: "absolute",
        right: 14,
        bottom: 18,
        color: O.text3,
        fontSize: 5.5,
        letterSpacing: 1,
    },
    meta: {
        marginTop: 10,
        alignItems: "center",
    },
    title: {
        color: O.text,
        fontSize: 24,
        fontWeight: "700",
        letterSpacing: -0.9,
        textAlign: "center",
    },
    sub: {
        marginTop: 4,
        color: O.text2,
        fontSize: 8.5,
        textAlign: "center",
    },
    tags: {
        marginTop: 8,
        flexDirection: "row",
        justifyContent: "center",
        gap: 5,
    },
    tag: {
        paddingHorizontal: 7,
        paddingVertical: 3,
        borderRadius: 999,
        borderWidth: 1,
        borderColor: O.line,
        color: O.text3,
        fontSize: 6.5,
    },
    actions: {
        marginTop: 12,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 7,
    },
    primary: {
        height: 32,
        paddingHorizontal: 16,
        borderRadius: 16,
        backgroundColor: O.accent,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 5,
    },
    primaryText: {
        color: O.white,
        fontSize: 9.5,
        fontWeight: "700",
    },
    ghost: {
        width: 32,
        height: 32,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: O.lineStrong,
        backgroundColor: O.glass,
        alignItems: "center",
        justifyContent: "center",
    },
    sequenceHead: {
        marginTop: 14,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        paddingBottom: 4,
    },
    queueLink: {
        color: O.accent2,
        fontSize: 7.5,
    },
    trackWrap: {},
    divider: {
        marginTop: 8,
        paddingTop: 7,
        borderTopWidth: 1,
        borderTopColor: "rgba(255,255,255,0.10)",
    },
    dividerText: {
        color: O.text3,
        fontSize: 6.5,
        letterSpacing: 1.2,
        fontWeight: "800",
    },
    footer: {
        marginTop: 12,
    },
    chat: {
        flexDirection: "row",
        alignItems: "center",
        gap: 9,
        padding: 10,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: O.line,
        backgroundColor: O.panel,
    },
    chatIcon: {
        width: 32,
        height: 32,
        borderRadius: 16,
        backgroundColor: "rgba(183,166,255,0.12)",
        alignItems: "center",
        justifyContent: "center",
    },
    chatCopy: {
        flex: 1,
        minWidth: 0,
    },
    chatTitle: {
        marginTop: 3,
        color: O.text,
        fontSize: 10.5,
        fontWeight: "700",
    },
    chatSub: {
        marginTop: 2,
        color: O.text3,
        fontSize: 8,
    },
    chatEnter: {
        color: O.accent2,
        fontSize: 9,
        fontWeight: "600",
    },
    foot: {
        marginTop: 10,
        flexDirection: "row",
        justifyContent: "space-between",
    },
    footText: {
        color: O.text3,
        fontSize: 6.5,
        letterSpacing: 0.8,
    },
});