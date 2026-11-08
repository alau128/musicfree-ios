import repeatModeConst from "@/constants/repeatModeConst";
import htmlPx from "@/utils/htmlPx";
import React from "react";
import {
    InteractionManager,
    Pressable,
    StyleSheet,
    View,
} from "react-native";

import Icon from "@/components/base/icon";
import ThemeText from "@/components/base/themeText";
import { showPanel } from "@/components/panels/usePanel";
import TrackPlayer, {
    useMusicState,
    useRepeatMode,
} from "@/core/trackPlayer";
import delay from "@/utils/delay";
import { musicIsPaused } from "@/utils/trackUtils";
import {
    SCENE_COLORS,
    SCENE_PRESS_OPACITY,
    SCENE_TYPE,
} from "@/pages/home/components/sceneHome/palette";

export default function PlayControl() {
    const repeatMode = useRepeatMode();
    const musicState = useMusicState();
    const isPaused = musicIsPaused(musicState);

    return (
        <View style={styles.wrapper}>
            <Pressable
                accessibilityRole="button"
                accessibilityLabel={`循环模式：${repeatModeConst[repeatMode].text}`}
                onPress={() => {
                    InteractionManager.runAfterInteractions(async () => {
                        await delay(20, false);
                        TrackPlayer.toggleRepeatMode();
                    });
                }}
                style={({ pressed }) => [
                    styles.mode,
                    pressed ? styles.pressed : null,
                ]}>
                <Icon
                    name={repeatModeConst[repeatMode].icon}
                    size={htmlPx(17)}
                    color={SCENE_COLORS.text3}
                />
                <ThemeText
                    color={SCENE_COLORS.text3}
                    numberOfLines={1}
                    style={styles.modeText}>
                    {repeatModeConst[repeatMode].text}
                </ThemeText>
            </Pressable>
            <Pressable
                accessibilityRole="button"
                accessibilityLabel="上一首"
                onPress={() => TrackPlayer.skipToPrevious()}
                style={({ pressed }) => [
                    styles.ctl,
                    pressed ? styles.pressed : null,
                ]}>
                <Icon name="skip-left" size={htmlPx(23)} color={SCENE_COLORS.text} />
            </Pressable>
            <Pressable
                accessibilityRole="button"
                accessibilityLabel={isPaused ? "播放" : "暂停"}
                onPress={async () => {
                    if (isPaused) {
                        await TrackPlayer.play();
                    } else {
                        await TrackPlayer.pause();
                    }
                }}
                style={({ pressed }) => [
                    styles.playButton,
                    pressed ? styles.pressed : null,
                ]}>
                <Icon
                    name={isPaused ? "play" : "pause"}
                    size={htmlPx(23)}
                    color={SCENE_COLORS.limeInk}
                />
            </Pressable>
            <Pressable
                accessibilityRole="button"
                accessibilityLabel="下一首"
                onPress={() => TrackPlayer.skipToNext()}
                style={({ pressed }) => [
                    styles.ctl,
                    pressed ? styles.pressed : null,
                ]}>
                <Icon name="skip-right" size={htmlPx(23)} color={SCENE_COLORS.text} />
            </Pressable>
            <Pressable
                accessibilityRole="button"
                accessibilityLabel="播放队列"
                onPress={() => showPanel("PlayList")}
                style={({ pressed }) => [
                    styles.ctl,
                    pressed ? styles.pressed : null,
                ]}>
                <Icon name="playlist" size={htmlPx(23)} color={SCENE_COLORS.text} />
            </Pressable>
        </View>
    );
}

const styles = StyleSheet.create({
    wrapper: {
        width: "100%",
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        paddingHorizontal: htmlPx(6),
        marginTop: htmlPx(8),
    },
    mode: {
        width: htmlPx(60),
        height: htmlPx(44),
        alignItems: "center",
        justifyContent: "center",
    },
    modeText: {
        marginTop: htmlPx(2),
        fontSize: htmlPx(SCENE_TYPE.caption),
        fontWeight: "600",
    },
    ctl: {
        width: htmlPx(44),
        height: htmlPx(44),
        alignItems: "center",
        justifyContent: "center",
    },
    playButton: {
        width: htmlPx(62),
        height: htmlPx(62),
        borderRadius: htmlPx(31),
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: SCENE_COLORS.lime,
    },
    pressed: {
        opacity: SCENE_PRESS_OPACITY,
    },
});
