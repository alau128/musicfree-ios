import MusicSheetPage from "@/components/musicSheetPage";
import { useI18N } from "@/core/i18n";
import Theme from "@/core/theme";
import { useParams } from "@/core/router";
import React from "react";
import { getSecondaryPage } from "@/pages/themes/secondaryRegistry";
import useTopListDetail from "./hooks/useTopListDetail";

export default function TopListDetail() {
    const theme = Theme.useTheme();
    const Themed = getSecondaryPage("topListDetail", theme.id);
    if (Themed) {
        return <Themed />;
    }
    return <MonoTopListDetail />;
}

function MonoTopListDetail() {
    const { pluginHash, topList } = useParams<"top-list-detail">();
    const [topListDetail, state, loadMore] = useTopListDetail(
        topList,
        pluginHash,
    );
    const { t } = useI18N();

    return (
        <MusicSheetPage
            navTitle={t("topList.title")}
            sheetInfo={topListDetail}
            state={state}
            onLoadMore={loadMore}
            onRetry={loadMore}
        />
    );
}
