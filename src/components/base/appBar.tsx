import React, { ReactNode, useEffect, useState } from "react";
import {
    LayoutRectangle,
    Pressable,
    StatusBar as OriginalStatusBar,
    StyleProp,
    StyleSheet,
    TouchableWithoutFeedback,
    View,
    ViewStyle,
} from "react-native";
import rpx from "@/utils/rpx";
import useColors from "@/hooks/useColors";
import StatusBar from "./statusBar";
import color from "color";
import globalStyle from "@/constants/globalStyle";
import ThemeText from "./themeText";
import Icon, { IIconName } from "@/components/base/icon.tsx";
import { useNavigation } from "@react-navigation/native";
import Animated, {
    Easing,
    useAnimatedStyle,
    useSharedValue,
    withTiming,
} from "react-native-reanimated";
import Portal from "./portal";
import ListItem from "./listItem";

interface IAppBarProps {
    titleTextOpacity?: number;
    withStatusBar?: boolean;
    color?: string;
    actions?: Array<{
        icon: IIconName;
        onPress?: () => void;
    }>;
    menu?: Array<{
        icon: IIconName;
        title: string;
        show?: boolean;
        onPress?: () => void;
    }>;
    menuWithStatusBar?: boolean;
    children?: string | ReactNode;
    containerStyle?: StyleProp<ViewStyle>;
    contentStyle?: StyleProp<ViewStyle>;
    actionComponent?: ReactNode;
    onBackPress?: () => void;
}

const ANIMATION_EASING: Animated.EasingFunction = Easing.out(Easing.exp);
const ANIMATION_DURATION = 500;

const timingConfig = {
    duration: ANIMATION_DURATION,
    easing: ANIMATION_EASING,
};

function AppBarIcon(props: {
    name: IIconName;
    color: string;
    onPress?: () => void;
    onLayout?: (evt: any) => void;
    style?: StyleProp<ViewStyle>;
}) {
    const { name, color, onPress, onLayout, style } = props;
    return (
        <Pressable
            accessibilityRole="button"
            accessibilityLabel={name}
            onPress={onPress}
            onLayout={onLayout}
            style={({ pressed }) => [
                styles.circleButton,
                pressed ? styles.circleButtonPressed : null,
                style,
            ]}>
            <Icon name={name} size={rpx(36)} color={color} />
        </Pressable>
    );
}

