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
                    style={styles.lyricBadge}>
                    <Icon name="lyric" size={htmlPx(11)} color="#ffffff" />
                    <ThemeText
                        color="#ffffff"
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
        borderColor: "rgba(255,255,255,0.16)",
        elevation: 18,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 18 },
        shadowOpacity: 0.45,
        shadowRadius: 36,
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
        paddingHorizontal: htmlPx(8),
        paddingVertical: htmlPx(5),
        borderRadius: htmlPx(9),
        backgroundColor: "rgba(7,7,8,0.55)",
        borderWidth: StyleSheet.hairlineWidth,
        borderColor: "rgba(255,255,255,0.18)",
    },
    lyricText: {
        fontSize: htmlPx(8.5),
        fontWeight: "600",
    },
});
