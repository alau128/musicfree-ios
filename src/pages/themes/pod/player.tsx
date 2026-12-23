import React, {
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
import Share from "react-native-share";
import { activateKeepAwakeAsync, deactivateKeepAwake } from "expo-keep-awake";
import { useAppConfig } from "@/core/appConfig";
import { ROUTE_PATH, useNavigate } from "@/core/router";
import Icon from "@/components/base/icon";
import FastImage from "@/components/base/fastImage";
import { ImgAsset } from "@/constants/assetsConst";
import { showDialog } from "@/components/dialogs/useDialog";
import { showPanel } from "@/components/panels/usePanel";
import TrackPlayer from "@/core/trackPlayer";
import { usePlayerController } from "@/pages/themes/shared/player/usePlayerController";
import { clearCache } from "@/utils/fileUtils";
import PersistStatus from "@/utils/persistStatus";
import Toast from "@/utils/toast";
import { P, MONO_FONT, fmtTime, pad2 } from "./theme";
import {
    AmbientDye,
    CoverReflection,
    Key,
    OvLabel,
    OvOpt,
    OvTrackRow,
    SeekBar,
    SlideOverlay,
} from "./components";
import {
    PodRegisterContext,
    PodWheelHandlers,
    usePodShellScale,
} from "./device";
import { setPodSearchRequest } from "./deviceState";

const LYR_SIZES = ["小", "中", "大"];

/** 播放器层：264 封面舞台 + 封面↔歌词 3D 翻转 + 轮缘进度环 + 队列与功能浮层 */
function PlayerLayer({ onBack }: { onBack: () => void }) {
    const { bleedTop } = usePodShellScale();
    const navigate = useNavigate();
    const ctrl = usePlayerController();
    const {
        track,
        duration,
        position,
        queue,
        queueLength,
        repeat,
        rate,
        quality,
        favorite,
        downloaded,
        lyrics,
        actions,
    } = ctrl;
    const [ov, setOv] = useState<null | "func" | "lyric">(null);
    const ovRef = useRef<null | "func" | "lyric">(null);
    ovRef.current = ov;

    const lyricOff = PersistStatus.useValue("theme.lyricOffset", 0) ?? 0;
    const lyricSize = PersistStatus.useValue("theme.lyricSize", 1) ?? 1;
    const showTr =
        PersistStatus.useValue("lyric.showTranslation", true) ?? true;
    const keepAwake = useAppConfig("basic.musicDetailAwake") ?? false;

    useEffect(() => {
        if (keepAwake) {
            activateKeepAwakeAsync();
        }
        return () => {
            if (keepAwake) {
                deactivateKeepAwake();
            }
        };
    }, [keepAwake]);

    const posRef = useRef(0);
    useEffect(() => {
        posRef.current = position;
    }, [position]);


    /* 封面 ↔ 歌词 3D 翻转（rotateY 360ms） */
    const flip = useRef(new Animated.Value(0)).current;
    const [flipped, setFlipped] = useState(false);
    const flippedRef = useRef(false);
    const toggleFlip = () => {
        const next = !flippedRef.current;
        flippedRef.current = next;
        setFlipped(next);
        Animated.timing(flip, {
            toValue: next ? 1 : 0,
            duration: 360,
            easing: Easing.bezier(0.2, 0.8, 0.2, 1),
            useNativeDriver: true,
        }).start();
    };
    const frontRotate = flip.interpolate({
        inputRange: [0, 1],
        outputRange: ["0deg", "180deg"],
    });
    const backRotate = flip.interpolate({
        inputRange: [0, 1],
        outputRange: ["180deg", "360deg"],
    });

    const lines = useMemo(
        () => lyrics.filter(line => !!line.lrc?.trim()),
        [lyrics],
    );
    const lyricIndex = useMemo(() => {
        const effective = position - lyricOff;
        let idx = -1;
        for (let i = 0; i < lines.length; i += 1) {
            if (lines[i].time <= effective) {
                idx = i;
            } else {
                break;
            }
        }
        return idx;
    }, [lines, lyricOff, position]);

    const visibleLines = useMemo(() => {
        if (!lines.length) {
            return [] as typeof lines;
        }
        const base = lyricIndex >= 0 ? lyricIndex : 0;
        const start = Math.max(0, Math.min(base - 2, lines.length - 5));
        return lines.slice(start, start + 5);
    }, [lines, lyricIndex]);

    const queueIndex = useMemo(() => {
        if (!track) {
            return 0;
        }
        const idx = queue.findIndex(
            item => item.platform === track.platform && item.id === track.id,
        );
        return idx >= 0 ? idx : 0;
    }, [queue, track]);

    const seekTo = (seconds: number) => {
        if (!duration) {
            return;
        }
        const target = Math.max(0, Math.min(duration - 0.2, seconds));
        posRef.current = target;
        TrackPlayer.seekTo(target);
    };

    /* 注册滚轮 / 五键处理器（左右、下键由外壳统一处理） */
    const register = useContext(PodRegisterContext);
    const handlersRef = useRef<PodWheelHandlers>({});
    handlersRef.current = {
        onNotch: dir => {
            const stepS = Math.max(4, Math.round(duration * 0.03));
            seekTo(posRef.current + dir * stepS);
        },
        onAl: () => {
            toggleFlip();
        },
        onMenu: () => {
            if (ovRef.current) {
                setOv(null);
            } else {
                setOv("func");
            }
        },
    };
    useEffect(() => register("player", handlersRef), [register]);

    if (!track) {
        return (
            <View style={styles.root}>
                <View style={styles.top}>
                    <Key
                        tone="dark"
                        icon="arrow-left"
                        iconSize={17}
                        onPress={onBack}
                        style={styles.backKey}
                        accessibilityLabel="返回舞台"
                    />
                    <Text style={styles.count}>00 / 00</Text>
                </View>
                <View style={styles.emptyBody}>
                    <View style={styles.emptyIcon}>
                        <Icon name="musical-note" size={22} color={P.ink2} />
                    </View>
                    <Text style={styles.emptyTitle}>还没有正在播放的歌曲</Text>
                    <Text style={styles.emptyDesc}>
                        在舞台打开卡片或从侧边栏选一首歌开始播放
                    </Text>
                    <Key
                        tone="pearl"
                        label="返回舞台"
                        onPress={onBack}
                        size="sm"
                        style={styles.emptyBtn}
                    />
                </View>
            </View>
        );
    }

    const ratio = duration > 0 ? Math.min(1, position / duration) : 0;

    const clearCacheNow = () => {
        showDialog("SimpleDialog", {
            title: "清除缓存",
            content: "清除歌曲缓存后需要重新缓存，确定继续吗？",
            okText: "清除",
            onOk: () => {
                clearCache("music")
                    .then(() => Toast.success("缓存已清除"))
                    .catch(() => Toast.warn("清理失败，请重试"));
            },
        });
    };

    const lyricBaseSize = lyricSize === 0 ? 12.5 : lyricSize === 2 ? 17 : 14.5;
    const lyrActiveSize = lyricSize === 0 ? 15 : lyricSize === 2 ? 22 : 18;


    return (
        <View style={styles.root}>
            <AmbientDye
                uri={track.artwork}
                tint="#466EDC"
                bleedTop={bleedTop}
            />

            {/* 顶部：返回舞台 + 队列读数 */}
            <View style={styles.top}>
                <Key
                    tone="dark"
                    icon="arrow-left"
                    iconSize={17}
                    onPress={onBack}
                    style={styles.backKey}
                    accessibilityLabel="返回舞台"
                />
                <Text style={styles.count}>
                    {pad2(queueIndex + 1)} / {pad2(queueLength)}
                </Text>
            </View>

            <View style={styles.hero}>
                <View style={styles.coverStage}>
                    <Animated.View
                        pointerEvents={flipped ? "none" : "auto"}
                        style={[
                            styles.face,
                            styles.faceFront,
                            { transform: [{ rotateY: frontRotate }] },
                        ]}>
                        <Pressable
                            accessibilityRole="button"
                            accessibilityLabel="翻到歌词"
                            onPress={toggleFlip}
                            style={StyleSheet.absoluteFill}>
                            <FastImage
                                source={track.artwork ?? undefined}
                                placeholderSource={ImgAsset.albumDefault}
                                style={styles.coverImg}
                            />
                            <LinearGradient
                                pointerEvents="none"
                                colors={[
                                    "rgba(255,255,255,0.36)",
                                    "rgba(255,255,255,0.06)",
                                    "rgba(255,255,255,0)",
                                ]}
                                locations={[0, 0.3, 0.52]}
                                start={{ x: 0, y: 0 }}
                                end={{ x: 1, y: 1 }}
                                style={StyleSheet.absoluteFill}
                            />
                        </Pressable>
                    </Animated.View>
                    <Animated.View
                        pointerEvents={flipped ? "auto" : "none"}
                        style={[
                            styles.face,
                            styles.faceBack,
                            { transform: [{ rotateY: backRotate }] },
                        ]}>
                        <LinearGradient
                            colors={[
                                "rgba(255,255,255,0.96)",
                                "rgba(240,238,233,0.9)",
                            ]}
                            style={StyleSheet.absoluteFill}
                        />
                        <View style={styles.lyrHead}>
                            <Text style={styles.lyrHeadText}>歌词 · LRC</Text>
                            <Text style={styles.lyrHeadText}>
                                翻译 {showTr ? "开" : "关"}
                            </Text>
                        </View>
                        <View style={styles.lyrLines}>
                            {visibleLines.length ? (
                                visibleLines.map((line, i) => {
                                    const lineIdx =
                                        Math.max(
                                            0,
                                            Math.min(
                                                lyricIndex >= 0
                                                    ? lyricIndex - 2
                                                    : 0,
                                                lines.length - 5,
                                            ),
                                        ) + i;
                                    const active = lineIdx === lyricIndex;
                                    return (
                                        <Pressable
                                            key={`${line.time}-${i}`}
                                            accessibilityRole="button"
                                            accessibilityLabel={line.lrc}
                                            onPress={() =>
                                                seekTo(line.time - lyricOff)
                                            }
                                            style={styles.lyrL}>
                                            <Text
                                                numberOfLines={active ? 2 : 1}
                                                style={[
                                                    styles.lyrLText,
                                                    active && styles.lyrLTextOn,
                                                ]}>
                                                {line.lrc}
                                            </Text>
                                            {active &&
                                            showTr &&
                                            line.translation ? (
                                                    <Text
                                                        numberOfLines={1}
                                                        style={styles.lyrLTr}>
                                                        {line.translation}
                                                    </Text>
                                                ) : null}
                                        </Pressable>
                                    );
                                })
                            ) : (
                                <Text style={styles.lyrEmpty}>暂无歌词</Text>
                            )}
                        </View>
                        <Text style={styles.lyrFoot}>点任意行跳到该句</Text>
                    </Animated.View>

                    {track.artwork ? (
                        <View pointerEvents="none" style={styles.reflP}>
                            <CoverReflection
                                uri={track.artwork}
                                width={264}
                                height={48}
                                radius={16}
                                opacity={0.5}
                                fadeFrom={0.62}
                                fadeEnd={0.94}
                            />
                        </View>
                    ) : null}
                </View>
            </View>

            <View style={styles.meta}>
                <Text numberOfLines={1} style={styles.mTitle}>
                    {track.title}
                </Text>
                <Text numberOfLines={1} style={styles.mSub}>
                    {[track.artist, track.album].filter(Boolean).join(" · ")}
                </Text>
            </View>

            <View style={styles.progWrap}>
                <SeekBar
                    value={ratio}
                    onSeek={r => actions.seekRatio(r)}
                />
                <View style={styles.times}>
                    <Text style={styles.time}>{fmtTime(position)}</Text>
                    <Text style={styles.time}>
                        −{fmtTime(Math.max(0, duration - position))}
                    </Text>
                </View>
            </View>

            {/* MENU · 队列与功能 */}
            <SlideOverlay
                visible={ov === "func"}
                title="队列与功能"
                right="MENU"
                onClose={() => setOv(null)}>
                <OvLabel text={`队列 · ${queue.length} 首`} />
                {queue.map((item, index) => (
                    <OvTrackRow
                        key={`${item.platform}-${item.id}-${index}`}
                        index={index}
                        title={item.title ?? ""}
                        sub={[item.artist, item.album]
                            .filter(Boolean)
                            .join(" · ")}
                        dur={fmtTime(item.duration)}
                        active={
                            item.platform === track.platform &&
                            item.id === track.id
                        }
                        onPress={() => {
                            TrackPlayer.playWithReplacePlayList(
                                item,
                                queue,
                            );
                            setOv(null);
                            Toast.success(`正在播放 · ${item.title}`);
                        }}
                    />
                ))}
                <OvLabel text="本曲" />
                <OvOpt
                    label="收藏"
                    value={favorite ? "已收藏" : "未收藏"}
                    active={favorite}
                    onPress={() => {
                        actions.toggleFavorite();
                        Toast.success(favorite ? "已取消收藏" : "已收藏");
                    }}
                />
                <OvOpt
                    label="下一首播放"
                    value="加入"
                    onPress={() => {
                        TrackPlayer.addNext(track);
                        Toast.success("已加入下一首播放");
                    }}
                />
                <OvOpt
                    label="添加到歌单"
                    value="选择"
                    onPress={() =>
                        showPanel("AddToMusicSheet", {
                            musicItem: track,
                        })
                    }
                />
                <OvOpt
                    label="下载"
                    value={downloaded ? "已下载" : "未下载"}
                    active={downloaded}
                    onPress={() => {
                        if (downloaded) {
                            Toast.warn("已下载 · 本地可离线");
                            return;
                        }
                        actions.download();
                        Toast.success("已加入下载队列");
                    }}
                />
                <OvOpt
                    label="音质"
                    value={quality.label}
                    onPress={() => actions.openQuality()}
                />
                <OvOpt
                    label="倍速"
                    value={rate.label}
                    onPress={() => actions.openRate()}
                />
                <OvOpt
                    label="循环模式"
                    value={repeat.text}
                    onPress={() => {
                        actions.cycleRepeat();
                        Toast.success("已切换循环模式");
                    }}
                />
                <OvOpt
                    label="分享"
                    value="分享"
                    onPress={() => {
                        Share.open({
                            type: "text/plain",
                            title: "ALmusic - 分享正在听的歌",
                            message: `我在 ALmusic 听《${track.title}》${
                                track.artist ? ` - ${track.artist}` : ""
                            }\n本地优先的音乐播放器`,
                        }).catch(() => {});
                    }}
                />
                {track.artist ? (
                    <OvOpt
                        label="歌手"
                        value={track.artist}
                        onPress={() => {
                            setPodSearchRequest(track.artist!, "artist");
                            setOv(null);
                            navigate(ROUTE_PATH.SEARCH_PAGE);
                        }}
                    />
                ) : null}
                {track.album ? (
                    <OvOpt
                        label="专辑"
                        value={track.album}
                        onPress={() => {
                            setPodSearchRequest(track.album!, "album");
                            setOv(null);
                            navigate(ROUTE_PATH.SEARCH_PAGE);
                        }}
                    />
                ) : null}
                <OvOpt
                    label="歌曲信息"
                    value="更多"
                    onPress={() =>
                        showPanel("MusicItemOptions", {
                            musicItem: track,
                            from: ROUTE_PATH.MUSIC_DETAIL,
                        })
                    }
                />
                <OvLabel text="工具" />
                <OvOpt
                    label="全屏歌词"
                    value="打开"
                    onPress={() => setOv("lyric")}
                />
                <OvOpt
                    label="定时关闭"
                    value="设置"
                    onPress={() => showPanel("TimingClose")}
                />
                <OvOpt
                    label="清除缓存"
                    value="清理"
                    onPress={clearCacheNow}
                />
            </SlideOverlay>

            {/* 全屏歌词（MENU → 全屏歌词） */}
            <SlideOverlay
                visible={ov === "lyric"}
                title="全屏歌词"
                right={track.title}
                onClose={() => setOv(null)}>
                <View style={styles.lyrBar}>
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="切换歌词翻译"
                        onPress={() =>
                            PersistStatus.set(
                                "lyric.showTranslation",
                                !showTr,
                            )
                        }
                        style={[
                            styles.lyrChip,
                            showTr && styles.lyrChipOn,
                        ]}>
                        <Text
                            style={[
                                styles.lyrChipText,
                                showTr && styles.lyrChipTextOn,
                            ]}>
                            翻译 {showTr ? "开" : "关"}
                        </Text>
                    </Pressable>
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="歌词字号"
                        onPress={() =>
                            PersistStatus.set(
                                "theme.lyricSize",
                                (lyricSize + 1) % 3,
                            )
                        }
                        style={styles.lyrChip}>
                        <Text style={styles.lyrChipText}>
                            字号 {LYR_SIZES[lyricSize] ?? "中"}
                        </Text>
                    </Pressable>
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="歌词提前 0.2 秒"
                        onPress={() =>
                            PersistStatus.set(
                                "theme.lyricOffset",
                                Math.max(
                                    -2,
                                    Math.round((lyricOff - 0.2) * 10) / 10,
                                ),
                            )
                        }
                        style={styles.lyrChip}>
                        <Text style={styles.lyrChipText}>−0.2s</Text>
                    </Pressable>
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="歌词延后 0.2 秒"
                        onPress={() =>
                            PersistStatus.set(
                                "theme.lyricOffset",
                                Math.min(
                                    2,
                                    Math.round((lyricOff + 0.2) * 10) / 10,
                                ),
                            )
                        }
                        style={styles.lyrChip}>
                        <Text style={styles.lyrChipText}>+0.2s</Text>
                    </Pressable>
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="重置歌词校准"
                        onPress={() => {
                            PersistStatus.set("theme.lyricOffset", 0);
                            Toast.success("已自动校准 · 偏移 0.0s");
                        }}
                        style={styles.lyrChip}>
                        <Text style={styles.lyrChipText}>
                            校准 {lyricOff >= 0 ? "+" : ""}
                            {lyricOff.toFixed(1)}s
                        </Text>
                    </Pressable>
                </View>
                {lines.length ? (
                    lines.map((line, index) => {
                        const active = index === lyricIndex;
                        return (
                            <Pressable
                                key={`${line.time}-${index}`}
                                accessibilityRole="button"
                                accessibilityLabel={line.lrc}
                                onPress={() => seekTo(line.time - lyricOff)}
                                style={styles.lyrPageLine}>
                                <Text
                                    style={[
                                        styles.lyrPageText,
                                        {
                                            fontSize: active
                                                ? lyrActiveSize
                                                : lyricBaseSize,
                                        },
                                        active && styles.lyrPageCur,
                                    ]}>
                                    {line.lrc}
                                </Text>
                                {showTr && line.translation ? (
                                    <Text style={styles.lyrPageTr}>
                                        {line.translation}
                                    </Text>
                                ) : null}
                            </Pressable>
                        );
                    })
                ) : (
                    <Text style={styles.lyrEmpty}>
                        暂无歌词 · 稍候或换一首试试
                    </Text>
                )}
            </SlideOverlay>

        </View>
    );
}

export default React.memo(PlayerLayer);

const styles = StyleSheet.create({
    root: {
        flex: 1,
        backgroundColor: "transparent",
    },
    pageRoot: {
        flex: 1,
    },
    top: {
        height: 46,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        paddingHorizontal: 20,
        zIndex: 6,
    },
    backKey: {
        width: 40,
        height: 40,
    },
    count: {
        fontFamily: MONO_FONT,
        fontSize: 10.5,
        fontWeight: "600",
        letterSpacing: 0.84,
        color: P.ink2,
    },
    emptyBody: {
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
        paddingHorizontal: 30,
        paddingBottom: 60,
    },
    emptyIcon: {
        width: 52,
        height: 52,
        borderRadius: 26,
        backgroundColor: P.inkSoftBg,
        alignItems: "center",
        justifyContent: "center",
        marginBottom: 12,
    },
    emptyTitle: {
        fontSize: 16,
        fontWeight: "700",
        color: P.ink,
    },
    emptyDesc: {
        marginTop: 6,
        marginBottom: 14,
        fontSize: 12,
        fontWeight: "500",
        color: P.ink2,
        textAlign: "center",
        lineHeight: 18,
    },
    emptyBtn: {
        minWidth: 108,
    },

    /* hero */
    hero: {
        alignItems: "center",
        paddingTop: 6,
        zIndex: 5,
    },
    coverStage: {
        width: 264,
        height: 318,
        position: "relative",
    },
    face: {
        position: "absolute",
        left: 0,
        top: 0,
        width: 264,
        height: 264,
        borderRadius: 16,
        overflow: "hidden",
        backfaceVisibility: "hidden",
        zIndex: 2,
    },
    faceFront: {
        backgroundColor: "#EFEDE8",
        borderWidth: 1,
        borderColor: "rgba(86,78,64,0.1)",
        elevation: 10,
        shadowColor: "#262016",
        shadowOpacity: 0.36,
        shadowRadius: 18,
        shadowOffset: { width: 0, height: 12 },
    },
    coverImg: {
        width: "100%",
        height: "100%",
    },
    faceBack: {
        borderWidth: 1,
        borderColor: P.glassLine,
        paddingHorizontal: 14,
        paddingTop: 14,
        paddingBottom: 10,
        elevation: 8,
    },
    lyrHead: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        paddingHorizontal: 4,
        paddingBottom: 8,
        borderBottomWidth: 1,
        borderBottomColor: "rgba(58,54,46,0.08)",
    },
    lyrHeadText: {
        fontFamily: MONO_FONT,
        fontSize: 9.5,
        fontWeight: "600",
        letterSpacing: 0.76,
        color: P.ink2,
    },
    lyrLines: {
        flex: 1,
        justifyContent: "center",
        gap: 2,
    },
    lyrL: {
        width: "100%",
        alignItems: "center",
        paddingVertical: 3,
        paddingHorizontal: 2,
    },
    lyrLText: {
        fontSize: 12,
        fontWeight: "500",
        lineHeight: 16,
        color: P.ink2,
        opacity: 0.86,
        textAlign: "center",
    },
    lyrLTextOn: {
        fontSize: 16.5,
        fontWeight: "700",
        lineHeight: 22,
        color: P.ink,
        opacity: 1,
    },
    lyrLTr: {
        fontSize: 10.5,
        fontWeight: "500",
        color: P.ink2,
        marginTop: 1,
        textAlign: "center",
    },
    lyrFoot: {
        textAlign: "center",
        paddingTop: 4,
        fontSize: 9.5,
        fontWeight: "600",
        color: P.ink2,
        opacity: 0.8,
    },
    lyrEmpty: {
        fontSize: 12,
        color: P.ink2,
        textAlign: "center",
        paddingVertical: 24,
    },
    reflP: {
        position: "absolute",
        left: 0,
        top: 270,
        width: 264,
        height: 48,
        zIndex: 1,
    },
    meta: {
        alignItems: "center",
        paddingTop: 6,
        paddingHorizontal: 26,
        zIndex: 5,
    },
    mTitle: {
        fontSize: 21,
        fontWeight: "700",
        letterSpacing: -0.2,
        lineHeight: 26,
        color: P.ink,
    },
    mSub: {
        marginTop: 4,
        fontSize: 12,
        fontWeight: "500",
        lineHeight: 17,
        color: P.ink2,
    },
    progWrap: {
        paddingHorizontal: 46,
        paddingTop: 8,
        zIndex: 5,
    },
    times: {
        flexDirection: "row",
        justifyContent: "space-between",
        marginTop: 2,
    },
    time: {
        fontFamily: MONO_FONT,
        fontSize: 10.5,
        fontWeight: "600",
        color: P.ink2,
    },

    /* full lyrics overlay */
    lyrBar: {
        flexDirection: "row",
        flexWrap: "wrap",
        gap: 8,
        paddingHorizontal: 20,
        paddingTop: 14,
        paddingBottom: 6,
    },
    lyrChip: {
        height: 32,
        paddingHorizontal: 12,
        borderRadius: 999,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: "rgba(255,255,255,0.72)",
        borderWidth: 1,
        borderColor: "rgba(86,78,64,0.12)",
    },
    lyrChipOn: {
        backgroundColor: P.blue,
        borderColor: P.blue,
    },
    lyrChipText: {
        fontSize: 11.5,
        fontWeight: "700",
        color: P.ink2,
    },
    lyrChipTextOn: {
        color: "#FFFFFF",
    },
    lyrPageLine: {
        paddingHorizontal: 20,
        paddingVertical: 5,
    },
    lyrPageText: {
        color: P.ink2,
        lineHeight: 24,
    },
    lyrPageCur: {
        color: P.ink,
        fontWeight: "700",
    },
    lyrPageTr: {
        fontSize: 11,
        color: P.ink2,
        marginTop: 2,
    },

});
