import React from "react";
import { Image, Pressable, StyleSheet, View } from "react-native";
import LinearGradient from "react-native-linear-gradient";
import rpx from "@/utils/rpx";
import ThemeText from "@/components/base/themeText";
import useColors from "@/hooks/useColors";
import { IThemePreset } from "@/core/themePresets";
import { ThemeCovers } from "@/constants/themeAssets";
import { SCENE_PRESS_OPACITY } from "@/pages/home/components/sceneHome/palette";

interface IPresetThemeCardProps {
    preset: IThemePreset;
    selected: boolean;
    onPress: () => void;
}

export default function PresetThemeCard({
    preset,
    selected,
    onPress,
}: IPresetThemeCardProps) {
    const colors = useColors();

    return (
        <View style={styles.root}>
            <Pressable
                accessibilityRole="button"
                accessibilityState={{ selected }}
                accessibilityLabel={`${preset.name}，${preset.description}`}
                onPress={onPress}
                style={({ pressed }) => [pressed && styles.pressed]}>
                <View
                    style={[
                        styles.card,
                        {
                            backgroundColor: colors.surface,
                            borderColor: selected
                                ? preset.accent
                                : colors.divider,
                        },
                    ]}>
                    <View style={styles.preview}>
                        <Image
                            source={ThemeCovers[preset.id]}
                            style={styles.cover}
                            resizeMode="cover"
                        />
                        <LinearGradient
                            colors={[
                                "rgba(0,0,0,0)",
                                "rgba(0,0,0,0.55)",
                            ]}
                            style={styles.scrim}
                        />
                        <View
                            style={[
                                styles.kicker,
                                { borderColor: preset.accent },
                            ]}>
                            <ThemeText
                                color="#FFFFFF"
                                fontSize="description"
                                fontWeight="bold"
                                style={styles.kickerText}>
                                {preset.kicker}
                            </ThemeText>
                        </View>
                        {selected ? (
                            <View
                                style={[
                                    styles.check,
                                    { backgroundColor: preset.accent },
                                ]}>
                                <ThemeText
                                    color="#111111"
                                    fontWeight="bold"
                                    style={styles.checkText}>
                                    ✓
                                </ThemeText>
                            </View>
                        ) : null}
                    </View>
                    <View style={styles.footer}>
                        <View style={styles.copy}>
                            <ThemeText
                                numberOfLines={1}
                                fontSize="subTitle"
                                fontWeight="bold"
                                fontColor={selected ? "primary" : "text"}>
                                {preset.name}
                            </ThemeText>
                            <ThemeText
                                numberOfLines={1}
                                fontSize="description"
                                fontColor="textSecondary"
                                style={styles.description}>
                                {preset.description}
                            </ThemeText>
                        </View>
                    </View>
                </View>
            </Pressable>
        </View>
    );
}

const styles = StyleSheet.create({
    root: {
        width: rpx(326),
        marginBottom: rpx(26),
    },
    pressed: {
        opacity: SCENE_PRESS_OPACITY,
    },
    card: {
        width: "100%",
        padding: rpx(9),
        borderWidth: 2,
        borderRadius: rpx(22),
    },
    preview: {
        position: "relative",
        width: "100%",
        height: rpx(176),
        borderRadius: rpx(15),
        overflow: "hidden",
        backgroundColor: "#111111",
    },
    cover: {
        width: "100%",
        height: "100%",
    },
    scrim: {
        ...StyleSheet.absoluteFillObject,
    },
    kicker: {
        position: "absolute",
        left: rpx(10),
        top: rpx(10),
        paddingHorizontal: rpx(8),
        paddingVertical: rpx(4),
        borderRadius: rpx(7),
        borderWidth: 1,
        backgroundColor: "rgba(0,0,0,0.5)",
    },
    kickerText: {
        letterSpacing: rpx(1.2),
    },
    check: {
        position: "absolute",
        right: rpx(10),
        top: rpx(10),
        width: rpx(32),
        height: rpx(32),
        borderRadius: rpx(16),
        alignItems: "center",
        justifyContent: "center",
    },
    checkText: {
        fontSize: rpx(19),
        lineHeight: rpx(22),
    },
    footer: {
        flexDirection: "row",
        alignItems: "center",
        paddingHorizontal: rpx(4),
        paddingTop: rpx(12),
        paddingBottom: rpx(4),
    },
    copy: {
        flex: 1,
        minWidth: 0,
    },
    description: {
        marginTop: rpx(3),
    },
});