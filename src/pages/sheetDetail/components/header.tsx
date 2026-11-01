import FastImage from "@/components/base/fastImage";
import PlayAllBar from "@/components/base/playAllBar";
import ThemeText from "@/components/base/themeText";
import { ImgAsset } from "@/constants/assetsConst";
import { useI18N } from "@/core/i18n";
import { useSheetItem } from "@/core/musicSheet";
import { useParams } from "@/core/router";
import useColors from "@/hooks/useColors";
import rpx from "@/utils/rpx";
import React from "react";
import { StyleSheet, View } from "react-native";
import LinearGradient from "react-native-linear-gradient";

export default function Header() {
    const { id = "favorite" } = useParams<"local-sheet-detail">();
    const sheet = useSheetItem(id);
    const colors = useColors();
    const { t } = useI18N();

    return (
        <LinearGradient
            colors={[
                "rgba(183,166,255,0.12)",
                colors.card,
                colors.pageBackground ?? colors.background,
            ]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={[style.headerCard, { borderColor: colors.divider }]}>
            <View style={style.content}>
                <FastImage
                    style={[style.coverImg, { backgroundColor: colors.placeholder }]}
                    source={sheet?.coverImg}
                    placeholderSource={ImgAsset.albumDefault}
                />
                <View style={style.details}>
                    <ThemeText
                        fontSize="appbar"
                        fontWeight="semibold"
                        numberOfLines={3}
                        style={style.title}>
                        {sheet?.title}
                    </ThemeText>
                    <ThemeText fontColor="textSecondary" fontSize="description">
                        {t("sheetDetail.totalMusicCount", {
                            count: sheet?.musicList?.length ?? 0,
                        })}
                    </ThemeText>
                </View>
            </View>
            <PlayAllBar musicList={sheet?.musicList} musicSheet={sheet} />
        </LinearGradient>
    );
}

const style = StyleSheet.create({
    headerCard: {
        marginHorizontal: rpx(20),
        marginTop: rpx(16),
        marginBottom: rpx(12),
        borderRadius: rpx(32),
        borderWidth: 1,
        overflow: "hidden",
        paddingTop: rpx(12),
    },
    content: {
        width: "100%",
        height: rpx(280),
        paddingHorizontal: rpx(28),
        flexDirection: "row",
        justifyContent: "flex-start",
        alignItems: "center",
    },
    coverImg: {
        width: rpx(200),
        height: rpx(200),
        borderRadius: rpx(28),
        borderWidth: 1,
        borderColor: "rgba(255,255,255,0.08)",
    },
    details: {
        paddingHorizontal: rpx(28),
        flex: 1,
        height: rpx(150),
        justifyContent: "center",
        gap: rpx(12),
    },
    title: {
        letterSpacing: -0.5,
        lineHeight: rpx(48),
    },
});
