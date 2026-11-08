import React from "react";
import { ColorKey, colorMap, iconSizeConst } from "@/constants/uiConst";
import { TapGestureHandler } from "react-native-gesture-handler";
import { Pressable, StyleSheet, View } from "react-native";
import useColors from "@/hooks/useColors";
import { SvgProps } from "react-native-svg";
import Icon, { IIconName } from "@/components/base/icon.tsx";

interface IIconButtonProps extends SvgProps {
    name: IIconName;
    style?: SvgProps["style"];
    sizeType?: keyof typeof iconSizeConst;
    size?: number;
    fontColor?: ColorKey;
    color?: string;
    onPress?: () => void;
    accessibilityLabel?: string;
}

/** 保证触控目标不小于 44pt */
function getHitSlop(size: number) {
    return Math.max(0, (44 - size / 2) / 2);
}

export function IconButtonWithGesture(props: IIconButtonProps) {
    const {
        name,
        sizeType: size = "normal",
        fontColor = "normal",
        onPress,
        style,
        accessibilityLabel,
    } = props;
    const colors = useColors();
    const textSize = iconSizeConst[size];
    const color = colors[colorMap[fontColor]];
    return (
        <TapGestureHandler onActivated={onPress} hitSlop={getHitSlop(textSize)}>
            <View>
                <Icon
                    accessible
                    accessibilityLabel={accessibilityLabel}
                    name={name}
                    color={color}
                    style={[{ minWidth: textSize }, styles.textCenter, style]}
                    size={textSize}
                />
            </View>
        </TapGestureHandler>
    );
}

export default function IconButton(props: IIconButtonProps) {
    const {
        sizeType = "normal",
        fontColor = "normal",
        style,
        color,
        size: sizeOverride,
        onPress,
        accessibilityLabel,
        ...rest
    } = props;
    const colors = useColors();
    const size = sizeOverride ?? iconSizeConst[sizeType];

    return (
        <Pressable
            onPress={onPress}
            hitSlop={getHitSlop(size)}
            accessibilityRole="button"
            accessibilityLabel={accessibilityLabel}
            style={styles.wrapper}>
            <Icon
                {...rest}
                name={props.name}
                color={color ?? colors[colorMap[fontColor]]}
                style={[{ minWidth: size }, style]}
                size={size}
            />
        </Pressable>
    );
}

const styles = StyleSheet.create({
    wrapper: {
        alignItems: "center",
        justifyContent: "center",
    },
    textCenter: {
        height: "100%",
        textAlignVertical: "center",
    },
});
