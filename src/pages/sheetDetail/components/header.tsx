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
import { Pressable, StyleSheet, View } from "react-native";

export default function Header() {
    const { id = "favorite" } = useParams<"local-sheet-detail">();
    const sheet = useSheetItem(id);
    const colors = useColors();
    const { t } = useI18N();

    return (
        <View
            style={[
                style.headerCard,
                {
                    borderColor: colors.divider,
                    backgroundColor: colors.card,
                },
            ]}>
            <View style={style.content}>
                <FastImage
                    style={[
                        style.coverImg,
                        {
                            backgroundColor: colors.placeholder,
                            borderColor: colors.divider,
                        },
                    ]}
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
                    {sheet?.$cloudLoading && !sheet?.musicList?.length ? (
                        <ThemeText fontColor="textSecondary" fontSize="tag">
                            正在从网易云同步歌单…
                        </ThemeText>
                    ) : sheet?.$cloudError ? (
                        <Pressable
                            accessibilityRole="button"
                            accessibilityLabel="重新同步网易云歌单"
                            onPress={() => sheet?.$cloudReload?.()}>
                            <ThemeText fontColor="primary" fontSize="tag">
                                {sheet.$cloudStale
                                    ? "已展示缓存 · 点此刷新"
                                    : `同步失败：${sheet.$cloudError} · 点击重试`}
                            </ThemeText>
                        </Pressable>
                    ) : null}
                </View>
            </View>
            <PlayAllBar musicList={sheet?.musicList} musicSheet={sheet} />
        </View>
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
