import React from "react";
import {
    Image,
    Pressable,
    ScrollView,
    StyleSheet,
    View,
} from "react-native";
import LinearGradient from "react-native-linear-gradient";
import rpx from "@/utils/rpx";
import ThemeText from "@/components/base/themeText";
import useColors from "@/hooks/useColors";
import Config, { useAppConfig } from "@/core/appConfig";
import { SPLASH_OPTIONS } from "@/entry/splash/splashTypes";
import { SplashPreviews, SplashThemePreviews } from "@/constants/themeAssets";
import { SCENE_PRESS_OPACITY } from "@/pages/home/components/sceneHome/palette";

const AUTO_TILES = [
    "cupertino-records",
    "after-hours-orbit",
    "picture-palace",
    "paper-record-store",
];

export default function SplashSetting() {
    const colors = useColors();
    const selected = useAppConfig("theme.splash") ?? "auto";

    return (
        <View>
            <ThemeText
                fontSize="subTitle"
                fontWeight="bold"
                style={styles.header}>
                启动页
            </ThemeText>
            <ThemeText
                fontSize="description"
                fontColor="textSecondary"
                style={styles.subheader}>
                开场方式 · 下次启动生效
            </ThemeText>

            <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={styles.scroll}
                contentContainerStyle={styles.scrollContent}>
                {SPLASH_OPTIONS.map(option => {
                    const isSelected = selected === option.id;
                    const preview =
                        option.id === "auto"
                            ? null
                            : SplashPreviews[option.id];

                    return (
                        <Pressable
                            key={option.id}
                            accessibilityRole="button"
                            accessibilityState={{ selected: isSelected }}
                            accessibilityLabel={`${option.name}，${option.description}`}
                            onPress={() =>
                                Config.setConfig("theme.splash", option.id)
                            }
                            style={({ pressed }) => [
                                styles.card,
                                pressed && styles.pressed,
                            ]}>
                            <View
                                style={[
                                    styles.preview,
                                    {
                                        borderColor: isSelected
                                            ? colors.primary
                                            : colors.divider,
                                    },
                                ]}>
                                {option.id === "auto" ? (
                                    <View style={styles.autoGrid}>
                                        {AUTO_TILES.map(id => (
                                            <Image
                                                key={id}
                                                source={SplashThemePreviews[id]}
                                                style={styles.autoTile}
                                                resizeMode="cover"
                                            />
                                        ))}
                                        <View style={styles.autoLabel}>
                                            <ThemeText
                                                color="#FFFFFF"
                                                fontSize="tag"
                                                fontWeight="bold"
                                                style={styles.autoLabelText}>
                                                AUTO
                                            </ThemeText>
                                        </View>
                                    </View>
                                ) : (
                                    <Image
                                        source={preview}
                                        style={styles.image}
                                        resizeMode="cover"
                                    />
                                )}
                                <LinearGradient
                                    colors={[
                                        "rgba(0,0,0,0)",
                                        "rgba(0,0,0,0.28)",
                                    ]}
                                    style={styles.imageScrim}
                                />
                                {isSelected ? (
                                    <View
                                        style={[
                                            styles.check,
                                            {
                                                backgroundColor:
                                                    colors.primary,
                                            },
                                        ]}>
                                        <ThemeText
                                            color={
                                                colors.onPrimary ?? "#111111"
                                            }
                                            fontWeight="bold"
                                            style={styles.checkText}>
                                            ✓
                                        </ThemeText>
                                    </View>
                                ) : null}
                                {option.id === "pressed-ink" ? (
                                    <View style={styles.defaultBadge}>
                                        <ThemeText
                                            color="#F2EEE6"
                                            fontSize="tag"
                                            style={styles.defaultText}>
                                            默认
                                        </ThemeText>
                                    </View>
                                ) : null}
                            </View>
                            <ThemeText
                                numberOfLines={1}
                                fontSize="content"
                                fontWeight="bold"
                                fontColor={isSelected ? "primary" : "text"}
                                style={styles.name}>
                                {option.name}
                            </ThemeText>
                            <ThemeText
                                numberOfLines={1}
                                fontSize="description"
                                fontColor="textSecondary"
                                style={styles.description}>
                                {option.description}
                            </ThemeText>
                        </Pressable>
                    );
                })}
            </ScrollView>
        </View>
    );
}

const styles = StyleSheet.create({
    header: {
        marginTop: rpx(42),
        paddingLeft: rpx(24),
    },
    subheader: {
        marginTop: rpx(7),
        paddingLeft: rpx(24),
    },
    scroll: {
        marginTop: rpx(20),
    },
    scrollContent: {
        paddingHorizontal: rpx(24),
    },
    card: {
        width: rpx(252),
        marginRight: rpx(16),
    },
    pressed: {
        opacity: SCENE_PRESS_OPACITY,
    },
    preview: {
        position: "relative",
        width: rpx(252),
        height: rpx(392),
        borderRadius: rpx(22),
        borderWidth: 2,
        overflow: "hidden",
        backgroundColor: "#111111",
    },
    image: {
        width: "100%",
        height: "100%",
    },
    imageScrim: {
        ...StyleSheet.absoluteFillObject,
    },
    autoGrid: {
        flex: 1,
        flexDirection: "row",
        flexWrap: "wrap",
        backgroundColor: "#0B0B0E",
    },
    autoTile: {
        width: "50%",
        height: "50%",
    },
    autoLabel: {
        position: "absolute",
        left: rpx(10),
        bottom: rpx(10),
        paddingHorizontal: rpx(7),
        paddingVertical: rpx(3),
        borderRadius: rpx(6),
        backgroundColor: "rgba(0,0,0,0.55)",
    },
    autoLabelText: {
        letterSpacing: rpx(1.2),
    },
    check: {
        position: "absolute",
        right: rpx(9),
        top: rpx(9),
        width: rpx(30),
        height: rpx(30),
        borderRadius: rpx(15),
        alignItems: "center",
        justifyContent: "center",
    },
    checkText: {
        fontSize: rpx(18),
        lineHeight: rpx(21),
    },
    defaultBadge: {
        position: "absolute",
        left: rpx(9),
        top: rpx(9),
        paddingHorizontal: rpx(7),
        paddingVertical: rpx(3),
        borderRadius: rpx(6),
        backgroundColor: "rgba(8,8,10,0.68)",
    },
    defaultText: {
        letterSpacing: rpx(1),
    },
    name: {
        marginTop: rpx(10),
        paddingHorizontal: rpx(2),
    },
    description: {
        marginTop: rpx(3),
        paddingHorizontal: rpx(2),
    },
});