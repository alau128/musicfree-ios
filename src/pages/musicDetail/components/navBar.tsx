import React from "react";
import { Pressable, StyleSheet, View } from "react-native";
import htmlPx from "@/utils/htmlPx";
import { useNavigation } from "@react-navigation/native";
import Share from "react-native-share";
import Icon, { IIconName } from "@/components/base/icon";
import ThemeText from "@/components/base/themeText";
import { useCurrentMusic } from "@/core/trackPlayer";
import { showPanel } from "@/components/panels/usePanel";
import { ROUTE_PATH } from "@/core/router";
import {
    SCENE_COLORS,
    SCENE_PRESS_OPACITY,
    SCENE_TYPE,
} from "@/pages/home/components/sceneHome/palette";

function NavButton(props: {
    name: IIconName;
    label: string;
    onPress: () => void;
}) {
    const { name, label, onPress } = props;

    return (
        <Pressable
            accessibilityRole="button"
            accessibilityLabel={label}
            onPress={onPress}
            style={({ pressed }) => [
                styles.button,
                pressed ? styles.pressed : null,
            ]}>
            <Icon name={name} size={htmlPx(18)} color={SCENE_COLORS.text} />
        </Pressable>
    );
}

export default function NavBar() {
    const navigation = useNavigation();
    const musicItem = useCurrentMusic();

    const fromAiDaily = !!(
        musicItem?.aiDailyReason || musicItem?.aiDailyDate
    );
    const subtitle = fromAiDaily
        ? "来自 AI 日推"
        : musicItem?.platform || "本地音乐";

    return (
        <View style={styles.container}>
            <NavButton
                name="arrow-left"
                label="返回"
                onPress={() => navigation.goBack()}
            />
            <View style={styles.center}>
                <ThemeText color={SCENE_COLORS.text2} style={styles.overline}>
                    NOW PLAYING
                </ThemeText>
                <ThemeText
                    color={SCENE_COLORS.text2}
                    numberOfLines={1}
                    style={styles.subtitle}>
                    {subtitle}
                </ThemeText>
            </View>
            <View style={styles.actions}>
                <NavButton
                    name="share"
                    label="分享"
                    onPress={async () => {
                        const trackLabel = musicItem
                            ? `《${musicItem.title}》${
                                musicItem.artist
                                    ? ` - ${musicItem.artist}`
                                    : ""
                            }`
                            : "音乐";
                        try {
                            await Share.open({
                                type: "text/plain",
                                title: "ALmusic - 分享正在听的歌",
                                message: `我在 ALmusic 听${trackLabel}\n本地优先的音乐播放器`,
                            });
                        } catch {}
                    }}
                />
                <NavButton
                    name="ellipsis-vertical"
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
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        width: "100%",
        height: htmlPx(54),
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        paddingHorizontal: htmlPx(20),
    },
    button: {
        width: htmlPx(44),
        height: htmlPx(44),
        borderRadius: htmlPx(22),
        borderWidth: 1,
        borderColor: SCENE_COLORS.lineStrong,
        backgroundColor: SCENE_COLORS.surface,
        alignItems: "center",
        justifyContent: "center",
    },
    pressed: {
        opacity: SCENE_PRESS_OPACITY,
    },
    center: {
        flex: 1,
        paddingHorizontal: htmlPx(16),
        alignItems: "center",
    },
    overline: {
        fontSize: htmlPx(SCENE_TYPE.caption),
        letterSpacing: htmlPx(1.5),
    },
    subtitle: {
        marginTop: htmlPx(3),
        fontSize: htmlPx(SCENE_TYPE.caption),
        fontWeight: "600",
    },
    actions: {
        flexDirection: "row",
        alignItems: "center",
        gap: htmlPx(8),
    },
});
