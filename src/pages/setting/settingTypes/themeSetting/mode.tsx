import React from "react";
import { Appearance, StyleSheet, View } from "react-native";
import rpx from "@/utils/rpx";
import ThemeText from "@/components/base/themeText";
import ListItem from "@/components/base/listItem";
import ThemeSwitch from "@/components/base/switch";
import Config, { useAppConfig } from "@/core/appConfig";
import Theme from "@/core/theme";
import { useI18N } from "@/core/i18n";
import useColors from "@/hooks/useColors";

export default function Mode() {
    const { t } = useI18N();
    const colors = useColors();
    const mode = useAppConfig("theme.followSystem") ?? false;
    return (
        <View>
            <ThemeText
                fontSize="subTitle"
                fontWeight="bold"
                style={styles.header}>
                {t("themeSettings.displayStyle")}
            </ThemeText>
            <ThemeText
                fontSize="description"
                fontColor="textSecondary"
                style={styles.subheader}>
                跟随系统时，浅色 / 深色会自动切换
            </ThemeText>
            <View
                style={[
                    styles.sectionWrapper,
                    {
                        backgroundColor: colors.surface,
                        borderColor: colors.divider,
                    },
                ]}>
                <ListItem withHorizontalPadding>
                    <ListItem.Content>
                        <View style={styles.itemRow}>
                            <View style={styles.itemCopy}>
                                <ThemeText>
                                    {t("themeSettings.followSystemTheme")}
                                </ThemeText>
                                <ThemeText
                                    fontSize="description"
                                    fontColor="textSecondary"
                                    style={styles.itemDescription}>
                                    会覆盖手动选择的主题
                                </ThemeText>
                            </View>
                            <ThemeSwitch
                                value={mode}
                                onValueChange={e => {
                                    if (e) {
                                        const colorScheme =
                                            Appearance.getColorScheme();
                                        if (colorScheme === "dark") {
                                            Theme.setTheme("p-dark");
                                        } else if (colorScheme === "light") {
                                            Theme.setTheme("p-light");
                                        }
                                    }
                                    Config.setConfig("theme.followSystem", e);
                                }}
                            />
                        </View>
                    </ListItem.Content>
                </ListItem>
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    header: {
        paddingLeft: rpx(24),
        marginTop: rpx(36),
    },
    subheader: {
        paddingLeft: rpx(24),
        marginTop: rpx(7),
    },
    sectionWrapper: {
        marginTop: rpx(22),
        marginHorizontal: rpx(24),
        borderWidth: 1,
        borderRadius: rpx(18),
        overflow: "hidden",
    },
    itemRow: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        paddingVertical: rpx(4),
    },
    itemCopy: {
        flex: 1,
        minWidth: 0,
    },
    itemDescription: {
        marginTop: rpx(4),
    },
});
