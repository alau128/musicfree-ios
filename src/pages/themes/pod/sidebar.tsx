import React, {
    useCallback,
    useContext,
    useEffect,
    useMemo,
    useRef,
    useState,
} from "react";
import {
    Animated,
    Easing,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    View,
} from "react-native";
import LinearGradient from "react-native-linear-gradient";
import { useAtomValue } from "jotai";
import DeviceInfo from "react-native-device-info";
import Icon, { IIconName } from "@/components/base/icon";
import { showDialog } from "@/components/dialogs/useDialog";
import { useSheetItem, useSheetsBase } from "@/core/musicSheet";
import { useMusicHistory } from "@/core/musicHistory";
import { useDownloadQueue } from "@/core/downloader";
import LocalMusicSheet from "@/core/localMusicSheet";
import PluginManager from "@/core/pluginManager";
import { useCurrentMusic } from "@/core/trackPlayer";
import { ROUTE_PATH, useNavigate } from "@/core/router";
import { checkUpdateAndShowResult } from "@/hooks/useCheckUpdate";
import {
    NETEASE_DAILY_SHEET_ID,
    neteaseDailyAtom,
} from "@/core/netease/cloud";
import { neteaseAccountAtom } from "@/core/netease/session";
import {
    getActiveModel,
    isModelInstalled,
    modelStatusAtom,
    openModelSetup,
} from "@/core/model/modelManager";
import { formatModelBytes } from "@/core/model/modelCatalog";
import {
    aiDailyStatusAtom,
    getLatestRecord,
} from "@/pages/aiDaily/aiDailyService";
import { P, MONO_FONT, fmtTime } from "./theme";
import {
    Cover,
    EqBars,
    Tag,
    TagTone,
    podHaptic,
} from "./components";
import { PodRegisterContext, PodWheelHandlers } from "./device";

type PaneKey = "root" | "music" | "discover" | "netease" | "system";

interface SideRow {
    key: string;
    title: string;
    sub?: string;
    icon?: IIconName;
    iconTone?: "dark" | "blue" | "light";
    cover?: string | null;
    tag?: string;
    tagTone?: TagTone;
    dur?: string;
    isNow?: boolean;
    onPress: () => void;
}

const PANE_TITLE: Record<Exclude<PaneKey, "root">, string> = {
    music: "音乐",
    discover: "发现",
    netease: "网易云音乐",
    system: "系统",
};

const TILE: Record<
    "dark" | "blue" | "light",
    { colors: string[]; icon: string }
> = {
    dark: { colors: [P.darkHi, P.darkLo], icon: "#F2F4F8" },
    blue: { colors: [P.blueHi, P.blueDeep], icon: "#FFFFFF" },
    light: { colors: [P.pearlHi, P.pearlLo], icon: P.keyPearlText },
};

const SIDE_WIDTH = 300;

