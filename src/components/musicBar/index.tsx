import React, { memo, useEffect, useState } from "react";
import { Keyboard, StyleSheet, View } from "react-native";
import rpx from "@/utils/rpx";
import { CircularProgressBase } from "react-native-circular-progress-indicator";

import { useSafeAreaInsets } from "react-native-safe-area-context";
import { showPanel } from "../panels/usePanel";
import useColors from "@/hooks/useColors";
import IconButton from "../base/iconButton";
import ThemeText from "../base/themeText";
import TrackPlayer, {
    useCurrentMusic,
    useMusicState,
    usePlayList,
    useProgress,
} from "@/core/trackPlayer";
import { musicIsPaused } from "@/utils/trackUtils";
import MusicInfo from "./musicInfo";
import Icon from "@/components/base/icon.tsx";
import htmlPx from "@/utils/htmlPx";
import { SCENE_COLORS } from "@/pages/home/components/sceneHome/palette";
import { Pressable } from "react-native";

function CircularPlayBtn(props: { scene?: boolean }) {
    const { scene } = props;
    const progress = useProgress();
    const musicState = useMusicState();
    const colors = useColors();

    const isPaused = musicIsPaused(musicState);
    const iconColor = scene ? SCENE_COLORS.text : colors.musicBarText;

    return (
        <CircularProgressBase
            activeStrokeWidth={rpx(4)}
            inActiveStrokeWidth={rpx(2)}
            inActiveStrokeOpacity={0.2}
            value={
                progress?.duration
                    ? (100 * progress.position) / progress.duration
                    : 0
            }
            duration={100}
            radius={rpx(36)}
            activeStrokeColor={iconColor}
            inActiveStrokeColor={
                scene ? SCENE_COLORS.text3 : colors.textSecondary
            }>
            <IconButton
                accessibilityLabel={"播放或暂停歌曲"}
                name={isPaused ? "play" : "pause"}
                size={rpx(50)}
                hitSlop={{
                    top: 10,
                    left: 10,
                    right: 10,
                    bottom: 10,
                }}
                color={iconColor}
                onPress={async () => {
                    if (isPaused) {
                        await TrackPlayer.play();
                    } else {
                        await TrackPlayer.pause();
                    }
                }}
            />
        </CircularProgressBase>
    );
}
function ScenePlayButton() {
    const musicState = useMusicState();
    const isPaused = musicIsPaused(musicState);

    return (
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
            style={style.scenePlay}>
            <Icon
                name={isPaused ? "play" : "pause"}
                size={htmlPx(15)}
                color={SCENE_COLORS.text}
            />
        </Pressable>
    );
}

function MusicBar(props: { scene?: boolean }) {
    const { scene } = props;
    const musicItem = useCurrentMusic();
    const playList = usePlayList();
    const progress = useProgress(1000);
    const percent = progress?.duration
        ? Math.min(100, (100 * progress.position) / progress.duration)
        : 0;

    const [showKeyboard, setKeyboardStatus] = useState(false);

    const colors = useColors();
    const safeAreaInsets = useSafeAreaInsets();

    useEffect(() => {
        const showSubscription = Keyboard.addListener("keyboardDidShow", () => {
            setKeyboardStatus(true);
        });
        const hideSubscription = Keyboard.addListener("keyboardDidHide", () => {
            setKeyboardStatus(false);
        });

        return () => {
            showSubscription.remove();
            hideSubscription.remove();
        };
    }, []);

    return (
        <>
            {musicItem && !showKeyboard && (
                <View
                    style={[
                        style.wrapper,
                        scene ? style.sceneWrapper : null,
                        {
                            backgroundColor: scene
                                ? SCENE_COLORS.surface
                                : colors.musicBar,
                            paddingRight:
                                safeAreaInsets.right +
                                (scene ? htmlPx(9) : rpx(24)),
                            marginBottom: scene
                                ? Math.max(
                                    safeAreaInsets.bottom,
                                    rpx(20),
                                ) + rpx(10)
                                : undefined,
                        },
                    ]}
                    accessible
                    accessibilityLabel={`歌曲: ${musicItem.title} 歌手: ${musicItem.artist}`}>
                    {scene ? (
                        <View style={style.sceneProgressTrack}>
                            <View
                                style={[
                                    style.sceneProgressFill,
                                    { width: `${percent}%` },
                                ]}
                            />
                        </View>
                    ) : null}
                    <MusicInfo musicItem={musicItem} scene={scene} />
                    <View style={style.actionGroup}>
                        {scene ? <ScenePlayButton /> : <CircularPlayBtn />}
                        <View
                            style={[
                                style.queueButton,
                                scene ? style.queueButtonScene : null,
                            ]}>
                            <Icon
                                accessible
                                accessibilityLabel={`播放列表，队列 ${playList.length} 首`}
                                name="playlist"
                                size={scene ? htmlPx(21) : rpx(44)}
                                onPress={() => {
                                    showPanel("PlayList");
                                }}
                                color={
                                    scene
                                        ? SCENE_COLORS.text2
                                        : colors.musicBarText
                                }
                                style={[
                                    style.actionIcon,
                                    scene ? style.sceneActionIcon : null,
                                ]}
                            />
                            {playList.length > 0 ? (
                                <View
                                    style={[
                                        style.queueBadge,
                                        scene
                                            ? style.queueBadgeScene
                                            : null,
                                    ]}>
                                    <ThemeText
                                        fontSize="tag"
                                        fontWeight="bold"
                                        color={SCENE_COLORS.limeInk}
                                        style={
                                            scene
                                                ? style.queueBadgeTextScene
                                                : undefined
                                        }>
                                        {playList.length > 99
                                            ? "99+"
                                            : playList.length}
                                    </ThemeText>
                                </View>
                            ) : null}
                        </View>
                    </View>
                </View>
            )}
        </>
    );
}

