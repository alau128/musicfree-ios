import React from "react";
import { StyleSheet, View } from "react-native";
import htmlPx from "@/utils/htmlPx";
import SeekBar from "./seekBar";
import PlayControl from "./playControl";
import QuickActions from "./quickActions";
import ThemeText from "@/components/base/themeText";
import { useCurrentMusic } from "@/core/trackPlayer";
import { SCENE_COLORS } from "@/pages/home/components/sceneHome/palette";

interface IBottomProps {
    onLyricsPress: () => void;
}

export default function Bottom(props: IBottomProps) {
    const { onLyricsPress } = props;
    const musicItem = useCurrentMusic();

    return (
        <View style={styles.wrapper}>
            <View style={styles.grabber} />
            <View style={styles.meta}>
                <ThemeText
                    color={SCENE_COLORS.text}
                    numberOfLines={1}
                    style={styles.title}>
                    {musicItem?.title || "--"}
                </ThemeText>
                <ThemeText
                    color={SCENE_COLORS.text2}
                    numberOfLines={1}
                    style={styles.artist}>
                    {musicItem?.artist || "未知歌手"}
                    {musicItem?.album ? ` · ${musicItem.album}` : ""}
                </ThemeText>
            </View>
            <SeekBar />
            <PlayControl />
            <QuickActions onLyricsPress={onLyricsPress} />
        </View>
    );
}

const styles = StyleSheet.create({
    wrapper: {
        width: "100%",
        borderTopWidth: 1,
        borderTopColor: "rgba(255,255,255,0.10)",
        borderTopLeftRadius: htmlPx(28),
        borderTopRightRadius: htmlPx(28),
        paddingTop: htmlPx(14),
        paddingBottom: htmlPx(8),
        paddingHorizontal: htmlPx(18),
        backgroundColor: "rgba(16,16,19,0.6)",
        elevation: 18,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: -8 },
        shadowOpacity: 0.28,
        shadowRadius: 24,
    },
    grabber: {
        width: htmlPx(34),
        height: htmlPx(4),
        borderRadius: htmlPx(2),
        alignSelf: "center",
        marginBottom: htmlPx(13),
        backgroundColor: "rgba(255,255,255,0.16)",
    },
    meta: {
        paddingHorizontal: htmlPx(6),
    },
    title: {
        fontSize: htmlPx(22),
        fontWeight: "600",
        letterSpacing: -htmlPx(0.66),
    },
    artist: {
        marginTop: htmlPx(4),
        fontSize: htmlPx(10.5),
    },
});
