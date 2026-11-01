import React from "react";
import { Pressable, StyleSheet, View } from "react-native";
import htmlPx from "@/utils/htmlPx";
import { useNavigation } from "@react-navigation/native";
import Share from "react-native-share";
import { B64Asset } from "@/constants/assetsConst";
import Icon, { IIconName } from "@/components/base/icon";
import ThemeText from "@/components/base/themeText";
import { useCurrentMusic } from "@/core/trackPlayer";
import { showPanel } from "@/components/panels/usePanel";
import { ROUTE_PATH } from "@/core/router";
import { SCENE_COLORS } from "@/pages/home/components/sceneHome/palette";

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
            style={styles.button}>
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
                <ThemeText color={SCENE_COLORS.text3} style={styles.overline}>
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
                        try {
                            await Share.open({
                                type: "image/jpeg",
                                title: "ALmusic - 分享正在听的歌",
                                message: "ALmusic - 一个本地优先的音乐播放器",
                                url: B64Asset.share,
                                subject: "ALmusic 分享",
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
        width: htmlPx(38),
        height: htmlPx(38),
        borderRadius: htmlPx(19),
        borderWidth: 1,
        borderColor: "rgba(255,255,255,0.12)",
        backgroundColor: "rgba(16,16,19,0.45)",
        alignItems: "center",
        justifyContent: "center",
    },
    center: {
        flex: 1,
        paddingHorizontal: htmlPx(16),
        alignItems: "center",
    },
    overline: {
        fontSize: htmlPx(7.5),
        letterSpacing: htmlPx(1.5),
    },
    subtitle: {
        marginTop: htmlPx(3),
        fontSize: htmlPx(11),
        fontWeight: "600",
    },
    actions: {
        flexDirection: "row",
        alignItems: "center",
        gap: htmlPx(8),
    },
});
