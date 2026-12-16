import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useAtomValue } from "jotai";
import Icon from "@/components/base/icon";
import { useMusicHistory } from "@/core/musicHistory";
import { useSheetsBase } from "@/core/musicSheet";
import { ROUTE_PATH, useNavigate } from "@/core/router";
import TrackPlayer, {
    useCurrentMusic,
    useMusicState,
    usePlayList,
    useProgress,
} from "@/core/trackPlayer";
import { musicIsPaused } from "@/utils/trackUtils";
import {
    aiDailyStatusAtom,
    getLatestRecord,
} from "@/pages/aiDaily/aiDailyService";
import useAiDailyAutoTrigger from "@/pages/aiDaily/useAiDailyAutoTrigger";
import { useInfiniteAutoExtend } from "@/pages/aiDaily/infiniteService";
import { useOnlineSheets } from "@/hooks/useOnlineSheets";
import { neteaseAccountAtom } from "@/core/netease/session";
import { neteaseDailyAtom } from "@/core/netease/state";
import { NETEASE_DAILY_SHEET_ID } from "@/core/netease/cloud";
import {
    Cover,
    O,
    PRESSED,
    Screen,
    SectionLabel,
} from "./components";

function OrbitRing({
    size,
    color,
}: {
    size: number;
    color: string;
}) {
    return (
        <View
            pointerEvents="none"
            style={[
                styles.ring,
                {
                    width: size,
                    height: size,
                    borderRadius: size / 2,
                    borderColor: color,
                    marginLeft: -size / 2,
                    marginTop: -size / 2,
                },
            ]}
        />
    );
}

function OrbitNode({
    icon,
    title,
    sub,
    style,
    onPress,
}: {
    icon: any;
    title: string;
    sub: string;
    style: any;
    onPress: () => void;
}) {
    return (
        <Pressable
            accessibilityRole="button"
            accessibilityLabel={title}
            onPress={onPress}
            style={({ pressed }) => [
                styles.node,
                style,
                pressed && PRESSED,
            ]}>
            <Icon name={icon} size={14} color={O.accent2} />
            <Text style={styles.nodeTitle}>{title}</Text>
            <Text style={styles.nodeSub}>{sub}</Text>
        </Pressable>
    );
}