/** 主页面侧边栏层：从屏幕区左侧滑出 300px；根菜单（正在播放置顶 + 四组）→ 子菜单 */
function Sidebar({
    open,
    onClose,
    onOpenDeck,
    onOpenPlayer,
}: {
    open: boolean;
    onClose: () => void;
    onOpenDeck: () => void;
    onOpenPlayer: () => void;
}) {
    const navigate = useNavigate();
    const sheets = useSheetsBase();
    const history = useMusicHistory();
    const queue = useDownloadQueue();
    const localList = LocalMusicSheet.useMusicList();
    const neteaseAccount = useAtomValue(neteaseAccountAtom);
    const neteaseDaily = useAtomValue(neteaseDailyAtom);
    const modelStatus = useAtomValue(modelStatusAtom);
    useAtomValue(aiDailyStatusAtom);
    const currentMusic = useCurrentMusic();

    const latestRecord = getLatestRecord();
    const dailySheet = useSheetItem(latestRecord?.sheetId ?? "__no_daily__");
    const dailyList = dailySheet.musicList ?? [];
    const aiCover =
        dailySheet.coverImg || dailySheet.artwork || dailyList[0]?.artwork;

    const modelInstalled = isModelInstalled();
    const activeModel = getActiveModel();
    const pluginCount =
        PluginManager.getSortedSearchablePlugins("music").length;

    const [pane, setPane] = useState<PaneKey>("root");
    const [sel, setSel] = useState(0);
    const paneRef = useRef<PaneKey>("root");
    paneRef.current = pane;
    const scrollRef = useRef<ScrollView>(null);
    const rowY = useRef<Map<number, number>>(new Map());

    /* 打开 / 关闭动画（280ms 左滑入 + 遮罩 240ms） */
    const anim = useRef(new Animated.Value(0)).current;
    useEffect(() => {
        if (open) {
            if (paneRef.current !== "root") {
                setPane("root");
            }
            setSel(0);
            Animated.timing(anim, {
                toValue: 1,
                duration: 280,
                easing: Easing.bezier(0.2, 0.8, 0.2, 1),
                useNativeDriver: true,
            }).start();
        } else {
            Animated.timing(anim, {
                toValue: 0,
                duration: 200,
                easing: Easing.in(Easing.quad),
                useNativeDriver: true,
            }).start();
        }
    }, [open, anim]);

    useEffect(() => {
        rowY.current.clear();
        setSel(0);
    }, [pane]);

    /* 子菜单推入动画（200ms 推入 14px） */
    const paneAnim = useRef(new Animated.Value(1)).current;
    useEffect(() => {
        paneAnim.setValue(0);
        Animated.timing(paneAnim, {
            toValue: 1,
            duration: 200,
            easing: Easing.bezier(0.2, 0.8, 0.2, 1),
            useNativeDriver: true,
        }).start();
    }, [pane, paneAnim]);

    const go = useCallback(
        (path: string, params?: any) => {
            onClose();
            navigate(path as any, params as any);
        },
        [navigate, onClose],
    );

    const rows: SideRow[] = useMemo(() => {
        if (pane === "root") {
            const root: SideRow[] = [];
            if (currentMusic) {
                root.push({
                    key: "now",
                    isNow: true,
                    title: `正在播放 · ${currentMusic.title ?? ""}`,
                    sub: [currentMusic.artist, currentMusic.album]
                        .filter(Boolean)
                        .join(" · "),
                    cover: currentMusic.artwork,
                    dur: fmtTime(currentMusic.duration),
                    onPress: () => {
                        onOpenPlayer();
                    },
                });
            }
            root.push(
                {
                    key: "g-music",
                    title: "音乐",
                    sub: "AI 日推 · 无限听 · 歌单 · 最近 · 下载 · 榜单",
                    icon: "musical-note",
                    onPress: () => setPane("music"),
                },
                {
                    key: "g-discover",
                    title: "发现",
                    sub: "搜索 · AI 聊天",
                    icon: "magnifying-glass",
                    onPress: () => setPane("discover"),
                },
                {
                    key: "g-netease",
                    title: "网易云音乐",
                    sub: "每日推荐 · 账号与登录",
                    icon: "circle-stack",
                    onPress: () => setPane("netease"),
                },
                {
                    key: "g-system",
                    title: "系统",
                    sub: "设置 · 本地模型 · 插件 · 更新 · 关于",
                    icon: "cog-8-tooth",
                    onPress: () => setPane("system"),
                },
            );
            return root;
        }
        if (pane === "music") {
            return [
                {
                    key: "ai",
                    title: "AI 日推",
                    sub: dailyList.length
                        ? `每日 ${dailyList.length} 首 · 本地模型 · 0 流量`
                        : "每日 30 首 · 本地模型 · 0 流量",
                    cover: aiCover,
                    icon: "motion-play",
                    tag: "AI",
                    tagTone: "ai",
                    onPress: () => go(ROUTE_PATH.AI_DAILY),
                },
                {
                    key: "inf",
                    title: "无限听",
                    sub: "连续放送 · 换一组 · 保存歌单",
                    icon: "repeat-song",
                    iconTone: "blue",
                    tag: "AI",
                    tagTone: "ai",
                    onPress: () => go(ROUTE_PATH.AI_DAILY, { tab: "inf" }),
                },
                {
                    key: "deck",
                    title: "试听卡组",
                    sub: "挑歌 · 试听 30 秒 · 跳过 / 入队 / 收藏",
                    icon: "playlist",
                    onPress: () => {
                        podHaptic(12);
                        onOpenDeck();
                    },
                },
                {
                    key: "history",
                    title: "最近播放",
                    sub: `最近 ${history.length} 首`,
                    cover: history[0]?.artwork,
                    icon: "clock-outline",
                    onPress: () => go(ROUTE_PATH.HISTORY),
                },
                {
                    key: "sheets",
                    title: "我的歌单",
                    sub: "我喜欢 · 网易云每日推荐 · 自建 · 网易云",
                    cover:
                        sheets[0]?.coverImg ||
                        sheets[0]?.artwork ||
                        sheets[1]?.coverImg ||
                        sheets[1]?.artwork,
                    icon: "folder-outline",
                    onPress: () => go(ROUTE_PATH.LIBRARY),
                },
                {
                    key: "local",
                    title: "本地音乐",
                    sub: localList.length
                        ? `离线可播 · ${localList.length} 首`
                        : "离线可播",
                    icon: "musical-note",
                    onPress: () => go(ROUTE_PATH.LOCAL),
                },
                {
                    key: "download",
                    title: "下载管理",
                    sub: queue.length
                        ? `${queue.length} 个下载任务`
                        : "下载队列与离线曲目",
                    icon: "arrow-down-tray",
                    onPress: () => go(ROUTE_PATH.DOWNLOADING),
                },
                {
                    key: "toplist",
                    title: "榜单",
                    sub: "飙升榜 / 热歌榜 / 新歌榜",
                    icon: "fire-outline",
                    onPress: () => go(ROUTE_PATH.TOP_LIST),
                },
                {
                    key: "recommend",
                    title: "推荐歌单",
                    sub: "网易云推荐 · 每日更新",
                    icon: "playlist",
                    onPress: () => go(ROUTE_PATH.RECOMMEND_SHEETS),
                },
            ];
        }
        if (pane === "discover") {
            return [
                {
                    key: "search",
                    title: "搜索",
                    sub: "歌名 · 艺人 · 专辑 · 单曲 / 专辑 / 歌手",
                    icon: "magnifying-glass",
                    onPress: () => go(ROUTE_PATH.SEARCH_PAGE),
                },
                {
                    key: "chat",
                    title: "AI 聊天",
                    sub: "自然语言点歌 · 本地模型 · 0 流量",
                    icon: "chat-bubble-oval-left-ellipsis",
                    iconTone: "blue",
                    onPress: () => go(ROUTE_PATH.AI_CHAT),
                },
            ];
        }
        if (pane === "netease") {
            const ncSongs = neteaseDaily.songs ?? [];
            return [
                {
                    key: "nc-daily",
                    title: "网易云每日推荐",
                    sub: neteaseAccount
                        ? ncSongs.length
                            ? `网易云 · ${ncSongs.length} 首 · 每日更新`
                            : "网易云 · 点击同步今日歌单"
                        : "未登录 · 去登录",
                    cover: ncSongs[0]?.artwork,
                    icon: "circle-stack",
                    tag: "网易云",
                    tagTone: "nc",
                    onPress: () => {
                        if (!neteaseAccount) {
                            go(ROUTE_PATH.NETEASE_ACCOUNT);
                        } else {
                            go(ROUTE_PATH.LOCAL_SHEET_DETAIL, {
                                id: NETEASE_DAILY_SHEET_ID,
                            });
                        }
                    },
                },
                {
                    key: "nc-account",
                    title: "账号与登录",
                    sub: neteaseAccount
                        ? `${neteaseAccount.nickname || "已登录"} · 已登录 · 云歌单已并入我的歌单`
                        : "未登录 · 仅用于歌单与每日推荐",
                    icon: "shield-keyhole-outline",
                    tag: neteaseAccount ? "已登录" : "去登录",
                    tagTone: neteaseAccount ? "ok" : "plain",
                    onPress: () => go(ROUTE_PATH.NETEASE_ACCOUNT),
                },
            ];
        }
        /* system */
        return [
            {
                key: "setting",
                title: "系统设置",
                sub: "主题 · 播放 · 歌词 · 存储 · 插件",
                icon: "cog-8-tooth",
                onPress: () => go(ROUTE_PATH.SETTING, { type: "root" }),
            },
            {
                key: "model",
                title: "本地模型",
                sub:
                    modelStatus.setup === "downloading"
                        ? "模型下载中…"
                        : modelInstalled
                            ? `${activeModel.name} · ${formatModelBytes(activeModel.sizeBytes)}`
                            : "未安装 · 点击安装",
                icon: "circle-stack",
                tag:
                    modelStatus.setup === "downloading"
                        ? "下载中"
                        : modelInstalled
                            ? "已安装"
                            : "未安装",
                tagTone: modelInstalled ? "ok" : "plain",
                onPress: () => {
                    onClose();
                    setTimeout(openModelSetup, 80);
                },
            },
            {
                key: "plugin",
                title: "插件管理",
                sub: `内置网易云插件 · 共 ${pluginCount} 个 · 导入 / 启用`,
                icon: "playlist",
                onPress: () => go(ROUTE_PATH.SETTING, { type: "plugin" }),
            },
            {
                key: "update",
                title: "检查更新",
                sub: `当前 ${DeviceInfo.getVersion()} · 国内直连`,
                icon: "arrow-down-tray",
                onPress: () => {
                    onClose();
                    setTimeout(
                        () => checkUpdateAndShowResult(false, false),
                        80,
                    );
                },
            },
            {
                key: "about",
                title: "关于 ALmusic",
                sub: "本地优先 · 无账号 · AGPL-3.0",
                icon: "information-circle",
                onPress: () => {
                    onClose();
                    setTimeout(() => {
                        showDialog("SimpleDialog", {
                            title: "关于 ALmusic",
                            okText: "好的",
                            content: `版本 ${DeviceInfo.getVersion()} · AL·POD · 滚轮随身听\n本地优先 · 无账号 · 所有数据只保存在本机`,
                        });
                    }, 80);
                },
            },
        ];
    }, [
        pane,
        currentMusic,
        dailyList.length,
        aiCover,
        history,
        sheets,
        localList.length,
        queue.length,
        neteaseAccount,
        neteaseDaily,
        modelStatus.setup,
        modelInstalled,
        activeModel,
        pluginCount,
        go,
        onClose,
        onOpenDeck,
        onOpenPlayer,
    ]);

    const rowsRef = useRef(rows);
    rowsRef.current = rows;
    const selRef = useRef(0);
    selRef.current = sel;

    const selectRow = useCallback((next: number) => {
        const len = rowsRef.current.length;
        if (!len) {
            return;
        }
        const clamped = Math.max(0, Math.min(len - 1, next));
        if (clamped === selRef.current) {
            return;
        }
        setSel(clamped);
        const y = rowY.current.get(clamped);
        if (y !== undefined) {
            scrollRef.current?.scrollTo({
                y: Math.max(0, y - 96),
                animated: true,
            });
        }
    }, []);

    /* 滚轮：转 = 翻行滚动；AL = 打开当前行；MENU = 回根菜单 / 关闭 */
    const register = useContext(PodRegisterContext);
    const handlersRef = useRef<PodWheelHandlers>({});
    handlersRef.current = {
        onNotch: dir => {
            selectRow(selRef.current + dir);
        },
        onAl: () => {
            const row = rowsRef.current[selRef.current];
            row?.onPress();
        },
        onMenu: () => {
            if (paneRef.current !== "root") {
                setPane("root");
                setSel(0);
            } else {
                onClose();
            }
        },
    };
    useEffect(() => {
        if (!open) {
            return;
        }
        return register("sidebar", handlersRef);
    }, [open, register]);

    const translateX = anim.interpolate({
        inputRange: [0, 1],
        outputRange: [-312, 0],
    });
    const sideOpacity = anim.interpolate({
        inputRange: [0, 1],
        outputRange: [0.4, 1],
    });
    const paneTranslate = paneAnim.interpolate({
        inputRange: [0, 1],
        outputRange: [14, 0],
    });

    return (
        <View
            pointerEvents={open ? "auto" : "none"}
            style={styles.root}>
            <Animated.View
                style={[styles.scrim, { opacity: anim }]}>
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="关闭侧边栏"
                    onPress={onClose}
                    style={StyleSheet.absoluteFill}
                />
            </Animated.View>
            <Animated.View
                style={[
                    styles.side,
                    { opacity: sideOpacity, transform: [{ translateX }] },
                ]}>
                {pane === "root" ? (
                    <View style={styles.head}>
                        <Text style={styles.brand}>
                            AL<Text style={styles.brandDot}>·</Text>POD{" "}
                            <Text style={styles.brandSub}>菜单</Text>
                        </Text>
                        <Pressable
                            accessibilityRole="button"
                            accessibilityLabel="关闭侧边栏"
                            onPress={() => {
                                podHaptic(12);
                                onClose();
                            }}
                            style={({ pressed }) => [
                                styles.closeBtn,
                                pressed && styles.pressed,
                            ]}>
                            <Icon name="x-mark" size={15} color={P.darkText} />
                        </Pressable>
                    </View>
                ) : (
                    <View style={styles.head}>
                        <Pressable
                            accessibilityRole="button"
                            accessibilityLabel="返回根菜单"
                            onPress={() => {
                                podHaptic(12);
                                setPane("root");
                                setSel(0);
                            }}
                            style={({ pressed }) => [
                                styles.closeBtn,
                                pressed && styles.pressed,
                            ]}>
                            <Icon
                                name="arrow-left"
                                size={15}
                                color={P.darkText}
                            />
                        </Pressable>
                        <Text style={styles.headTitle}>
                            {PANE_TITLE[pane]}
                        </Text>
                        <View style={styles.headSpacer} />
                    </View>
                )}

                <Animated.View
                    style={[
                        styles.paneWrap,
                        { opacity: paneAnim, transform: [{ translateX: paneTranslate }] },
                    ]}>
                    <ScrollView
                        ref={scrollRef}
                        showsVerticalScrollIndicator={false}
                        contentContainerStyle={styles.list}>
                        {pane === "root" && !currentMusic ? (
                            <Text style={styles.emptyNow}>还没有正在播放</Text>
                        ) : null}
                        {rows.map((row, index) => {
                            const active = index === sel;
                            const tile = TILE[row.iconTone ?? "dark"];
                            return (
                                <React.Fragment key={row.key}>
                                    {pane === "root" &&
                                    row.key === "g-music" ? (
                                            <View style={styles.hsect}>
                                                <Text style={styles.hsectT}>
                                                全部功能
                                                </Text>
                                                <Text style={styles.hsectN}>
                                                    {rows.filter(r =>
                                                        r.key.startsWith("g-"),
                                                    ).length}{" "}
                                                组
                                                </Text>
                                            </View>
                                        ) : null}
                                    <Pressable
                                        accessibilityRole="button"
                                        accessibilityLabel={row.title}
                                        onPress={() => {
                                            podHaptic(12);
                                            setSel(index);
                                            row.onPress();
                                        }}
                                        onLayout={e => {
                                            rowY.current.set(
                                                index,
                                                e.nativeEvent.layout.y,
                                            );
                                        }}
                                        style={({ pressed }) => [
                                            styles.row,
                                            row.isNow && styles.nowRow,
                                            active && styles.rowSel,
                                            pressed && styles.pressed,
                                        ]}>
                                        {row.isNow ? (
                                            <EqBars style={styles.nowEq} />
                                        ) : null}
                                        {row.cover ? (
                                            <Cover
                                                uri={row.cover}
                                                size={34}
                                                radius={8}
                                                style={styles.rowCover}
                                            />
                                        ) : row.icon ? (
                                            <LinearGradient
                                                colors={tile.colors}
                                                style={styles.tile}>
                                                <Icon
                                                    name={row.icon}
                                                    size={14}
                                                    color={tile.icon}
                                                />
                                            </LinearGradient>
                                        ) : null}
                                        <View style={styles.rowMain}>
                                            <Text
                                                numberOfLines={1}
                                                style={styles.rowT}>
                                                {row.title}
                                            </Text>
                                            {row.sub ? (
                                                <Text
                                                    numberOfLines={1}
                                                    style={styles.rowS}>
                                                    {row.sub}
                                                </Text>
                                            ) : null}
                                        </View>
                                        {row.tag ? (
                                            <Tag
                                                text={row.tag}
                                                tone={row.tagTone}
                                            />
                                        ) : row.dur ? (
                                            <Text style={styles.rowDur}>
                                                {row.dur}
                                            </Text>
                                        ) : (
                                            <Icon
                                                name="chevron-right"
                                                size={15}
                                                color="#9AA1AB"
                                                style={styles.chev}
                                            />
                                        )}
                                        <View
                                            pointerEvents="none"
                                            style={styles.rowLine}
                                        />
                                    </Pressable>
                                </React.Fragment>
                            );
                        })}
                    </ScrollView>
                    <View style={styles.foot}>
                        <Text numberOfLines={1} style={styles.footText}>
                            {pane === "root"
                                ? "转滚轮滚动 · AL 打开 · MENU 返回"
                                : "AL 打开 · 左上返回 / MENU 回根菜单"}
                        </Text>
                    </View>
                </Animated.View>
            </Animated.View>
        </View>
    );
}

