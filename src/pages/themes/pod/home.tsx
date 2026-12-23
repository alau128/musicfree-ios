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
    StyleSheet,
    Text,
    View,
} from "react-native";
import LinearGradient from "react-native-linear-gradient";
import { useAtomValue } from "jotai";
import Icon from "@/components/base/icon";
import FastImage from "@/components/base/fastImage";
import { ImgAsset } from "@/constants/assetsConst";
import { useSheetItem, useSheetsBase } from "@/core/musicSheet";
import { useMusicHistory } from "@/core/musicHistory";
import PluginManager from "@/core/pluginManager";
import { ROUTE_PATH, useNavigate } from "@/core/router";
import { neteaseAccountAtom } from "@/core/netease/session";
import {
    isNeteaseSheetId,
    loadNeteaseDaily,
    neteaseDailyAtom,
} from "@/core/netease/cloud";
import {
    aiDailyStatusAtom,
    getLatestRecord,
} from "@/pages/aiDaily/aiDailyService";
import useAiDailyAutoTrigger from "@/pages/aiDaily/useAiDailyAutoTrigger";
import { useInfiniteAutoExtend } from "@/pages/aiDaily/infiniteService";
import useGetTopList from "@/pages/topList/hooks/useGetTopList";
import { pluginsTopListAtom } from "@/pages/topList/store/atoms";
import { useOnlineSheets } from "@/hooks/useOnlineSheets";
import Toast from "@/utils/toast";
import { P, pad2 } from "./theme";
import {
    AmbientDye,
    CoverReflection,
    MiniPlayer,
    podHaptic,
} from "./components";
import {
    PodRegisterContext,
    PodWheelHandlers,
    usePodShellScale,
} from "./device";
import { playAllInPodPlayer } from "./deviceState";

interface FlowItem {
    key: string;
    name: string;
    sub: string;
    cover?: string | null;
    special?: "deck" | "chat" | "search";
    tint: string;
    onActivate: () => void;
}

const CARD = 232;

const wrapIndex = (value: number, len: number) =>
    ((Math.round(value) % len) + len) % len;

function cardTransform(d: number) {
    const ad = Math.abs(d);
    const sg = d < 0 ? -1 : 1;
    let x = 116;
    let z = -120;
    let ry = 56;
    let op = 1;
    if (ad <= 1) {
        x = 116 * ad;
        z = -120 * ad;
        ry = 56 * ad;
        op = 1;
    } else if (ad <= 2) {
        x = 116 + (ad - 1) * 64;
        z = -120 - (ad - 1) * 92;
        ry = 56 + (ad - 1) * 6;
        op = 1 - (ad - 1) * 0.68;
    } else if (ad <= 3) {
        x = 180 + (ad - 2) * 44;
        z = -212 - (ad - 2) * 80;
        ry = 62 + (ad - 2) * 4;
        op = 0.32 * (1 - (ad - 2));
    } else {
        x = 224;
        z = -292;
        ry = 66;
        op = 0;
    }
    const scale = Math.max(0.72, 1 + z / 1100);
    return {
        transform: [
            { perspective: 900 },
            { translateX: sg * x },
            { rotateY: `${-sg * ry}deg` },
            { scale },
        ],
        opacity: Math.max(0, op),
    };
}

const SPECIAL_COLORS: Record<string, string[]> = {
    deck: ["#6D8FB6", "#3C5878", "#22364F"],
    chat: ["#7FA9FF", "#4D86EE", "#1F4BB5"],
    search: ["#8B95A3", "#5A6470", "#2F353D"],
};
const SPECIAL_ICONS = {
    deck: "playlist",
    chat: "chat-bubble-oval-left-ellipsis",
    search: "magnifying-glass",
} as const;

