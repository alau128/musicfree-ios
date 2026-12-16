import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { LayoutRectangle, ScrollView, StyleSheet, Text, View } from "react-native";
import rpx from "@/utils/rpx";
import useDelayFalsy from "@/hooks/useDelayFalsy";
import { Gesture, GestureDetector, TapGestureHandler } from "react-native-gesture-handler";
import { fontSizeConst } from "@/constants/uiConst";
import Loading from "@/components/base/loading";
import globalStyle from "@/constants/globalStyle";
import { showPanel } from "@/components/panels/usePanel";
import TrackPlayer, { useCurrentMusic, useMusicState } from "@/core/trackPlayer";
import { musicIsPaused } from "@/utils/trackUtils";
import DraggingTime from "./draggingTime";
import LyricItemComponent from "./lyricItem";
import LyricTrackHeader from "./lyricTrackHeader";
import PersistStatus from "@/utils/persistStatus";
import LyricOperations from "./lyricOperations";
import { IconButtonWithGesture } from "@/components/base/iconButton.tsx";
import { getMediaExtraProperty } from "@/utils/mediaExtra";
import { SCENE_COLORS } from "@/pages/home/components/sceneHome/palette";
import lyricManager, { useCurrentLyricItem, useLyricState } from "@/core/lyricManager";
import { useI18N } from "@/core/i18n";

const ITEM_HEIGHT = rpx(92);

interface IItemHeights {
    blankHeight?: number;
    [k: number]: number;
}

interface IProps {
    onTurnPageClick?: () => void;
}

const fontSizeMap = {
    0: rpx(24),
    1: rpx(30),
    2: rpx(36),
    3: rpx(42),
} as Record<number, number>;

