import React from "react";
import { StyleSheet, View } from "react-native";
import htmlPx from "@/utils/htmlPx";
import { ImgAsset } from "@/constants/assetsConst";
import FastImage from "@/components/base/fastImage";
import ThemeText from "@/components/base/themeText";
import { useCurrentMusic } from "@/core/trackPlayer";
import timeformat from "@/utils/timeformat";
import { SCENE_COLORS, SCENE_TYPE } from "@/pages/home/components/sceneHome/palette";

export default function LyricTrackHeader() {
    const musicItem = useCurrentMusic();
    const isAiDaily = !!(musicItem?.aiDailyReason || musicItem?.aiDailyDate);

    return (
        <View style={styles.wrapper}>
            <FastImage
                style={styles.cover}
                source={musicItem?.artwork}
                placeholderSource={ImgAsset.albumDefault}
            />
            <View style={styles.meta}>
                <View style={styles.titleRow}>
                    <ThemeText
                        color={SCENE_COLORS.text}
                        numberOfLines={1}
                        style={styles.title}>
                        {musicItem?.title || "--"}
                    </ThemeText>
                    {isAiDaily ? (
                        <View style={styles.aiTag}>
                            <ThemeText
                                color={SCENE_COLORS.ai}
                                style={styles.aiTagText}>
                                AI
                            </ThemeText>
                        </View>
                    ) : null}
                </View>
                <ThemeText
                    color={SCENE_COLORS.text3}
                    numberOfLines={1}
                    style={styles.subtitle}>
                    {musicItem?.artist || "未知歌手"} ·{" "}
                    {timeformat(musicItem?.duration ?? 0)}
                </ThemeText>
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    wrapper: {
        flexDirection: "row",
        alignItems: "center",
        gap: htmlPx(10),
        paddingHorizontal: htmlPx(18),
        paddingTop: htmlPx(6),
    },
    cover: {
        width: htmlPx(54),
        height: htmlPx(54),
        borderRadius: htmlPx(13),
    },
    meta: {
        flex: 1,
    },
    titleRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: htmlPx(6),
    },
    title: {
        fontSize: htmlPx(14),
        fontWeight: "600",
        flexShrink: 1,
    },
    aiTag: {
        paddingHorizontal: htmlPx(5),
        paddingVertical: htmlPx(2),
        borderRadius: htmlPx(6),
        borderWidth: 1,
        borderColor: SCENE_COLORS.aiLine,
        backgroundColor: SCENE_COLORS.aiSubtle,
    },
    aiTagText: {
        fontSize: htmlPx(SCENE_TYPE.caption),
        fontWeight: "600",
    },
    subtitle: {
        marginTop: htmlPx(3),
        fontSize: htmlPx(SCENE_TYPE.caption),
    },
});