function Caption({
    sel,
    title,
    sub,
}: {
    sel: number;
    title: string;
    sub: string;
}) {
    const anim = useRef(new Animated.Value(1)).current;
    const first = useRef(true);
    useEffect(() => {
        if (first.current) {
            first.current = false;
            return;
        }
        anim.setValue(0);
        Animated.timing(anim, {
            toValue: 1,
            duration: 220,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
        }).start();
    }, [sel, anim]);
    return (
        <Animated.View
            style={[
                styles.cap,
                {
                    opacity: anim,
                    transform: [
                        {
                            translateY: anim.interpolate({
                                inputRange: [0, 1],
                                outputRange: [8, 0],
                            }),
                        },
                    ],
                },
            ]}>
            <Text numberOfLines={1} style={styles.capT}>
                {title}
            </Text>
            <Text numberOfLines={1} style={styles.capS}>
                {sub}
            </Text>
        </Animated.View>
    );
}

/** 舞台层：Cover Flow 10 卡 + 封面染色 + 倒影 + 扫光 + 下方「正在播放」迷你胶囊 */
function StageLayer({
    onOpenSidebar,
    onOpenDeck,
}: {
    onOpenSidebar: () => void;
    onOpenDeck: () => void;
}) {
    useAiDailyAutoTrigger();
    useInfiniteAutoExtend();
    const { bleedTop } = usePodShellScale();
    const navigate = useNavigate();
    const sheets = useSheetsBase();
    const history = useMusicHistory();
    useAtomValue(aiDailyStatusAtom);
    const latestRecord = getLatestRecord();
    const dailySheet = useSheetItem(latestRecord?.sheetId ?? "__no_daily__");
    const online = useOnlineSheets(10);
    const neteaseAccount = useAtomValue(neteaseAccountAtom);
    const neteaseDaily = useAtomValue(neteaseDailyAtom);

    const topHash = useMemo(
        () =>
            PluginManager.getSortedPluginsWithAbility("getTopLists")[0]
                ?.hash ?? "",
        [],
    );
    const getTopList = useGetTopList();
    const topLists = useAtomValue(pluginsTopListAtom);
    useEffect(() => {
        if (topHash) {
            getTopList(topHash);
        }
    }, [getTopList, topHash]);
    const charts = useMemo(() => {
        const res = topLists[topHash];
        const groups = res?.data ?? [];
        const arr: Array<{
            pluginHash: string;
            item: IMusic.IMusicSheetItemBase;
        }> = [];
        groups.forEach(group => {
            (group.data ?? []).forEach(item => {
                if (arr.length < 3) {
                    arr.push({ pluginHash: topHash, item });
                }
            });
        });
        if (arr.length) {
            return arr;
        }
        return online.slice(0, 3);
    }, [online, topHash, topLists]);

    const dailyList = dailySheet.musicList ?? [];
    const dailyCover =
        dailySheet.coverImg || dailySheet.artwork || dailyList[0]?.artwork;
    const createdSheets = sheets.filter(
        sheet =>
            sheet.id !== "favorite" &&
            !isNeteaseSheetId(sheet.id) &&
            !sheet.title?.startsWith("AI日推 "),
    );
    const neteaseSongs = neteaseDaily.songs ?? [];
    const neteaseCover = neteaseSongs[0]?.artwork;
    const firstSheetCover =
        createdSheets[0]?.coverImg ||
        createdSheets[0]?.artwork ||
        sheets[0]?.coverImg ||
        sheets[0]?.artwork;
    const deckTracks = dailyList.length ? dailyList : history;

    const items: FlowItem[] = [
        {
            key: "ai",
            name: "AI 日推",
            sub: dailyList.length
                ? `每日 ${dailyList.length} 首 · 本地模型 · 0 流量`
                : "今日日推还没生成 · 点开生成",
            cover: dailyCover,
            tint: "#466EDC",
            onActivate: () => navigate(ROUTE_PATH.AI_DAILY),
        },
        {
            key: "daily",
            name: "网易云每日推荐",
            sub: neteaseAccount
                ? neteaseDaily.state === "loading"
                    ? "云端 · 正在读取…"
                    : neteaseSongs.length
                        ? `云端 · ${neteaseSongs.length} 首 · 实时更新`
                        : "云端 · 点击同步今日歌单"
                : "未登录 · 点击登录网易云",
            cover: neteaseCover,
            tint: "#D65640",
            onActivate: () => {
                if (!neteaseAccount) {
                    navigate(ROUTE_PATH.NETEASE_ACCOUNT);
                    return;
                }
                if (neteaseSongs.length) {
                    playAllInPodPlayer(neteaseSongs);
                    Toast.success("正在播放 · 网易云每日推荐");
                } else {
                    loadNeteaseDaily(true).catch(() => {});
                    Toast.warn("正在同步网易云每日推荐…");
                }
            },
        },
        {
            key: "night",
            name: "我的歌单",
            sub: `${createdSheets.length} 张 · 我创建`,
            cover: firstSheetCover,
            tint: "#6E5CD6",
            onActivate: () => navigate(ROUTE_PATH.LIBRARY),
        },
        {
            key: "recent",
            name: "最近播放",
            sub: `最近 ${history.length} 首`,
            cover: history[0]?.artwork,
            tint: "#C49246",
            onActivate: () => {
                if (history.length) {
                    playAllInPodPlayer(history);
                    Toast.success("正在播放 · 最近播放");
                } else {
                    navigate(ROUTE_PATH.HISTORY);
                }
            },
        },
        {
            key: "chart1",
            name: "榜单",
            sub: charts.length
                ? `飙升榜 / 热歌榜 / 新歌榜 · ${charts.length} 榜`
                : "飙升榜 / 热歌榜 / 新歌榜",
            cover: charts[0]?.item?.coverImg || charts[0]?.item?.artwork,
            tint: "#D64C60",
            onActivate: () => navigate(ROUTE_PATH.TOP_LIST),
        },
        {
            key: "rec1",
            name: "推荐歌单",
            sub: "网易云推荐 · 每日更新",
            cover: online[0]?.item?.coverImg || online[0]?.item?.artwork,
            tint: "#4094A0",
            onActivate: () => navigate(ROUTE_PATH.RECOMMEND_SHEETS),
        },
        {
            key: "infinite",
            name: "无限听",
            sub: "AI 连续放送 · 0 流量",
            cover: dailyCover,
            tint: "#6C5CE7",
            onActivate: () => navigate(ROUTE_PATH.AI_DAILY, { tab: "inf" }),
        },
        {
            key: "deck",
            name: "挑歌卡组",
            sub: "试听 30 秒 · 跳过 / 入队 / 收藏",
            special: "deck",
            tint: "#3C5878",
            onActivate: () => {
                if (deckTracks.length) {
                    onOpenDeck();
                } else {
                    Toast.warn("暂无曲目可试听");
                }
            },
        },
        {
            key: "chat",
            name: "AI 聊天",
            sub: "自然语言点歌 · 本地模型",
            special: "chat",
            tint: "#4D86EE",
            onActivate: () => navigate(ROUTE_PATH.AI_CHAT),
        },
        {
            key: "search",
            name: "搜索",
            sub: "歌名 · 艺人 · 专辑",
            special: "search",
            tint: "#5A6470",
            onActivate: () => navigate(ROUTE_PATH.SEARCH_PAGE),
        },
    ];
    const len = items.length;

    const [selF, setSelF] = useState(0);
    const selFRef = useRef(0);
    const selRaf = useRef(0);

    /* 每帧最多提交一次状态：快速拨轮/惯性滑动时不逐事件重渲染 10 张卡片 */
    const queueSelF = useCallback((next: number) => {
        selFRef.current = next;
        if (selRaf.current) {
            return;
        }
        selRaf.current = requestAnimationFrame(() => {
            selRaf.current = 0;
            setSelF(selFRef.current);
        });
    }, []);
    const changeSelF = useCallback((next: number) => {
        if (selRaf.current) {
            cancelAnimationFrame(selRaf.current);
            selRaf.current = 0;
        }
        selFRef.current = next;
        setSelF(next);
    }, []);
    useEffect(() => {
        return () => {
            if (selRaf.current) {
                cancelAnimationFrame(selRaf.current);
                selRaf.current = 0;
            }
        };
    }, []);

    const sel = wrapIndex(selF, len);
    const selItem = items[sel];
    const centerHasCover = !selItem?.special && !!selItem?.cover;

    /* 落位扫光 */
    const sweep = useRef(new Animated.Value(0)).current;
    const runSweep = useCallback(() => {
        sweep.stopAnimation();
        sweep.setValue(0);
        Animated.timing(sweep, {
            toValue: 1,
            duration: 520,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
        }).start();
    }, [sweep]);

    const activateItem = useCallback((item: FlowItem) => {
        item.onActivate();
    }, []);

    /* 注册滚轮 / 五键处理器（左右、下键由外壳统一处理） */
    const register = useContext(PodRegisterContext);
    const handlersRef = useRef<PodWheelHandlers>({});
    handlersRef.current = {
        onAngle: d => {
            queueSelF(selFRef.current + d / 0.5);
        },
        onNotch: () => {
            runSweep();
        },
        onEnd: hadInertia => {
            const rounded = Math.round(selFRef.current);
            const target = wrapIndex(rounded, len);
            const diff = Math.abs(selFRef.current - rounded);
            changeSelF(target);
            if (diff > 0.06 || hadInertia) {
                podHaptic(14);
            }
        },
        onAl: () => {
            const it = items[wrapIndex(selFRef.current, len)];
            if (it) {
                activateItem(it);
            }
        },
        onMenu: () => {
            onOpenSidebar();
        },
    };
    useEffect(() => register("stage", handlersRef), [register]);

    const pressCard = (index: number) => {
        podHaptic(12);
        if (index !== sel) {
            let delta = index - wrapIndex(selFRef.current, len);
            if (delta > len / 2) delta -= len;
            if (delta < -len / 2) delta += len;
            changeSelF(Math.round(selFRef.current) + delta);
            return;
        }
        activateItem(items[index]);
    };

    return (
        <View style={styles.root}>
            <AmbientDye
                uri={!selItem?.special ? selItem?.cover : null}
                tint={selItem?.tint}
                bleedTop={bleedTop}
            />
            {/* 顶部悬浮行：左上「菜单」 + AL·POD 字标 + 设备读数 */}
            <View style={styles.top}>
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="打开侧边栏"
                    onPress={() => {
                        podHaptic(12);
                        onOpenSidebar();
                    }}
                    style={({ pressed }) => [
                        styles.menuBtn,
                        pressed && styles.menuBtnPressed,
                    ]}>
                    <Icon name="bars-3" size={15} color={P.ink} />
                    <Text style={styles.menuBtnText}>菜单</Text>
                </Pressable>
                <Text style={styles.word}>
                    AL<Text style={styles.wordDot}>·</Text>POD
                </Text>
                <Text style={styles.count}>
                    {pad2(sel + 1)} / {pad2(len)}
                </Text>
            </View>

            <View style={styles.stagewrap}>
                <View style={styles.flow}>
                    {items.map((item, index) => {
                        let d = index - selF;
                        d = ((d % len) + len) % len;
                        if (d >= len / 2) {
                            d -= len;
                        }
                        const t = cardTransform(d);
                        const isCenter = Math.abs(d) < 0.5;
                        return (
                            <Pressable
                                key={item.key}
                                accessibilityRole="button"
                                accessibilityLabel={item.name}
                                onPress={() => pressCard(index)}
                                style={[
                                    styles.card,
                                    t,
                                    {
                                        zIndex: Math.round(
                                            30 - Math.abs(d) * 10,
                                        ),
                                        elevation: isCenter ? 14 : 0,
                                    },
                                ]}>
                                {isCenter ? (
                                    <View
                                        pointerEvents="none"
                                        style={styles.cardRing}
                                    />
                                ) : null}
                                <View style={styles.cardInner}>
                                    {item.special ? (
                                        <LinearGradient
                                            colors={
                                                SPECIAL_COLORS[item.special]
                                            }
                                            start={{ x: 0.3, y: 0.18 }}
                                            end={{ x: 1, y: 1 }}
                                            style={styles.specialCard}>
                                            <Icon
                                                name={
                                                    SPECIAL_ICONS[
                                                        item.special
                                                    ]
                                                }
                                                size={52}
                                                color="#FFFFFF"
                                            />
                                            <Text style={styles.specialText}>
                                                {item.name}
                                            </Text>
                                        </LinearGradient>
                                    ) : (
                                        <FastImage
                                            source={item.cover ?? undefined}
                                            placeholderSource={
                                                ImgAsset.albumDefault
                                            }
                                            style={styles.cardImg}
                                        />
                                    )}
                                    <LinearGradient
                                        pointerEvents="none"
                                        colors={[
                                            "rgba(255,255,255,0.36)",
                                            "rgba(255,255,255,0.07)",
                                            "rgba(255,255,255,0)",
                                        ]}
                                        locations={[0, 0.3, 0.52]}
                                        start={{ x: 0, y: 0 }}
                                        end={{ x: 1, y: 1 }}
                                        style={StyleSheet.absoluteFill}
                                    />
                                    {!isCenter ? (
                                        <View
                                            pointerEvents="none"
                                            style={[
                                                styles.sideVeil,
                                                {
                                                    opacity: Math.min(
                                                        0.34,
                                                        Math.abs(d) * 0.26,
                                                    ),
                                                },
                                            ]}
                                        />
                                    ) : (
                                        <Animated.View
                                            pointerEvents="none"
                                            style={[
                                                styles.sweep,
                                                {
                                                    opacity: sweep.interpolate(
                                                        {
                                                            inputRange: [
                                                                0, 0.15, 0.85, 1,
                                                            ],
                                                            outputRange: [
                                                                0, 0.9, 0.9, 0,
                                                            ],
                                                        },
                                                    ),
                                                    transform: [
                                                        {
                                                            translateX:
                                                                sweep.interpolate(
                                                                    {
                                                                        inputRange:
                                                                            [
                                                                                0, 1,
                                                                            ],
                                                                        outputRange:
                                                                            [
                                                                                -160,
                                                                                240,
                                                                            ],
                                                                    },
                                                                ),
                                                        },
                                                        {
                                                            skewX: "-18deg",
                                                        },
                                                    ],
                                                },
                                            ]}>
                                            <LinearGradient
                                                colors={[
                                                    "rgba(255,255,255,0)",
                                                    "rgba(255,255,255,0.55)",
                                                    "rgba(255,255,255,0)",
                                                ]}
                                                start={{ x: 0, y: 0 }}
                                                end={{ x: 1, y: 0 }}
                                                style={
                                                    StyleSheet.absoluteFill
                                                }
                                            />
                                        </Animated.View>
                                    )}
                                </View>
                            </Pressable>
                        );
                    })}
                    {centerHasCover ? (
                        <View pointerEvents="none" style={styles.refl}>
                            <CoverReflection
                                uri={selItem.cover}
                                width={212}
                                height={58}
                                radius={14}
                                opacity={0.42}
                                fadeFrom={0.6}
                                fadeEnd={0.92}
                            />
                        </View>
                    ) : null}
                </View>

                <Caption
                    sel={sel}
                    title={selItem?.name ?? ""}
                    sub={selItem?.sub ?? ""}
                />

                <View style={styles.pager}>
                    {items.map((item, i) => (
                        <View
                            key={item.key}
                            style={[
                                styles.pagerDot,
                                i === sel && styles.pagerDotOn,
                            ]}
                        />
                    ))}
                </View>

                <View style={styles.miniWrap}>
                    <MiniPlayer />
                </View>
            </View>
        </View>
    );
}

