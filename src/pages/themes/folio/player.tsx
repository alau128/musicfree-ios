import React, { useEffect, useMemo, useRef, useState } from "react";
import {
    Modal,
    Pressable,
    StyleSheet,
    Text,
    View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useNavigation } from "@react-navigation/native";
import { activateKeepAwakeAsync, deactivateKeepAwake } from "expo-keep-awake";
import { useAppConfig } from "@/core/appConfig";
import StatusBar from "@/components/base/statusBar";
import FastImage from "@/components/base/fastImage";
import { ImgAsset } from "@/constants/assetsConst";
import { showDialog } from "@/components/dialogs/useDialog";
import { showPanel } from "@/components/panels/usePanel";
import TrackPlayer from "@/core/trackPlayer";
import { usePlayerController } from "@/pages/themes/shared/player/usePlayerController";
import { clearCache } from "@/utils/fileUtils";
import PersistStatus from "@/utils/persistStatus";
import Toast from "@/utils/toast";
import { P, DISPLAY_FONT, MONO_FONT, fmtTime, pad2 } from "./theme";
import {
    Key,
    Overlay,
    OvOpt,
    OvTrackRow,
    folioHaptic,
    SeekBar,
    StatusStrip,
} from "./components";

type OvView = null | "func" | "lyric";
const LYR_SIZES = ["小", "中", "大"];
const WEEK = "日一二三四五六";
const MARQUEE =
    "AL·FOLIO ✳ NOW PLAYING ✳ 动态乐志 ✳ ALmusic ✳ FOLIO 07 ✳ ";

