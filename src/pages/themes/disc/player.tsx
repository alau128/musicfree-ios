import React, { useEffect, useMemo, useRef, useState } from "react";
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
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useNavigation } from "@react-navigation/native";
import { activateKeepAwakeAsync, deactivateKeepAwake } from "expo-keep-awake";
import { useAppConfig } from "@/core/appConfig";
import StatusBar from "@/components/base/statusBar";
import Icon, { IIconName } from "@/components/base/icon";
import FastImage from "@/components/base/fastImage";
import { ImgAsset } from "@/constants/assetsConst";
import { showDialog } from "@/components/dialogs/useDialog";
import { showPanel } from "@/components/panels/usePanel";
import TrackPlayer from "@/core/trackPlayer";
import { usePlayerController } from "@/pages/themes/shared/player/usePlayerController";
import { clearCache } from "@/utils/fileUtils";
import PersistStatus from "@/utils/persistStatus";
import Toast from "@/utils/toast";
import { D, MONO_FONT, NARROW_FONT, fmtTime, pad2 } from "./theme";
import {
    Key,
    Overlay,
    OvOpt,
    OvTrackRow,
    SeekBar,
} from "./components";

type OvView = null | "open" | "func" | "lyric";
const LYR_SIZES = ["小", "中", "大"];

function RkKey({
    label,
    icon,
    glyph,
    onPress,
    active,
    highlight,
    accessibilityLabel,
}: {
    label: string;
    icon?: IIconName;
    glyph?: string;
    onPress: () => void;
    active?: boolean;
    highlight?: boolean;
    accessibilityLabel?: string;
}) {
    return (
        <Pressable
            accessibilityRole="button"
            accessibilityLabel={accessibilityLabel ?? label}
            onPress={onPress}
            style={({ pressed }) => [
                styles.rk,
                pressed && styles.rkPressed,
                active && styles.rkPressed,
            ]}>
            <LinearGradient
                colors={
                    highlight
                        ? ["#3F5964", "#20343E", "#0F2029"]
                        : [D.keyHi, D.keyMid, D.keyLo]
                }
                style={styles.rkBg}>
                {icon ? (
                    <Icon
                        name={icon}
                        size={17}
                        color={
                            highlight || active ? D.aqua : "#C9D4D8"
                        }
                    />
                ) : null}
                {glyph ? (
                    <Text
                        style={[
                            styles.rkGlyph,
                            (highlight || active) && { color: D.aqua },
                        ]}>
                        {glyph}
                    </Text>
                ) : null}
                <Text
                    style={[
                        styles.rkLabel,
                        (highlight || active) && { color: D.aqua },
                    ]}>
                    {label}
                </Text>
            </LinearGradient>
        </Pressable>
    );
}

