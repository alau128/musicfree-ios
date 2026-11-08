import React, { useRef, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import htmlPx from "@/utils/htmlPx";
import Slider from "@react-native-community/slider";
import timeformat from "@/utils/timeformat";
import TrackPlayer, { useProgress } from "@/core/trackPlayer";
import { SCENE_COLORS, SCENE_TYPE } from "@/pages/home/components/sceneHome/palette";

export default function SeekBar() {
    const progress = useProgress(1000);
    const [tmpProgress, setTmpProgress] = useState<number | null>(null);
    const slidingRef = useRef(false);

    return (
        <View style={styles.wrapper}>
            <Slider
                style={styles.slider}
                minimumTrackTintColor={SCENE_COLORS.lime}
                maximumTrackTintColor={SCENE_COLORS.line}
                thumbTintColor={SCENE_COLORS.lime}
                minimumValue={0}
                maximumValue={progress.duration}
                onSlidingStart={() => {
                    slidingRef.current = true;
                }}
                onValueChange={val => {
                    if (slidingRef.current) {
                        setTmpProgress(val);
                    }
                }}
                onSlidingComplete={val => {
                    slidingRef.current = false;
                    setTmpProgress(null);
                    if (val >= progress.duration - 2) {
                        val = progress.duration - 2;
                    }
                    TrackPlayer.seekTo(val);
                }}
                value={progress.position}
            />
            <View style={styles.times}>
                <Text style={styles.text}>
                    {timeformat(Math.max(tmpProgress ?? progress.position, 0))}
                </Text>
                <Text style={styles.text}>
                    {timeformat(progress.duration)}
                </Text>
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    wrapper: {
        width: "100%",
        marginTop: htmlPx(10),
    },
    slider: {
        width: "100%",
        height: htmlPx(28),
    },
    times: {
        flexDirection: "row",
        justifyContent: "space-between",
        paddingHorizontal: htmlPx(6),
        marginTop: htmlPx(6),
    },
    text: {
        fontSize: htmlPx(SCENE_TYPE.caption),
        includeFontPadding: false,
        color: SCENE_COLORS.text3,
    },
});