export default function FolioPlayer() {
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
    const [showLyrics, setShowLyrics] = useState(false);
    const [ov, setOv] = useState<OvView>(null);
    const [standby, setStandby] = useState(false);
    const [now, setNow] = useState(() => new Date());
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

    useEffect(() => {
        if (!standby) {
            return;
        }
        setNow(new Date());
        const timer = setInterval(() => setNow(new Date()), 10000);
        return () => clearInterval(timer);
    }, [standby]);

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

    if (!track) {
        return (
            <View
                style={[
                    styles.root,
                    styles.emptyRoot,
                    { paddingTop: insets.top + 30 },
                ]}>
                <StatusBar
                    barStyle="light-content"
                    backgroundColor="transparent"
                />
                <Text style={styles.emptyKicker}>AL·FOLIO ✳ NOW PLAYING</Text>
                <Text style={styles.emptyText}>还没有正在播放的歌曲</Text>
                <View style={{ marginTop: 22 }}>
                    <Key
                        tone="blue"
                        label="← 返回"
                        onPress={() => navigation.goBack()}
                        style={{ height: 44, paddingHorizontal: 22 }}
                    />
                </View>
            </View>
        );
    }

    const ratio = duration > 0 ? Math.min(1, position / duration) : 0;
    const curLine = lyricIndex >= 0 ? lines[lyricIndex] : null;
    const visibleLines = (() => {
        if (!lines.length) {
            return [] as typeof lines;
        }
        const base = lyricIndex >= 0 ? lyricIndex : 0;
        const start = Math.max(0, Math.min(base - 2, lines.length - 3));
        return lines.slice(start, start + 3);
    })();

    const seekTo = (seconds: number) => {
        const target = Math.max(0, Math.min(duration - 0.2, seconds));
        posRef.current = target;
        TrackPlayer.seekTo(target);
    };

    const toggleLyrics = () => {
        folioHaptic(10);
        setShowLyrics(v => !v);
    };

    const pressPrev = () => {
        folioHaptic(10);
        actions.prev();
    };
    const pressNext = () => {
        folioHaptic(10);
        actions.next();
    };
    const pressPlay = () => {
        folioHaptic(10);
        actions.toggle();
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

    const sbDate = `${now.getMonth() + 1}月${now.getDate()}日 · 周${
        WEEK[now.getDay()]
    }`;
    const sbClock = `${`${now.getHours()}`.padStart(2, "0")}:${`${now.getMinutes()}`.padStart(2, "0")}`;
    const sbLyric = curLine?.lrc || (lyrics.length ? "" : "♪ 暂无歌词");
    const sbLyricTr = showTr ? curLine?.translation ?? "" : "";

    return (
        <View style={[styles.root, { paddingTop: insets.top }]}>
            <StatusStrip
                left="ALmusic"
                title="NOW PLAYING"
                right={`${pad2(queueIndex + 1)} / ${pad2(queueLength)}`}
            />
            <StatusBar
                barStyle="light-content"
                backgroundColor="transparent"
            />

            {/* 走马灯色带 */}
            <View style={styles.marquee}>
                <Text numberOfLines={1} style={styles.marqueeText}>
                    {MARQUEE.repeat(3)}
                </Text>
            </View>

            {/* 主视觉海报 */}
            <View style={styles.stage}>
                <Text style={styles.bigIdx}>
                    {pad2(queueIndex + 1)}
                </Text>
                <View style={styles.stageRow}>
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="切换歌词"
                        onPress={toggleLyrics}
                        style={styles.coverWrap}>
                        <View style={styles.coverOffset} />
                        {showLyrics ? (
                            <View style={styles.lyrBox}>
                                <Text style={styles.lyrBoxLabel}>
                                    LYRIC / 词
                                </Text>
                                {visibleLines.length ? (
                                    visibleLines.map((line, i) => {
                                        const lineIdx =
                                            Math.max(
                                                0,
                                                Math.min(
                                                    lyricIndex >= 0
                                                        ? lyricIndex - 2
                                                        : 0,
                                                    lines.length - 3,
                                                ),
                                            ) + i;
                                        const active = lineIdx === lyricIndex;
                                        return (
                                            <Pressable
                                                key={`${line.time}-${i}`}
                                                accessibilityRole="button"
                                                accessibilityLabel={
                                                    line.lrc
                                                }
                                                onPress={() =>
                                                    seekTo(
                                                        line.time - lyricOff,
                                                    )
                                                }
                                                style={styles.lyrLine}>
                                                <Text
                                                    numberOfLines={2}
                                                    style={[
                                                        styles.lyrText,
                                                        active &&
                                                            styles.lyrTextCur,
                                                    ]}>
                                                    {line.lrc}
                                                </Text>
                                            </Pressable>
                                        );
                                    })
                                ) : (
                                    <Text style={styles.lyrEmpty}>
                                        暂无歌词
                                    </Text>
                                )}
                            </View>
                        ) : (
                            <FastImage
                                source={track.artwork ?? undefined}
                                placeholderSource={ImgAsset.albumDefault}
                                style={styles.coverImg}
                            />
                        )}
                        <View style={styles.flipTag}>
                            <Text style={styles.flipTagText}>
                                {showLyrics ? "COVER" : "LYRIC"}
                            </Text>
                        </View>
                    </Pressable>

                    <View style={styles.stageSide}>
                        <Text style={styles.kicker}>
                            TRACK {pad2(queueIndex + 1)} — FOLIO 07
                        </Text>
                        <Text numberOfLines={4} style={styles.title}>
                            {track.title}
                        </Text>
                        <View style={styles.redRule} />
                        <Text numberOfLines={1} style={styles.artist}>
                            {track.artist ?? "未知艺人"}
                        </Text>
                        {track.album ? (
                            <Text numberOfLines={2} style={styles.album}>
                                《{track.album}》
                            </Text>
                        ) : null}
                        <Text style={styles.flipHint}>
                            {showLyrics
                                ? "轻触画面 · 翻回封面"
                                : "轻触封面 · 翻到词页"}
                        </Text>
                    </View>
                </View>
            </View>

            {/* 进度 */}
            <View style={styles.prog}>
                <SeekBar
                    value={ratio}
                    onSeek={r => actions.seekRatio(r)}
                    trackStyle={styles.bar}
                    fillStyle={styles.barFill}
                    knobStyle={styles.barKnob}
                />
                <View style={styles.times}>
                    <Text style={styles.timeOn}>{fmtTime(position)}</Text>
                    <Text style={styles.timeMark}>
                        LYRIC {showTr ? "ON" : "OFF"} ·{" "}
                        {quality.label ?? "标准"}
                    </Text>
                    <Text style={styles.timeDim}>
                        −{fmtTime(Math.max(0, duration - position))}
                    </Text>
                </View>
            </View>

            {/* 控制条 */}
            <View style={styles.controls}>
                <Key
                    tone="dark"
                    label="‹ 上一首"
                    onPress={pressPrev}
                    style={styles.ctlPrev}
                    textStyle={styles.ctlText}
                    accessibilityLabel="上一首"
                />
                <Key
                    tone="blue"
                    label={paused ? "▶ 播放" : "❚❚ 暂停"}
                    onPress={pressPlay}
                    style={styles.ctlPlay}
                    textStyle={styles.ctlPlayText}
                    accessibilityLabel={paused ? "播放" : "暂停"}
                />
                <Key
                    tone="dark"
                    label="下一首 ›"
                    onPress={pressNext}
                    style={styles.ctlNext}
                    textStyle={styles.ctlText}
                    accessibilityLabel="下一首"
                />
                <Key
                    tone="pearl"
                    label="MENU"
                    onPress={() => {
                        folioHaptic(10);
                        setOv("func");
                    }}
                    style={styles.ctlMenu}
                    textStyle={styles.ctlMenuText}
                    accessibilityLabel="队列与功能"
                />
            </View>

            <View style={styles.foot}>
                <Text style={styles.footText}>
                    AL·FOLIO — 排版、节奏与唱片
                </Text>
                <Text style={styles.footText}>
                    {repeat.text} · {rate.label}
                </Text>
            </View>

            {/* MENU · 队列与功能 */}
            <Overlay
                visible={ov === "func"}
                title="队列与功能"
                right={track.title}
                onClose={() => setOv(null)}>
                <Text style={styles.ovNote}>
                    当前队列 · {queue.length} 首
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
                <View style={styles.sep} />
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
                    label="歌词页"
                    value="打开"
                    onPress={() => setOv("lyric")}
                />
                <OvOpt
                    label="待机大字报"
                    value="轻触唤醒"
                    onPress={() => {
                        setOv(null);
                        setStandby(true);
                    }}
                />
                <OvOpt
                    label="清除缓存"
                    value="清理"
                    onPress={clearCacheNow}
                />
            </Overlay>

            {/* LYRICS · 歌词页 */}
            <Overlay
                visible={ov === "lyric"}
                title="歌词页"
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
                                showTr && styles.lyrBtnTextOn,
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
                                onPress={() => seekTo(line.time - lyricOff)}
                                style={styles.lyrLinePage}>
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
            </Overlay>

            {/* 待机 · 大字报 */}
            <Modal
                visible={standby}
                animationType="fade"
                statusBarTranslucent
                onRequestClose={() => setStandby(false)}>
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="轻触唤醒"
                    onPress={() => setStandby(false)}
                    style={styles.sbRoot}>
                    <StatusBar
                        barStyle="light-content"
                        backgroundColor="transparent"
                    />
                    <View
                        style={[
                            styles.sbBody,
                            {
                                paddingTop: insets.top + 22,
                                paddingBottom: insets.bottom + 26,
                            },
                        ]}>
                        <View style={styles.sbTop}>
                            <Text style={styles.sbTopText}>{sbDate}</Text>
                            <Text style={styles.sbTopRight}>AL·FOLIO</Text>
                        </View>
                        <Text style={styles.sbClock}>{sbClock}</Text>
                        <View style={styles.sbRule} />
                        <View style={styles.sbMetaRow}>
                            <View style={styles.sbCover}>
                                <FastImage
                                    source={track.artwork ?? undefined}
                                    placeholderSource={ImgAsset.albumDefault}
                                    style={styles.sbCoverImg}
                                />
                            </View>
                            <View style={styles.sbMeta}>
                                <Text style={styles.sbIndex}>
                                    NOW PLAYING —{" "}
                                    {pad2(queueIndex + 1)}
                                </Text>
                                <Text
                                    numberOfLines={3}
                                    style={styles.sbTitle}>
                                    {track.title}
                                </Text>
                                <Text
                                    numberOfLines={1}
                                    style={styles.sbArtist}>
                                    {[track.artist, track.album]
                                        .filter(Boolean)
                                        .join(" · ")}
                                </Text>
                            </View>
                        </View>
                        <View style={styles.sbLyrWrap}>
                            <Text
                                numberOfLines={2}
                                style={styles.sbLyr}>
                                {sbLyric}
                            </Text>
                            {sbLyricTr ? (
                                <Text
                                    numberOfLines={1}
                                    style={styles.sbLyrTr}>
                                    {sbLyricTr}
                                </Text>
                            ) : null}
                        </View>
                        <View style={styles.sbFoot}>
                            <Text style={styles.sbHint}>
                                待机大字报 · 轻触任意处唤醒
                            </Text>
                            <Text style={styles.sbMark}>✳</Text>
                        </View>
                    </View>
                </Pressable>
            </Modal>
        </View>
    );
}

const styles = StyleSheet.create({
    root: {
        flex: 1,
        backgroundColor: "#0E0E0D",
        overflow: "hidden",
    },
    emptyRoot: {
        alignItems: "center",
        justifyContent: "center",
    },
    emptyKicker: {
        fontFamily: MONO_FONT,
        fontSize: 10,
        letterSpacing: 2,
        color: P.red,
        marginBottom: 12,
    },
    emptyText: {
        fontFamily: DISPLAY_FONT,
        fontSize: 22,
        fontWeight: "800",
        color: P.paper,
    },

    marquee: {
        backgroundColor: P.acid,
        borderBottomWidth: 2,
        borderBottomColor: "#0E0E0D",
        paddingVertical: 5,
        overflow: "hidden",
    },
    marqueeText: {
        fontFamily: MONO_FONT,
        fontSize: 10.5,
        fontWeight: "700",
        letterSpacing: 1.4,
        color: P.ink,
    },

    stage: {
        marginTop: 18,
        paddingHorizontal: 16,
        minHeight: 268,
    },
    bigIdx: {
        position: "absolute",
        right: 4,
        top: -34,
        fontFamily: DISPLAY_FONT,
        fontSize: 172,
        fontWeight: "900",
        letterSpacing: -6,
        color: "#1D1D1B",
        lineHeight: 180,
    },
    stageRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: 16,
    },
    coverWrap: {
        width: 176,
        height: 176,
    },
    coverOffset: {
        position: "absolute",
        left: 7,
        top: 7,
        width: 176,
        height: 176,
        backgroundColor: P.red,
    },
    coverImg: {
        width: 176,
        height: 176,
        borderWidth: 2,
        borderColor: P.paper,
        backgroundColor: "#1D1D1B",
    },
    flipTag: {
        position: "absolute",
        left: -2,
        bottom: -2,
        backgroundColor: P.paper,
        paddingHorizontal: 6,
        paddingVertical: 2,
    },
    flipTagText: {
        fontFamily: MONO_FONT,
        fontSize: 8.5,
        fontWeight: "700",
        letterSpacing: 1.2,
        color: P.ink,
    },
    lyrBox: {
        width: 176,
        height: 176,
        borderWidth: 2,
        borderColor: P.paper,
        backgroundColor: "#181816",
        paddingHorizontal: 10,
        paddingTop: 24,
        justifyContent: "center",
    },
    lyrBoxLabel: {
        position: "absolute",
        left: 10,
        top: 7,
        fontFamily: MONO_FONT,
        fontSize: 8,
        fontWeight: "700",
        letterSpacing: 1.4,
        color: P.red,
    },
    lyrLine: {
        paddingVertical: 3,
    },
    lyrText: {
        fontSize: 11,
        lineHeight: 15,
        color: "rgba(242,239,231,0.46)",
    },
    lyrTextCur: {
        fontSize: 15,
        lineHeight: 19,
        fontWeight: "800",
        color: P.paper,
    },
    lyrEmpty: {
        fontSize: 12,
        color: "rgba(242,239,231,0.5)",
        textAlign: "center",
        paddingVertical: 24,
    },
    stageSide: {
        flex: 1,
        minWidth: 0,
        paddingTop: 2,
    },
    kicker: {
        fontFamily: MONO_FONT,
        fontSize: 8.5,
        fontWeight: "700",
        letterSpacing: 1.6,
        color: P.red,
    },
    title: {
        fontFamily: DISPLAY_FONT,
        fontSize: 30,
        lineHeight: 33,
        fontWeight: "900",
        letterSpacing: -0.3,
        color: P.paper,
        marginTop: 8,
    },
    redRule: {
        width: 34,
        height: 5,
        backgroundColor: P.red,
        marginTop: 10,
        marginBottom: 8,
    },
    artist: {
        fontFamily: DISPLAY_FONT,
        fontSize: 15,
        fontWeight: "700",
        letterSpacing: 0.4,
        color: P.paper,
    },
    album: {
        fontFamily: MONO_FONT,
        fontSize: 9.5,
        color: "rgba(242,239,231,0.55)",
        marginTop: 3,
    },
    flipHint: {
        fontFamily: MONO_FONT,
        fontSize: 8.5,
        letterSpacing: 0.6,
        color: "rgba(242,239,231,0.38)",
        marginTop: 12,
    },

    prog: {
        marginTop: 14,
        paddingHorizontal: 16,
    },
    bar: {
        alignSelf: "stretch",
    },
    barFill: {
        backgroundColor: P.red,
        height: 6,
    },
    barKnob: {
        backgroundColor: P.acid,
        borderColor: "#0E0E0D",
        width: 14,
        height: 24,
        marginTop: -12,
        marginLeft: -7,
    },
    times: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        marginTop: 2,
    },
    timeOn: {
        fontFamily: MONO_FONT,
        fontSize: 11,
        fontWeight: "700",
        color: P.paper,
    },
    timeMark: {
        fontFamily: MONO_FONT,
        fontSize: 8.5,
        letterSpacing: 1,
        color: "rgba(242,239,231,0.45)",
    },
    timeDim: {
        fontFamily: MONO_FONT,
        fontSize: 11,
        color: "rgba(242,239,231,0.6)",
    },

    controls: {
        flexDirection: "row",
        gap: 7,
        paddingHorizontal: 16,
        marginTop: 14,
        alignItems: "stretch",
    },
    ctlPrev: {
        flex: 1,
        height: 58,
        borderColor: P.paper,
        backgroundColor: "#1D1D1B",
        paddingHorizontal: 4,
    },
    ctlPlay: {
        flex: 1.35,
        height: 58,
        paddingHorizontal: 4,
    },
    ctlNext: {
        flex: 1,
        height: 58,
        borderColor: P.paper,
        backgroundColor: "#1D1D1B",
        paddingHorizontal: 4,
    },
    ctlMenu: {
        width: 74,
        height: 58,
        paddingHorizontal: 4,
    },
    ctlText: {
        fontSize: 12,
        letterSpacing: 0.4,
    },
    ctlPlayText: {
        fontSize: 15,
        letterSpacing: 1,
    },
    ctlMenuText: {
        fontSize: 11.5,
        letterSpacing: 1.2,
    },

    foot: {
        marginTop: "auto",
        flexDirection: "row",
        justifyContent: "space-between",
        paddingHorizontal: 16,
        paddingBottom: 16,
        paddingTop: 14,
    },
    footText: {
        fontFamily: MONO_FONT,
        fontSize: 8.5,
        letterSpacing: 0.8,
        color: "rgba(242,239,231,0.4)",
    },

    ovNote: {
        fontFamily: MONO_FONT,
        fontSize: 9.5,
        letterSpacing: 1,
        color: P.ink2,
        paddingHorizontal: 4,
        paddingBottom: 8,
    },
    sep: {
        height: 2,
        backgroundColor: P.ink,
        marginVertical: 12,
    },
    lyrBar: {
        flexDirection: "row",
        flexWrap: "wrap",
        gap: 7,
        marginBottom: 12,
    },
    lyrBtn: {
        paddingHorizontal: 10,
        paddingVertical: 7,
        backgroundColor: P.card,
        borderWidth: 1.5,
        borderColor: P.ink,
    },
    lyrBtnOn: {
        backgroundColor: P.ink,
    },
    lyrBtnText: {
        fontFamily: MONO_FONT,
        fontSize: 10,
        fontWeight: "700",
        color: P.ink,
    },
    lyrBtnTextOn: {
        color: P.acid,
    },
    lyrLinePage: {
        paddingVertical: 5,
    },
    lyrPageText: {
        color: P.ink3,
        lineHeight: 22,
    },
    lyrPageCur: {
        color: P.ink,
        fontWeight: "800",
    },
    lyrPageTr: {
        fontSize: 11,
        color: P.ink2,
        marginTop: 2,
    },

    /* standby */
    sbRoot: {
        flex: 1,
        backgroundColor: "#0B0B0A",
    },
    sbBody: {
        flex: 1,
        paddingHorizontal: 22,
    },
    sbTop: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        paddingBottom: 10,
        borderBottomWidth: 2,
        borderBottomColor: P.paper,
    },
    sbTopText: {
        fontFamily: MONO_FONT,
        fontSize: 9.5,
        letterSpacing: 1,
        color: "rgba(242,239,231,0.7)",
    },
    sbTopRight: {
        fontFamily: MONO_FONT,
        fontSize: 9.5,
        fontWeight: "700",
        letterSpacing: 2,
        color: P.red,
    },
    sbClock: {
        marginTop: 26,
        fontFamily: DISPLAY_FONT,
        fontSize: 96,
        fontWeight: "900",
        letterSpacing: -2,
        lineHeight: 102,
        color: P.paper,
    },
    sbRule: {
        height: 6,
        backgroundColor: P.acid,
        width: 74,
        marginTop: 8,
        marginBottom: 30,
    },
    sbMetaRow: {
        flexDirection: "row",
        gap: 16,
        alignItems: "center",
    },
    sbCover: {
        width: 112,
        height: 112,
        borderWidth: 2,
        borderColor: P.paper,
        backgroundColor: "#1D1D1B",
    },
    sbCoverImg: { width: "100%", height: "100%" },
    sbMeta: {
        flex: 1,
        minWidth: 0,
    },
    sbIndex: {
        fontFamily: MONO_FONT,
        fontSize: 8.5,
        fontWeight: "700",
        letterSpacing: 1.6,
        color: P.red,
    },
    sbTitle: {
        marginTop: 6,
        fontFamily: DISPLAY_FONT,
        fontSize: 28,
        lineHeight: 31,
        fontWeight: "900",
        color: P.paper,
    },
    sbArtist: {
        marginTop: 5,
        fontFamily: MONO_FONT,
        fontSize: 9.5,
        color: "rgba(242,239,231,0.55)",
    },
    sbLyrWrap: {
        marginTop: 28,
        paddingLeft: 14,
        borderLeftWidth: 5,
        borderLeftColor: P.red,
    },
    sbLyr: {
        fontSize: 17,
        lineHeight: 24,
        fontWeight: "700",
        color: P.paper,
    },
    sbLyrTr: {
        marginTop: 6,
        fontFamily: MONO_FONT,
        fontSize: 10,
        color: "rgba(242,239,231,0.55)",
    },
    sbFoot: {
        marginTop: "auto",
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        paddingTop: 16,
        borderTopWidth: 1,
        borderTopColor: "rgba(242,239,231,0.22)",
    },
    sbHint: {
        fontFamily: MONO_FONT,
        fontSize: 9,
        letterSpacing: 1.4,
        color: "rgba(242,239,231,0.5)",
    },
    sbMark: {
        fontSize: 26,
        color: P.acid,
    },
});