export default function DiscPlayer() {
    const navigation = useNavigation<any>();
    const insets = useSafeAreaInsets();
    const ctrl = usePlayerController();
    const {
        track,
        paused,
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
    const [lcdLyr, setLcdLyr] = useState(false);
    const [ov, setOv] = useState<OvView>(null);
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


    const spin = useRef(new Animated.Value(0)).current;
    const spinLoop = useRef<Animated.CompositeAnimation | null>(null);
    useEffect(() => {
        if (paused) {
            spinLoop.current?.stop();
            spinLoop.current = null;
            return;
        }
        const loop = Animated.loop(
            Animated.timing(spin, {
                toValue: 1,
                duration: 3600,
                easing: Easing.linear,
                useNativeDriver: true,
            }),
        );
        spinLoop.current = loop;
        loop.start();
        return () => loop.stop();
    }, [paused, spin]);
    const spinStyle = {
        transform: [
            {
                rotate: spin.interpolate({
                    inputRange: [0, 1],
                    outputRange: ["0deg", "360deg"],
                }),
            },
        ],
    };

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

    const queueIndex = useMemo(() => {
        if (!track) {
            return 0;
        }
        const idx = queue.findIndex(
            item => item.platform === track.platform && item.id === track.id,
        );
        return idx >= 0 ? idx : 0;
    }, [queue, track]);

    const nextTrack = useMemo(() => {
        if (!queue.length) {
            return null;
        }
        return queue[(queueIndex + 1) % queue.length] ?? null;
    }, [queue, queueIndex]);

    const totalDur = useMemo(
        () => queue.reduce((acc, item) => acc + (item.duration ?? 0), 0),
        [queue],
    );

    if (!track) {
        return (
            <View style={[styles.root, styles.emptyRoot, { paddingTop: insets.top + 30 }]}>
                <LinearGradient
                    colors={[D.body0, D.body1, D.body2]}
                    style={StyleSheet.absoluteFill}
                />
                <StatusBar
                    barStyle="dark-content"
                    backgroundColor="transparent"
                />
                <Text style={styles.emptyText}>还没有正在播放的碟</Text>
                <View style={styles.emptyBtnWrap}>
                    <Key
                        tone="dark"
                        label="返回碟架"
                        onPress={() => navigation.goBack()}
                        style={styles.emptyBtn}
                    />
                </View>
            </View>
        );
    }

    const ratio = duration > 0 ? Math.min(1, position / duration) : 0;
    const discName = track.album || track.platform || "当前碟";
    const curLine = lyricIndex >= 0 ? lines[lyricIndex] : null;
    const prevLine = lyricIndex > 0 ? lines[lyricIndex - 1] : null;
    const nextLine =
        lyricIndex < lines.length - 1 ? lines[lyricIndex + 1] : null;

    const onSeekRatio = (r: number) => {
        actions.seekRatio(r);
    };

    const openLyricOverlay = () => {
        setOv("lyric");
    };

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

    const lyricBaseSize =
        lyricSize === 0 ? 12.5 : lyricSize === 2 ? 17 : 14.5;
    const lyrActiveSize =
        lyricSize === 0 ? 15 : lyricSize === 2 ? 22 : 18;

    return (
        <View style={[styles.root, { paddingTop: insets.top }]}>
            <LinearGradient
                colors={[D.body0, D.body1, D.body2]}
                locations={[0, 0.46, 1]}
                style={StyleSheet.absoluteFill}
                pointerEvents="none"
            />
            <StatusBar barStyle="dark-content" backgroundColor="transparent" />

            <View style={styles.top}>
                <View style={styles.mono}>
                    <Text style={styles.monoText}>AL</Text>
                </View>
                <View style={styles.topCopy}>
                    <Text style={styles.topTitle}>
                        AL<Text style={styles.topTitleDot}>·</Text>MUSIC
                    </Text>
                    <Text numberOfLines={1} style={styles.topSub}>
                        PORTABLE CD PLAYER · MODEL AL
                    </Text>
                </View>
                <Key
                    tone="dark"
                    label="FUNC ≡"
                    onPress={() => setOv("func")}
                    style={styles.funcKey}
                    textStyle={styles.funcKeyText}
                    accessibilityLabel="功能菜单"
                />
            </View>

            <ScrollView
                showsVerticalScrollIndicator={false}
                contentContainerStyle={[
                    styles.content,
                    { paddingBottom: 16 + insets.bottom },
                ]}>
                <View style={styles.lidWrap}>
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={paused ? "播放" : "暂停"}
                        onPress={() => actions.toggle()}
                        style={({ pressed }) => [
                            styles.lid,
                            pressed && { transform: [{ translateY: 1 }] },
                        ]}>
                        <LinearGradient
                            colors={["#F7F8F8", "#D8DCDC", "#A8AEB0", "#7D8487"]}
                            locations={[0, 0.36, 0.68, 1]}
                            style={styles.lidBg}>
                            <Animated.View
                                style={[styles.discRot, spinStyle]}>
                                <FastImage
                                    source={track.artwork ?? undefined}
                                    placeholderSource={ImgAsset.albumDefault}
                                    style={styles.discImg}
                                />
                                <View style={styles.discRings} />
                                <LinearGradient
                                    colors={["#F2F3F3", "#B1B6B8"]}
                                    style={styles.discHole}
                                />
                                <View style={styles.discHoleCore} />
                            </Animated.View>
                            <LinearGradient
                                colors={[
                                    "rgba(255,255,255,0.6)",
                                    "rgba(255,255,255,0)",
                                ]}
                                start={{ x: 0, y: 0 }}
                                end={{ x: 1, y: 1 }}
                                style={styles.lidGlass}
                                pointerEvents="none"
                            />
                        </LinearGradient>
                    </Pressable>
                </View>

                <View style={styles.lcd}>
                    <LinearGradient
                        colors={[D.lcdBg0, D.lcdBg1]}
                        style={StyleSheet.absoluteFill}
                    />
                    {lcdLyr ? (
                        <View style={styles.lcdLyr}>
                            <Text
                                numberOfLines={1}
                                style={styles.ll1}>
                                {prevLine?.lrc ?? ""}
                            </Text>
                            <Text
                                numberOfLines={1}
                                style={styles.ll2}>
                                {curLine?.lrc ?? "♪"}
                            </Text>
                            <Text
                                numberOfLines={1}
                                style={styles.ll3}>
                                {nextLine?.lrc ?? ""}
                            </Text>
                            {showTr && curLine?.translation ? (
                                <Text
                                    numberOfLines={1}
                                    style={styles.lltr}>
                                    {curLine.translation}
                                </Text>
                            ) : null}
                        </View>
                    ) : (
                        <View style={styles.lcdInfo}>
                            <View style={styles.lcdR1}>
                                <Text style={styles.lcdSt}>
                                    {paused ? "❚❚ PAUSE" : "▶ PLAY"}
                                </Text>
                                <Text
                                    numberOfLines={1}
                                    style={styles.lcdName}>
                                    {discName}
                                </Text>
                                <Text style={styles.lcdTrk}>
                                    TRACK {pad2(queueIndex + 1)}/
                                    {pad2(queueLength)}
                                </Text>
                            </View>
                            <View style={styles.lcdR2}>
                                <Text style={styles.lcdTime}>
                                    {fmtTime(position)}
                                </Text>
                                <Text style={styles.lcdRem}>
                                    −{fmtTime(Math.max(0, duration - position))}
                                </Text>
                            </View>
                            <SeekBar
                                value={ratio}
                                onSeek={onSeekRatio}
                                trackStyle={styles.lcdBar}
                                fillStyle={styles.lcdBarFill}
                                knobStyle={styles.lcdBarKnob}
                            />
                            <View style={styles.lcdR3}>
                                <Text
                                    numberOfLines={1}
                                    style={styles.lcdTitle}>
                                    {track.title}
                                </Text>
                                <Text
                                    numberOfLines={1}
                                    style={styles.lcdArtist}>
                                    {track.artist ?? ""}
                                </Text>
                            </View>
                        </View>
                    )}
                </View>

                <View style={styles.keys}>
                    <RkKey
                        label="PREV"
                        icon="skip-left"
                        onPress={() => actions.prev()}
                    />
                    <RkKey
                        label="PLAY"
                        icon={paused ? "play" : "pause"}
                        highlight
                        onPress={() => actions.toggle()}
                    />
                    <RkKey
                        label="NEXT"
                        icon="skip-right"
                        onPress={() => actions.next()}
                    />
                    <RkKey
                        label="LCD"
                        glyph="词"
                        active={lcdLyr}
                        onPress={() => setLcdLyr(v => !v)}
                    />
                    <RkKey
                        label="OPEN"
                        glyph="⏏"
                        onPress={() => {
                            setLcdLyr(false);
                            setOv("open");
                        }}
                    />
                </View>

                <View style={styles.ticker}>
                    <Text style={styles.tkL}>NEXT</Text>
                    <Text numberOfLines={1} style={styles.tkV}>
                        {nextTrack
                            ? `${nextTrack.title} — ${nextTrack.artist ?? ""}`
                            : "已到碟尾"}
                    </Text>
                    <Text style={styles.tkR}>
                        {queueLength} 首 · {fmtTime(totalDur)}
                    </Text>
                </View>

                <Text style={styles.foot}>
                    ALMUSIC · COMPACT DISC DIGITAL AUDIO · MODEL AL
                </Text>
            </ScrollView>

            {/* OPEN · 曲目单 */}
            <Overlay
                visible={ov === "open"}
                title="OPEN"
                right={discName}
                onClose={() => setOv(null)}>
                <Text style={styles.ovNote}>
                    当前碟 · {discName} · {queue.length} 首
                </Text>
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
            </Overlay>

            {/* FUNC · 功能叠加层 */}
            <Overlay
                visible={ov === "func"}
                title="FUNC"
                right={track.title}
                onClose={() => setOv(null)}>
                <Text style={styles.ovNote}>
                    当前碟 · {discName} · 曲目在 OPEN 里选
                </Text>
                <OvOpt
                    label="收藏"
                    value={favorite ? "已收藏" : "未收藏"}
                    active={favorite}
                    onPress={() => {
                        actions.toggleFavorite();
                        Toast.success(
                            favorite ? "已取消收藏" : "已收藏",
                        );
                    }}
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
                    label="定时关闭"
                    value="设置"
                    onPress={() => showPanel("TimingClose")}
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
                    label="歌词册页"
                    value="打开"
                    onPress={openLyricOverlay}
                />
                <OvOpt
                    label="清除缓存"
                    value="清理"
                    onPress={clearCacheNow}
                />
            </Overlay>

            {/* LYRICS · 歌词册页 */}
            <Overlay
                visible={ov === "lyric"}
                title="LYRICS"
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
                            styles.lyrBtn,
                            showTr && styles.lyrBtnOn,
                        ]}>
                        <Text
                            style={[
                                styles.lyrBtnText,
                                showTr && { color: "#06202A" },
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
                        style={styles.lyrBtn}>
                        <Text style={styles.lyrBtnText}>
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
                        style={styles.lyrBtn}>
                        <Text style={styles.lyrBtnText}>−0.2s</Text>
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
                        style={styles.lyrBtn}>
                        <Text style={styles.lyrBtnText}>+0.2s</Text>
                    </Pressable>
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="重置歌词校准"
                        onPress={() => {
                            PersistStatus.set("theme.lyricOffset", 0);
                            Toast.success("已自动校准 · 偏移 0.0s");
                        }}
                        style={styles.lyrBtn}>
                        <Text style={styles.lyrBtnText}>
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
                                onPress={() => {
                                    TrackPlayer.seekTo(
                                        Math.max(
                                            0,
                                            line.time - lyricOff,
                                        ),
                                    );
                                }}
                                style={styles.lyrLine}>
                                <Text
                                    style={[
                                        styles.lyrText,
                                        {
                                            fontSize: active
                                                ? lyrActiveSize
                                                : lyricBaseSize,
                                        },
                                        active && styles.lyrTextCur,
                                    ]}>
                                    {line.lrc}
                                </Text>
                                {showTr && line.translation ? (
                                    <Text style={styles.lyrTr}>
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
            </Overlay>
        </View>
    );
}

const styles = StyleSheet.create({
    root: {
        flex: 1,
        backgroundColor: D.body1,
    },
    emptyRoot: {
        alignItems: "center",
    },
    emptyText: {
        fontSize: 14,
        color: D.ink2,
    },
    emptyBtnWrap: { marginTop: 16 },
    emptyBtn: { paddingHorizontal: 6 },
    content: { paddingBottom: 16 },
    top: {
        minHeight: 56,
        flexDirection: "row",
        alignItems: "center",
        paddingHorizontal: 16,
        borderBottomWidth: 1,
        borderBottomColor: "rgba(20,28,34,0.22)",
        backgroundColor: "rgba(255,255,255,0.12)",
    },
    mono: {
        width: 34,
        height: 34,
        borderRadius: 17,
        borderWidth: 2,
        borderColor: D.orangeBright,
        backgroundColor: D.keyLo,
        alignItems: "center",
        justifyContent: "center",
        marginRight: 12,
    },
    monoText: {
        color: D.lcdText,
        fontFamily: "serif",
        fontWeight: "700",
        fontSize: 13,
    },
    topCopy: { flex: 1, minWidth: 0 },
    topTitle: {
        fontSize: 14,
        fontWeight: "700",
        letterSpacing: 3,
        color: D.ink,
    },
    topTitleDot: { color: D.orange },
    topSub: {
        fontFamily: NARROW_FONT,
        fontSize: 8,
        letterSpacing: 1.2,
        color: D.ink2,
        marginTop: 3,
    },
    funcKey: { marginLeft: 8, height: 30 },
    funcKeyText: {
        fontFamily: NARROW_FONT,
        fontSize: 9.5,
        fontWeight: "700",
        letterSpacing: 1,
        paddingHorizontal: 10,
    },
    lidWrap: {
        alignItems: "center",
        paddingTop: 10,
        paddingBottom: 2,
    },
    lid: {
        width: 284,
        height: 284,
        borderRadius: 142,
        overflow: "hidden",
        elevation: 6,
    },
    lidBg: {
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
        borderWidth: 1,
        borderColor: "rgba(0,0,0,0.28)",
    },
    discRot: {
        width: 232,
        height: 232,
        borderRadius: 116,
        overflow: "hidden",
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: "#111",
    },
    discImg: {
        position: "absolute",
        width: 232,
        height: 232,
        borderRadius: 116,
        opacity: 0.94,
    },
    discRings: {
        position: "absolute",
        left: 16,
        top: 16,
        right: 16,
        bottom: 16,
        borderRadius: 100,
        borderWidth: 1,
        borderColor: "rgba(255,255,255,0.18)",
    },
    discHole: {
        width: 46,
        height: 46,
        borderRadius: 23,
        alignItems: "center",
        justifyContent: "center",
    },
    discHoleCore: {
        width: 14,
        height: 14,
        borderRadius: 7,
        backgroundColor: "#DFE3E3",
        borderWidth: 2,
        borderColor: "#8B9295",
    },
    lidGlass: {
        position: "absolute",
        left: 28,
        top: 20,
        width: 140,
        height: 80,
        borderRadius: 70,
        transform: [{ rotate: "-22deg" }],
    },
    lcd: {
        marginHorizontal: 16,
        marginTop: 8,
        height: 118,
        borderRadius: 8,
        paddingHorizontal: 13,
        paddingVertical: 10,
        overflow: "hidden",
        borderWidth: 1,
        borderColor: "rgba(0,0,0,0.5)",
        elevation: 2,
    },
    lcdInfo: {
        flex: 1,
        justifyContent: "space-between",
    },
    lcdR1: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
    },
    lcdSt: {
        fontFamily: MONO_FONT,
        fontSize: 9,
        fontWeight: "700",
        letterSpacing: 1,
        color: "#FFB86B",
        marginRight: 6,
    },
    lcdName: {
        flex: 1,
        textAlign: "center",
        fontFamily: MONO_FONT,
        fontSize: 9,
        letterSpacing: 0.7,
        color: "rgba(143,232,255,0.75)",
    },
    lcdTrk: {
        fontFamily: MONO_FONT,
        fontSize: 9,
        letterSpacing: 0.7,
        color: "rgba(143,232,255,0.75)",
        marginLeft: 6,
    },
    lcdR2: {
        flexDirection: "row",
        alignItems: "baseline",
        justifyContent: "space-between",
    },
    lcdTime: {
        fontFamily: MONO_FONT,
        fontSize: 28,
        fontWeight: "600",
        color: D.lcdBright,
    },
    lcdRem: {
        fontFamily: MONO_FONT,
        fontSize: 11,
        letterSpacing: 0.6,
        color: D.lcdDim,
    },
    lcdBar: {
        height: 7,
        marginVertical: 3,
    },
    lcdBarFill: {
        backgroundColor: "#5FD4F0",
    },
    lcdBarKnob: {
        backgroundColor: "#E9FDFF",
    },
    lcdR3: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
    },
    lcdTitle: {
        maxWidth: "60%",
        fontFamily: MONO_FONT,
        fontSize: 10.5,
        fontWeight: "700",
        color: "#A9ECFF",
    },
    lcdArtist: {
        maxWidth: "38%",
        fontFamily: MONO_FONT,
        fontSize: 10.5,
        color: D.lcdDim,
    },
    lcdLyr: {
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
    },
    ll1: {
        fontSize: 11,
        color: "rgba(143,232,255,0.42)",
        textAlign: "center",
    },
    ll2: {
        fontSize: 16,
        fontWeight: "600",
        color: "#D4F7FF",
        marginVertical: 4,
        textAlign: "center",
    },
    ll3: {
        fontSize: 11,
        color: "rgba(143,232,255,0.42)",
        textAlign: "center",
    },
    lltr: {
        fontSize: 10,
        fontStyle: "italic",
        color: D.lcdDim,
        marginTop: 5,
        textAlign: "center",
    },
    keys: {
        flexDirection: "row",
        paddingHorizontal: 16,
        marginTop: 14,
    },
    rk: {
        flex: 1,
        height: 74,
        marginRight: 8,
        borderRadius: 12,
        elevation: 3,
    },
    rkPressed: { opacity: 0.88, transform: [{ translateY: 2 }] },
    rkBg: {
        flex: 1,
        borderRadius: 12,
        alignItems: "center",
        justifyContent: "center",
    },
    rkGlyph: {
        fontFamily: "serif",
        fontSize: 17,
        fontWeight: "700",
        color: "#C9D4D8",
        marginBottom: 4,
    },
    rkLabel: {
        marginTop: 4,
        fontFamily: NARROW_FONT,
        fontSize: 8.5,
        letterSpacing: 1,
        color: "#DDE6E9",
    },
    ticker: {
        flexDirection: "row",
        alignItems: "center",
        marginHorizontal: 16,
        marginTop: 14,
        paddingHorizontal: 13,
        paddingVertical: 10,
        borderRadius: 6,
        backgroundColor: "rgba(18,26,31,0.84)",
    },
    tkL: {
        fontFamily: NARROW_FONT,
        fontSize: 9.5,
        fontWeight: "700",
        letterSpacing: 1.4,
        color: D.aqua,
        marginRight: 8,
    },
    tkV: {
        flex: 1,
        minWidth: 0,
        fontFamily: NARROW_FONT,
        fontSize: 9.5,
        letterSpacing: 0.6,
        color: "#DBE6E9",
    },
    tkR: {
        fontFamily: NARROW_FONT,
        fontSize: 8,
        letterSpacing: 0.8,
        color: "rgba(223,231,234,0.45)",
        marginLeft: 8,
    },
    foot: {
        textAlign: "center",
        marginTop: 10,
        marginBottom: 8,
        fontFamily: NARROW_FONT,
        fontSize: 8,
        letterSpacing: 1.8,
        color: D.ink3,
    },
    ovNote: {
        fontFamily: NARROW_FONT,
        fontSize: 10,
        letterSpacing: 0.5,
        color: D.ov2,
        paddingHorizontal: 4,
        paddingBottom: 10,
    },
    lyrBar: {
        flexDirection: "row",
        flexWrap: "wrap",
        gap: 7,
        marginBottom: 10,
    },
    lyrBtn: {
        paddingHorizontal: 11,
        paddingVertical: 6,
        borderRadius: 6,
        backgroundColor: "rgba(255,255,255,0.08)",
        borderWidth: 1,
        borderColor: "rgba(255,255,255,0.12)",
    },
    lyrBtnOn: {
        backgroundColor: "#7FE0F5",
        borderColor: "#7FE0F5",
    },
    lyrBtnText: {
        fontSize: 10.5,
        fontWeight: "700",
        letterSpacing: 0.4,
        color: "rgba(223,231,234,0.75)",
    },
    lyrLine: {
        paddingHorizontal: 6,
        paddingVertical: 7,
        borderRadius: 6,
    },
    lyrText: {
        color: "rgba(223,231,234,0.55)",
        lineHeight: 22,
    },
    lyrTextCur: {
        color: D.lcdText,
        fontWeight: "700",
    },
    lyrTr: {
        fontSize: 11,
        color: "rgba(223,231,234,0.36)",
        marginTop: 2,
    },
    lyrEmpty: {
        textAlign: "center",
        color: D.ov2,
        fontSize: 12,
        paddingVertical: 30,
    },
});