export default function OrbitHome() {
    useAiDailyAutoTrigger();
    useInfiniteAutoExtend();
    const navigate = useNavigate();
    const music = useCurrentMusic();
    const state = useMusicState();
    const progress = useProgress(1000);
    const playList = usePlayList();
    const history = useMusicHistory();
    const sheets = useSheetsBase();
    // 订阅日推状态: 生成完成后首页需要重新读取最新记录
    useAtomValue(aiDailyStatusAtom);
    const latestRecord = getLatestRecord();
    const online = useOnlineSheets(6);
    const neteaseAccount = useAtomValue(neteaseAccountAtom);
    const neteaseDaily = useAtomValue(neteaseDailyAtom);

    let neteaseSub = "登录后同步每日推荐与我的歌单";
    if (neteaseAccount) {
        if (neteaseDaily.state === "loading") {
            neteaseSub = "正在读取今日推荐…";
        } else if (
            neteaseDaily.state === "done" &&
            neteaseDaily.songs.length
        ) {
            neteaseSub = `${neteaseDaily.songs.length} 首 · ${neteaseDaily.date}`;
        } else if (neteaseDaily.state === "error") {
            neteaseSub = "加载失败，点开重试";
        } else {
            neteaseSub = `已登录 · ${neteaseAccount.nickname} · 每日 30 首`;
        }
    }

    const paused = musicIsPaused(state);
    const percent =
        progress?.duration && progress.duration > 0
            ? Math.min(100, (100 * progress.position) / progress.duration)
            : 0;
    const queueCovers = playList.slice(0, 4);
    const recentCovers = history.slice(0, 4);
    const playlistCount = sheets.filter(
        it => it.id !== "favorite" && !it.title?.startsWith("AI日推 "),
    ).length;
    const libraryCount = sheets.reduce(
        (total, sheet) => total + (sheet.worksNum ?? 0),
        0,
    );

    return (
        <Screen>
            <View style={styles.top}>
                <View style={styles.topCopy}>
                    <Text style={styles.topKicker}>AFTER HOURS · 02</Text>
                    <Text style={styles.topTitle}>晚上好，AL</Text>
                </View>
                <View style={styles.topActions}>
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="搜索"
                        onPress={() => navigate(ROUTE_PATH.SEARCH_PAGE)}
                        style={({ pressed }) => [
                            styles.topBtn,
                            pressed && PRESSED,
                        ]}>
                        <Icon
                            name="magnifying-glass"
                            size={15}
                            color={O.text}
                        />
                    </Pressable>
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="设置"
                        onPress={() =>
                            navigate(ROUTE_PATH.SETTING, { type: "root" })
                        }
                        style={({ pressed }) => [
                            styles.topBtn,
                            pressed && PRESSED,
                        ]}>
                        <Icon name="cog-8-tooth" size={15} color={O.text} />
                    </Pressable>
                </View>
            </View>

            <View style={styles.stage}>
                <OrbitRing size={255} color="rgba(255,90,95,0.22)" />
                <OrbitRing size={312} color="rgba(191,90,242,0.15)" />
                <OrbitRing size={338} color="rgba(255,255,255,0.05)" />

                <OrbitNode
                    icon="motion-play"
                    title="AI 日推"
                    sub={latestRecord ? `${latestRecord.songCount} 首` : "今日未生成"}
                    style={styles.nodeAi}
                    onPress={() => navigate(ROUTE_PATH.AI_DAILY)}
                />
                <OrbitNode
                    icon="folder-outline"
                    title="音乐库"
                    sub={`${libraryCount} 首`}
                    style={styles.nodeLibrary}
                    onPress={() =>
                        navigate(ROUTE_PATH.LIBRARY, { tab: "recent" })
                    }
                />
                <OrbitNode
                    icon="circle-stack"
                    title="我的歌单"
                    sub={`${playlistCount} 个`}
                    style={styles.nodePlaylist}
                    onPress={() =>
                        navigate(ROUTE_PATH.LIBRARY, { tab: "sheets" })
                    }
                />
                <OrbitNode
                    icon="chat-bubble-oval-left-ellipsis"
                    title="AI 聊天"
                    sub="本地"
                    style={styles.nodeChat}
                    onPress={() => navigate(ROUTE_PATH.AI_CHAT)}
                />
                <OrbitNode
                    icon="magnifying-glass"
                    title="搜索"
                    sub="找唱片"
                    style={styles.nodeSearch}
                    onPress={() => navigate(ROUTE_PATH.SEARCH_PAGE)}
                />
                <OrbitNode
                    icon="cog-8-tooth"
                    title="设置"
                    sub="系统"
                    style={styles.nodeSettings}
                    onPress={() =>
                        navigate(ROUTE_PATH.SETTING, { type: "root" })
                    }
                />

                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={paused ? "播放" : "暂停"}
                    onPress={async () => {
                        if (paused) {
                            await TrackPlayer.play();
                        } else {
                            await TrackPlayer.pause();
                        }
                    }}
                    onLongPress={() =>
                        navigate(ROUTE_PATH.MUSIC_DETAIL)
                    }
                    delayLongPress={320}
                    style={({ pressed }) => [
                        styles.center,
                        pressed && PRESSED,
                    ]}>
                    <Cover
                        uri={music?.artwork}
                        size={156}
                        radius={78}
                        style={styles.centerCover}
                    />
                    <View style={styles.play}>
                        <Icon
                            name={paused ? "play" : "pause"}
                            size={16}
                            color={O.white}
                        />
                    </View>
                </Pressable>
            </View>

            <View style={styles.meta}>
                <Text style={styles.metaKicker}>NOW PLAYING · SPATIAL</Text>
                <Text numberOfLines={1} style={styles.metaTitle}>
                    {music?.title ?? "还没有播放"}
                </Text>
                <Text numberOfLines={1} style={styles.metaSub}>
                    {music
                        ? [music.artist, music.album].filter(Boolean).join(" / ")
                        : "从 AI 日推开始今晚的轨道"}
                </Text>
            </View>
            <View style={styles.progress}>
                <View style={[styles.progressFill, { width: `${percent}%` }]} />
            </View>

            <Pressable
                accessibilityRole="button"
                accessibilityLabel="打开网易云每日推荐"
                onPress={() =>
                    navigate(
                        neteaseAccount
                            ? ROUTE_PATH.LOCAL_SHEET_DETAIL
                            : ROUTE_PATH.NETEASE_ACCOUNT,
                        neteaseAccount
                            ? { id: NETEASE_DAILY_SHEET_ID }
                            : undefined,
                    )
                }
                style={({ pressed }) => [
                    styles.netease,
                    pressed && PRESSED,
                ]}>
                <View style={styles.neteaseIcon}>
                    <Icon name="user" size={13} color={O.white} />
                </View>
                <View style={styles.neteaseCopy}>
                    <Text style={styles.neteaseTitle}>
                        {neteaseAccount
                            ? `网易云每日推荐 · ${neteaseAccount.nickname}`
                            : "网易云每日推荐"}
                    </Text>
                    <Text numberOfLines={1} style={styles.neteaseSub}>
                        {neteaseSub}
                    </Text>
                </View>
                <Icon
                    name="arrow-right-end-on-rectangle"
                    size={11}
                    color={O.accent2}
                />
            </Pressable>

            <View style={styles.queue}>
                <View style={styles.queueHead}>
                    <SectionLabel>UP NEXT</SectionLabel>
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="查看队列"
                        onPress={() =>
                            navigate(ROUTE_PATH.MUSIC_DETAIL, {
                                open: "queue",
                            })
                        }
                        style={({ pressed }) => pressed && PRESSED}>
                        <View style={styles.queueLinkWrap}>
                            <Text style={styles.queueLink}>
                                队列 {playList.length}
                            </Text>
                            <Icon
                                name="arrow-right-end-on-rectangle"
                                size={10}
                                color={O.text3}
                            />
                        </View>
                    </Pressable>
                </View>
                <View style={styles.queueCovers}>
                    {queueCovers.map((item, index) => (
                        <Cover
                            key={`${item.platform}-${item.id}-${index}`}
                            uri={item.artwork}
                            size={34}
                            radius={9}
                        />
                    ))}
                    {playList.length > 4 ? (
                        <View style={styles.queueMore}>
                            <Text style={styles.queueMoreText}>
                                +{playList.length - 4}
                            </Text>
                        </View>
                    ) : null}
                </View>
            </View>

            <View style={styles.recent}>
                <SectionLabel>RECENTLY PLAYED</SectionLabel>
                <View style={styles.recentCovers}>
                    {recentCovers.map((item, index) => (
                        <Cover
                            key={`${item.platform}-${item.id}-${index}`}
                            uri={item.artwork}
                            size={30}
                            radius={8}
                        />
                    ))}
                </View>
            </View>

            <View style={styles.signals}>
                <SectionLabel>ORBIT SIGNALS</SectionLabel>
                <View style={styles.signalRow}>
                    {online.slice(0, 3).map(({ pluginHash, item }) => (
                        <Pressable
                            key={`${item.platform}-${item.id}`}
                            accessibilityRole="button"
                            accessibilityLabel={`在线歌单 ${item.title}`}
                            onPress={() =>
                                navigate(ROUTE_PATH.PLUGIN_SHEET_DETAIL, {
                                    pluginHash,
                                    sheetInfo: item,
                                })
                            }
                            style={({ pressed }) => [
                                styles.signal,
                                pressed && PRESSED,
                            ]}>
                            <Text
                                numberOfLines={1}
                                style={styles.signalTitle}>
                                {item.title}
                            </Text>
                            <Text numberOfLines={1} style={styles.signalSub}>
                                {item.worksNum
                                    ? `${item.worksNum} 首`
                                    : item.platform}
                            </Text>
                        </Pressable>
                    ))}
                </View>
            </View>

            <View style={styles.foot}>
                <Text style={styles.footChip}>本地模型 · 已安装</Text>
                <Text style={styles.footChip}>0 流量</Text>
                <Text style={styles.footChip}>插件 · 网易云</Text>
            </View>
        </Screen>
    );
}

