import React from "react";
import { StyleProp, StyleSheet, View, ViewStyle } from "react-native";
import rpx from "@/utils/rpx";
import { TouchableOpacity } from "react-native-gesture-handler";
import ThemeText from "@/components/base/themeText";
import i18n from "@/core/i18n";
import { usePanelChrome } from "./panelChrome";

interface IPanelHeaderProps {
    title: string;
    cancelText?: string;
    okText?: string;
    onCancel?: () => void;
    onOk?: () => void;
    hideButtons?: boolean;
    hideDivider?: boolean;
    style?: StyleProp<ViewStyle>;
}
export default function PanelHeader(props: IPanelHeaderProps) {
    const {
        title,
        cancelText,
        okText,
        onOk,
        onCancel,
        hideButtons,
        hideDivider,
        style,
    } = props;
    const chrome = usePanelChrome();

    return (
        <>
            <View
                style={[
                    styles.header,
                    { height: chrome.headerHeight },
                    style,
                ]}>
                {hideButtons ? null : (
                    <TouchableOpacity style={styles.button} onPress={onCancel}>
                        <ThemeText fontWeight="medium">
                            {cancelText || i18n.t("common.cancel")}
                        </ThemeText>
                    </TouchableOpacity>
                )}
                <ThemeText
                    style={[
                        styles.title,
                        {
                            fontFamily: chrome.titleFont,
                            fontSize: chrome.titleSize,
                            lineHeight: Math.round(chrome.titleSize * 1.3),
                            letterSpacing: chrome.titleTracking,
                            fontWeight: chrome.titleWeight,
                        },
                    ]}
                    numberOfLines={1}>
                    {title}
                </ThemeText>
                {hideButtons ? null : (
                    <TouchableOpacity
                        style={[styles.button, styles.rightButton]}
                        onPress={onOk}>
                        <ThemeText fontWeight="medium" fontColor="primary">
                            {okText || i18n.t("common.confirm")}
                        </ThemeText>
                    </TouchableOpacity>
                )}
            </View>
            {hideDivider ? null : (
                <View
                    style={{
                        borderTopWidth: 1,
                        borderStyle: chrome.divider,
                        borderTopColor: chrome.dividerColor,
                    }}
                />
            )}
        </>
    );
}

const styles = StyleSheet.create({
    header: {
        width: "100%",
        flexDirection: "row",
        alignItems: "center",
        paddingHorizontal: rpx(24),
        height: rpx(100),
    },
    button: {
        width: rpx(120),
        height: "100%",
        justifyContent: "center",
    },
    rightButton: {
        alignItems: "flex-end",
    },
    title: {
        flex: 1,
        textAlign: "center",
    },
});