export default function AppBar(props: IAppBarProps) {
    const {
        titleTextOpacity = 1,
        withStatusBar,
        color: _color,
        actions = [],
        menu = [],
        menuWithStatusBar = true,
        containerStyle,
        contentStyle,
        children,
        actionComponent,
        onBackPress,
    } = props;

    const colors = useColors();
    const navigation = useNavigation();

    const bgColor = color(colors.appBar ?? colors.primary).toString();
    const contentColor = _color ?? colors.appBarText ?? colors.text;

    const [showMenu, setShowMenu] = useState(false);
    const [menuIconLayout, setMenuIconLayout] =
        useState<LayoutRectangle | null>(null);
    const scaleRate = useSharedValue(0);

    useEffect(() => {
        if (showMenu) {
            scaleRate.value = withTiming(1, timingConfig);
        } else {
            scaleRate.value = withTiming(0, timingConfig);
        }
    }, [showMenu]);

    const transformStyle = useAnimatedStyle(() => {
        return {
            opacity: scaleRate.value,
        };
    });

    return (
        <>
            {withStatusBar ? <StatusBar backgroundColor={bgColor} /> : null}
            <View
                style={[
                    styles.container,
                    containerStyle,
                    {
                        backgroundColor: bgColor,
                        borderBottomColor: colors.divider,
                    },
                ]}>
                <AppBarIcon
                    name="arrow-left"
                    color={contentColor}
                    onPress={
                        onBackPress ||
                        (() => {
                            navigation.goBack();
                        })
                    }
                />
                <View style={[globalStyle.grow, styles.content, contentStyle]}>
                    {typeof children === "string" ? (
                        <ThemeText
                            fontSize="appbar"
                            fontWeight="semibold"
                            numberOfLines={1}
                            color={
                                titleTextOpacity !== 1
                                    ? color(contentColor)
                                        .alpha(titleTextOpacity)
                                        .toString()
                                    : contentColor
                            }>
                            {children}
                        </ThemeText>
                    ) : (
                        children
                    )}
                </View>
                {actions.map((action, index) => (
                    <AppBarIcon
                        key={index}
                        name={action.icon}
                        color={contentColor}
                        onPress={action.onPress}
                        style={styles.rightButton}
                    />
                ))}
                {actionComponent ?? null}
                {menu?.length ? (
                    <AppBarIcon
                        name="ellipsis-vertical"
                        color={contentColor}
                        onLayout={evt => {
                            setMenuIconLayout(evt.nativeEvent.layout);
                        }}
                        style={styles.rightButton}
                        onPress={() => {
                            setShowMenu(true);
                        }}
                    />
                ) : null}
            </View>
            <Portal>
                {showMenu ? (
                    <TouchableWithoutFeedback
                        onPress={() => {
                            setShowMenu(false);
                        }}>
                        <View style={styles.blocker} />
                    </TouchableWithoutFeedback>
                ) : null}
                <>
                    <Animated.View
                        pointerEvents={showMenu ? "auto" : "none"}
                        style={[
                            {
                                borderBottomColor: colors.backdrop,
                                left:
                                    (menuIconLayout?.x ?? 0) +
                                    (menuIconLayout?.width ?? 0) / 2 -
                                    rpx(10),
                                top:
                                    (menuIconLayout?.y ?? 0) +
                                    (menuIconLayout?.height ?? 0) +
                                    (menuWithStatusBar
                                        ? OriginalStatusBar.currentHeight ?? 0
                                        : 0),
                            },
                            transformStyle,
                            styles.bubbleCorner,
                        ]}
                    />
                    <Animated.View
                        pointerEvents={showMenu ? "auto" : "none"}
                        style={[
                            {
                                backgroundColor: colors.backdrop,
                                borderColor: colors.divider,
                                right: rpx(24),
                                top:
                                    (menuIconLayout?.y ?? 0) +
                                    (menuIconLayout?.height ?? 0) +
                                    rpx(20) +
                                    (menuWithStatusBar
                                        ? OriginalStatusBar.currentHeight ?? 0
                                        : 0),
                                shadowColor: colors.shadow,
                            },
                            transformStyle,
                            styles.menu,
                        ]}>
                        {menu.map(it =>
                            it.show !== false ? (
                                <ListItem
                                    key={it.title}
                                    withHorizontalPadding
                                    heightType="small"
                                    onPress={() => {
                                        setShowMenu(false);
                                        // async
                                        setTimeout(() => {
                                            it.onPress?.();
                                        }, 20);
                                    }}>
                                    <ListItem.ListItemIcon icon={it.icon} />
                                    <ListItem.Content title={it.title} />
                                </ListItem>
                            ) : null,
                        )}
                    </Animated.View>
                </>
            </Portal>
        </>
    );
}

const styles = StyleSheet.create({
    container: {
        width: "100%",
        zIndex: 10000,
        height: rpx(104),
        flexDirection: "row",
        alignItems: "center",
        paddingHorizontal: rpx(20),
        borderBottomWidth: StyleSheet.hairlineWidth,
    },
    content: {
        flexDirection: "row",
        flexBasis: 0,
        alignItems: "center",
        paddingHorizontal: rpx(14),
    },
    circleButton: {
        width: rpx(64),
        height: rpx(64),
        borderRadius: rpx(32),
        alignItems: "center",
        justifyContent: "center",
        flexShrink: 0,
    },
    circleButtonPressed: {
        opacity: 0.55,
    },
    rightButton: {
        marginLeft: rpx(10),
    },
    blocker: {
        position: "absolute",
        bottom: 0,
        left: 0,
        width: "100%",
        height: "100%",
        zIndex: 10010,
    },
    bubbleCorner: {
        position: "absolute",
        borderColor: "transparent",
        borderWidth: rpx(10),
        zIndex: 10012,
        transformOrigin: "right top",
        opacity: 0,
    },
    menu: {
        width: rpx(360),
        maxHeight: rpx(620),
        borderRadius: rpx(22),
        borderWidth: 1,
        paddingVertical: rpx(8),
        zIndex: 10011,
        position: "absolute",
        opacity: 0,
        shadowOffset: {
            width: 0,
            height: 12,
        },
        shadowOpacity: 0.35,
        shadowRadius: 28,
        elevation: 12,
    },
});
