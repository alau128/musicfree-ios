import React from "react";
import { Alert, StyleSheet, View } from "react-native";
import rpx from "@/utils/rpx";
import ThemeText from "@/components/base/themeText";
import Config, { useAppConfig } from "@/core/appConfig";
import ThemeCard from "./themeCard";
import PresetThemeCard from "./presetCard";
import { ROUTE_PATH, useNavigate } from "@/core/router";
import Theme from "@/core/theme";
import { THEME_PRESETS } from "@/core/themePresets";
import NativeUtils from "@/native/utils";
import { useI18N } from "@/core/i18n";

export default function Background() {
    const { t } = useI18N();

    const themeBackground = useAppConfig("theme.background");
    const themeSelectedTheme = useAppConfig("theme.selectedTheme");

    const navigate = useNavigate();

    return (
        <View>
            <ThemeText
                fontSize="subTitle"
                fontWeight="bold"
                style={style.header}>
                {t("themeSettings.setTheme")}
            </ThemeText>
            <ThemeText
                fontSize="description"
                fontColor="textSecondary"
                style={style.subheader}>
                选一套界面氛围，点一下立即生效
            </ThemeText>
            <View style={style.sectionWrapper}>
                <ThemeCard
                    scheme="light"
                    title={t("themeSettings.lightMode")}
                    description="浅色 · 温暖编辑感"
                    selected={themeSelectedTheme === "p-light"}
                    onPress={() => {
                        if (themeSelectedTheme !== "p-light") {
                            Theme.setTheme("p-light");
                            Config.setConfig("theme.followSystem", false);
                        }
                    }}
                />
                <ThemeCard
                    scheme="dark"
                    title="Mono 暗色"
                    description="深色 · 低光编辑感"
                    selected={themeSelectedTheme === "p-dark"}
                    onPress={() => {
                        if (themeSelectedTheme !== "p-dark") {
                            Theme.setTheme("p-dark");
                            Config.setConfig("theme.followSystem", false);
                        }
                    }}
                />

                <ThemeCard
                    scheme="custom"
                    title={t("themeSettings.customMode")}
                    description="你的背景与主色"
                    selected={themeSelectedTheme === "custom"}
                    preview={themeBackground}
                    onPress={() => {
                        if (themeSelectedTheme !== "custom") {
                            Config.setConfig("theme.followSystem", false);
                            Theme.setTheme("custom", {
                                colors: Config.getConfig(
                                    "theme.customColors",
                                ),
                            });
                        }
                        navigate(ROUTE_PATH.SET_CUSTOM_THEME);
                        // showPanel('ColorPicker');
                    }}
                />

                {/* <ImageCard
                    emptySrc={ImgAsset.backgroundDefault}
                    onPress={() => {
                        Config.set('setting.theme.background', undefined);
                        Config.set('setting.theme.colors', undefined);
                    }}
                />
                <ImageCard
                    uri={theme?.background}
                    emptySrc={ImgAsset.addBackground}
                    onPress={onCustomBgPress}
                /> */}
            </View>

            <ThemeText
                fontSize="subTitle"
                fontWeight="bold"
                style={[style.header, style.collectionHeader]}>
                典藏主题
            </ThemeText>
            <ThemeText
                fontSize="description"
                fontColor="textSecondary"
                style={style.subheader}>
                三套主题配色、字体、专属启动页与独家布局，全部已上线
            </ThemeText>
            <View style={style.sectionWrapper}>
                {THEME_PRESETS.map(preset => (
                    <PresetThemeCard
                        key={preset.id}
                        preset={preset}
                        selected={themeSelectedTheme === preset.id}
                        onPress={() => {
                            if (themeSelectedTheme !== preset.id) {
                                Config.setConfig("theme.followSystem", false);
                                Theme.setTheme(preset.id);
                                if (preset.id !== "cupertino-records") {
                                    Alert.alert(
                                        "主题已切换",
                                        "配色、字体与专属启动页已保存。三套独家布局已就绪，完整配色需重启 App 后应用。",
                                        [
                                            { text: "稍后", style: "cancel" },
                                            {
                                                text: "立即重启",
                                                onPress: () =>
                                                    NativeUtils.restartApp(),
                                            },
                                        ],
                                    );
                                }
                            }
                        }}
                    />
                ))}
            </View>
            <ThemeText
                fontSize="description"
                fontColor="textSecondary"
                style={style.presetHint}>
                Cupertino 可即时切换；其余两套主题需重启后应用完整配色与独家布局，启动页「跟随主题」在下次启动生效
            </ThemeText>
        </View>
    );
}

const style = StyleSheet.create({
    header: {
        marginTop: rpx(36),
        paddingLeft: rpx(24),
    },
    subheader: {
        marginTop: rpx(7),
        paddingLeft: rpx(24),
    },
    sectionWrapper: {
        marginTop: rpx(22),
        flexDirection: "row",
        flexWrap: "wrap",
        justifyContent: "space-between",
        paddingHorizontal: rpx(24),
    },
    collectionHeader: {
        marginTop: rpx(48),
    },
    presetHint: {
        paddingHorizontal: rpx(24),
        marginTop: rpx(-4),
        lineHeight: rpx(30),
    },
});
