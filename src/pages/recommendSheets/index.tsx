import AppBar from "@/components/base/appBar";
import StatusBar from "@/components/base/statusBar";
import VerticalSafeAreaView from "@/components/base/verticalSafeAreaView";
import MusicBar from "@/components/musicBar";
import globalStyle from "@/constants/globalStyle";
import Theme from "@/core/theme";
import { getSecondaryPage } from "@/pages/themes/secondaryRegistry";
import { useI18N } from "@/core/i18n";
import React from "react";
import Body from "./components/body";

export default function RecommendSheets() {
    const theme = Theme.useTheme();
    const Themed = getSecondaryPage("recommendSheets", theme.id);
    if (Themed) {
        return <Themed />;
    }
    return <MonoRecommendSheets />;
}

function MonoRecommendSheets() {
    const { t } = useI18N();

    return (
        <VerticalSafeAreaView style={globalStyle.fwflex1}>
            <StatusBar />
            <AppBar>{t("recommendSheet.title")}</AppBar>
            <Body />
            <MusicBar />
        </VerticalSafeAreaView>
    );
}