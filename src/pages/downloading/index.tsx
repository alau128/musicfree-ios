import React from "react";
import StatusBar from "@/components/base/statusBar";
import DownloadingList from "./downloadingList";
import MusicBar from "@/components/musicBar";
import VerticalSafeAreaView from "@/components/base/verticalSafeAreaView";
import globalStyle from "@/constants/globalStyle";
import AppBar from "@/components/base/appBar";
import Theme from "@/core/theme";
import { getSecondaryPage } from "@/pages/themes/secondaryRegistry";
import { useI18N } from "@/core/i18n";

export default function Downloading() {
    const theme = Theme.useTheme();
    const Themed = getSecondaryPage("downloading", theme.id);
    if (Themed) {
        return <Themed />;
    }
    return <MonoDownloading />;
}

function MonoDownloading() {
    const { t } = useI18N();

    return (
        <VerticalSafeAreaView style={globalStyle.fwflex1}>
            <StatusBar />
            <AppBar>{t("downloading.title")}</AppBar>
            <DownloadingList />
            <MusicBar />
        </VerticalSafeAreaView>
    );
}