export default memo(MusicBar, () => true);

const style = StyleSheet.create({
    wrapper: {
        width: "100%",
        height: rpx(132),
        flexDirection: "row",
        alignItems: "center",
        paddingRight: rpx(24),
    },
    sceneWrapper: {
        position: "relative",
        height: htmlPx(66),
        marginHorizontal: htmlPx(12),
        marginTop: htmlPx(6),
        marginBottom: rpx(8),
        borderRadius: htmlPx(20),
        borderWidth: 1,
        borderColor: SCENE_COLORS.line,
    },
    actionGroup: {
        width: rpx(190),
        justifyContent: "flex-end",
        flexDirection: "row",
        alignItems: "center",
    },
    actionIcon: {
        marginLeft: rpx(30),
    },
    sceneActionIcon: {
        marginLeft: htmlPx(6),
    },
    scenePlay: {
        width: htmlPx(38),
        height: htmlPx(38),
        borderRadius: htmlPx(19),
        backgroundColor: SCENE_COLORS.raised,
        borderWidth: StyleSheet.hairlineWidth,
        borderColor: SCENE_COLORS.lineStrong,
        alignItems: "center",
        justifyContent: "center",
    },
    sceneProgressTrack: {
        position: "absolute",
        left: htmlPx(12),
        right: htmlPx(12),
        top: 0,
        height: htmlPx(2),
        borderRadius: htmlPx(2),
        backgroundColor: "rgba(255,255,255,0.06)",
        overflow: "hidden",
    },
    sceneProgressFill: {
        height: "100%",
        borderRadius: htmlPx(2),
        backgroundColor: SCENE_COLORS.lime,
    },
    queueButton: {
        position: "relative",
        alignItems: "center",
        justifyContent: "center",
    },
    queueButtonScene: {
        width: htmlPx(34),
        height: htmlPx(38),
    },
    queueBadge: {
        position: "absolute",
        top: rpx(-8),
        right: rpx(-14),
        minWidth: rpx(30),
        height: rpx(30),
        borderRadius: rpx(15),
        paddingHorizontal: rpx(5),
        backgroundColor: SCENE_COLORS.lime,
        borderWidth: 1,
        borderColor: SCENE_COLORS.surface,
        alignItems: "center",
        justifyContent: "center",
    },
    queueBadgeScene: {
        top: htmlPx(0),
        right: htmlPx(-3),
        minWidth: htmlPx(15),
        height: htmlPx(15),
        borderRadius: htmlPx(8),
        paddingHorizontal: htmlPx(3),
        borderWidth: 1,
    },
    queueBadgeTextScene: {
        fontSize: htmlPx(7.5),
        fontWeight: "800",
    },
});
