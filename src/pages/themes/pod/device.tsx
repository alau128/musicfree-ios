import React, {
    useCallback,
    useEffect,
    useRef,
    useState,
} from "react";
import {
    Animated,
    Easing,
    Modal,
    PanResponder,
    StyleSheet,
    Text,
    useWindowDimensions,
    View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useNavigation } from "@react-navigation/native";
import { useAtomValue } from "jotai";
import StatusBar from "@/components/base/statusBar";
import TrackPlayer, {
    useCurrentMusic,
    useMusicState,
    useProgress,
} from "@/core/trackPlayer";
import { musicIsPaused } from "@/utils/trackUtils";
import PersistStatus from "@/utils/persistStatus";
import Toast from "@/utils/toast";
import { useSheetItem } from "@/core/musicSheet";
import { useMusicHistory } from "@/core/musicHistory";
import {
    aiDailyStatusAtom,
    getLatestRecord,
} from "@/pages/aiDaily/aiDailyService";
import Deck from "@/pages/aiDaily/components/deck";
import {
    podPlayerRequestAtom,
    podSidebarRequestAtom,
} from "./deviceState";
import { P } from "./theme";
import { CeramicBg, WheelDeck } from "./components";
import StageLayer from "./home";
import PlayerLayer from "./player";
import Sidebar from "./sidebar";

/** 主页面设计基准尺寸（390×860 原型去掉 44 状态条 = 390×816） */
const DESIGN_W = 390;
const DESIGN_H = 816;

/** 主页面外壳等比缩放：任何机型都 1:1 保持原型比例；bleedTop 为状态栏向上溢出量（设计单位） */
export function usePodShellScale() {
    const insets = useSafeAreaInsets();
    const { width, height } = useWindowDimensions();
    const availH = height - insets.top - insets.bottom;
    const scale = Math.max(
        0.5,
        Math.min(1, width / DESIGN_W, availH / DESIGN_H),
    );
    return { scale, bleedTop: insets.top / scale };
}

export interface PodWheelHandlers {
    onAngle?: (delta: number) => void;
    onNotch?: (dir: number) => void;
    onAl?: () => void;
    onMenu?: () => void;
    onEnd?: (hadInertia: boolean) => void;
}

export type PodLayerId = "stage" | "player" | "sidebar";

type RegisterFn = (
    id: PodLayerId,
    ref: React.MutableRefObject<PodWheelHandlers>,
) => () => void;

export const PodRegisterContext = React.createContext<RegisterFn>(
    () => () => {},
);

const HINTS: Record<PodLayerId, Array<[string, string]>> = {
    stage: [
        ["转滚轮", " 翻卡"],
        ["AL", " 打开"],
        ["MENU", " 侧边栏"],
    ],
    sidebar: [
        ["转滚轮", " 滚动菜单"],
        ["AL", " 打开"],
        ["MENU", " 返回"],
    ],
    player: [
        ["拧滚轮", " 调进度"],
        ["AL", " 翻歌词"],
        ["MENU", " 更多"],
    ],
};

/**
 * AL·POD 主页面（常驻外壳）：状态条 + 屏幕区（舞台 / 侧边栏 / 播放器 三层切换）+ 下方滚轮控制台。
 * 不跳页 —— 其余功能（AI 日推 / 搜索 / 聊天 / 资料库 / 设置 …）都是全屏二级页（PodPage）。
 */
