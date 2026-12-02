import React from "react";
import { Pressable, StyleSheet, View } from "react-native";
import htmlPx from "@/utils/htmlPx";
import ThemeText from "@/components/base/themeText";
import Icon, { IIconName } from "@/components/base/icon";
import { useCurrentMusic, useMusicQuality } from "@/core/trackPlayer";
import TrackPlayer from "@/core/trackPlayer";
import MusicSheet, { useFavorite } from "@/core/musicSheet";
import LocalMusicSheet from "@/core/localMusicSheet";
import downloader from "@/core/downloader";
import { showPanel } from "@/components/panels/usePanel";
import PersistStatus from "@/utils/persistStatus";
import Toast from "@/utils/toast";
import { ROUTE_PATH } from "@/core/router";
import {
    SCENE_COLORS,
    SCENE_PRESS_OPACITY,
    SCENE_TYPE,
} from "@/pages/home/components/sceneHome/palette";

const QUALITY_LABEL: Record<string, string> = {
    low: "低",
    standard: "标准",
    high: "高",
    super: "超高",
    master: "母带",
};

interface IQuickActionProps {
    icon: IIconName;
    label: string;
    state?: string;
    active?: boolean;
    activeColor?: string;
    onPress?: () => void;
}

function QuickAction(props: IQuickActionProps) {
    const { icon, label, state, active, activeColor, onPress } = props;
    const accent = activeColor ?? SCENE_COLORS.text;
    const fg = active ? accent : SCENE_COLORS.text2;

    return (
        <Pressable
            accessibilityRole="button"
            accessibilityLabel={label}
            onPress={onPress}
            style={({ pressed }) => [
                styles.item,
                pressed ? styles.pressed : null,
            ]}>
            <Icon name={icon} size={htmlPx(19)} color={fg} />
            <ThemeText
                color={fg}
                numberOfLines={1}
                style={styles.label}>
                {label}
            </ThemeText>
            <ThemeText
                color={SCENE_COLORS.text3}
                numberOfLines={1}
                style={styles.state}>
                {state || " "}
            </ThemeText>
        </Pressable>
    );
}

export default function QuickActions(props: {
    onLyricsPress: () => void;
}) {
    const { onLyricsPress } = props;
    const musicItem = useCurrentMusic();
    const isFavorite = useFavorite(musicItem);
    const currentQuality = useMusicQuality();
    const isDownloaded = LocalMusicSheet.useIsLocal(musicItem);
    const rate = PersistStatus.useValue("music.rate", 100);
    const rateLabel = `${(Number(rate) / 100).toFixed(1)}x`;

    return (
        <View style={styles.row}>
            <QuickAction
                icon={isFavorite ? "heart" : "heart-outline"}
                label="收藏"
                state={isFavorite ? "已收藏" : ""}
                active={isFavorite}
                activeColor={SCENE_COLORS.danger}
                onPress={() => {
                    if (!musicItem) {
                        return;
                    }
                    if (isFavorite) {
                        MusicSheet.removeMusic(
                            MusicSheet.defaultSheet.id,
                            musicItem,
                        );
                    } else {
                        MusicSheet.addMusic(
                            MusicSheet.defaultSheet.id,
                            musicItem,
                        );
                    }
                }}
            />
            <QuickAction
                icon="identification"
                label="音质"
                state={QUALITY_LABEL[currentQuality] ?? currentQuality}
                onPress={() => {
                    if (!musicItem) {
                        return;
                    }
                    showPanel("MusicQuality", {
                        musicItem,
                        async onQualityPress(quality) {
                            const changed =
                                await TrackPlayer.changeQuality(quality);
                            if (!changed) {
                                Toast.warn(
                                    "当前音乐不支持该音质",
                                );
                            }
                        },
                    });
                }}
            />
            <QuickAction
                icon={isDownloaded ? "check-circle-outline" : "arrow-down-tray"}
                label="下载"
                state={isDownloaded ? "已下载" : ""}
                active={isDownloaded}
                onPress={() => {
                    if (musicItem && !isDownloaded) {
                        showPanel("MusicQuality", {
                            type: "download",
                            musicItem,
                            async onQualityPress(quality) {
                                downloader.download(musicItem, quality);
                            },
                        });
                    }
                }}
            />
            <QuickAction
                icon="clock-outline"
                label="倍速"
                state={rateLabel}
                onPress={() => {
                    if (!musicItem) {
                        return;
                    }
                    showPanel("PlayRate", {
                        async onRatePress(newRate) {
                            if (rate !== newRate) {
                                try {
                                    await TrackPlayer.setRate(newRate / 100);
                                    PersistStatus.set("music.rate", newRate);
                                } catch {}
                            }
                        },
                    });
                }}
            />
            <QuickAction
                icon="lyric"
                label="歌词"
                onPress={onLyricsPress}
            />
            <QuickAction
                icon="ellipsis-vertical"
                label="更多"
                onPress={() => {
                    if (musicItem) {
                        showPanel("MusicItemOptions", {
                            musicItem,
                            from: ROUTE_PATH.MUSIC_DETAIL,
                        });
                    }
                }}
            />
        </View>
    );
}

const styles = StyleSheet.create({
    row: {
        width: "100%",
        flexDirection: "row",
        alignItems: "flex-start",
        justifyContent: "space-between",
        paddingHorizontal: htmlPx(2),
        marginTop: htmlPx(8),
    },
    item: {
        width: htmlPx(48),
        alignItems: "center",
        gap: htmlPx(4),
    },
    label: {
        fontSize: htmlPx(SCENE_TYPE.caption),
        fontWeight: "600",
    },
    state: {
        fontSize: htmlPx(SCENE_TYPE.caption),
    },
    pressed: {
        opacity: SCENE_PRESS_OPACITY,
    },
});