export default function Lyric(props: IProps) {
    const { onTurnPageClick } = props;

    const { loading, meta, lyrics, hasTranslation } =
        useLyricState();
    const currentLrcItem = useCurrentLyricItem();
    const showTranslation = PersistStatus.useValue(
        "lyric.showTranslation",
        false,
    );
    const fontSizeKey = PersistStatus.useValue("lyric.detailFontSize", 1);
    const fontSizeStyle = useMemo(
        () => ({
            fontSize: fontSizeMap[fontSizeKey!],
        }),
        [fontSizeKey],
    );

    const [draggingIndex, setDraggingIndex, setDraggingIndexImmi] =
        useDelayFalsy<number | undefined>(undefined, 2000);
    const musicState = useMusicState();
    const { t } = useI18N();

    const [layout, setLayout] = useState<LayoutRectangle>();

    const scrollRef = useRef<ScrollView | null>(null);
    const layoutRef = useRef<LayoutRectangle>();

    const currentMusicItem = useCurrentMusic();
    const associateMusicItem = getMediaExtraProperty(currentMusicItem, "associatedLrc");

    // 是否展示拖拽
    const dragShownRef = useRef(false);

    // 组件是否挂载
    const isMountedRef = useRef(true);

    // 用来缓存高度
    const itemHeightsRef = useRef<IItemHeights>({});

    // 设置空白组件，获取组件高度
    const blankComponent = useMemo(() => {
        return (
            <View
                style={styles.empty}
                onLayout={evt => {
                    itemHeightsRef.current.blankHeight =
                        evt.nativeEvent.layout.height;
                }}
            />
        );
    }, []);

    // 按已测量的真实行高计算第 targetIndex 行居中时的滚动偏移；
    // 含翻译/折行时行高不一致，不能按固定行高估算
    const getScrollOffsetByIndex = useCallback(
        (targetIndex: number) => {
            const heights = itemHeightsRef.current;
            const blankHeight = heights.blankHeight ?? 0;
            let offset = 0;
            let measuredTotal = 0;
            let measuredCount = 0;
            let missingCount = 0;
            for (let i = 0; i < targetIndex; ++i) {
                const h = heights[i];
                if (typeof h === "number") {
                    offset += h;
                    measuredTotal += h;
                    measuredCount += 1;
                } else {
                    missingCount += 1;
                }
            }
            const fallbackHeight =
                measuredCount > 0
                    ? measuredTotal / measuredCount
                    : fontSizeStyle.fontSize * 1.5 + rpx(48);
            offset += missingCount * fallbackHeight;
            const currentHeight = heights[targetIndex];
            offset +=
                (typeof currentHeight === "number"
                    ? currentHeight
                    : fallbackHeight) / 2;
            const viewportHeight = layoutRef.current?.height ?? 0;
            return Math.max(0, blankHeight + offset - viewportHeight / 2);
        },
        [fontSizeStyle.fontSize],
    );

    const scrollToIndex = useCallback(
        (rawIndex: number) => {
            if (!scrollRef.current) {
                return;
            }
            const currentLyrics = lyricManager.lyricState?.lyrics ?? [];
            const maxIndex = Math.max(0, currentLyrics.length - 1);
            const targetIndex = Math.min(Math.max(rawIndex, 0), maxIndex);
            scrollRef.current.scrollTo({
                y: getScrollOffsetByIndex(targetIndex),
                animated: true,
            });
        },
        [getScrollOffsetByIndex],
    );

    // 滚到当前item
    const scrollToCurrentLrcItem = useCallback(() => {
        const currentLyricItem = lyricManager.currentLyricItem;
        scrollToIndex(
            currentLyricItem?.index === -1 || !currentLyricItem
                ? 0
                : currentLyricItem.index ?? 0,
        );
    }, [scrollToIndex]);

    const scrollToCurrentRef = useRef(scrollToCurrentLrcItem);
    scrollToCurrentRef.current = scrollToCurrentLrcItem;

    const delayedScrollToCurrentLrcItem = useMemo(() => {
        let sto: number;

        return () => {
            if (sto) {
                clearTimeout(sto);
            }
            sto = setTimeout(() => {
                if (isMountedRef.current) {
                    scrollToCurrentRef.current();
                }
            }, 200) as any;
        };
    }, []);

    const handleLyricItemLayout = useCallback(
        (index: number, height: number) => {
            const prev = itemHeightsRef.current[index];
            itemHeightsRef.current[index] = height;
            // 当前高亮行高度变化（切换翻译、字号、折行）后重新对齐
            if (
                lyricManager.currentLyricItem?.index === index &&
                typeof prev === "number" &&
                Math.abs(prev - height) > 0.5 &&
                !dragShownRef.current
            ) {
                delayedScrollToCurrentLrcItem();
            }
        },
        [delayedScrollToCurrentLrcItem],
    );

    useEffect(() => {
        // 歌词切换后清掉旧行高，等新行布局测量完成再对齐
        const blankHeight = itemHeightsRef.current.blankHeight;
        itemHeightsRef.current =
            blankHeight !== undefined ? { blankHeight } : {};
        delayedScrollToCurrentLrcItem();
    }, [lyrics, delayedScrollToCurrentLrcItem]);

    useEffect(() => {
        // 暂停且拖拽才返回
        if (
            lyrics.length === 0 ||
            draggingIndex !== undefined ||
            (draggingIndex === undefined && musicIsPaused(musicState)) ||
            lyrics[lyrics.length - 1].time < 1
        ) {
            return;
        }
        scrollToIndex(
            currentLrcItem?.index === -1 || !currentLrcItem
                ? 0
                : currentLrcItem.index ?? 0,
        );
        // 音乐暂停状态不应该影响到滑动，所以不放在依赖里，但是这样写不好。。
    }, [currentLrcItem, lyrics, draggingIndex, scrollToIndex]);

    useEffect(() => {
        // 翻译/字号切换后行高变化，等布局完成再对齐当前行
        delayedScrollToCurrentLrcItem();
    }, [showTranslation, fontSizeKey, delayedScrollToCurrentLrcItem]);

    useEffect(() => {
        return () => {
            isMountedRef.current = false;
        };
    }, []);

    useEffect(() => {
        scrollToCurrentRef.current();
    }, []);

    // 开始滚动时拖拽生效
    const onScrollBeginDrag = () => {
        dragShownRef.current = true;
    };

    const onScrollEndDrag = async () => {
        if (draggingIndex !== undefined) {
            setDraggingIndex(undefined);
        }
        dragShownRef.current = false;
    };

    const onScroll = (e: any) => {
        if (dragShownRef.current) {
            const offset =
                e.nativeEvent.contentOffset.y +
                e.nativeEvent.layoutMeasurement.height / 2;

            const itemHeights = itemHeightsRef.current;
            let height = itemHeights.blankHeight!;
            if (offset <= height) {
                setDraggingIndex(0);
                return;
            }
            for (let i = 0; i < lyrics.length; ++i) {
                height += itemHeights[i] ?? 0;
                if (height > offset) {
                    setDraggingIndex(i);
                    return;
                }
            }
        }
    };

    const onLyricSeekPress = async () => {
        if (draggingIndex !== undefined) {
            const time = lyrics[draggingIndex].time + +(meta?.offset ?? 0);
            if (time !== undefined && !isNaN(time)) {
                await TrackPlayer.seekTo(time);
                await TrackPlayer.play();
                setDraggingIndexImmi(undefined);
            }
        }
    };

    const tapGesture = Gesture.Tap()
        .onStart(() => {
            onTurnPageClick?.();
        })
        .runOnJS(true);

    const unlinkTapGesture = Gesture.Tap()
        .onStart(() => {
            if (currentMusicItem) {
                lyricManager.unassociateLyric(currentMusicItem);
            }
        })
        .runOnJS(true);

    return (
        <View style={globalStyle.fwflex1}>
            <LyricTrackHeader />
            <GestureDetector gesture={tapGesture}>
                <View style={globalStyle.fwflex1}>
                    {loading ? (
                        <Loading color={SCENE_COLORS.text} />
                    ) : lyrics?.length ? (
                        <ScrollView
                            ref={scrollRef}
                            onLayout={e => {
                                layoutRef.current = e.nativeEvent.layout;
                                setLayout(e.nativeEvent.layout);
                                // 行高测量完成后再对齐一次当前行
                                delayedScrollToCurrentLrcItem();
                            }}
                            fadingEdgeLength={120}
                            onScrollBeginDrag={onScrollBeginDrag}
                            onMomentumScrollEnd={onScrollEndDrag}
                            onScroll={onScroll}
                            scrollEventThrottle={32}
                            showsVerticalScrollIndicator={false}
                            style={styles.wrapper}
                            overScrollMode="never">
                            {blankComponent}
                            <View style={styles.lyricMeta}>
                                {associateMusicItem ? (
                                    <>
                                        <Text
                                            style={[
                                                styles.lyricMetaText,
                                                fontSizeStyle,
                                            ]}
                                            ellipsizeMode="middle"
                                            numberOfLines={1}>
                                            {t("lyric.lyricLinkedFrom", {
                                                platform: associateMusicItem.platform,
                                                title: associateMusicItem.title || "",
                                            })}

                                        </Text>

                                        <GestureDetector
                                            gesture={unlinkTapGesture}>
                                            <Text
                                                style={[
                                                    styles.linkText,
                                                    fontSizeStyle,
                                                ]}>
                                                {t("lyric.unlinkLyric")}
                                            </Text>
                                        </GestureDetector>
                                    </>
                                ) : null}
                            </View>
                            {lyrics.map((item, index) => {
                                let text = item.lrc;
                                if (showTranslation && hasTranslation) {
                                    text += `\n${item?.translation ?? ""}`;
                                }

                                return (
                                    <LyricItemComponent
                                        key={`${item.time}-${index}`}
                                        index={index}
                                        text={text}
                                        fontSize={fontSizeStyle.fontSize}
                                        onLayout={handleLyricItemLayout}
                                        light={draggingIndex === index}
                                        highlight={
                                            currentLrcItem?.index === index
                                        }
                                    />
                                );
                            })}
                            {blankComponent}
                        </ScrollView>
                    ) : (
                        <View style={globalStyle.fullCenter}>
                            <Text style={[styles.white, fontSizeStyle]}>
                                {t("lyric.noLyric")}
                            </Text>
                            <TapGestureHandler
                                onActivated={() => {
                                    showPanel("SearchLrc", {
                                        musicItem:
                                            TrackPlayer.currentMusic,
                                    });
                                }}>
                                <Text
                                    style={[styles.searchLyric, fontSizeStyle]}>
                                    {t("lyric.searchLyric")}
                                </Text>
                            </TapGestureHandler>
                        </View>
                    )}
                    {draggingIndex !== undefined && (
                        <View
                            style={[
                                styles.draggingTime,
                                layout?.height
                                    ? {
                                        top:
                                            (layout.height - ITEM_HEIGHT) / 2,
                                    }
                                    : null,
                            ]}>
                            <DraggingTime
                                time={
                                    (lyrics[draggingIndex]?.time ?? 0) +
                                    +(meta?.offset ?? 0)
                                }
                            />
                            <View style={styles.singleLine} />

                            <IconButtonWithGesture
                                style={styles.playIcon}
                                sizeType='normal'
                                name="play"
                                onPress={onLyricSeekPress}
                            />
                        </View>
                    )}
                </View>
            </GestureDetector>
            <LyricOperations
                scrollToCurrentLrcItem={delayedScrollToCurrentLrcItem}
            />
        </View>
    );
}