export default function PodDevice({
    initialLayer = "stage",
    onPlayerBack,
}: {
    initialLayer?: "stage" | "player";
    onPlayerBack?: () => void;
} = {}) {
    const insets = useSafeAreaInsets();
    const { scale } = usePodShellScale();
    const [layer, setLayer] = useState<PodLayerId>(initialLayer);
    const layerRef = useRef<PodLayerId>(initialLayer);
    const [sidebarOpen, setSidebarOpen] = useState(false);
    const sidebarOpenRef = useRef(false);
    sidebarOpenRef.current = sidebarOpen;
    const [deckOpen, setDeckOpen] = useState(false);
    const [hintSeen, setHintSeen] = useState(
        () => PersistStatus.get("pod.hintSeen") === true,
    );
    const [ledOn, setLedOn] = useState(false);
    const ledTimer = useRef<any>(null);

    const currentMusic = useCurrentMusic();
    const musicState = useMusicState();
    const paused = musicIsPaused(musicState);
    const progress = useProgress(500);

    /* 试听卡组票源：今日日推优先，否则最近播放 */
    useAtomValue(aiDailyStatusAtom);
    const latestRecord = getLatestRecord();
    const dailySheet = useSheetItem(latestRecord?.sheetId ?? "__no_daily__");
    const history = useMusicHistory();
    const dailyList = dailySheet.musicList ?? [];
    const deckTracks = dailyList.length ? dailyList : history;

    /* 层切换动画（进 / 退 ±24px + fade 260ms） */
    const anims = useRef({
        stage: new Animated.Value(initialLayer === "stage" ? 1 : 0),
        player: new Animated.Value(initialLayer === "player" ? 1 : 0),
    }).current;
    const layerDirRef = useRef(1);

    const showLayer = useCallback(
        (next: PodLayerId, dir?: number) => {
            const cur = layerRef.current;
            if (next === cur) {
                return;
            }
            const d = dir ?? (next === "player" ? 1 : -1);
            layerDirRef.current = d;
            layerRef.current = next;
            setLayer(next);
            const from = anims[cur as "stage" | "player"];
            const to = anims[next as "stage" | "player"];
            if (!from || !to) {
                return;
            }
            to.setValue(0);
            Animated.parallel([
                Animated.timing(from, {
                    toValue: 0,
                    duration: 160,
                    easing: Easing.in(Easing.quad),
                    useNativeDriver: true,
                }),
                Animated.timing(to, {
                    toValue: 1,
                    duration: 260,
                    easing: Easing.out(Easing.cubic),
                    useNativeDriver: true,
                }),
            ]).start();
        },
        [anims],
    );
    const backToStage = useCallback(() => {
        if (onPlayerBack) {
            onPlayerBack();
            return;
        }
        showLayer("stage");
    }, [showLayer, onPlayerBack]);

    const openSidebar = useCallback(() => {
        setSidebarOpen(open => !open);
    }, []);
    const closeSidebar = useCallback(() => {
        setSidebarOpen(false);
    }, []);
    const openDeck = useCallback(() => {
        setDeckOpen(true);
    }, []);
    const openDeckFromSidebar = useCallback(() => {
        setSidebarOpen(false);
        setDeckOpen(true);
    }, []);
    const openPlayerFromSidebar = useCallback(() => {
        setSidebarOpen(false);
        showLayer("player");
    }, [showLayer]);

    /* 二级页 → 主页面 的请求（goPodPlayer / openPodSidebar） */
    const playerReq = useAtomValue(podPlayerRequestAtom);
    const lastPlayerReq = useRef(playerReq);
    useEffect(() => {
        if (playerReq !== lastPlayerReq.current) {
            lastPlayerReq.current = playerReq;
            setSidebarOpen(false);
            setDeckOpen(false);
            showLayer("player");
        }
    }, [playerReq, showLayer]);

    const sidebarReq = useAtomValue(podSidebarRequestAtom);
    const lastSidebarReq = useRef(sidebarReq);
    useEffect(() => {
        if (sidebarReq !== lastSidebarReq.current) {
            lastSidebarReq.current = sidebarReq;
            showLayer("stage");
            setSidebarOpen(true);
        }
    }, [sidebarReq, showLayer]);

    /* 滚轮处理器注册表：舞台 / 侧边栏 / 播放器各自注册 */
    const handlerRefs = useRef<
        Record<PodLayerId, React.MutableRefObject<PodWheelHandlers> | null>
    >({
        stage: null,
        player: null,
        sidebar: null,
    });
    const register = useCallback<RegisterFn>((id, ref) => {
        handlerRefs.current[id] = ref;
        return () => {
            if (handlerRefs.current[id] === ref) {
                handlerRefs.current[id] = null;
            }
        };
    }, []);

    const activeId = (): PodLayerId =>
        sidebarOpenRef.current ? "sidebar" : layerRef.current;

    const markHintSeen = useCallback(() => {
        if (PersistStatus.get("pod.hintSeen") === true) {
            return;
        }
        PersistStatus.set("pod.hintSeen", true);
        setHintSeen(true);
    }, []);

    const pulseLed = useCallback(() => {
        setLedOn(true);
        if (ledTimer.current) {
            clearTimeout(ledTimer.current);
        }
        ledTimer.current = setTimeout(() => {
            setLedOn(false);
        }, 150);
    }, []);

    useEffect(() => {
        return () => {
            if (ledTimer.current) {
                clearTimeout(ledTimer.current);
            }
        };
    }, []);

    const onWheelAngle = useCallback(
        (delta: number) => {
            markHintSeen();
            const h = handlerRefs.current[activeId()];
            h?.current.onAngle?.(delta);
        },
        [markHintSeen],
    );
    const onWheelNotch = useCallback(
        (dir: number) => {
            markHintSeen();
            pulseLed();
            const h = handlerRefs.current[activeId()];
            h?.current.onNotch?.(dir);
        },
        [markHintSeen, pulseLed],
    );
    const onWheelEnd = useCallback((hadInertia: boolean) => {
        const h = handlerRefs.current[activeId()];
        h?.current.onEnd?.(hadInertia);
    }, []);
    const onAl = useCallback(() => {
        markHintSeen();
        const h = handlerRefs.current[activeId()];
        h?.current.onAl?.();
    }, [markHintSeen]);
    const onMenu = useCallback(() => {
        markHintSeen();
        const h = handlerRefs.current[activeId()];
        if (h?.current.onMenu) {
            h.current.onMenu();
            return;
        }
        if (sidebarOpenRef.current) {
            setSidebarOpen(false);
        } else if (layerRef.current === "stage") {
            setSidebarOpen(true);
        }
    }, [markHintSeen]);

    /* 左右 = 永远切歌；下键 = 播放 / 暂停（主页面各层一致） */
    const onPrev = useCallback(() => {
        if (!currentMusic) {
            Toast.warn("还没有正在播放的歌曲");
            return;
        }
        TrackPlayer.skipToPrevious();
    }, [currentMusic]);
    const onNext = useCallback(() => {
        if (!currentMusic) {
            Toast.warn("还没有正在播放的歌曲");
            return;
        }
        TrackPlayer.skipToNext();
    }, [currentMusic]);
    const onPlay = useCallback(() => {
        if (!currentMusic) {
            Toast.warn("还没有正在播放的歌曲");
            return;
        }
        if (paused) {
            TrackPlayer.play().catch(() => {});
        } else {
            TrackPlayer.pause().catch(() => {});
        }
    }, [currentMusic, paused]);

    const activeLayerId: PodLayerId = sidebarOpen ? "sidebar" : layer;
    const centerLabel = activeLayerId === "player" ? "封面 / 歌词" : "打开";
    const ratio =
        progress?.duration && progress.duration > 0
            ? Math.max(
                0,
                Math.min(1, (progress.position ?? 0) / progress.duration),
            )
            : 0;

    const hintContent = (
        <Text style={styles.hintText} numberOfLines={1}>
            {HINTS[activeLayerId].map(([strong, rest], i) => (
                <Text key={strong}>
                    {i > 0 ? (
                        <Text style={styles.hintDot}> · </Text>
                    ) : null}
                    <Text style={styles.hintStrong}>{strong}</Text>
                    {rest}
                </Text>
            ))}
        </Text>
    );

    /* 左缘右滑 = 打开侧边栏（等价的触摸便捷入口，仅在舞台层） */
    const edgePan = useRef(
        PanResponder.create({
            onMoveShouldSetPanResponder: (_e, g) =>
                g.dx > 14 && Math.abs(g.dy) < 32,
            onPanResponderRelease: (_e, g) => {
                if (g.dx > 28) {
                    setSidebarOpen(true);
                }
            },
        }),
    ).current;

    const wrapAnim = (id: "stage" | "player", dir: number) => {
        const a = anims[id];
        return {
            opacity: a.interpolate({
                inputRange: [0, 1],
                outputRange: [0, 1],
            }),
            transform: [
                {
                    translateX: a.interpolate({
                        inputRange: [0, 1],
                        outputRange: [dir >= 0 ? 24 : -24, 0],
                    }),
                },
            ],
        };
    };

    return (
        <View style={styles.root}>
            <StatusBar barStyle="dark-content" backgroundColor="transparent" />
            <CeramicBg />
            <PodRegisterContext.Provider value={register}>
                <View
                    style={[
                        styles.fit,
                        { paddingTop: insets.top },
                    ]}>
                    <View
                        style={[
                            styles.design,
                            {
                                transform: [{ scale }],
                                transformOrigin: "top center",
                            },
                        ]}>
                        <View style={styles.screenArea}>
                            <Animated.View
                                pointerEvents={
                                    layer === "stage" ? "auto" : "none"
                                }
                                style={[
                                    StyleSheet.absoluteFill,
                                    wrapAnim("stage", -1),
                                ]}>
                                <StageLayer
                                    onOpenSidebar={openSidebar}
                                    onOpenDeck={openDeck}
                                />
                            </Animated.View>
                            <Animated.View
                                pointerEvents={
                                    layer === "player" ? "auto" : "none"
                                }
                                style={[
                                    StyleSheet.absoluteFill,
                                    wrapAnim("player", 1),
                                ]}>
                                <PlayerLayer onBack={backToStage} />
                            </Animated.View>
                            <Sidebar
                                open={sidebarOpen}
                                onClose={closeSidebar}
                                onOpenDeck={openDeckFromSidebar}
                                onOpenPlayer={openPlayerFromSidebar}
                            />
                            {layer === "stage" && !sidebarOpen ? (
                                <View
                                    {...edgePan.panHandlers}
                                    style={styles.edge}
                                />
                            ) : null}
                        </View>
                        <WheelDeck
                            ledOn={ledOn}
                            ring={activeLayerId === "player" ? 264 : 244}
                            progress={
                                activeLayerId === "player" && currentMusic
                                    ? ratio
                                    : null
                            }
                            centerLabel={centerLabel}
                            paused={paused}
                            onMenu={onMenu}
                            onAl={onAl}
                            onPrev={onPrev}
                            onNext={onNext}
                            onPlay={onPlay}
                            onAngle={onWheelAngle}
                            onNotch={onWheelNotch}
                            onEnd={onWheelEnd}
                            hint={hintContent}
                            hintVisible={!hintSeen}
                        />
                    </View>
                </View>
            </PodRegisterContext.Provider>

            <Modal
                visible={deckOpen}
                animationType="slide"
                onRequestClose={() => setDeckOpen(false)}>
                <View
                    style={[
                        styles.deckModal,
                        { paddingTop: insets.top },
                    ]}>
                    <Deck
                        tracks={deckTracks}
                        onClose={() => setDeckOpen(false)}
                    />
                </View>
            </Modal>
        </View>
    );
}

