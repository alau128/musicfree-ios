import React, { useMemo } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import rpx from "@/utils/rpx";
import htmlPx from "@/utils/htmlPx";
import { ImgAsset } from "@/constants/assetsConst";
import FastImage from "@/components/base/fastImage";
import useOrientation from "@/hooks/useOrientation";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import { useCurrentMusic } from "@/core/trackPlayer";
import globalStyle from "@/constants/globalStyle";
import Icon from "@/components/base/icon";
import ThemeText from "@/components/base/themeText";
import { showPanel } from "@/components/panels/usePanel";
import {
    SCENE_COLORS,
    SCENE_PRESS_OPACITY,
    SCENE_TYPE,
} from "@/pages/home/components/sceneHome/palette";

interface IProps {
    onTurnPageClick?: () => void;
}

export default function AlbumCover(props: IProps) {
    const { onTurnPageClick } = props;
    const musicItem = useCurrentMusic();
    const orientation = useOrientation();

    const size = useMemo(
        () => (orientation === "vertical" ? htmlPx(300) : rpx(300)),
        [orientation],
    );

    const longPress = Gesture.LongPress()
        .onStart(() => {
            if (musicItem?.artwork) {
                showPanel("ImageViewer", {
                    url: musicItem.artwork,
                });
            }
        })
        .runOnJS(true);

    const tap = Gesture.Tap()
        .onStart(() => {
            onTurnPageClick?.();
        })
        .runOnJS(true);

    const combineGesture = Gesture.Race(tap, longPress);

    return (
        <View style={globalStyle.fullCenter}>
            <View style={[styles.coverWrap, { width: size, height: size }]}>
                <GestureDetector gesture={combineGesture}>
                    <FastImage
                        style={styles.cover}
                        source={musicItem?.artwork}
                        placeholderSource={ImgAsset.albumDefault}
                    />
                </GestureDetector>
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="查看歌词"
                    onPress={onTurnPageClick}
                    style={({ pressed }) => [
                        styles.lyricBadge,
                        pressed ? styles.pressed : null,
                    ]}>
                    <Icon
                        name="lyric"
                        size={htmlPx(SCENE_TYPE.caption)}
                        color={SCENE_COLORS.text}
                    />
                    <ThemeText
                        color={SCENE_COLORS.text}
                        style={styles.lyricText}>
                        看歌词
                    </ThemeText>
                </Pressable>
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    coverWrap: {
        borderRadius: htmlPx(30),
        overflow: "hidden",
        borderWidth: StyleSheet.hairlineWidth,
        borderColor: SCENE_COLORS.lineStrong,
    },
    cover: {
        width: "100%",
        height: "100%",
    },
    lyricBadge: {
        position: "absolute",
        right: htmlPx(10),
        bottom: htmlPx(10),
        flexDirection: "row",
        alignItems: "center",
        gap: htmlPx(4),
        paddingHorizontal: htmlPx(9),
        paddingVertical: htmlPx(6),
        borderRadius: htmlPx(10),
        backgroundColor: SCENE_COLORS.raised2,
        borderWidth: StyleSheet.hairlineWidth,
        borderColor: SCENE_COLORS.lineStrong,
    },
    lyricText: {
        fontSize: htmlPx(SCENE_TYPE.caption),
        fontWeight: "600",
    },
    pressed: {
        opacity: SCENE_PRESS_OPACITY,
    },
});