const styles = StyleSheet.create({
    wrapper: {
        width: "100%",
        marginVertical: rpx(48),
        flex: 1,
    },
    empty: {
        paddingTop: "70%",
    },
    white: {
        color: SCENE_COLORS.text,
    },
    lyricMeta: {
        position: "absolute",
        width: "100%",
        flexDirection: "row",
        justifyContent: "center",
        alignItems: "center",
        left: 0,
        paddingHorizontal: rpx(48),
        bottom: rpx(48),
    },
    lyricMetaText: {
        color: SCENE_COLORS.text,
        opacity: 0.8,
        maxWidth: "80%",
    },
    linkText: {
        color: SCENE_COLORS.text2,
        textDecorationLine: "underline",
    },
    draggingTime: {
        position: "absolute",
        width: "100%",
        height: ITEM_HEIGHT,
        top: "40%",
        marginTop: rpx(48),
        paddingHorizontal: rpx(18),
        right: 0,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
    },
    draggingTimeText: {
        color: SCENE_COLORS.text2,
        fontSize: fontSizeConst.description,
        width: rpx(90),
    },
    singleLine: {
        width: "67%",
        height: 1,
        backgroundColor: SCENE_COLORS.lineStrong,
    },
    playIcon: {
        width: rpx(100),
        textAlign: "right",
        color: SCENE_COLORS.text,
    },
    searchLyric: {
        width: rpx(180),
        marginTop: rpx(14),
        paddingVertical: rpx(10),
        textAlign: "center",
        alignSelf: "center",
        color: SCENE_COLORS.lime,
        textDecorationLine: "underline",
    },
});
