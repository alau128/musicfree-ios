import React from "react";
import MusicSheetPage from "@/components/musicSheetPage";
import { useParams } from "@/core/router";
import Theme from "@/core/theme";
import i18n from "@/core/i18n";
import { PaperPluginSheetDetail } from "@/pages/themes/paper/sheetDetail";
import { getSecondaryPage } from "@/pages/themes/secondaryRegistry";
import usePluginSheetMusicList from "./hooks/usePluginSheetMusicList";

export default function PluginSheetDetail() {
    const theme = Theme.useTheme();

    if (theme.id === "paper-record-store") {
        return <PaperPluginSheetDetail />;
    }
    const Themed = getSecondaryPage("pluginSheetDetail", theme.id);
    if (Themed) {
        return <Themed />;
    }
    return <MonoPluginSheetDetail />;
}

function MonoPluginSheetDetail() {
    const { sheetInfo } = useParams<"plugin-sheet-detail">();

    const [requestState, sheetItem, musicList, getSheetDetail] =
        usePluginSheetMusicList(sheetInfo as IMusic.IMusicSheetItem);
    return (
        <MusicSheetPage
            canStar
            sheetInfo={sheetItem}
            navTitle={sheetInfo?.title ?? i18n.t("common.sheet")}
            musicList={musicList}
            state={requestState}
            onRetry={getSheetDetail}
            onLoadMore={getSheetDetail}
        />
    );
}