export default React.memo(Sidebar);

const styles = StyleSheet.create({
    hsect: {
        flexDirection: "row",
        alignItems: "baseline",
        justifyContent: "space-between",
        paddingHorizontal: 16,
        paddingTop: 12,
        paddingBottom: 4,
    },
    hsectT: {
        fontSize: 11,
        fontWeight: "700",
        color: P.ink,
        letterSpacing: 0.2,
    },
    hsectN: {
        fontFamily: MONO_FONT,
        fontSize: 10,
        fontWeight: "600",
        color: P.ink2,
    },
    root: {
        position: "absolute",
        left: 0,
        right: 0,
        top: 46,
        bottom: 0,
        zIndex: 40,
    },
    scrim: {
        ...StyleSheet.absoluteFillObject,
        backgroundColor: P.scrim,
    },
    side: {
        position: "absolute",
        left: 0,
        top: 0,
        bottom: 0,
        width: SIDE_WIDTH,
        backgroundColor: "#F5F3EF",
        borderRightWidth: 1,
        borderRightColor: "rgba(86,78,64,0.16)",
        elevation: 24,
        shadowColor: "#262016",
        shadowOpacity: 0.4,
        shadowRadius: 22,
        shadowOffset: { width: 10, height: 0 },
        overflow: "hidden",
    },
    head: {
        height: 50,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        paddingLeft: 16,
        paddingRight: 10,
        borderBottomWidth: 1,
        borderBottomColor: P.hairline,
        backgroundColor: "rgba(255,255,255,0.7)",
    },
    brand: {
        fontSize: 11.5,
        fontWeight: "800",
        letterSpacing: 2.3,
        color: P.ink,
    },
    brandDot: {
        color: P.blue,
    },
    brandSub: {
        fontSize: 10,
        fontWeight: "600",
        letterSpacing: 1,
        color: P.ink2,
    },
    headTitle: {
        flex: 1,
        textAlign: "center",
        fontSize: 14.5,
        fontWeight: "700",
        color: P.ink,
    },
    headSpacer: {
        width: 36,
        height: 36,
    },
    closeBtn: {
        width: 36,
        height: 36,
        borderRadius: 9,
        backgroundColor: P.darkLo,
        alignItems: "center",
        justifyContent: "center",
        elevation: 3,
    },
    pressed: {
        opacity: 0.72,
    },
    paneWrap: {
        flex: 1,
        minHeight: 0,
    },
    list: {
        paddingTop: 2,
        paddingBottom: 8,
    },
    emptyNow: {
        paddingHorizontal: 16,
        paddingVertical: 12,
        fontSize: 11.5,
        color: P.ink2,
    },
    row: {
        flexDirection: "row",
        alignItems: "center",
        minHeight: 50,
        paddingVertical: 7,
        paddingLeft: 16,
        paddingRight: 12,
        position: "relative",
    },
    nowRow: {
        minHeight: 56,
        backgroundColor: "rgba(46,107,230,0.065)",
        marginBottom: 2,
    },
    rowSel: {
        backgroundColor: "rgba(46,107,230,0.10)",
    },
    nowEq: {
        width: 18,
        marginRight: 8,
    },
    rowCover: {
        marginRight: 10,
    },
    tile: {
        width: 28,
        height: 28,
        borderRadius: 7,
        alignItems: "center",
        justifyContent: "center",
        marginRight: 10,
        elevation: 2,
    },
    rowMain: {
        flex: 1,
        minWidth: 0,
    },
    rowT: {
        fontSize: 14,
        fontWeight: "600",
        lineHeight: 19,
        color: P.ink,
    },
    rowS: {
        marginTop: 2,
        fontSize: 10.5,
        fontWeight: "500",
        lineHeight: 14,
        color: P.ink2,
    },
    rowDur: {
        marginLeft: 8,
        fontFamily: "monospace",
        fontSize: 10,
        color: P.ink2,
    },
    chev: {
        marginLeft: 6,
    },
    rowLine: {
        position: "absolute",
        left: 58,
        right: 10,
        bottom: 0,
        height: 1,
        backgroundColor: P.hairline,
    },
    foot: {
        paddingHorizontal: 12,
        paddingTop: 7,
        paddingBottom: 9,
        borderTopWidth: 1,
        borderTopColor: P.hairline,
    },
    footText: {
        textAlign: "center",
        fontSize: 10,
        fontWeight: "600",
        letterSpacing: 0.4,
        color: P.ink2,
    },
});
