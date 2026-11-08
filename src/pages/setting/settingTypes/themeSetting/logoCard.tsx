import React from "react";
import { Image, Pressable, StyleSheet, View } from "react-native";
import rpx from "@/utils/rpx";
import useColors from "@/hooks/useColors";
import ThemeText from "@/components/base/themeText";
import { SCENE_PRESS_OPACITY } from "@/pages/home/components/sceneHome/palette";

interface ILogoCardProps {
    selected?: boolean;
    logo: number;
    onPress?: () => void;
    title?: string;
}
export default function LogoCard(props: ILogoCardProps) {
    const { selected, logo, onPress, title } = props;

    const colors = useColors();

    return (
        <View>
            <Pressable
                onPress={onPress}
                style={({ pressed }) => [
                    styles.borderContainer,
                    { borderColor: colors.divider },
                    selected
                        ? {
                            borderWidth: 2,
                            borderStyle: "solid",
                            borderColor: colors.primary,
                        }
                        : null,
                    pressed ? styles.pressed : null,
                ]}>
                <View style={styles.imageContainer}>
                    <Image style={styles.image} source={logo} />
                </View>
            </Pressable>
            <ThemeText
                numberOfLines={1}
                fontSize="subTitle"
                style={styles.title}
                fontColor={selected ? "primary" : "text"}>
                {title}
            </ThemeText>
        </View>
    );
}

const styles = StyleSheet.create({
    borderContainer: {
        width: rpx(160),
        height: rpx(160),
        borderRadius: rpx(22),
        borderWidth: 1,
        marginRight: rpx(24),
        justifyContent: "center",
        alignItems: "center",
    },
    pressed: {
        opacity: SCENE_PRESS_OPACITY,
    },
    imageContainer: {
        width: rpx(136),
        height: rpx(136),
        borderRadius: rpx(12),
    },
    title: {
        textAlign: "center",
        marginTop: rpx(12),
        width: rpx(160),
    },
    image: {
        width: "100%",
        height: "100%",
        borderRadius: rpx(12),
    },
});
