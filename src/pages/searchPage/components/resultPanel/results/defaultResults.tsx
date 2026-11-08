import React from "react";
import { StyleSheet, View } from "react-native";
import rpx from "@/utils/rpx";
import i18n from "@/core/i18n";
import ThemeText from "@/components/base/themeText";

export default function DefaultResults() {
    return (
        <View style={style.wrapper}>
            <ThemeText fontColor="textSecondary">
                {i18n.t("searchPage.comingSoon")}
            </ThemeText>
        </View>
    );
}

const style = StyleSheet.create({
    wrapper: {
        width: rpx(750),
    },
});