export default React.memo(StageLayer);

const styles = StyleSheet.create({
    root: {
        flex: 1,
        backgroundColor: "transparent",
    },
    top: {
        height: 46,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        paddingHorizontal: 20,
        zIndex: 6,
    },
    menuBtn: {
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        height: 38,
        paddingLeft: 10,
        paddingRight: 12,
        borderRadius: 12,
        backgroundColor: "rgba(255,255,255,0.68)",
        borderWidth: 1,
        borderColor: "rgba(86,78,64,0.14)",
        elevation: 2,
    },
    menuBtnPressed: {
        transform: [{ scale: 0.97 }],
        opacity: 0.85,
    },
    menuBtnText: {
        fontSize: 11,
        fontWeight: "800",
        letterSpacing: 0.88,
        color: P.ink,
    },
    word: {
        fontSize: 11,
        fontWeight: "800",
        letterSpacing: 2.64,
        color: P.ink,
    },
    wordDot: {
        color: P.blue,
    },
    count: {
        minWidth: 76,
        textAlign: "right",
        fontFamily: "monospace",
        fontSize: 10.5,
        fontWeight: "600",
        letterSpacing: 0.84,
        color: P.ink2,
    },
    stagewrap: {
        flex: 1,
        minHeight: 0,
        position: "relative",
        overflow: "hidden",
        zIndex: 3,
    },
    flow: {
        flex: 1,
        minHeight: 250,
        position: "relative",
        zIndex: 3,
    },
    card: {
        position: "absolute",
        left: "50%",
        top: "50%",
        width: CARD,
        height: CARD,
        marginLeft: -CARD / 2,
        marginTop: -CARD / 2,
        borderRadius: 15,
        backgroundColor: "#EFEDE8",
        shadowColor: "#262016",
        shadowOpacity: 0.3,
        shadowRadius: 18,
        shadowOffset: { width: 0, height: 12 },
    },
    cardRing: {
        position: "absolute",
        left: -3.5,
        top: -3.5,
        width: CARD + 7,
        height: CARD + 7,
        borderRadius: 17.5,
        borderWidth: 2,
        borderColor: "rgba(46,107,230,0.55)",
        backgroundColor: "rgba(255,255,255,0.92)",
    },
    cardInner: {
        ...StyleSheet.absoluteFillObject,
        borderRadius: 15,
        overflow: "hidden",
        backgroundColor: "#EFEDE8",
    },
    cardImg: {
        width: "100%",
        height: "100%",
    },
    specialCard: {
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
        gap: 12,
    },
    specialText: {
        fontSize: 13,
        fontWeight: "700",
        letterSpacing: 1.82,
        color: "#FFFFFF",
    },
    sideVeil: {
        ...StyleSheet.absoluteFillObject,
        backgroundColor: "#F4F2EE",
    },
    sweep: {
        position: "absolute",
        top: -70,
        bottom: -70,
        left: 0,
        width: 162,
        zIndex: 8,
    },
    refl: {
        position: "absolute",
        left: "50%",
        top: "50%",
        width: 212,
        height: 58,
        marginLeft: -106,
        marginTop: 120,
        zIndex: 1,
    },
    cap: {
        alignItems: "center",
        paddingTop: 4,
        paddingHorizontal: 24,
        zIndex: 5,
    },
    capT: {
        fontSize: 26,
        fontWeight: "700",
        letterSpacing: -0.26,
        lineHeight: 31,
        color: P.ink,
    },
    capS: {
        marginTop: 5,
        fontSize: 12,
        fontWeight: "500",
        lineHeight: 17,
        color: P.ink2,
    },
    pager: {
        flexDirection: "row",
        justifyContent: "center",
        alignItems: "center",
        gap: 5,
        height: 10,
        marginTop: 12,
    },
    pagerDot: {
        width: 6,
        height: 6,
        borderRadius: 3,
        backgroundColor: "rgba(25,27,32,0.16)",
    },
    pagerDotOn: {
        width: 20,
        backgroundColor: P.blue,
    },
    miniWrap: {
        paddingTop: 8,
        paddingHorizontal: 20,
    },
});