const styles = StyleSheet.create({
    top: {
        flexDirection: "row",
        alignItems: "center",
        paddingTop: 3,
        paddingBottom: 4,
    },
    topCopy: {
        flex: 1,
    },
    topKicker: {
        color: O.accent2,
        fontSize: 6.5,
        fontWeight: "800",
        letterSpacing: 1.5,
    },
    topTitle: {
        marginTop: 4,
        color: O.text,
        fontSize: 17,
        fontWeight: "700",
        letterSpacing: -0.5,
    },
    topActions: {
        flexDirection: "row",
        gap: 6,
    },
    topBtn: {
        width: 32,
        height: 32,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: O.lineStrong,
        backgroundColor: O.glass,
        alignItems: "center",
        justifyContent: "center",
    },
    stage: {
        width: 340,
        height: 336,
        alignSelf: "center",
        marginTop: 4,
    },
    ring: {
        position: "absolute",
        left: "50%",
        top: "50%",
        borderWidth: 1,
    },
    node: {
        position: "absolute",
        width: 74,
        minHeight: 46,
        borderRadius: 15,
        borderWidth: 1,
        borderColor: O.line,
        backgroundColor: O.panelStrong,
        alignItems: "center",
        justifyContent: "center",
        gap: 2,
        paddingVertical: 5,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 10 },
        shadowOpacity: 0.35,
        shadowRadius: 18,
        elevation: 6,
    },
    nodeAi: {
        top: 0,
        left: "50%",
        marginLeft: -37,
    },
    nodeLibrary: {
        top: 89,
        left: 0,
    },
    nodePlaylist: {
        top: 89,
        right: 0,
    },
    nodeChat: {
        bottom: 0,
        left: 16,
    },
    nodeSearch: {
        bottom: 0,
        right: 16,
    },
    nodeSettings: {
        bottom: 0,
        left: "50%",
        marginLeft: -37,
    },
    nodeTitle: {
        color: O.text,
        fontSize: 8,
        fontWeight: "600",
    },
    nodeSub: {
        color: O.text3,
        fontSize: 6.5,
    },
    center: {
        position: "absolute",
        left: "50%",
        top: "50%",
        marginLeft: -78,
        marginTop: -78,
        width: 156,
        height: 156,
        borderRadius: 78,
        alignItems: "center",
        justifyContent: "center",
    },
    centerCover: {
        borderWidth: 1,
        borderColor: "rgba(255,255,255,0.16)",
        shadowColor: O.accent,
        shadowOffset: { width: 0, height: 16 },
        shadowOpacity: 0.22,
        shadowRadius: 26,
        elevation: 10,
    },
    play: {
        position: "absolute",
        width: 44,
        height: 44,
        borderRadius: 22,
        backgroundColor: "rgba(8,8,12,0.58)",
        borderWidth: 1,
        borderColor: "rgba(255,255,255,0.28)",
        alignItems: "center",
        justifyContent: "center",
    },
    meta: {
        marginTop: 6,
        alignItems: "center",
    },
    metaKicker: {
        color: O.accent2,
        fontSize: 6.5,
        fontWeight: "800",
        letterSpacing: 1.4,
    },
    metaTitle: {
        marginTop: 4,
        color: O.text,
        fontSize: 20,
        fontWeight: "700",
        letterSpacing: -0.7,
    },
    metaSub: {
        marginTop: 2,
        color: O.text2,
        fontSize: 8.5,
    },
    progress: {
        height: 3,
        borderRadius: 3,
        backgroundColor: "rgba(255,255,255,0.10)",
        marginTop: 9,
        marginHorizontal: 6,
        overflow: "hidden",
    },
    progressFill: {
        height: "100%",
        borderRadius: 3,
        backgroundColor: O.accent,
    },
    netease: {
        marginTop: 10,
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
        paddingHorizontal: 10,
        paddingVertical: 8,
        borderRadius: 16,
        backgroundColor: O.panel,
        borderWidth: 1,
        borderColor: O.line,
    },
    neteaseIcon: {
        width: 28,
        height: 28,
        borderRadius: 14,
        backgroundColor: "#B3261E",
        alignItems: "center",
        justifyContent: "center",
    },
    neteaseCopy: {
        flex: 1,
        minWidth: 0,
    },
    neteaseTitle: {
        color: O.text,
        fontSize: 9.5,
        fontWeight: "600",
    },
    neteaseSub: {
        marginTop: 2,
        color: O.text3,
        fontSize: 7,
    },
    queue: {
        marginTop: 10,
        paddingHorizontal: 10,
        paddingTop: 8,
        paddingBottom: 9,
        borderRadius: 16,
        backgroundColor: O.panel,
        borderWidth: 1,
        borderColor: O.line,
    },
    queueHead: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
    },
    queueLink: {
        color: O.accent2,
        fontSize: 7.5,
    },
    queueLinkWrap: {
        flexDirection: "row",
        alignItems: "center",
        gap: 3,
    },
    queueCovers: {
        marginTop: 7,
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
    },
    queueMore: {
        width: 34,
        height: 34,
        borderRadius: 9,
        borderWidth: 1,
        borderStyle: "dashed",
        borderColor: "rgba(255,255,255,0.16)",
        alignItems: "center",
        justifyContent: "center",
    },
    queueMoreText: {
        color: O.text3,
        fontSize: 8,
    },
    recent: {
        marginTop: 10,
        flexDirection: "row",
        alignItems: "center",
        paddingHorizontal: 2,
    },
    recentCovers: {
        marginLeft: "auto",
        flexDirection: "row",
        gap: 6,
    },
    signals: {
        marginTop: 10,
    },
    signalRow: {
        flexDirection: "row",
        gap: 6,
        marginTop: 6,
    },
    signal: {
        flex: 1,
        minWidth: 0,
        padding: 7,
        borderRadius: 3,
        borderWidth: 1,
        borderColor: "rgba(255,255,255,0.08)",
        backgroundColor: "rgba(255,255,255,0.035)",
    },
    signalTitle: {
        color: O.text,
        fontSize: 8,
        fontWeight: "600",
    },
    signalSub: {
        marginTop: 2,
        color: O.text3,
        fontSize: 6.5,
    },
    foot: {
        marginTop: 14,
        flexDirection: "row",
        justifyContent: "center",
        gap: 6,
        paddingTop: 9,
    },
    footChip: {
        paddingHorizontal: 7,
        paddingVertical: 4,
        borderRadius: 999,
        borderWidth: 1,
        borderColor: O.line,
        color: O.text3,
        fontSize: 6.5,
    },
});