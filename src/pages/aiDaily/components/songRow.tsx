import FastImage from "@/components/base/fastImage";
import Icon from "@/components/base/icon";
import ThemeText from "@/components/base/themeText";
import { ImgAsset } from "@/constants/assetsConst";
import {
    clearFeedback,
    getFeedbackAction,
    recordFeedback,
} from "@/core/aiProfile";
import MusicSheet, { useFavorite } from "@/core/musicSheet";
import TrackPlayer, { useCurrentMusic } from "@/core/trackPlayer";
import htmlPx from "@/utils/htmlPx";
import { isSameMediaItem } from "@/utils/mediaUtils";
import timeformat from "@/utils/timeformat";
import {
    SCENE_COLORS,
    SCENE_PRESS_OPACITY,
    SCENE_TYPE,
} from "@/pages/home/components/sceneHome/palette";
import React, { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";

interface ISongRowProps {
    item: IMusic.IMusicItem;
    index: number;
    musicList: IMusic.IMusicItem[];
    fallbackDate: string;
}

/** 日推歌曲行: 点击播放 / ❤️ 收藏 / 👎 点踩 (可取消) */
export default function SongRow(props: ISongRowProps) {
    const { item, index, musicList, fallbackDate } = props;
    const favorite = useFavorite(item);
    const currentMusic = useCurrentMusic();
    const [feedback, setFeedback] = useState(() => getFeedbackAction(item));

    const isPlaying = isSameMediaItem(currentMusic, item);
    const keyword: string | undefined = item.aiDailyKeyword;
    const fullReason: string | undefined = item.aiDailyReason;
    const reason = fullReason
        ? fullReason.split("·")[0]?.trim()
        : undefined;
    const note = reason || keyword;
    const noteIsAi = !!reason;
    const dailyDate: string = item.aiDailyDate ?? fallbackDate;

    async function onFavorite() {
        if (favorite) {
            await MusicSheet.removeMusic(MusicSheet.defaultSheet.id, item);
            clearFeedback(item);
            setFeedback(null);
        } else {
            await MusicSheet.addMusic(MusicSheet.defaultSheet.id, item);
            recordFeedback(item, "like", { keyword, dailyDate });
            setFeedback("like");
        }
    }

    function onDislike() {
        if (feedback === "dislike") {
            clearFeedback(item);
            setFeedback(null);
        } else {
            recordFeedback(item, "dislike", { keyword, dailyDate });
            setFeedback("dislike");
        }
    }

    return (
        <Pressable
            style={({ pressed }) => [
                styles.row,
                pressed ? styles.pressed : null,
            ]}
            onPress={() =>
                TrackPlayer.playWithReplacePlayList(item, musicList)
            }>
            {isPlaying ? (
                <Icon
                    name="motion-play"
                    size={htmlPx(12)}
                    color={SCENE_COLORS.lime}
                    style={styles.idx}
                />
            ) : (
                <ThemeText color={SCENE_COLORS.text3} style={styles.idx}>
                    {String(index + 1).padStart(2, "0")}
                </ThemeText>
            )}
            <FastImage
                style={styles.cover}
                source={item.artwork}
                placeholderSource={ImgAsset.albumDefault}
            />
            <View style={styles.meta}>
                <ThemeText
                    color={isPlaying ? SCENE_COLORS.lime : SCENE_COLORS.text}
                    numberOfLines={1}
                    style={styles.metaTitle}>
                    {item.title}
                </ThemeText>
                <ThemeText
                    color={SCENE_COLORS.text3}
                    numberOfLines={1}
                    style={styles.metaArtist}>
                    {item.artist}
                </ThemeText>
            </View>
            {note ? (
                <View style={[styles.why, noteIsAi ? styles.whyAi : null]}>
                    <ThemeText
                        color={
                            noteIsAi ? SCENE_COLORS.ai : SCENE_COLORS.text3
                        }
                        numberOfLines={1}
                        style={styles.whyText}>
                        {note}
                    </ThemeText>
                </View>
            ) : null}
            {item.duration > 0 ? (
                <ThemeText color={SCENE_COLORS.text3} style={styles.dur}>
                    {timeformat(item.duration)}
                </ThemeText>
            ) : null}
            <Icon
                name="x-mark"
                size={htmlPx(16)}
                color={
                    feedback === "dislike"
                        ? SCENE_COLORS.danger
                        : SCENE_COLORS.text3
                }
                hitSlop={htmlPx(14)}
                onPress={onDislike}
            />
            <Icon
                name={favorite ? "heart" : "heart-outline"}
                size={htmlPx(16)}
                color={favorite ? SCENE_COLORS.danger : SCENE_COLORS.text3}
                hitSlop={htmlPx(14)}
                onPress={onFavorite}
            />
        </Pressable>
    );
}

const styles = StyleSheet.create({
    row: {
        flexDirection: "row",
        alignItems: "center",
        gap: htmlPx(8),
        paddingVertical: htmlPx(6),
        paddingHorizontal: htmlPx(7),
        borderRadius: htmlPx(12),
    },
    pressed: {
        opacity: SCENE_PRESS_OPACITY,
    },
    idx: {
        width: htmlPx(14),
        textAlign: "center",
        fontSize: htmlPx(SCENE_TYPE.caption),
    },
    cover: {
        width: htmlPx(40),
        height: htmlPx(40),
        borderRadius: htmlPx(10),
    },
    meta: {
        flex: 1,
        minWidth: 0,
    },
    metaTitle: {
        fontSize: htmlPx(SCENE_TYPE.caption),
        fontWeight: "600",
    },
    metaArtist: {
        marginTop: htmlPx(2),
        fontSize: htmlPx(SCENE_TYPE.caption),
    },
    why: {
        maxWidth: htmlPx(92),
        paddingHorizontal: htmlPx(5),
        paddingVertical: htmlPx(2),
        borderRadius: htmlPx(5),
        borderWidth: 1,
        borderColor: SCENE_COLORS.line,
    },
    whyAi: {
        borderColor: SCENE_COLORS.aiLine,
    },
    whyText: {
        fontSize: htmlPx(SCENE_TYPE.caption),
    },
    dur: {
        fontSize: htmlPx(SCENE_TYPE.caption),
    },
});