/** music-detail 路由的 AL·POD 版本：同一个主页面外壳，初始在播放器层，返回键回上一页 */
export function PodPlayerRoute() {
    const navigation = useNavigation<any>();
    const onBack = useCallback(() => {
        if (navigation.canGoBack()) {
            navigation.goBack();
        }
    }, [navigation]);
    return <PodDevice initialLayer="player" onPlayerBack={onBack} />;
}

const styles = StyleSheet.create({
    root: {
        flex: 1,
        backgroundColor: P.body2,
        overflow: "hidden",
    },
    fit: {
        flex: 1,
        alignItems: "center",
    },
    design: {
        width: DESIGN_W,
        height: DESIGN_H,
    },
    screenArea: {
        flex: 1,
        position: "relative",
        overflow: "visible",
        zIndex: 3,
    },
    edge: {
        position: "absolute",
        left: 0,
        top: 0,
        bottom: 0,
        width: 22,
        zIndex: 30,
    },
    hintText: {
        fontSize: 10.5,
        fontWeight: "600",
        color: P.ink2,
        letterSpacing: 0.1,
    },
    hintStrong: {
        color: P.ink,
        fontWeight: "700",
    },
    hintDot: {
        opacity: 0.45,
    },
    deckModal: {
        flex: 1,
        backgroundColor: "#F4F2EE",
    },
});