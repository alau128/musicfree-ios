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
import { SCENE_COLORS } from "@/pages/home/components/sceneHome/palette";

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
                style={styles.mode}>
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
                style={styles.ctl}>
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
                style={styles.playButton}>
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
                style={styles.ctl}>
                <Icon name="skip-right" size={htmlPx(23)} color={SCENE_COLORS.text} />
            </Pressable>
            <Pressable
                accessibilityRole="button"
                accessibilityLabel="播放队列"
                onPress={() => showPanel("PlayList")}
                style={styles.ctl}>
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
        width: htmlPx(52),
        alignItems: "center",
        justifyContent: "center",
    },
    modeText: {
        marginTop: htmlPx(2),
        fontSize: htmlPx(6.5),
        fontWeight: "600",
    },
    ctl: {
        width: htmlPx(42),
        height: htmlPx(42),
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
        shadowColor: SCENE_COLORS.lime,
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.25,
        shadowRadius: 24,
        elevation: 12,
    },
});
