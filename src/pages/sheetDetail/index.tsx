import React from "react";
import NavBar from "./components/navBar";
import MusicBar from "@/components/musicBar";
import SheetMusicList from "./components/sheetMusicList";
import StatusBar from "@/components/base/statusBar";
import VerticalSafeAreaView from "@/components/base/verticalSafeAreaView";
import globalStyle from "@/constants/globalStyle";
import Theme from "@/core/theme";
import CupertinoSheetDetail from "@/pages/themes/cupertino/sheetDetail";
import OrbitSheetDetail from "@/pages/themes/orbit/sheetDetail";
import PalaceSheetDetail from "@/pages/themes/palace/sheetDetail";
import PaperSheetDetail from "@/pages/themes/paper/sheetDetail";
import DiscSheetDetail from "@/pages/themes/disc/sheetDetail";
import PodSheetDetail from "@/pages/themes/pod/sheetDetail";
import FolioSheetDetail from "@/pages/themes/folio/sheetDetail";

export default function SheetDetail() {
    const theme = Theme.useTheme();
    if (theme.id === "cupertino-records") {
        return <CupertinoSheetDetail />;
    }
    if (theme.id === "after-hours-orbit") {
        return <OrbitSheetDetail />;
    }
    if (theme.id === "picture-palace") {
        return <PalaceSheetDetail />;
    }
    if (theme.id === "paper-record-store") {
        return <PaperSheetDetail />;
    }
    if (theme.id === "al-disc") {
        return <DiscSheetDetail />;
    }
    if (theme.id === "al-pod") {
        return <PodSheetDetail />;
    }
    if (theme.id === "al-folio") {
        return <FolioSheetDetail />;
    }
    return <MonoSheetDetail />;
}

function MonoSheetDetail() {
    return (
        <VerticalSafeAreaView style={globalStyle.fwflex1}>
            <StatusBar />
            <NavBar />
            <SheetMusicList />
            <MusicBar />
        </VerticalSafeAreaView>
    );
}
