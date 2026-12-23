import React from "react";
import { StyleSheet } from "react-native";
import settingTypes from "./settingTypes";
import { SafeAreaView } from "react-native-safe-area-context";
import StatusBar from "@/components/base/statusBar";
import { useParams } from "@/core/router";
import HorizontalSafeAreaView from "@/components/base/horizontalSafeAreaView.tsx";
import AppBar from "@/components/base/appBar";
import { useI18N } from "@/core/i18n";
import Theme from "@/core/theme";
import CupertinoSettings from "@/pages/themes/cupertino/settings";
import OrbitSettings from "@/pages/themes/orbit/settings";
import PalaceSettings from "@/pages/themes/palace/settings";
import PaperSettings from "@/pages/themes/paper/settings";
import DiscSettings from "@/pages/themes/disc/settings";
import PodSettings from "@/pages/themes/pod/settings";
import FolioSettings from "@/pages/themes/folio/settings";
import ThemeSetting from "./settingTypes/themeSetting";
import SettingsSubHeader from "@/pages/themes/shared/SettingsSubHeader";
import { variantOf } from "@/components/panels/base/panelChrome";

export default function Setting() {
    const { type } = useParams<"setting">();
    const theme = Theme.useTheme();
    const { t } = useI18N();
    const themeVariant = variantOf(theme.id);

    if (theme.id === "cupertino-records" && (!type || type === "root")) {
        return <CupertinoSettings />;
    }

    if (theme.id === "after-hours-orbit" && (!type || type === "root")) {
        return <OrbitSettings />;
    }

    if (theme.id === "picture-palace" && (!type || type === "root")) {
        return <PalaceSettings />;
    }

    if (theme.id === "paper-record-store" && (!type || type === "root")) {
        return <PaperSettings />;
    }

    if (theme.id === "al-disc" && (!type || type === "root")) {
        return <DiscSettings />;
    }

    if (theme.id === "al-pod" && (!type || type === "root")) {
        return <PodSettings />;
    }

    if (theme.id === "al-folio" && (!type || type === "root")) {
        return <FolioSettings />;
    }

    const settingItem = settingTypes[type];
    if (!settingItem) {
        return (
            <SafeAreaView edges={["bottom", "top"]} style={style.wrapper}>
                <StatusBar />
                {themeVariant === "mono" ? (
                    <AppBar>主题设置</AppBar>
                ) : (
                    <SettingsSubHeader title="主题设置" />
                )}
                <ThemeSetting />
            </SafeAreaView>
        );
    }

    const title = t(settingItem.i18nKey as any);

    return (
        <SafeAreaView edges={["bottom", "top"]} style={style.wrapper}>
            <StatusBar />
            {settingItem.showNav === false ? null : themeVariant === "mono" ? (
                <AppBar>{title}</AppBar>
            ) : (
                <SettingsSubHeader title={title} />
            )}

            {type === "plugin" ? (
                <settingItem.component />
            ) : (
                <HorizontalSafeAreaView style={style.wrapper}>
                    <settingItem.component />
                </HorizontalSafeAreaView>
            )}
        </SafeAreaView>
    );
}

const style = StyleSheet.create({
    wrapper: {
        width: "100%",
        flex: 1,
    },
});
